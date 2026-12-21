import { useEffect, useRef, useState } from "react";

const instruments = [
  { symbol: "TWSE:006208", label: "富邦台50", code: "006208", description: "台灣大型權值股 ETF", mark: "50" },
  { symbol: "TWSE:2330", label: "台積電", code: "2330", description: "台灣半導體指標", mark: "TSM" },
  { symbol: "TAIFEX:TXF1!", label: "台指近月", code: "TXF1!", description: "台指期近月合約", mark: "TX" }
];

const periods = [["1D", "日 K"], ["1W", "週 K"], ["1M", "月 K"]];

export default function TechnicalAnalysis() {
  const [symbol, setSymbol] = useState(instruments[0].symbol);
  const [period, setPeriod] = useState("1D");
  const [chartError, setChartError] = useState(false);
  const chartHostRef = useRef<HTMLDivElement>(null);
  const chartElementRef = useRef<HTMLElement | null>(null);
  const current = instruments.find((item) => item.symbol === symbol)!;

  // Load TradingView's modern Web Component once; changing symbol/interval updates it in place.
  useEffect(() => {
    let cancelled = false;
    const mountChart = async () => {
      try {
        await import(/* @vite-ignore */ "https://widgets.tradingview-widget.com/w/en/tv-advanced-chart.js");
        if (cancelled || !chartHostRef.current) return;
        const chart = document.createElement("tv-advanced-chart");
        chart.setAttribute("symbol", symbol);
        chart.setAttribute("interval", period);
        chart.setAttribute("timezone", "Asia/Taipei");
        chart.setAttribute("locale", "zh_TW");
        chart.setAttribute("theme", "light");
        chart.setAttribute("autosize", "true");
        chart.setAttribute("allow-symbol-change", "false");
        chart.setAttribute("hide-side-toolbar", "true");
        chart.style.width = "100%";
        chart.style.height = "100%";
        chartHostRef.current.replaceChildren(chart);
        chartElementRef.current = chart;
        setChartError(false);
      } catch {
        setChartError(true);
      }
    };
    mountChart();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const chart = chartElementRef.current;
    if (!chart) return;
    chart.setAttribute("symbol", symbol);
    chart.setAttribute("interval", period);
  }, [symbol, period]);

  return (
    <div className="analysis-page">
      <header className="analysis-hero">
        <div className="analysis-hero-top">
          <span className="analysis-eyebrow">MARKET INTELLIGENCE</span>
          <span className="analysis-live"><i />圖表連線</span>
        </div>
        <div className="analysis-hero-copy">
          <div>
            <p className="analysis-kicker">TAIWAN MARKET · TECHNICAL VIEW</p>
            <h1>台股技術分析</h1>
            <p className="analysis-subtitle">掌握趨勢、動能與市場節奏，讓每一次判讀更有依據。</p>
          </div>
          <div className="analysis-hero-mark" aria-hidden="true"><span>TA</span><b>↗</b></div>
        </div>
        <div className="analysis-hero-foot"><span>TECHNICAL DASHBOARD</span><span>TWSE / TAIFEX</span></div>
      </header>

      <section className="analysis-section analysis-instruments">
        <div className="analysis-section-head">
          <div><span className="analysis-index">01 / WATCHLIST</span><h2>分析標的</h2></div>
          <span className="analysis-section-note">選擇觀察市場</span>
        </div>
        <div className="analysis-asset-grid">
          {instruments.map((item) => (
            <button type="button" key={item.symbol} className={symbol === item.symbol ? "analysis-asset active" : "analysis-asset"} onClick={() => setSymbol(item.symbol)} aria-pressed={symbol === item.symbol}>
              <span className="analysis-asset-mark">{item.mark}</span>
              <span className="analysis-asset-copy"><strong>{item.label}</strong><small>{item.code}</small><em>{item.description}</em></span>
              <span className="analysis-asset-arrow">↗</span>
            </button>
          ))}
        </div>
      </section>

      <section className="analysis-section analysis-chart-section">
        <div className="analysis-chart-heading">
          <div className="analysis-chart-identity">
            <span className="analysis-index">02 / PRICE ACTION</span>
            <h2>{current.label}<small>{current.code}</small></h2>
            <p>技術走勢圖 · TradingView</p>
          </div>
          <div className="analysis-period-control" aria-label="K線週期">
            {periods.map(([value, label]) => (
              <button type="button" key={value} className={period === value ? "active" : ""} onClick={() => setPeriod(value)} aria-pressed={period === value}>{label}</button>
            ))}
          </div>
        </div>
        <div className="analysis-chart-shell">
          <div className="analysis-chart-toolbar"><span><i />即時圖表</span><span>TRADINGVIEW ADVANCED CHART</span></div>
          <div className="analysis-chart-embed" ref={chartHostRef}>
            {!chartError && <div className="analysis-chart-loading"><span className="analysis-spinner" />正在連接 K 線資料…</div>}
            {chartError && <div className="analysis-chart-error"><strong>圖表暫時無法載入</strong><span>請檢查網路連線，或直接開啟 TradingView 查看此標的。</span><a href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}`} target="_blank" rel="noreferrer">在 TradingView 開啟 ↗</a></div>}
          </div>
        </div>
        <p className="analysis-chart-caption">切換標的與週期時，圖表會在原位置更新，避免反覆重載整個圖表。行情資料及延遲時間以 TradingView 與交易所公告為準。</p>
      </section>

      <section className="analysis-section analysis-indicators-section">
        <div className="analysis-section-head">
          <div><span className="analysis-index">03 / INDICATORS</span><h2>技術指標</h2></div>
          <span className="analysis-section-note">可於圖表中加入指標</span>
        </div>
        <div className="analysis-indicator-grid">
          <article className="analysis-indicator"><span className="analysis-indicator-code">MA</span><div><strong>移動平均線</strong><p>觀察均線排列、趨勢方向與支撐壓力。</p></div></article>
          <article className="analysis-indicator"><span className="analysis-indicator-code">MACD</span><div><strong>趨勢動能</strong><p>觀察快慢線交叉、柱狀體變化與動能轉折。</p></div></article>
          <article className="analysis-indicator"><span className="analysis-indicator-code">RSI</span><div><strong>相對強弱指標</strong><p>觀察市場強弱，以及可能的超買、超賣區域。</p></div></article>
        </div>
      </section>
      <footer className="analysis-disclaimer"><span>IMPORTANT NOTICE</span><p>本頁提供技術圖表與指標觀察，僅供資訊研究參考，不構成投資建議。實際行情及資料更新時間請以資料來源為準。</p></footer>
    </div>
  );
}
