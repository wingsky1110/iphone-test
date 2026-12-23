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


type IndicatorChartProps = { kind:"rsi"|"ema"|"macd"|"vwap"|"bb"; dates:string[]; close:number[]; rsiValues:(number|null)[]; ema20:number[]; ema50:number[]; ema200:number[]; macd:IndicatorPoint[]; vwap:(number|null)[]; bands:({upper:number;mid:number;lower:number}|null)[] };
function ProfessionalIndicatorChart({kind,dates,close,rsiValues,ema20,ema50,ema200,macd,vwap,bands}:IndicatorChartProps){
  const W=520,H=196,L=54,R=478,T=18,B=154,plotW=R-L,plotH=B-T;
  const n=Math.max(dates.length,1), x=(i:number)=>L+i*plotW/Math.max(n-1,1);
  const series=kind==="rsi"?rsiValues:kind==="ema"?[...close,...ema20,...ema50,...ema200]:kind==="macd"?macd.flatMap(p=>[p.value,p.signal]):kind==="vwap"?[...close,...vwap.filter((v):v is number=>v!==null)]:[...close,...bands.flatMap(v=>v?[v.upper,v.mid,v.lower]:[])];
  const clean=series.filter((v):v is number=>v!==null&&Number.isFinite(v));
  const min=kind==="rsi"?0:kind==="macd"?Math.min(0,...clean):Math.min(...clean);
  const max=kind==="rsi"?100:kind==="macd"?Math.max(0,...clean):Math.max(...clean);
  const pad=kind==="rsi"?0:(max-min||1)*.12,lo=min-pad,hi=max+pad,span=hi-lo||1;
  const y=(v:number)=>T+(hi-v)/span*plotH;
  const path=(arr:(number|null)[])=>arr.map((v,i)=>v===null||!Number.isFinite(v)?"":`${i===0||arr.slice(0,i).every(q=>q===null)?"M":"L"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).filter(Boolean).join(" ");
  const fmtAxis=(v:number)=>kind==="rsi"?String(Math.round(v)):kind==="macd"?v.toFixed(2):v.toFixed(1);
  const ticks=kind==="rsi"?[0,30,50,70,100]:kind==="macd"?[hi,(hi+lo)/2,0,(hi+lo)/2/1,lo].filter((v,i,a)=>a.findIndex(q=>Math.abs(q-v)<1e-8)===i):[0,1,2,3].map(i=>hi-(hi-lo)*i/3);
  const dateAt=(i:number)=>dates[i]?.slice(5).replace("-","/")??"";
  const last=(arr:(number|null)[])=>[...arr].reverse().find(v=>v!==null&&Number.isFinite(v))??null;
  const colors={price:"#DCE7EF",rsi:"#58B8E8",ema20:"#F3B64B",ema50:"#42C6B4",ema200:"#B58BEA",dif:"#57B8E8",dea:"#F2B65B",vwap:"#E9C45B",band:"#A98AE8",mid:"#5CB9D5"};
  const line=(arr:(number|null)[],color:string,width=2.4,dash?:string)=><path d={path(arr)} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}/>;
  const closePath=path(close);
  return <div className="pro-indicator-plot"><div className="pro-indicator-meta"><span>{dates[0]?.slice(0,10)??"—"} — {dates.at(-1)?.slice(0,10)??"—"}</span><b>{kind==="rsi"?"區間 0–100":kind==="macd"?"零軸基準":"依目前畫面自動縮放"}</b></div><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${kind} 技術指標專業走勢圖`}>
    {ticks.map((v,i)=><g key={i}><line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#29404E" strokeWidth="1"/><text x={L-9} y={y(v)+4} textAnchor="end" fill="#91A7B6" fontSize="10">{fmtAxis(v)}</text></g>)}
    {[0,.25,.5,.75,1].map((v,i)=><line key={i} x1={L+plotW*v} x2={L+plotW*v} y1={T} y2={B} stroke="#203541" strokeWidth="1"/>)}
    {kind==="rsi"&&<><rect x={L} y={y(70)} width={plotW} height={y(30)-y(70)} fill="#DDA45B" opacity=".08"/>{[30,70].map(v=><line key={v} x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#D6A35E" strokeDasharray="5 5"/>)}</>}
    {kind==="macd"&&<>{macd.map((p,i)=>{const yy=y(0),end=y(p.histogram??0);return <rect key={i} x={x(i)-Math.max(1,plotW/n*.28)} y={Math.min(yy,end)} width={Math.max(2,plotW/n*.56)} height={Math.max(1,Math.abs(end-yy))} fill={(p.histogram??0)>=0?"#38B69B":"#D87575"} opacity=".78"/>})}<line x1={L} x2={R} y1={y(0)} y2={y(0)} stroke="#D4E0E8" strokeWidth="1.2" strokeDasharray="4 4"/>{line(macd.map(p=>p.value),colors.dif,2.5)}{line(macd.map(p=>p.signal),colors.dea,2.5)}</>}
    {kind==="ema"&&<>{line(close,colors.price,1.7,"4 4")}{line(ema20,colors.ema20,2.6)}{line(ema50,colors.ema50,2.6)}{line(ema200,colors.ema200,2.6)}</>}
    {kind==="vwap"&&<>{line(close,colors.price,2.5)}{line(vwap,colors.vwap,2.6)}</>}
    {kind==="bb"&&<>{(()=>{const upper=path(bands.map(v=>v?.upper??null)),lower=[...bands].reverse().map(v=>v?.lower??null);const lowerPath=path(lower);return <path d={upper+" "+lowerPath.replace(/^M/,"L")+" Z"} fill={colors.band} opacity=".13"/>})()}{line(bands.map(v=>v?.upper??null),colors.band,2)}{line(bands.map(v=>v?.mid??null),colors.mid,2.2)}{line(bands.map(v=>v?.lower??null),colors.band,2)}{line(close,colors.price,1.8)}</>}
    {kind==="rsi"&&line(rsiValues,colors.rsi,2.7)}
    {kind!=="macd"&&<>{(()=>{const arr=kind==="rsi"?rsiValues:kind==="ema"?ema20:kind==="vwap"?close:close;const v=last(arr);return v===null?null:<><line x1={x(n-1)} x2={R} y1={y(v)} y2={y(v)} stroke="#DDE8EF" strokeDasharray="3 4" opacity=".45"/><circle cx={x(n-1)} cy={y(v)} r="4" fill="#F5FAFC" stroke="#14232D" strokeWidth="2"/></>})()}</>}
    {[0,Math.floor((n-1)/2),n-1].map(i=><text key={i} x={x(i)} y="178" textAnchor={i===0?"start":i===n-1?"end":"middle"} fill="#8FA4B3" fontSize="10">{dateAt(i)}</text>)}
  </svg></div>;
}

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
  const fiveFactorAssessment=useMemo(()=>{
    if(!latest)return null;
    let score=0;const factors:{name:string;signal:string;reason:string;score:number}[]=[];
    const lastRsi=rsi(allCloses).at(-1);
    const e20=ema20All.at(-1),e50=ema50All.at(-1),e200=ema200All.at(-1);
    const m=macd.at(-1),prev=macd.at(-2),bb=bollinger.at(-1),vw=vwapSeries.at(-1);
    const addFactor=(name:string,signal:string,reason:string,value:number)=>{score+=value;factors.push({name,signal,reason,score:value});};
    if(e20&&e50&&e200){
      if(latest.close>e20&&e20>e50&&e50>e200)addFactor("EMA 趨勢","偏多","價格站上 EMA20，且 EMA20／50／200 多頭排列。",2);
      else if(latest.close<e20&&e20<e50&&e50<e200)addFactor("EMA 趨勢","偏空","價格低於 EMA20，且 EMA20／50／200 空頭排列。",-2);
      else addFactor("EMA 趨勢","中性","均線尚未形成完整多頭或空頭排列。",0);
    }
    if(lastRsi!==null&&lastRsi!==undefined){
      if(lastRsi>=70)addFactor("RSI 14","偏熱",`RSI ${lastRsi.toFixed(1)}，進入偏熱區；不直接視為賣出訊號。`,-1);
      else if(lastRsi<=30)addFactor("RSI 14","偏弱",`RSI ${lastRsi.toFixed(1)}，進入超賣區；需等止跌確認。`,0);
      else if(lastRsi>=55)addFactor("RSI 14","動能偏強",`RSI ${lastRsi.toFixed(1)}，多方動能略占優勢。`,1);
      else if(lastRsi<=45)addFactor("RSI 14","動能偏弱",`RSI ${lastRsi.toFixed(1)}，空方動能略占優勢。`,-1);
      else addFactor("RSI 14","中性",`RSI ${lastRsi.toFixed(1)}，位於中性區。`,0);
    }
    if(m&&prev){
      if(prev.value<=prev.signal&&m.value>m.signal)addFactor("MACD","黃金交叉","MACD 線上穿訊號線，動能可能轉強。",2);
      else if(prev.value>=prev.signal&&m.value<m.signal)addFactor("MACD","死亡交叉","MACD 線下穿訊號線，動能可能轉弱。",-2);
      else if(m.value>m.signal)addFactor("MACD","偏多","MACD 線位於訊號線上方。",1);
      else addFactor("MACD","偏空","MACD 線位於訊號線下方。",-1);
    }
    if(vw!==null&&vw!==undefined)addFactor("區間 VWAP",latest.close>vw?"偏多":"偏空",`收盤價 ${latest.close>vw?"高於":"低於"}近 20 根區間 VWAP（${vw.toFixed(2)}）。`,latest.close>vw?1:-1);
    if(bb){
      if(latest.close>bb.upper)addFactor("布林通道","突破上軌","價格高於上軌，可能強勢也可能短線過熱，避免追價。",0);
      else if(latest.close<bb.lower)addFactor("布林通道","跌破下軌","價格低於下軌，可能弱勢延續，不直接視為抄底訊號。",-1);
      else if(latest.close>bb.mid)addFactor("布林通道","中軌上方","價格位於中軌上方，結構略偏強。",1);
      else addFactor("布林通道","中軌下方","價格位於中軌下方，結構略偏弱。",-1);
    }
    const label=score>=4?"偏多｜等待合適買點":score<=-4?"偏空｜宜保守或評估減碼":"觀望｜訊號尚未一致";
    const tone=score>=4?"positive":score<=-4?"warning":"neutral";
    const advice=score>=4?"五項指標整體偏多，但不代表立即追價。優先等待回測 EMA／VWAP 守穩，或帶量突破近期壓力，再評估分批布局。":
      score<=-4?"多項指標偏弱，先避免攤平或追價。若持有部位，檢查原先停損／風險界線；等待價格重新站回關鍵均線、MACD 改善後再評估。":
      "目前多空訊號未形成一致共識，較適合等待。觀察 EMA 排列是否明確、MACD 是否確認交叉，以及價格能否站穩 VWAP／布林中軌，再決定方向。";
    return {score,label,tone,advice,factors,asOf:latest.date};
  },[latest,allCloses.join(","),ema20All,ema50All,ema200All,macd,bollinger,vwapSeries]);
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

  const width=920,height=430,left=22,right=88,top=22,bottom=34,plotW=width-left-right,plotH=height-top-bottom;
  const min=data.length?Math.min(...data.map(x=>x.low)):0,max=data.length?Math.max(...data.map(x=>x.high)):1,range=max-min||1;
  const y=(v:number)=>top+(max-v)/range*plotH;
  const step=plotW/Math.max(data.length,1),bodyW=Math.max(3,Math.min(13,step*.58));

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
      {loading?<div className="analysis-chart-state"><span className="analysis-spinner"/><strong>正在載入行情資料</strong><small>首次讀取約需數秒，之後切換週期會直接更新。</small></div>:error?<div className="analysis-chart-state"><strong>暫時無法取得行情</strong><small>{error}</small><button onClick={()=>setReloadKey(v=>v+1)}>重新載入</button></div>:<div className="analysis-svg-wrap" ref={chartWrapRef}><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${current.label} ${period==="D"?"日":period==="W"?"週":"月"}K 線圖，可左右拖曳`} onPointerDown={handleChartPointerDown} onPointerMove={handleChartPointerMove} onPointerUp={handleChartPointerUp} onPointerCancel={handleChartPointerUp}><defs><clipPath id="kplot"><rect x={left} y={top} width={plotW} height={plotH}/></clipPath><linearGradient id="kplot-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#101E29"/><stop offset="100%" stopColor="#0B151E"/></linearGradient></defs><rect x="0" y="0" width={width} height={height} fill="#0B151E"/><rect x={left} y={top} width={plotW} height={plotH} fill="url(#kplot-bg)" stroke="#263B49" strokeWidth="1"/>{Array.from({length:5},(_,i)=>{const v=max-range*i/4;return <g key={i}><line x1={left} x2={width-right} y1={y(v)} y2={y(v)} stroke="#29404E" strokeWidth="1"/><rect x={width-right+3} y={y(v)-11} width="82" height="22" rx="5" fill="#1A2B37"/><text x={width-right+44} y={y(v)+4} textAnchor="middle" fontSize="13" fontWeight="600" fill="#B8C9D4">{fmt(v)}</text></g>})}{[0,.2,.4,.6,.8,1].map((v,i)=><line key={"vg"+i} x1={left+plotW*v} x2={left+plotW*v} y1={top} y2={top+plotH} stroke="#203541" strokeWidth="1" opacity=".72"/>) }{analysisLevels&&<g opacity=".9">
        {[{v:analysisLevels.resistance,label:"壓力",color:"#E56F68"},{v:analysisLevels.support,label:"支撐",color:"#24C5A6"}].filter(level=>level.v!==null).map(level=><g key={level.label}><line x1={left} x2={width-right} y1={y(level.v as number)} y2={y(level.v as number)} stroke={level.color} strokeDasharray="9 6" strokeWidth="2.8"/><rect x={width-right+4} y={Math.max(top+3,Math.min(top+plotH-25,y(level.v as number)-13))} width="72" height="24" rx="5" fill={level.color}/><text x={width-right+10} y={Math.max(top+19,Math.min(top+plotH-9,y(level.v as number)+4))} fontSize="13" fontWeight="900" fill="#081014">{level.label} {fmt(level.v as number)}</text></g>)}
        {analysisLevels.downtrend&&<g><line x1={left+analysisLevels.trendStart*step+step/2} y1={y(analysisLevels.trendPrice)} x2={left+analysisLevels.trendSecond*step+step/2} y2={y(analysisLevels.trendSecondPrice)} stroke="#FFD166" strokeWidth="4.6"/><line x1={left+analysisLevels.trendSecond*step+step/2} y1={y(analysisLevels.trendSecondPrice)} x2={left+analysisLevels.lastIndex*step+step/2} y2={y(analysisLevels.trendEndPrice)} stroke="#FFD166" strokeWidth="4" strokeDasharray="10 7"/><circle cx={left+analysisLevels.trendStart*step+step/2} cy={y(analysisLevels.trendPrice)} r="5" fill="#080D12" stroke="#FFD166" strokeWidth="2.5"/><circle cx={left+analysisLevels.trendSecond*step+step/2} cy={y(analysisLevels.trendSecondPrice)} r="5" fill="#fff" stroke="#D5A13B" strokeWidth="2.5"/><text x={Math.min(width-145,left+analysisLevels.trendSecond*step+step/2+10)} y={Math.max(top+20,y(analysisLevels.trendSecondPrice)-12)} fontSize="15" fontWeight="900" fill="#FFD166" stroke="#080D12" strokeWidth="5" paintOrder="stroke">下降趨勢線</text></g>}
      </g>}
      <g clipPath="url(#kplot)">{data.map((c,i)=>{const x=left+i*step+step/2;const up=c.close>=c.open;const color=up?"#D65D58":"#23966F";const h=Math.max(1,Math.abs(y(c.open)-y(c.close)));return <g key={c.date}><line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth="1.35"/><rect x={x-bodyW/2} y={Math.min(y(c.open),y(c.close))} width={bodyW} height={h} fill={color} rx="1"/></g>})}<path d={path(ma5)} fill="none" stroke="#F3BE55" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"/><path d={path(ma20)} fill="none" stroke="#58B9D5" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"/><path d={path(ma60)} fill="none" stroke="#B18BE6" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"/></g>{[0,Math.floor((data.length-1)/2),data.length-1].filter((v,i,a)=>v>=0&&a.indexOf(v)===i).map(i=><text key={i} x={i===data.length-1?width-right:left+i*step+step/2} y={height-7} textAnchor={i===data.length-1?"end":"middle"} fontSize="12" fontWeight="600" fill={i===data.length-1?"#DCE7EF":"#8FA4B3"}>{data[i]?.date.slice(5)}</text>)}{data.length>0&&data[data.length-1]?.date===latest?.date&&<g><line x1={left} x2={width-right} y1={y(latest.close)} y2={y(latest.close)} stroke="#DDE8EF" strokeWidth="1.2" strokeDasharray="4 5" opacity=".62"/><circle cx={left+(data.length-1)*step+step/2} cy={y(latest.close)} r="4.5" fill="#F5F2A8" stroke="#0B151E" strokeWidth="2"/></g>}</svg></div>}
      </div>
      <div className="analysis-legend"><span><i className="ma5"/>MA5</span><span><i className="ma20"/>MA20</span><span><i className="ma60"/>MA60</span><span className="legend-note">紅漲綠跌（台股慣例）</span></div>
      <div className="analysis-level-summary">{analysisLevels&&latest&&<><div><span>趨勢判讀</span><strong>{analysisLevels.downtrend?"下降趨勢":"區間／待確認"}</strong></div><div><span>上方壓力參考</span><strong>{analysisLevels.resistance===null?"尚未確認":fmt(analysisLevels.resistance)}</strong></div><div><span>近端支撐參考</span><strong>{analysisLevels.support===null?"尚未確認":fmt(analysisLevels.support)}</strong></div><div><span>波段高／低</span><strong>{fmt(analysisLevels.peak)} / {fmt(analysisLevels.trough)}</strong></div><div className="analysis-metric-kd"><div className="analysis-metric-heading"><strong>KD (9,3,3)</strong><small>隨機指標</small></div><div className="analysis-kd-values"><strong>K {kd[kd.length-1]?fmt(kd[kd.length-1].k):"—"}</strong><strong>D {kd[kd.length-1]?fmt(kd[kd.length-1].d):"—"}</strong></div></div><div className="analysis-metric-rsi"><div className="analysis-metric-heading"><strong>RSI (14)</strong><small>相對強弱</small></div><strong className="rsi-value">{rsiValues[rsiValues.length-1]===null||!rsiValues.length?"—":fmt(rsiValues[rsiValues.length-1]!)}</strong></div></>}</div>
      <p className="analysis-chart-caption">資料來源：FinMind 歷史行情。圖中趨勢線、支撐／壓力及費波那契回撤為程式依近期波段自動估算，並非人工畫線或保證價位；週 K、月 K 由日 K 聚合計算，非即時行情。</p>
    </section>
    <section className="analysis-section analysis-indicators-section"><div className="analysis-section-head"><div><span className="analysis-index">03 / INDICATORS</span><h2>技術指標</h2></div><span className="analysis-section-note">依圖表行情計算</span></div><div className="indicator-guide-intro"><strong>指標教學與即時註解</strong><p>點選任一指標展開：先看目前數值與訊號，再看判讀方法、確認條件與常見誤區。指標應互相驗證，不單獨作為買賣依據。</p></div>
      <div className="indicator-accordion-list">
        <details className="indicator-accordion" open><summary><span className="indicator-accordion-code">RSI</span><span className="indicator-accordion-title"><strong>相對強弱指標</strong><small>RSI 14 · 超買超賣與動能</small></span><span className="indicator-live-state">{indicatorNotes.find(n=>n.name==="RSI 14")?.state??"資料不足"}</span><span className="indicator-chevron">⌄</span></summary><div className="indicator-accordion-body"><div className="indicator-current-note"><b>目前註解</b><p>{indicatorNotes.find(n=>n.name==="RSI 14")?.detail??"目前資料不足，無法計算 RSI。"}</p></div><div className="indicator-inline-chart"><div className="indicator-inline-chart-head"><b>RSI 14 · 相對強弱</b><span>70／50／30 參考區</span></div><ProfessionalIndicatorChart kind="rsi" dates={data.map(x=>x.date)} close={closes} rsiValues={rsiValues} ema20={ema20} ema50={ema50} ema200={ema200} macd={macd} vwap={vwapSeries} bands={bollinger}/><div className="indicator-chart-legend"><span><i className="rsi-line"/>RSI 14</span><strong>最新 {rsiValues.at(-1)==null?"—":fmt(rsiValues.at(-1)!)}</strong></div></div><h4>怎麼看</h4><ul><li><b>RSI 高於 70：</b>代表近期上漲動能強、進入傳統偏熱區；強勢趨勢中可能長時間維持高檔，不等於立即賣出。</li><li><b>RSI 低於 30：</b>代表近期賣壓重、進入傳統偏弱區；不代表一定止跌，先等價格止穩訊號。</li><li><b>RSI 由低檔回升並突破 30：</b>可留意動能改善，再搭配價格突破或均線轉強確認。</li><li><b>背離：</b>價格創新低但 RSI 沒有同步創新低，可能代表下跌動能減弱；仍需等待價格確認。</li></ul><p className="indicator-caution">避免只因 RSI 超買就放空，或只因超賣就抄底。</p></div></details>
        <details className="indicator-accordion"><summary><span className="indicator-accordion-code">EMA</span><span className="indicator-accordion-title"><strong>指數移動平均線</strong><small>EMA 20／50／200 · 趨勢方向</small></span><span className="indicator-live-state">{indicatorNotes.find(n=>n.name==="EMA 20 / 50 / 200")?.state??"資料不足"}</span><span className="indicator-chevron">⌄</span></summary><div className="indicator-accordion-body"><div className="indicator-current-note"><b>目前註解</b><p>{indicatorNotes.find(n=>n.name==="EMA 20 / 50 / 200")?.detail??"目前資料不足，無法計算 EMA。"}</p></div><div className="indicator-inline-chart"><div className="indicator-inline-chart-head"><b>EMA · 趨勢均線</b><span>同圖比較收盤價與三條均線</span></div><ProfessionalIndicatorChart kind="ema" dates={data.map(x=>x.date)} close={closes} rsiValues={rsiValues} ema20={ema20} ema50={ema50} ema200={ema200} macd={macd} vwap={vwapSeries} bands={bollinger}/><div className="indicator-chart-legend"><span><i className="price-line"/>收盤價</span><span><i className="ema20"/>EMA20</span><span><i className="ema50"/>EMA50</span><span><i className="ema200"/>EMA200</span></div></div><h4>怎麼看</h4><ul><li><b>多頭排列：</b>價格在 EMA20 上方，EMA20 高於 EMA50，EMA50 高於 EMA200，代表短中長期趨勢偏多。</li><li><b>空頭排列：</b>價格在 EMA20 下方，EMA20 低於 EMA50，EMA50 低於 EMA200，代表趨勢偏弱。</li><li><b>回測均線：</b>多頭時觀察價格回落 EMA20／50 是否止穩；空頭時均線可能轉為反彈壓力。</li><li><b>均線交叉：</b>短期 EMA 上穿長期 EMA 可視為趨勢改善線索，下穿則偏弱；交叉通常有延遲。</li></ul><p className="indicator-caution">盤整時均線容易反覆交叉，需搭配波段高低點與成交量。</p></div></details>
        <details className="indicator-accordion"><summary><span className="indicator-accordion-code">MACD</span><span className="indicator-accordion-title"><strong>趨勢動能指標</strong><small>MACD 12／26／9 · 交叉與柱體</small></span><span className="indicator-live-state">{indicatorNotes.find(n=>n.name==="MACD 12 / 26 / 9")?.state??"資料不足"}</span><span className="indicator-chevron">⌄</span></summary><div className="indicator-accordion-body"><div className="indicator-current-note"><b>目前註解</b><p>{indicatorNotes.find(n=>n.name==="MACD 12 / 26 / 9")?.detail??"目前資料不足，無法計算 MACD。"}</p></div><div className="indicator-inline-chart"><div className="indicator-inline-chart-head"><b>MACD · 趨勢動能</b><span>DIF／DEA 與正負柱體</span></div><ProfessionalIndicatorChart kind="macd" dates={data.map(x=>x.date)} close={closes} rsiValues={rsiValues} ema20={ema20} ema50={ema50} ema200={ema200} macd={macd} vwap={vwapSeries} bands={bollinger}/><div className="indicator-chart-legend"><span><i className="macd-dif"/>DIF</span><span><i className="macd-dea"/>DEA</span><span><i className="macd-hist"/>柱狀圖</span></div></div><h4>怎麼看</h4><ul><li><b>黃金交叉：</b>MACD 線由下往上穿越訊號線，代表動能可能轉強；若發生在零軸上方，通常較符合多頭趨勢。</li><li><b>死亡交叉：</b>MACD 線由上往下跌破訊號線，代表動能可能轉弱；若發生在零軸下方，通常較符合空頭趨勢。</li><li><b>柱體擴大：</b>兩線差距擴大，表示當前方向的動能增強；柱體縮短則可能代表動能減弱。</li><li><b>零軸：</b>零軸上方偏多方動能，下方偏空方動能，需配合價格趨勢。</li></ul><p className="indicator-caution">交叉訊號可能落後，盤整區也容易出現假交叉。</p></div></details>
        <details className="indicator-accordion"><summary><span className="indicator-accordion-code">VWAP</span><span className="indicator-accordion-title"><strong>成交量加權均價</strong><small>目前採近 20 根區間 VWAP</small></span><span className="indicator-live-state">{indicatorNotes.find(n=>n.name==="區間 VWAP（20 根）")?.state??"資料不足"}</span><span className="indicator-chevron">⌄</span></summary><div className="indicator-accordion-body"><div className="indicator-current-note"><b>目前註解</b><p>{indicatorNotes.find(n=>n.name==="區間 VWAP（20 根）")?.detail??"成交量資料不足，暫無法計算。"}</p></div><div className="indicator-inline-chart"><div className="indicator-inline-chart-head"><b>VWAP · 區間成交量加權均價</b><span>收盤價相對 VWAP 的位置</span></div><ProfessionalIndicatorChart kind="vwap" dates={data.map(x=>x.date)} close={closes} rsiValues={rsiValues} ema20={ema20} ema50={ema50} ema200={ema200} macd={macd} vwap={vwapSeries} bands={bollinger}/><div className="indicator-chart-legend"><span><i className="price-line"/>收盤價</span><span><i className="vwap"/>VWAP20</span></div></div><h4>怎麼看</h4><ul><li><b>價格在 VWAP 上方：</b>代表所選區間內，價格相對成交量加權成本偏強。</li><li><b>價格在 VWAP 下方：</b>代表價格相對區間加權成本偏弱。</li><li><b>回踩 VWAP 守住：</b>可觀察是否形成支撐；跌破後反彈無法站回，則可能轉為壓力。</li><li><b>搭配成交量：</b>突破 VWAP 時若成交量同步放大，訊號通常比無量穿越更值得留意。</li></ul><p className="indicator-caution">本頁是近 20 根 K 線的區間 VWAP，不是影片或看盤軟體常見的「當日盤中 VWAP」；日／週／月 K 的解讀基準也不同。</p></div></details>
        <details className="indicator-accordion"><summary><span className="indicator-accordion-code">BB</span><span className="indicator-accordion-title"><strong>布林通道</strong><small>20 期、上下 2 個標準差 · 波動區間</small></span><span className="indicator-live-state">{indicatorNotes.find(n=>n.name==="布林通道（20, 2）")?.state??"資料不足"}</span><span className="indicator-chevron">⌄</span></summary><div className="indicator-accordion-body"><div className="indicator-current-note"><b>目前註解</b><p>{indicatorNotes.find(n=>n.name==="布林通道（20, 2）")?.detail??"目前資料不足，無法計算布林通道。"}</p></div><div className="indicator-inline-chart"><div className="indicator-inline-chart-head"><b>布林通道 · 價格與波動區間</b><span>上軌／中軌／下軌與收盤價</span></div><ProfessionalIndicatorChart kind="bb" dates={data.map(x=>x.date)} close={closes} rsiValues={rsiValues} ema20={ema20} ema50={ema50} ema200={ema200} macd={macd} vwap={vwapSeries} bands={bollinger}/><div className="indicator-chart-legend"><span><i className="bb"/>上／下軌</span><span><i className="bb-mid"/>中軌</span><span><i className="price-line"/>收盤價</span></div></div><h4>怎麼看</h4><ul><li><b>通道收窄：</b>波動度降低，可能進入整理；收窄本身不預告突破方向。</li><li><b>通道擴張：</b>波動度增加，留意是否伴隨趨勢行情。</li><li><b>沿上軌運行：</b>強勢行情可能貼著上軌走，不宜看到上軌就直接放空。</li><li><b>觸及下軌：</b>代表價格相對近期波動區間偏低，不等於必然反彈；觀察是否止跌及重新站回通道。</li><li><b>中軌：</b>常用作趨勢與強弱參考，可觀察價格能否站穩中軌。</li></ul><p className="indicator-caution">布林通道是波動區間工具，不是固定支撐壓力線。</p></div></details>
      </div>
      <div className="indicator-combination-guide"><h3>五大指標如何一起使用</h3><ol><li><b>先定方向：</b>用 EMA20／50／200 看主要趨勢，先判斷偏多、偏空或盤整。</li><li><b>再看動能：</b>用 MACD 看動能是否增強，RSI 看強弱與背離，避免逆勢只憑單一超買／超賣訊號進場。</li><li><b>確認成本與波動：</b>觀察價格相對 VWAP 的位置，以及布林通道是否收窄、擴張或沿軌運行。</li><li><b>等待價格確認：</b>觀察是否突破／跌破波段高低點、支撐壓力，並留意成交量是否配合。</li><li><b>先定風險：</b>進場前先設定失效位置與停損，計算部位大小；訊號互相矛盾時，寧可等待。</li></ol><p>這套流程是通用技術分析教學，不保證獲利，也不應把五個指標的訊號簡單計票當成買賣答案。</p></div></section>

    <section className="analysis-section five-factor-section">
      <div className="analysis-section-head"><div><span className="analysis-index">04 / FIVE-FACTOR VIEW</span><h2>五大指標綜合研判</h2></div><span className="analysis-section-note">RSI · EMA · MACD · VWAP · BB</span></div>
      {fiveFactorAssessment&&<div className={`five-factor-report ${fiveFactorAssessment.tone}`}>
        <div className="five-factor-verdict"><div><small>指標模型初步結論 · {fiveFactorAssessment.asOf}</small><strong>{fiveFactorAssessment.label}</strong></div><span className="five-factor-score">分數 {fiveFactorAssessment.score>0?"+":""}{fiveFactorAssessment.score} / 8</span></div>
        <p className="five-factor-advice">{fiveFactorAssessment.advice}</p>
        <h3>五項指標各自的判讀</h3>
        <div className="five-factor-list">{fiveFactorAssessment.factors.map(f=><article key={f.name}><div><b>{f.name}</b><span>{f.signal}</span></div><p>{f.reason}</p></article>)}</div>
        <small className="five-factor-disclaimer">這是依五項指標規則計算的初步研判，不是 OpenAI 即時生成的 AI 報告，也未納入新聞、法人籌碼及公司基本面。分數不是勝率；請搭配價格結構、成交量與停損計畫。</small>
      </div>}
    </section>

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
