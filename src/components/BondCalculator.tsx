import { useMemo, useState } from "react";

type FormState = { principal:string; buy:string; market:string; sellAmount:string; sellPrice:string; dividend:string; fee:string; tax:string; wholeLots:boolean };
const defaults:FormState = { principal:"500000", buy:"38.4", market:"28.47", sellAmount:"0", sellPrice:"28.47", dividend:"0", fee:"0.1425", tax:"0", wholeLots:true };
const num=(v:string)=>Math.max(0,Number(v)||0);
const money=(v:number)=> (v<0?"−":"")+"NT$"+Math.round(Math.abs(v)).toLocaleString("zh-TW");
const sharesFmt=(v:number)=>Math.floor(v).toLocaleString("zh-TW");

export default function BondCalculator(){
 const [form,setForm]=useState<FormState>(defaults);
 const [settledForm,setSettledForm]=useState<FormState>(defaults);
 const set=(key:keyof FormState,value:string|boolean)=>setForm(old=>({...old,[key]:value}));
 const result=useMemo(()=>{
  const principal=num(settledForm.principal),buy=num(settledForm.buy),market=num(settledForm.market),sellPrice=num(settledForm.sellPrice);
  const fee=num(settledForm.fee)/100,tax=num(settledForm.tax)/100;
  if(!buy) return null;
  const rawShares=principal/buy;
  const shares=settledForm.wholeLots?Math.floor(rawShares/1000)*1000:Math.floor(rawShares);
  const invested=shares*buy, buyFee=invested*fee;
  const requested=sellPrice>0?Math.floor(num(settledForm.sellAmount)/sellPrice):0;
  const sold=Math.min(shares,requested), gross=sold*sellPrice, sellCosts=gross*(fee+tax);
  const remaining=shares-sold, remainingValue=remaining*market, remainingCost=remaining*buy;
  const cash=gross-sellCosts, realized=gross-sold*buy-sold*buy*fee-sellCosts;
  const unrealized=remainingValue-remainingCost;
  const dividends=shares*num(settledForm.dividend);
  const total=cash+remainingValue+dividends-invested-buyFee;
  return {shares,invested,buyFee,marketValue:shares*market,sold,gross,sellCosts,remaining,remainingValue,remainingCost,cash,realized,unrealized,dividends,total};
 },[settledForm]);
 const field=(key:Exclude<keyof FormState,"wholeLots">,label:string,step="0.01",hint?:string)=><label className="field" key={key}><span>{label}</span><input type="number" min="0" step={step} value={form[key]} onChange={e=>set(key,e.target.value)} />{hint&&<small>{hint}</small>}</label>;
 const metric=(label:string,value:string,sub:string,kind="")=><div className="metric" key={label}><div className="metric-label">{label}</div><strong className={kind}>{value}</strong><small>{sub}</small></div>;
 return <>
  <header className="hero"><div className="eyebrow">PERSONAL INVESTMENT TOOL</div><h1>美債 ETF 損益模擬器</h1><p>試算持有股數、部分賣出、剩餘市值與整體損益。</p></header>
  <section className="panel"><div className="section-heading"><span>01</span><h2>投資條件</h2></div>
   <div className="form-grid">
    {field("principal","投入本金（元）","1000")}
    {field("buy","買入價格（元）")}
    {field("market","目前市價（元）")}
    {field("sellAmount","預計賣出金額（元）","1000","輸入 0 代表不賣出")}
    {field("sellPrice","預計賣出價格（元）")}
    {field("dividend","每股累計配息（元）")}
    {field("fee","單邊手續費率（%）","0.001")}
    {field("tax","賣出交易稅率（%）","0.001","請依商品及券商規則設定")}
   </div>
   <label className="check-row"><input type="checkbox" checked={form.wholeLots} onChange={e=>set("wholeLots",e.target.checked)}/>以整張（1 張 = 1,000 股）計算</label>
   <div className="button-row"><button className="button secondary" onClick={()=>setSettledForm({...form})}>結算</button><button className="button ghost" onClick={()=>{const reset={...defaults,principal:"1000000",buy:"38.4",market:"27.4"};setForm(reset);setSettledForm(reset);}}>重設</button></div>
  </section>
  <section className="panel"><div className="section-heading"><span>02</span><h2>試算結果</h2></div>
   {result ? <><div className="metrics">
    {metric("持有股數",sharesFmt(result.shares)+" 股","依本金與買入價計算")}
    {metric("目前持倉市值",money(result.marketValue), "尚未扣除賣出")}
    {metric("賣出後現金入袋",money(result.cash), "已扣賣出手續費及交易稅")}
    {metric("剩餘 ETF 市值",money(result.remainingValue),sharesFmt(result.remaining)+" 股")}
    {metric("已實現損益",(result.realized>=0?"+":"")+money(result.realized),"已計入買賣費用",result.realized>=0?"positive":"negative")}
    {metric("剩餘持倉損益",(result.unrealized>=0?"+":"")+money(result.unrealized),"未實現損益",result.unrealized>=0?"positive":"negative")}
   </div><div className="total-card"><span>整體損益（含累計配息及費用）</span><strong className={result.total>=0?"positive":"negative"}>{result.total>=0?"+":""}{money(result.total)}</strong></div>
   <div className="details"><div><span>買入成本</span><b>{money(result.invested)}</b></div><div><span>買進手續費</span><b>{money(result.buyFee)}</b></div><div><span>賣出成交金額</span><b>{money(result.gross)}</b></div><div><span>賣出費用</span><b>{money(result.sellCosts)}</b></div><div><span>累計配息估算</span><b>{money(result.dividends)}</b></div><div><span>剩餘持倉成本</span><b>{money(result.remainingCost)}</b></div></div></>:<p>請輸入大於 0 的買入價格。</p>}
  </section>
  <p className="disclaimer">本工具僅供試算，非投資建議。實際成交股數、手續費、交易稅及配息依券商與商品規則為準。</p>
 </>;
}