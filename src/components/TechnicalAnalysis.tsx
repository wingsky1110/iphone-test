import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

type Candle = { date: string; open: number; high: number; low: number; close: number; volume: number };
type IndicatorPoint = { value: number | null; signal: number | null; histogram: number | null };
const instruments = [
  { id: "006208", label: "富邦台50", code: "006208", description: "台灣大型權值股 ETF", mark: "50", type: "stock" },
  { id: "2330", label: "台積電", code: "2330", description: "台灣半導體指標", mark: "TSM", type: "stock" },
  { id: "TX", label: "台指近月", code: "TXF1!", description: "台指期近月合約", mark: "TX", type: "future" }
] as const;
const periods = [["D", "日 K"], ["W", "週 K"], ["M", "月 K"]] as const;
const fmt = (v: number) => v.toLocaleString("zh-TW", { maximumFractionDigits: 2 });
const average = (values: number[], n: number, i: number) => i + 1 < n ? null : values.slice(i - n + 1, i + 1).reduce((a,b)=>a+b,0)/n;
function aggregate(data: Candle[], period: string): Candle[] {
  if (period === "D") return data;
  const groups = new Map<string,Candle[]>();
  data.forEach(c => {
    const d = new Date(c.date + "T00:00:00+08:00");
    const key = period === "M"
      ? c.date.slice(0,7)
      : (() => { const day=d.getDay() || 7; d.setDate(d.getDate() - day + 1); return d.toISOString().slice(0,10); })();
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(c);
  });
  return [...groups.entries()].map(([date,items])=>({
    date, open:items[0].open, high:Math.max(...items.map(x=>x.high)), low:Math.min(...items.map(x=>x.low)),
    close:items[items.length-1].close, volume:items.reduce((s,x)=>s+x.volume,0)
  }));
}
function ema(values:number[],period:number):number[]{const k=2/(period+1);let prev=values[0]||0;return values.map((v,i)=>{prev=i===0?v:v*k+prev*(1-k);return prev;});}
function rsi(values:number[],period=14):(number|null)[]{let gains=0,losses=0;return values.map((v,i)=>{if(i===0)return null;const d=v-values[i-1];if(i<=period){gains+=Math.max(0,d);losses+=Math.max(0,-d);if(i<period)return null;gains/=period;losses/=period;}else{gains=(gains*(period-1)+Math.max(0,d))/period;losses=(losses*(period-1)+Math.max(0,-d))/period;}return losses===0?100:100-100/(1+gains/losses);});}

