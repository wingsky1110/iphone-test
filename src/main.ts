
document.addEventListener("DOMContentLoaded", function () {
const $ = id => document.getElementById(id);
const num = id => Math.max(0, Number($(id).value) || 0);
const fmt = n => (n < 0 ? "−" : "") + Math.abs(n).toLocaleString("zh-TW",{maximumFractionDigits:0});
const money = n => "$" + fmt(n);
const signedMoney = n => (n > 0 ? "+" : n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("zh-TW",{maximumFractionDigits:0});
function setMetric(id, value, signed=false) {
  const el = $(id); el.textContent = signed ? signedMoney(value) : money(value);
  el.classList.toggle("negative", value < 0);
  el.classList.toggle("positive", value > 0);
}
function calculate() {
  const investment = num("investment"), buy = num("buy"), current = num("current");
  const sellValue = num("sellValue"), sellPrice = num("sellPrice");
  const dividend = num("dividend"), feeRate = num("fee") / 100, taxRate = num("tax") / 100;
  const whole = $("wholeLots").checked;
  if (buy <= 0 || current < 0 || sellPrice < 0) {
    $("summary").textContent = "請確認買入價格大於 0，其他價格不可為負數。"; return;
  }
  let shares = investment / buy;
  shares = whole ? Math.floor(shares / 1000) * 1000 : Math.floor(shares);
  const cost = shares * buy;
  const buyFee = cost * feeRate;
  const marketBefore = shares * current;
  const targetSellShares = sellPrice > 0 ? Math.floor(sellValue / sellPrice) : 0;
  const soldShares = Math.min(shares, targetSellShares);
  const soldGross = soldShares * sellPrice;
  const sellFee = soldGross * feeRate;
  const tax = soldGross * taxRate;
  const sellCosts = sellFee + tax;
  const remainingShares = shares - soldShares;
  const remainingMarket = remainingShares * current;
  const remainingCost = remainingShares * buy;
  const cashIn = soldGross - sellCosts;
  const realized = soldGross - soldShares * buy - soldShares * buy * feeRate - sellCosts;
  const unrealized = remainingMarket - remainingCost;
  const dividendsTotal = shares * dividend;
  const totalPnl = cashIn + remainingMarket + dividendsTotal - cost - buyFee;
  const fullSellGross = remainingShares * current;
  const fullSellCosts = fullSellGross * (feeRate + taxRate);
  const liquidateAll = cashIn + fullSellGross - fullSellCosts + dividendsTotal - cost - buyFee;

  setMetric("marketBefore", marketBefore);
  setMetric("remainingMarket", remainingMarket);
  setMetric("cashIn", cashIn);
  setMetric("unrealized", unrealized, true);
  setMetric("realized", realized, true);
  setMetric("totalPnl", totalPnl, true);
  $("sharesNote").textContent = shares.toLocaleString("zh-TW") + " 股 × " + current.toFixed(2) + " 元";
  $("remainingShares").textContent = remainingShares.toLocaleString("zh-TW") + " 股仍持有";
  $("saleCosts").textContent = "賣出費用約 " + money(sellCosts);
  $("shares").textContent = shares.toLocaleString("zh-TW") + " 股";
  $("cost").textContent = money(cost);
  $("buyFee").textContent = money(buyFee);
  $("soldShares").textContent = soldShares.toLocaleString("zh-TW") + " 股";
  $("soldGross").textContent = money(soldGross);
  $("sellCostsDetail").textContent = money(sellCosts);
  $("remainingCost").textContent = money(remainingCost);
  $("dividendsTotal").textContent = money(dividendsTotal);
  $("liquidateAll").textContent = signedMoney(liquidateAll);
  const lossText = totalPnl < 0 ? "整體目前估計損失 " + money(-totalPnl) : "整體目前估計獲利 " + money(totalPnl);
  $("summary").textContent = "已按目前輸入估算：" + lossText + "。賣出 " + soldShares.toLocaleString("zh-TW") + " 股，扣費用後現金入袋 " + money(cashIn) + "；仍持有 " + remainingShares.toLocaleString("zh-TW") + " 股，市值 " + money(remainingMarket) + "。";
}
["investment","buy","current","sellValue","sellPrice","dividend","fee","tax","wholeLots"].forEach(id => $(id).addEventListener("input",calculate));
$("calculate").addEventListener("click",calculate);
$("example").addEventListener("click",()=>{
  $("investment").value=500000; $("buy").value=38.4; $("current").value=27.4;
  $("sellValue").value=100000; $("sellPrice").value=27.4; $("dividend").value=0;
  $("fee").value=0.1425; $("tax").value=0; $("wholeLots").checked=true; calculate();
});
$("reset").addEventListener("click",()=>{
  $("investment").value=1000000; $("buy").value=38.4; $("current").value=27.4;
  $("sellValue").value=100000; $("sellPrice").value=27.4; $("dividend").value=0;
  $("fee").value=0.1425; $("tax").value=0; $("wholeLots").checked=true; calculate();
});
calculate();
});
