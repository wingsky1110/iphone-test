
document.addEventListener("DOMContentLoaded", function () {
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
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
  $("investment").value="500000"; $("buy").value="38.4"; $("current").value="27.4";
  $("sellValue").value="100000"; $("sellPrice").value="27.4"; $("dividend").value="0";
  $("fee").value="0.1425"; $("tax").value="0"; $("wholeLots").checked=true; calculate();
});
$("reset").addEventListener("click",()=>{
  $("investment").value="1000000"; $("buy").value="38.4"; $("current").value="27.4";
  $("sellValue").value="100000"; $("sellPrice").value="27.4"; $("dividend").value="0";
  $("fee").value="0.1425"; $("tax").value="0"; $("wholeLots").checked=true; calculate();
});
calculate();
});




document.addEventListener("DOMContentLoaded", function () {
  const bondPage = document.getElementById("bondPage");
  const analysisPage = document.getElementById("analysisPage");
  const bondNav = document.getElementById("bondNav");
  const analysisNav = document.getElementById("analysisNav");
  function showPage(which) {
    const isAnalysis = which === "analysis";
    bondPage.hidden = isAnalysis;
    analysisPage.hidden = !isAnalysis;
    bondNav.classList.toggle("active", !isAnalysis);
    analysisNav.classList.toggle("active", isAnalysis);
    if (isAnalysis) {
      bondNav.removeAttribute("aria-current");
      analysisNav.setAttribute("aria-current", "page");
    } else {
      analysisNav.removeAttribute("aria-current");
      bondNav.setAttribute("aria-current", "page");
    }
    window.scrollTo(0, 0);
  }
  bondNav.addEventListener("click", () => showPage("bond"));
  analysisNav.addEventListener("click", () => showPage("analysis"));

  const chart = document.getElementById("technicalChart") as HTMLIFrameElement;
  const assetName = document.getElementById("analysisAssetName") as HTMLElement;
  let currentSymbol = "TWSE:006208";
  let currentName = "富邦台50（006208）";
  let currentInterval = "D";
  function loadChart() {
    const params = new URLSearchParams({
      symbol: currentSymbol, interval: currentInterval,
      hidesidetoolbar: "0", symboledit: "0", saveimage: "0",
      toolbarbg: "F4F7F5", studies: JSON.stringify([
        "MASimple@tv-basicstudies", "MACD@tv-basicstudies", "RSI@tv-basicstudies"
      ]),
      theme: "light", style: "1", timezone: "Asia/Taipei",
      withdateranges: "1", hideideas: "1", locale: "zh_TW", autosize: "1"
    });
    chart.src = "https://www.tradingview.com/widgetembed/?" + params.toString();
    assetName.textContent = currentName;
  }
  document.querySelectorAll<HTMLButtonElement>(".asset-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".asset-tab").forEach(b => {
        b.classList.remove("active"); b.setAttribute("aria-pressed","false");
      });
      btn.classList.add("active"); btn.setAttribute("aria-pressed","true");
      currentSymbol = btn.dataset.symbol || currentSymbol;
      currentName = btn.dataset.name + (currentSymbol === "TWSE:006208" ? "（006208）" :
        currentSymbol === "TWSE:2330" ? "（2330）" : "（連續合約）");
      loadChart();
    });
  });
  document.querySelectorAll<HTMLButtonElement>(".time-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".time-tab").forEach(b => {
        b.classList.remove("active"); b.setAttribute("aria-pressed","false");
      });
      btn.classList.add("active"); btn.setAttribute("aria-pressed","true");
      currentInterval = btn.dataset.interval || currentInterval;
      loadChart();
    });
  });
});

