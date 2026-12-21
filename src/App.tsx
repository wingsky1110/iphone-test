import { useEffect, useRef, useState } from "react";
import BondCalculator from "./components/BondCalculator";
import TechnicalAnalysis from "./components/TechnicalAnalysis";

type Tab = "calculator" | "analysis";

export default function App() {
  const [tab, setTab] = useState<Tab>("calculator");
  const [navVisible, setNavVisible] = useState(true);
  const lastScrollY = useRef(0);
  useEffect(() => {
    lastScrollY.current = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      const delta = currentY - lastScrollY.current;
      if (currentY < 48) setNavVisible(true);
      else if (delta > 7) setNavVisible(false);
      else if (delta < -7) setNavVisible(true);
      lastScrollY.current = currentY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <div className="app-shell">
    <main className="content">
      {tab === "calculator" ? <BondCalculator /> : <TechnicalAnalysis />}
    </main>
    <nav className={navVisible ? "bottom-nav is-visible" : "bottom-nav is-hidden"} aria-label="主要功能">
      <button type="button" aria-current={tab === "calculator" ? "page" : undefined} className={tab === "calculator" ? "nav-item selected" : "nav-item"} onClick={() => {setTab("calculator"); setNavVisible(true); window.scrollTo(0,0);}}>
        <span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5h16M4 9.8h16M4 14.2h16M4 18.5h16"/><path d="M4 3.5h16v17H4z"/></svg></span><span className="nav-label">美債模擬器</span>
      </button>
      <button type="button" aria-current={tab === "analysis" ? "page" : undefined} className={tab === "analysis" ? "nav-item selected" : "nav-item"} onClick={() => {setTab("analysis"); setNavVisible(true); window.scrollTo(0,0);}}>
        <span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 18.5V12m5 6.5V6m5 12.5v-9m5 9V3.5"/><path d="M2.5 18.5h19"/></svg></span><span className="nav-label">技術分析</span>
      </button>
    </nav>
  </div>;
}