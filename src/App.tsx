import { useState } from "react";
import BondCalculator from "./components/BondCalculator";
import TechnicalAnalysis from "./components/TechnicalAnalysis";
import BottomNav from "./components/BottomNav";
type Page = "bond" | "analysis";
export default function App() { const [page,setPage]=useState<Page>("bond"); const navigate=(next:Page)=>{setPage(next);window.scrollTo(0,0);}; return <div id="app"><main>{page==="bond"?<BondCalculator/>:<TechnicalAnalysis/>}</main><BottomNav page={page} onNavigate={navigate}/></div>; }
