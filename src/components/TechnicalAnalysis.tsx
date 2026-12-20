import { useState } from "react";
const instruments=[{symbol:"TWSE:006208",label:"富邦台50",code:"006208"},{symbol:"TWSE:2330",label:"台積電",code:"2330"},{symbol:"TAIFEX:TXF1!",label:"台指近月",code:"TXF1!"}];
export default function TechnicalAnalysis(){
 const [symbol,setSymbol]=useState(instruments[0].symbol);
 const [period,setPeriod]=useState("D");
 const current=instruments.find(x=>x.symbol===symbol)!;
 const query=new URLSearchParams({symbol,interval:period,theme:"light",style:"1",locale:"zh_TW",timezone:"Asia/Taipei",withdateranges:"1",hideideas:"1",allow_symbol_change:"0",saveimage:"0",studies:JSON.stringify(["MASimple@tv-basicstudies","MACD@tv-basicstudies","RSI@tv-basicstudies"])});
 return <><header className="hero"><div className="eyebrow">MARKET WATCH</div><h1>台股技術分析</h1><p>即時切換分析標的與 K 線週期。</p></header>
 <section className="panel"><div className="section-heading"><span>01</span><h2>分析標的</h2></div><div className="asset-tabs">{instruments.map(x=><button key={x.symbol} className={symbol===x.symbol?"asset-tab active":"choice"} onClick={()=>setSymbol(x.symbol)}>{x.label}<small>{x.code}</small></button>)}</div>
 <div className="chart-meta"><div><b>{current.label}</b><small>{current.code} · TradingView 圖表</small></div><div className="time-tabs">{[["D","日K"],["W","週K"],["M","月K"]].map(([v,l])=><button key={v} className={period===v?"time-tab active":"period"} onClick={()=>setPeriod(v)}>{l}</button>)}</div></div>
 <div className="tv-frame-wrap"><iframe key={symbol+period} title="TradingView 技術分析圖表" src={"https://www.tradingview.com/widgetembed/?"+query.toString()} loading="eager" allowFullScreen /></div>
 <div className="indicator-grid"><div className="indicator-card"><strong>MA</strong><span>均線：觀察趨勢與排列</span></div><div className="indicator-card"><strong>MACD</strong><span>動能：觀察趨勢變化</span></div><div className="indicator-card"><strong>RSI</strong><span>強弱：觀察超買超賣區域</span></div></div></section>
 <p className="disclaimer">行情資料及延遲時間以 TradingView 與交易所公告為準。技術指標僅供參考。</p></>;
}