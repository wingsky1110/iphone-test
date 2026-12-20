import { useState } from "react";

const instruments = [
  { symbol: "TWSE:006208", label: "富邦台50", code: "006208", description: "台灣大型權值股 ETF", mark: "50" },
  { symbol: "TWSE:2330", label: "台積電", code: "2330", description: "台灣半導體指標", mark: "TSM" },
  { symbol: "TAIFEX:TXF1!", label: "台指近月", code: "TXF1!", description: "台指期近月合約", mark: "TX" }
];

const periods = [["D", "日 K"], ["W", "週 K"], ["M", "月 K"]];

export default function TechnicalAnalysis() {
  const [symbol, setSymbol] = useState(instruments[0].symbol);
  const [period, setPeriod] = useState("D");
  const current = instruments.find((item) => item.symbol === symbol)!;
  const query = new URLSearchParams({
    symbol,
    interval: period,
    theme: "light",
    style: "1",
    locale: "zh_TW",
    timezone: "Asia/Taipei",
    withdateranges: "1",
    hideideas: "1",
    allow_symbol_change: "0",
    saveimage: "0",
    studies: JSON.stringify(["MASimple@tv-basicstudies", "MACD@tv-basicstudies", "RSI@tv-basicstudies"])
  });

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
        <div className="analysis-hero-foot">
          <span>TECHNICAL DASHBOARD</span><span>TWSE / TAIFEX</span>
        </div>
      </header>

      <section className="analysis-section analysis-instruments">
        <div className="analysis-section-head">
          <div><span className="analysis-index">01 / WATCHLIST</span><h2>分析標的</h2></div>
          <span className="analysis-section-note">選擇觀察市場</span>
        </div>
        <div className="analysis-asset-grid">
          {instruments.map((item) => (
            <button
              type="button"
              key={item.symbol}
              className={symbol === item.symbol ? "analysis-asset active" : "analysis-asset"}
              onClick={() => setSymbol(item.symbol)}
              aria-pressed={symbol === item.symbol}
            >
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
          <div className="analysis-chart-toolbar"><span><i />圖表載入區</span><span>MA · MACD · RSI</span></div>
          <div className="analysis-chart-embed">
            <iframe key={symbol + period} title="TradingView 台股技術分析圖表" src={"https://www.tradingview.com/widgetembed/?" + query.toString()} loading="eager" allowFullScreen />
          </div>
        </div>
        <p className="analysis-chart-caption">可切換不同標的與 K 線週期。圖表行情、成交資訊及延遲時間以 TradingView 與交易所公告為準。</p>
      </section>

      <section className="analysis-section analysis-indicators-section">
        <div className="analysis-section-head">
          <div><span className="analysis-index">03 / INDICATORS</span><h2>技術指標</h2></div>
          <span className="analysis-section-note">圖表內同步顯示</span>
        </div>
        <div className="analysis-indicator-grid">
          <article className="analysis-indicator"><span className="analysis-indicator-code">MA</span><div><strong>移動平均線</strong><p>觀察均線排列、趨勢方向與支撐壓力。</p></div><span className="analysis-indicator-symbol">↗</span></article>
          <article className="analysis-indicator"><span className="analysis-indicator-code">MACD</span><div><strong>趨勢動能</strong><p>觀察快慢線交叉、柱狀體變化與動能轉折。</p></div><span className="analysis-indicator-symbol">⌁</span></article>
          <article className="analysis-indicator"><span className="analysis-indicator-code">RSI</span><div><strong>相對強弱指標</strong><p>觀察市場強弱，以及可能的超買、超賣區域。</p></div><span className="analysis-indicator-symbol">◒</span></article>
        </div>
      </section>

      <footer className="analysis-disclaimer"><span>IMPORTANT NOTICE</span><p>本頁提供技術圖表與指標觀察，僅供資訊研究參考，不構成投資建議。實際行情及資料更新時間請以資料來源為準。</p></footer>
    </div>
  );
}
