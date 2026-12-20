import { useState } from "react";
import BondCalculator from "./components/BondCalculator";
import TechnicalAnalysis from "./components/TechnicalAnalysis";

type Tab = "calculator" | "analysis";

export default function App() {
  const [tab, setTab] = useState<Tab>("calculator");
  return <div className="app-shell">
    <main className="content">
      {tab === "calculator" ? <BondCalculator /> : <TechnicalAnalysis />}
    </main>
    <nav className="bottom-nav" aria-label="主要功能">
      <button className={tab === "calculator" ? "nav-item selected" : "nav-item"} onClick={() => {setTab("calculator"); window.scrollTo(0,0);}}><span>▤</span>美債模擬器</button>
      <button className={tab === "analysis" ? "nav-item selected" : "nav-item"} onClick={() => {setTab("analysis"); window.scrollTo(0,0);}}><span>⌁</span>技術分析</button>
    </nav>
  </div>;
}