export default function TechnicalAnalysis() {
  const [symbol,setSymbol]=useState("006208");
  const [period,setPeriod]=useState("D");
  const [candles,setCandles]=useState<Candle[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [lastUpdated,setLastUpdated]=useState("");
  const [reloadKey,setReloadKey]=useState(0);
  const [aiReport,setAiReport]=useState<any>(null);
  const [aiLoading,setAiLoading]=useState(false);
  const [aiError,setAiError]=useState("");
  const [aiHorizon,setAiHorizon]=useState("短中線");
  const [visibleCount,setVisibleCount]=useState(20);
  const [viewEnd,setViewEnd]=useState<number|null>(null);
  const dragRef=useRef<{x:number;end:number}|null>(null);
  const activePointers=useRef<Map<number,{x:number;y:number}>>(new Map());
  const pinchRef=useRef<{distance:number;count:number}|null>(null);
  const chartWrapRef=useRef<HTMLDivElement|null>(null);
  const current=instruments.find(x=>x.id===symbol)!;

  useEffect(()=>{
    const controller=new AbortController();
    let active=true;
    async function load(){
      setLoading(true);setError("");setCandles([]);setViewEnd(null);
      try{
        
        const end=new Date();
        const start=new Date();start.setFullYear(start.getFullYear()-2);
        const date=(d:Date)=>{const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`;};
        const url=new URL("https://api.finmindtrade.com/api/v4/data");
        url.searchParams.set("dataset",current.type==="future"?"TaiwanFuturesDaily":"TaiwanStockPrice");
        url.searchParams.set("data_id",current.id);
        url.searchParams.set("start_date",date(start));
        url.searchParams.set("end_date",date(end));
        const response=await fetch(url.toString(),{signal:controller.signal,headers:{Accept:"application/json"}});
        if(!response.ok) throw new Error(`行情服務回應異常（${response.status}）`);
        const payload=await response.json();
        if(payload.status!==200 || !Array.isArray(payload.data) || payload.data.length===0) throw new Error(payload.msg || "目前沒有取得行情資料。");
        let sourceRows=payload.data;
        if(current.type==="future"){
          const byDate=new Map<string,any[]>();
          sourceRows.filter((x:any)=>x.trading_session==="position" && Number(x.close)>0 && Number(x.open)>0).forEach((x:any)=>{const k=String(x.date);if(!byDate.has(k))byDate.set(k,[]);byDate.get(k)!.push(x);});
          sourceRows=[...byDate.values()].map((items:any[])=>items.sort((a,b)=>Number(b.volume)-Number(a.volume))[0]);
        }
        const rows:Candle[]=sourceRows.map((x:any)=>({date:String(x.date),open:Number(x.open),high:Number(x.max),low:Number(x.min),close:Number(x.close),volume:Number(x.Trading_Volume??x.volume)||0})).filter((x:Candle)=>[x.open,x.high,x.low,x.close].every(Number.isFinite)).sort((a:Candle,b:Candle)=>a.date.localeCompare(b.date));
        if(!active)return;
        setCandles(rows);setLastUpdated(rows[rows.length-1]?.date||"");
      }catch(e){
        if(!active || (e instanceof DOMException && e.name==="AbortError"))return;
        setError(e instanceof Error?e.message:"行情載入失敗，請稍後再試。");
      }finally{if(active)setLoading(false);}
    }
    load();
    return()=>{active=false;controller.abort();};
  },[current.id,current.type,reloadKey]);

  const allData=useMemo(()=>aggregate(candles,period),[candles,period]);
  useEffect(()=>{const el=chartWrapRef.current;if(el)el.scrollLeft=el.scrollWidth;},[candles,period,symbol,visibleCount]);
  const effectiveEnd=Math.min(viewEnd??allData.length,allData.length);
  const viewStart=Math.max(0,effectiveEnd-visibleCount);
  const data=useMemo(()=>allData.slice(viewStart,effectiveEnd),[allData,viewStart,effectiveEnd]);
  const latest=allData[allData.length-1];
  const panBy=(bars:number)=>setViewEnd(end=>Math.max(Math.min(allData.length, (end??allData.length)+bars),Math.min(visibleCount,allData.length)));
  const handleChartPointerDown=(e:PointerEvent<SVGSVGElement>)=>{
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(activePointers.current.size===2){
      const pts=Array.from(activePointers.current.values());
      pinchRef.current={distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),count:visibleCount};
      dragRef.current=null;
    }else if(activePointers.current.size===1){dragRef.current={x:e.clientX,end:effectiveEnd};}
  };
  const handleChartPointerMove=(e:PointerEvent<SVGSVGElement>)=>{
    if(!activePointers.current.has(e.pointerId))return;
    activePointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(activePointers.current.size>=2&&pinchRef.current){
      const pts=Array.from(activePointers.current.values());
      const distance=Math.max(1,Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y));
      const next=Math.max(10,Math.min(120,Math.round(pinchRef.current.count*pinchRef.current.distance/distance/5)*5));
      setVisibleCount(next);setViewEnd(null);return;
    }
    if(!dragRef.current)return;
    const rect=e.currentTarget.getBoundingClientRect();
    const delta=Math.round((dragRef.current.x-e.clientX)/Math.max(rect.width,1)*visibleCount);
    setViewEnd(Math.max(Math.min(allData.length,dragRef.current.end+delta),Math.min(visibleCount,allData.length)));
  };
  const handleChartPointerUp=(e?:PointerEvent<SVGSVGElement>)=>{
    if(e)activePointers.current.delete(e.pointerId);
    if(activePointers.current.size<2)pinchRef.current=null;
    if(activePointers.current.size===1){
      const remaining=Array.from(activePointers.current.values())[0];
      dragRef.current={x:remaining.x,end:effectiveEnd};
    }else dragRef.current=null;
  };
  const allCloses=allData.map(x=>x.close);
  const closes=allCloses.slice(viewStart,effectiveEnd);
  const ma5=allCloses.map((_,i)=>average(allCloses,5,i)).slice(viewStart,effectiveEnd);
  const ma20=allCloses.map((_,i)=>average(allCloses,20,i)).slice(viewStart,effectiveEnd);
  const ma60=allCloses.map((_,i)=>average(allCloses,60,i)).slice(viewStart,effectiveEnd);
  const macd=useMemo(()=>{const fast=ema(allCloses,12),slow=ema(allCloses,26),line=fast.map((v,i)=>v-slow[i]),signal=ema(line,9);return line.map((v,i)=>({value:v,signal:signal[i],histogram:v-signal[i]})).slice(viewStart,effectiveEnd);},[allCloses.join(","),viewStart,effectiveEnd]);
  const rsiValues=rsi(allCloses).slice(viewStart,effectiveEnd);
  const ema20All=ema(allCloses,20),ema50All=ema(allCloses,50),ema200All=ema(allCloses,200);
  const ema20=ema20All.slice(viewStart,effectiveEnd),ema50=ema50All.slice(viewStart,effectiveEnd),ema200=ema200All.slice(viewStart,effectiveEnd);
  const bollinger=useMemo(()=>allData.map((item,i)=>{
    if(i<19)return null;
    const window=allCloses.slice(i-19,i+1);
    const mid=window.reduce((sum,v)=>sum+v,0)/20;
    const variance=window.reduce((sum,v)=>sum+(v-mid)**2,0)/20;
    const sd=Math.sqrt(variance);
    return {mid,upper:mid+2*sd,lower:mid-2*sd};
  }).slice(viewStart,effectiveEnd),[allData,allCloses.join(","),viewStart,effectiveEnd]);
  const vwapSeries=useMemo(()=>allData.map((item,i)=>{
    const start=Math.max(0,i-19);
    let pv=0,vol=0;
    for(let j=start;j<=i;j++){
      const row=allData[j],typical=(row.high+row.low+row.close)/3;
      pv+=typical*row.volume;vol+=row.volume;
    }
    return vol>0?pv/vol:null;
  }).slice(viewStart,effectiveEnd),[allData,viewStart,effectiveEnd]);
  const indicatorNotes=useMemo(()=>{
    if(!latest||!allData.length)return [];
    const notes:{name:string;state:string;detail:string;tone:string}[]=[];
    const lastRsi=rsi(allCloses).at(-1);
    const e20=ema20All.at(-1),e50=ema50All.at(-1),e200=ema200All.at(-1);
    const mLine=macd.at(-1);
    const prevMacd=macd.at(-2);
    const bb=bollinger.at(-1);
    const vw=vwapSeries.at(-1);
    if(lastRsi!==null&&lastRsi!==undefined){
      notes.push({name:"RSI 14",state:lastRsi>=70?"偏熱":lastRsi<=30?"偏弱／超賣區":"中性區",detail:lastRsi>=70?"RSI 已進入 70 以上區域，留意過熱與背離；不宜單憑 RSI 判斷賣出。":lastRsi<=30?"RSI 落在 30 以下，代表近期賣壓較重；需等待價格止跌或動能轉強確認。":"RSI 尚未進入傳統超買／超賣區，搭配趨勢與量價觀察。",tone:lastRsi>=70?"warning":lastRsi<=30?"info":"neutral"});
    }
    if(e20&&e50&&e200){
      const bull=latest.close>e20&&e20>e50&&e50>e200;
      const bear=latest.close<e20&&e20<e50&&e50<e200;
      notes.push({name:"EMA 20 / 50 / 200",state:bull?"多頭排列":bear?"空頭排列":"均線糾結／排列未確認",detail:`收盤價 ${latest.close.toFixed(2)}；EMA20 ${e20.toFixed(2)}、EMA50 ${e50.toFixed(2)}、EMA200 ${e200.toFixed(2)}。均線排列用來辨識趨勢，不代表價格必然沿均線運行。`,tone:bull?"positive":bear?"warning":"neutral"});
    }
    if(mLine&&prevMacd){
      const crossedUp=prevMacd.value<=prevMacd.signal&&mLine.value>mLine.signal;
      const crossedDown=prevMacd.value>=prevMacd.signal&&mLine.value<mLine.signal;
      notes.push({name:"MACD 12 / 26 / 9",state:crossedUp?"最新一根形成黃金交叉":crossedDown?"最新一根形成死亡交叉":mLine.value>mLine.signal?"快線在訊號線上方":"快線在訊號線下方",detail:"觀察快慢線交叉及柱體擴張／收斂；交叉訊號可能落後價格，應搭配趨勢確認。",tone:crossedUp?"positive":crossedDown?"warning":"neutral"});
    }
    if(vw!==null&&vw!==undefined){
      notes.push({name:"區間 VWAP（20 根）",state:latest.close>vw?"價格在 VWAP 上方":"價格在 VWAP 下方",detail:`近 20 根 K 線的成交量加權平均價約 ${vw.toFixed(2)}。此處為日／週／月 K 的區間 VWAP，不是盤中即時 VWAP。`,tone:latest.close>vw?"positive":"warning"});
    }else{
      notes.push({name:"VWAP",state:"成交量資料不足",detail:"目前行情資料沒有足夠成交量，暫不計算 VWAP。",tone:"neutral"});
    }
    if(bb){
      const state=latest.close>=bb.upper?"觸及／突破上軌":latest.close<=bb.lower?"觸及／跌破下軌":"布林通道中間區";
      notes.push({name:"布林通道（20, 2）",state,detail:`上軌 ${bb.upper.toFixed(2)}／中軌 ${bb.mid.toFixed(2)}／下軌 ${bb.lower.toFixed(2)}。貼近上軌不等於必然反轉，需觀察帶寬與趨勢。`,tone:latest.close>=bb.upper?"warning":latest.close<=bb.lower?"info":"neutral"});
    }
    return notes;
  },[latest,allCloses.join(","),allData,macd,bollinger,vwapSeries,ema20All.at(-1),ema50All.at(-1),ema200All.at(-1)]);
  const kd=useMemo(()=>{
    let prevK=50,prevD=50;
    return data.map((item,i)=>{
      const slice=data.slice(Math.max(0,i-8),i+1);
      const hh=Math.max(...slice.map(x=>x.high)),ll=Math.min(...slice.map(x=>x.low));
      const rsv=hh===ll?50:(item.close-ll)/(hh-ll)*100;
      prevK=(2*prevK+rsv)/3;prevD=(2*prevD+prevK)/3;
      return {k:prevK,d:prevD};
    });
  },[data]);
  const analysisLevels=useMemo(()=>{
    if(data.length<12||!latest)return null;
    const recent=data.slice(-60);
    const offset=data.length-recent.length;
    const highs:number[]=[];
    const lows:number[]=[];
    for(let i=3;i<recent.length-3;i++){
      const h=recent[i].high,l=recent[i].low;
      const leftHigh=Math.max(...recent.slice(i-3,i).map(x=>x.high));
      const rightHigh=Math.max(...recent.slice(i+1,i+4).map(x=>x.high));
      const leftLow=Math.min(...recent.slice(i-3,i).map(x=>x.low));
      const rightLow=Math.min(...recent.slice(i+1,i+4).map(x=>x.low));
      if(h>=leftHigh&&h>rightHigh)highs.push(i+offset);
      if(l<=leftLow&&l<rightLow)lows.push(i+offset);
    }
    const findZone=(indices:number[],field:"high"|"low",side:"above"|"below")=>{
      const points=indices.map(index=>({index,price:data[index][field]}))
        .filter(p=>side==="above"?p.price>latest.close:p.price<latest.close);
      const clusters:{points:{index:number;price:number}[]}[]=[];
      points.sort((a,b)=>a.price-b.price).forEach(point=>{
        let cluster=clusters.find(g=>Math.abs(g.points.reduce((sum,p)=>sum+p.price,0)/g.points.length-point.price)/point.price<=0.007);
        if(!cluster){cluster={points:[]};clusters.push(cluster);}
        cluster.points.push(point);
      });
      const qualified=clusters.filter(g=>g.points.length>=2).map(g=>({
        price:g.points.reduce((sum,p)=>sum+p.price,0)/g.points.length,
        touches:g.points.length,
        lastTouch:Math.max(...g.points.map(p=>p.index))
      }));
      qualified.sort((a,b)=>side==="above"?a.price-b.price:b.price-a.price);
      return qualified[0]??null;
    };
    const resistance=findZone(highs,"high","above");
    const support=findZone(lows,"low","below");
    let trend:{first:number;second:number;p1:number;p2:number;end:number}|null=null;
    for(let j=highs.length-1;j>=1&&!trend;j--){
      const second=highs[j],p2=data[second].high;
      for(let k=j-1;k>=0;k--){
        const first=highs[k],p1=data[first].high;
        if(second-first<5||p2>=p1*0.98)continue;
        const slope=(p2-p1)/(second-first);
        const validBetween=data.slice(first+1,second).every((candle,index)=>candle.high<=p1+slope*(index+1)+Math.max(p1*0.012,0.01));
        if(!validBetween)continue;
        const end=p2+slope*(data.length-1-second);
        if(end<=0)continue;
        trend={first,second,p1,p2,end};
        break;
      }
    }
    const peak=recent.reduce((best,x)=>Math.max(best,x.high),-Infinity);
    const trough=recent.reduce((best,x)=>Math.min(best,x.low),Infinity);
    return {
      peak,trough,
      resistance:resistance?.price??null,
      support:support?.price??null,
      resistanceTouches:resistance?.touches??0,
      supportTouches:support?.touches??0,
      downtrend:!!trend,
      trendStart:trend?.first??0,
      trendSecond:trend?.second??0,
      trendPrice:trend?.p1??0,
      trendSecondPrice:trend?.p2??0,
      trendEndPrice:trend?.end??0,
      lastIndex:data.length-1
    };
  },[data,latest]);

  async function runAiAnalysis(){
    setAiLoading(true);setAiError("");setAiReport(null);
    try{
      const response=await fetch("/api/ai-analysis",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        symbol:current.id,label:current.label,period,latest:latest??null,
        candles:allData.slice(-120),indicators:{ma5:ma5[ma5.length-1],ma20:ma20[ma20.length-1],ma60:ma60[ma60.length-1],macd:macd[macd.length-1],rsi:rsiValues[rsiValues.length-1],kd:kd[kd.length-1],support:analysisLevels?.support,resistance:analysisLevels?.resistance},
        horizon:aiHorizon
      })});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"AI 分析服務暫時無法使用。");
      setAiReport(payload);
    }catch(e){setAiError(e instanceof Error?e.message:"AI 分析連線失敗。");}
    finally{setAiLoading(false);}
  }

  const width=760,height=470,left=18,right=82,top=24,bottom=38,plotW=width-left-right,plotH=height-top-bottom;
  const min=data.length?Math.min(...data.map(x=>x.low)):0,max=data.length?Math.max(...data.map(x=>x.high)):1,range=max-min||1;
  const y=(v:number)=>top+(max-v)/range*plotH;
  const step=plotW/Math.max(data.length,1),bodyW=Math.max(2,Math.min(8,step*.62));

  const change=latest&&allData.length>1?latest.close-allData[allData.length-2].close:0;
  const changePct=latest&&allData.length>1?change/allData[allData.length-2].close*100:0;
  const path=(values:(number|null)[])=>values.map((v,i)=>v===null?"":`${i===0||values[i-1]===null?"M":"L"} ${left+i*step+step/2} ${y(v)}`).filter(Boolean).join(" ");

  return <div className="analysis-page">
    <header className="analysis-hero"><div className="analysis-hero-top"><span className="analysis-eyebrow">MARKET INTELLIGENCE</span><span className="analysis-live"><i/>台股行情</span></div><div className="analysis-hero-copy"><div><p className="analysis-kicker">TAIWAN MARKET · TECHNICAL VIEW</p><h1>台股技術分析</h1><p className="analysis-subtitle">可放大近期走勢，左右拖曳查看過去交易日。</p></div><div className="analysis-hero-mark"><span>TA</span><b>↗</b></div></div><div className="analysis-hero-foot"><span>TECHNICAL DASHBOARD</span><span>FINMIND DATA</span></div></header>

    <section className="analysis-section analysis-instruments"><div className="analysis-section-head"><div><span className="analysis-index">01 / WATCHLIST</span><h2>分析標的</h2></div><span className="analysis-section-note">選擇觀察市場</span></div><div className="analysis-asset-grid">{instruments.map(item=><button type="button" key={item.id} className={symbol===item.id?"analysis-asset active":"analysis-asset"} onClick={()=>setSymbol(item.id)} aria-pressed={symbol===item.id}><span className="analysis-asset-mark">{item.mark}</span><span className="analysis-asset-copy"><strong>{item.label}</strong><small>{item.code}</small><em>{item.description}</em></span><span className="analysis-asset-arrow">↗</span></button>)}</div></section>

    <section className="analysis-section analysis-chart-section"><div className="analysis-chart-heading"><div className="analysis-chart-identity"><span className="analysis-index">02 / PRICE ACTION</span><h2>{current.label}<small>{current.code}</small></h2><p>{lastUpdated? `最後交易日 ${lastUpdated}`:"台股歷史行情"}</p></div><div className="analysis-period-control">{periods.map(([v,label])=><button type="button" key={v} className={period===v?"active":""} onClick={()=>setPeriod(v)} aria-pressed={period===v}>{label}</button>)}</div></div>
      <div className="analysis-quote-strip">{latest?<><div><span>最新收盤</span><strong>{fmt(latest.close)}</strong></div><div><span>漲跌</span><strong className={change>=0?"positive":"negative"}>{change>=0?"+":""}{fmt(change)} ({changePct.toFixed(2)}%)</strong></div><div><span>最高 / 最低</span><strong>{fmt(latest.high)} / {fmt(latest.low)}</strong></div></>:<div><span>行情狀態</span><strong>{loading?"正在載入…":"尚無資料"}</strong></div>}</div>
      <div className="analysis-chart-shell">
      <div className="analysis-chart-controls">
        <div className="analysis-range-buttons">{[20,40,60,120].map(n=><button type="button" key={n} className={visibleCount===n?"active":""} onClick={()=>{setVisibleCount(n);setViewEnd(null);}}>{n} 根</button>)}</div>
        <div className="analysis-pan-buttons"><button type="button" aria-label="往較早日期" onClick={()=>panBy(-Math.max(5,Math.floor(visibleCount/2)))}>‹ 較早</button><button type="button" aria-label="回到最新日期" onClick={()=>setViewEnd(null)}>最新</button><button type="button" aria-label="往較新日期" onClick={()=>panBy(Math.max(5,Math.floor(visibleCount/2)))}>較新 ›</button></div>
      </div>
      <div className="analysis-chart-toolbar"><span><i/>K 線走勢</span><span>{data.length?`${data[0].date} — ${data[data.length-1].date}`:"尚無圖表日期"}</span><span>MA5 · MA20 · MA60</span></div>
      {loading?<div className="analysis-chart-state"><span className="analysis-spinner"/><strong>正在載入行情資料</strong><small>首次讀取約需數秒，之後切換週期會直接更新。</small></div>:error?<div className="analysis-chart-state"><strong>暫時無法取得行情</strong><small>{error}</small><button onClick={()=>setReloadKey(v=>v+1)}>重新載入</button></div>:<div className="analysis-svg-wrap" ref={chartWrapRef}><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${current.label} ${period==="D"?"日":period==="W"?"週":"月"}K 線圖，可左右拖曳`} onPointerDown={handleChartPointerDown} onPointerMove={handleChartPointerMove} onPointerUp={handleChartPointerUp} onPointerCancel={handleChartPointerUp}><defs><clipPath id="kplot"><rect x={left} y={top} width={plotW} height={plotH}/></clipPath></defs><rect x="0" y="0" width={width} height={height} fill="#080D12"/><rect x={left} y={top} width={plotW} height={plotH} fill="#080D12"/>{Array.from({length:5},(_,i)=>{const v=max-range*i/4;return <g key={i}><line x1={left} x2={width-right} y1={y(v)} y2={y(v)} stroke="#26333A" strokeDasharray="4 5"/><text x={width-right+8} y={y(v)+5} textAnchor="start" fontSize="15" fontWeight="700" fill="#D0D9DC">{fmt(v)}</text></g>})}{analysisLevels&&<g opacity=".9">
        {[{v:analysisLevels.resistance,label:"壓力",color:"#E56F68"},{v:analysisLevels.support,label:"支撐",color:"#24C5A6"}].filter(level=>level.v!==null).map(level=><g key={level.label}><line x1={left} x2={width-right} y1={y(level.v as number)} y2={y(level.v as number)} stroke={level.color} strokeDasharray="9 6" strokeWidth="2.8"/><rect x={width-right+4} y={Math.max(top+3,Math.min(top+plotH-25,y(level.v as number)-13))} width="72" height="24" rx="5" fill={level.color}/><text x={width-right+10} y={Math.max(top+19,Math.min(top+plotH-9,y(level.v as number)+4))} fontSize="13" fontWeight="900" fill="#081014">{level.label} {fmt(level.v as number)}</text></g>)}
        {analysisLevels.downtrend&&<g><line x1={left+analysisLevels.trendStart*step+step/2} y1={y(analysisLevels.trendPrice)} x2={left+analysisLevels.trendSecond*step+step/2} y2={y(analysisLevels.trendSecondPrice)} stroke="#FFD166" strokeWidth="4.6"/><line x1={left+analysisLevels.trendSecond*step+step/2} y1={y(analysisLevels.trendSecondPrice)} x2={left+analysisLevels.lastIndex*step+step/2} y2={y(analysisLevels.trendEndPrice)} stroke="#FFD166" strokeWidth="4" strokeDasharray="10 7"/><circle cx={left+analysisLevels.trendStart*step+step/2} cy={y(analysisLevels.trendPrice)} r="5" fill="#080D12" stroke="#FFD166" strokeWidth="2.5"/><circle cx={left+analysisLevels.trendSecond*step+step/2} cy={y(analysisLevels.trendSecondPrice)} r="5" fill="#fff" stroke="#D5A13B" strokeWidth="2.5"/><text x={Math.min(width-145,left+analysisLevels.trendSecond*step+step/2+10)} y={Math.max(top+20,y(analysisLevels.trendSecondPrice)-12)} fontSize="15" fontWeight="900" fill="#FFD166" stroke="#080D12" strokeWidth="5" paintOrder="stroke">下降趨勢線</text></g>}
      </g>}
      <g clipPath="url(#kplot)">{data.map((c,i)=>{const x=left+i*step+step/2;const up=c.close>=c.open;const color=up?"#D65D58":"#23966F";const h=Math.max(1,Math.abs(y(c.open)-y(c.close)));return <g key={c.date}><line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth="1.8"/><rect x={x-bodyW/2} y={Math.min(y(c.open),y(c.close))} width={bodyW} height={h} fill={color} rx=".6"/></g>})}<path d={path(ma5)} fill="none" stroke="#F4C04E" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/><path d={path(ma20)} fill="none" stroke="#42C7E8" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/><path d={path(ma60)} fill="none" stroke="#B18AFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/></g>{[0,Math.floor((data.length-1)/2),data.length-1].filter((v,i,a)=>v>=0&&a.indexOf(v)===i).map(i=><text key={i} x={i===data.length-1?width-right:left+i*step+step/2} y={height-7} textAnchor={i===data.length-1?"end":"middle"} fontSize="15" fontWeight="800" fill={i===data.length-1?"#F5F2A8":"#C8D2D6"}>{data[i]?.date.slice(5)}</text>)}{data.length>0&&data[data.length-1]?.date===latest?.date&&<g><line x1={left} x2={width-right} y1={y(latest.close)} y2={y(latest.close)} stroke="#F5F2A8" strokeWidth="2.5" strokeDasharray="7 5" opacity=".95"/><circle cx={left+(data.length-1)*step+step/2} cy={y(latest.close)} r="6" fill="#F5F2A8" stroke="#080D12" strokeWidth="2"/></g>}</svg></div>}
      </div>
      <div className="analysis-legend"><span><i className="ma5"/>MA5</span><span><i className="ma20"/>MA20</span><span><i className="ma60"/>MA60</span><span className="legend-note">紅漲綠跌（台股慣例）</span></div>
      <div className="analysis-level-summary">{analysisLevels&&latest&&<><div><span>趨勢判讀</span><strong>{analysisLevels.downtrend?"下降趨勢":"區間／待確認"}</strong></div><div><span>上方壓力參考</span><strong>{analysisLevels.resistance===null?"尚未確認":fmt(analysisLevels.resistance)}</strong></div><div><span>近端支撐參考</span><strong>{analysisLevels.support===null?"尚未確認":fmt(analysisLevels.support)}</strong></div><div><span>波段高／低</span><strong>{fmt(analysisLevels.peak)} / {fmt(analysisLevels.trough)}</strong></div></>}</div>
      <div className="analysis-subcharts"><div className="analysis-subchart"><div><strong>MACD</strong><small>12 / 26 / 9</small></div>{loading||!data.length?<p>等待行情資料</p>:<svg viewBox="0 0 360 100" role="img" aria-label="MACD 指標">{macd.slice(-60).map((p,i)=>{const x=5+i*350/60;const scale=35/Math.max(0.01,...macd.slice(-60).map(z=>Math.abs(z.histogram)));return <rect key={i} x={x} y={50-Math.max(-40,Math.min(40,p.histogram*scale))} width="3" height={Math.max(1,Math.abs(p.histogram*scale))} fill={p.histogram>=0?"#D65D58":"#23966F"}/>})}<line x1="0" x2="360" y1="50" y2="50" stroke="#CBD6CE"/></svg>}</div><div className="analysis-subchart"><div><strong>KD (9,3,3)</strong><small>隨機指標</small></div><div className="analysis-kd-values"><strong>K {kd[kd.length-1]?fmt(kd[kd.length-1].k):"—"}</strong><strong>D {kd[kd.length-1]?fmt(kd[kd.length-1].d):"—"}</strong></div></div><div className="analysis-subchart"><div><strong>RSI (14)</strong><small>相對強弱</small></div><strong className="rsi-value">{rsiValues[rsiValues.length-1]===null||!rsiValues.length?"—":fmt(rsiValues[rsiValues.length-1]!)}</strong></div></div>
      <p className="analysis-chart-caption">資料來源：FinMind 歷史行情。圖中趨勢線、支撐／壓力及費波那契回撤為程式依近期波段自動估算，並非人工畫線或保證價位；週 K、月 K 由日 K 聚合計算，非即時行情。</p>
    </section>
    <section className="analysis-section analysis-indicators-section"><div className="analysis-section-head"><div><span className="analysis-index">03 / INDICATORS</span><h2>技術指標</h2></div><span className="analysis-section-note">依圖表行情計算</span></div><div className="analysis-indicator-grid"><article className="analysis-indicator"><span className="analysis-indicator-code">RSI</span><div><strong>相對強弱（14）</strong><p>觀察 70／30 區間、強弱變化及可能背離；不單獨當作買賣訊號。</p></div></article><article className="analysis-indicator"><span className="analysis-indicator-code">EMA</span><div><strong>指數移動平均線</strong><p>新增 EMA20／50／200，觀察短中長期趨勢排列及回檔支撐。</p></div></article><article className="analysis-indicator"><span className="analysis-indicator-code">MACD</span><div><strong>趨勢動能（12／26／9）</strong><p>標註黃金交叉、死亡交叉及動能變化。</p></div></article><article className="analysis-indicator"><span className="analysis-indicator-code">VWAP</span><div><strong>成交量加權均價</strong><p>以近 20 根 K 線計算區間 VWAP；非盤中即時 VWAP。</p></div></article><article className="analysis-indicator"><span className="analysis-indicator-code">BB</span><div><strong>布林通道（20，2）</strong><p>觀察通道上中下軌、帶寬及價格相對位置。</p></div></article></div><div className="indicator-annotation-list"><h3>指標自動註解</h3><p>依最新資料計算，訊號需搭配價格結構判讀。</p>{indicatorNotes.map(note=><article className={`indicator-annotation ${note.tone}`} key={note.name}><div><strong>{note.name}</strong><span>{note.state}</span></div><p>{note.detail}</p></article>)}</div></section>

    <section className="analysis-section ai-analysis-section">
      <div className="analysis-section-head"><div><span className="analysis-index">04 / AI RESEARCH</span><h2>AI 智慧分析</h2></div><span className="analysis-section-note">OPENAI · 多面向投資研究</span></div>
      <div className="ai-analysis-intro"><span className="ai-orb">✦</span><div><strong>由 OpenAI 整合市場脈絡</strong><p>整合技術指標、量價結構、法人籌碼、公司基本面、國際總經與產業消息；資料不足時會明確標示，不會編造結論。</p></div></div>
      <div className="ai-horizon-control"><span>分析週期</span>{["短線","短中線","中長線"].map(x=><button type="button" key={x} className={aiHorizon===x?"active":""} onClick={()=>setAiHorizon(x)}>{x}</button>)}</div>
      <div className="ai-topic-grid">
        {["技術趨勢","量價結構","法人籌碼","公司基本面","國際總經","產業消息"].map((x,i)=><div className="ai-topic" key={x}><b>{["01","02","03","04","05","06"][i]}</b><span>{x}</span></div>)}
      </div>
      <div className="ai-provider-line"><span className="ai-provider-mark">✦</span><span>分析引擎</span><strong>OpenAI</strong><em>尚未連線</em></div>
      <div className="ai-report-action"><button type="button" className="ai-run-button" disabled title="完成 OpenAI API 與安全後端設定後啟用">OpenAI 尚未連線</button><small>目前尚未設定 API Key 與安全後端，因此暫時無法產生分析報告。</small></div>
      {aiError&&<div className="ai-setup-notice"><strong>尚未啟用 AI 分析服務</strong><p>{aiError}</p><span>待設定 OpenAI API Key 與安全後端後，即可產生正式分析。</span></div>}
      {aiReport&&<div className="ai-report"><div className="ai-report-verdict"><small>AI 綜合觀點</small><strong>{aiReport.outlook||"分析完成"}</strong><span>{aiReport.asOf||"資料日期未提供"}</span></div>{(aiReport.sections||[]).map((s:any)=><article key={s.title}><strong>{s.title}</strong><p>{s.content}</p></article>)}{aiReport.scenarios&&<article><strong>多空情境與風險</strong><p>{aiReport.scenarios}</p></article>}{aiReport.sources&&<article><strong>資料來源</strong><p>{aiReport.sources.map((s:any)=>s.title||s.url).join(" · ")}</p></article>}</div>}
      <p className="analysis-chart-caption">AI 分析為研究輔助，不保證預測正確；資料不足或來源無法驗證時會明確標示。不是個人化投資保證。</p>
    </section>

    <footer className="analysis-disclaimer"><span>DATA NOTICE</span><p>本頁使用 FinMind 歷史行情資料，並非盤中即時報價。技術指標由圖表資料計算，僅供研究參考，不構成投資建議。</p></footer>
  </div>;
}
