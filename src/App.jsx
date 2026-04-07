import { useState, useEffect, useRef, createContext, useContext, useCallback } from "react";

// ─── API config ───────────────────────────────────────────────────────────────
const rawApiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
const API_BASE = `${rawApiBase.replace(/\/+$/, "").replace(/\/api$/, "")}/api`;

async function fetchPrediction(ticker) {
  const res = await fetch(`${API_BASE}/predict/${ticker}/`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

async function fetchQuote(ticker) {
  const res = await fetch(`${API_BASE}/quote/${ticker}/`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ─── global styles ────────────────────────────────────────────────────────────
const G = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800;900&display=swap');
  *, *::before, *::after { font-family:'Sora',sans-serif; box-sizing:border-box; margin:0; padding:0; }
  html { scroll-behavior:smooth; -webkit-text-size-adjust:100%; }
  body { background:#050b18; overflow-x:hidden; }
  img  { max-width:100%; display:block; }
  ::-webkit-scrollbar { width:4px; }
  ::-webkit-scrollbar-track { background:#050b18; }
  ::-webkit-scrollbar-thumb { background:#22d3ee35; border-radius:99px; }

  @keyframes fadeUp   { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:none} }
  @keyframes fadeL    { from{opacity:0;transform:translateX(-32px)} to{opacity:1;transform:none} }
  @keyframes fadeR    { from{opacity:0;transform:translateX(32px)}  to{opacity:1;transform:none} }
  @keyframes floatY   { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-12px)} }
  @keyframes glow     { 0%,100%{opacity:.3;transform:scale(1)} 50%{opacity:.7;transform:scale(1.08)} }
  @keyframes spin360  { to{transform:rotate(360deg)} }
  @keyframes slideD   { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:none} }
  @keyframes popIn    { from{opacity:0;transform:scale(.9) translateY(16px)} to{opacity:1;transform:none} }
  @keyframes ticker   { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }
  @keyframes barGrow  { from{width:0} to{width:var(--w)} }
  @keyframes shimmer  { 0%{background-position:-600px 0} 100%{background-position:600px 0} }
  @keyframes borderPulse { 0%,100%{border-color:rgba(34,211,238,.15)} 50%{border-color:rgba(34,211,238,.5)} }
  @keyframes progressPulse { 0%,100%{opacity:.7} 50%{opacity:1} }

  .aUp      { animation:fadeUp  .6s ease both; }
  .aL       { animation:fadeL   .7s ease both; }
  .aR       { animation:fadeR   .7s .1s ease both; }
  .aFloat   { animation:floatY  4s ease-in-out infinite; }
  .aPop     { animation:popIn   .35s cubic-bezier(.16,1,.3,1) both; }
  .aSlide   { animation:slideD  .22s ease both; }
  .aTicker  { animation:ticker  32s linear infinite; }

  .glass  { background:rgba(255,255,255,.03); backdrop-filter:blur(18px) saturate(1.5); -webkit-backdrop-filter:blur(18px) saturate(1.5); }
  .glass2 { background:rgba(255,255,255,.055); backdrop-filter:blur(24px) saturate(1.8); -webkit-backdrop-filter:blur(24px); }

  .g-text { background:linear-gradient(135deg,#22d3ee,#818cf8); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; }
  .g-btn  { background:linear-gradient(135deg,#22d3ee,#818cf8); }
  .g-border { border-image:linear-gradient(135deg,#22d3ee,#818cf8) 1; }

  .grid-bg { background-image:linear-gradient(rgba(34,211,238,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(34,211,238,.035) 1px,transparent 1px); background-size:52px 52px; }

  .ch { transition:transform .28s ease, border-color .28s ease, box-shadow .28s ease; }
  .ch:hover { transform:translateY(-5px); border-color:rgba(34,211,238,.28) !important; box-shadow:0 20px 60px rgba(0,0,0,.4); }

  .ulnk { position:relative; }
  .ulnk::after { content:''; position:absolute; bottom:-3px; left:0; width:0; height:2px; background:linear-gradient(90deg,#22d3ee,#818cf8); transition:width .28s ease; border-radius:99px; }
  .ulnk:hover::after { width:100%; }

  .hero-h { font-size:clamp(2.6rem,7vw,5.5rem); line-height:1.04; }
  .section-h { font-size:clamp(1.9rem,4vw,3.2rem); line-height:1.12; }

  input:focus { outline:none; }
  button { cursor:pointer; border:none; background:none; }

  .tip { position:relative; }
  .tip:hover .tipbox { opacity:1; pointer-events:auto; }
  .tipbox { opacity:0; pointer-events:none; transition:opacity .2s; position:absolute; bottom:110%; left:50%; transform:translateX(-50%); background:#0d1829; border:1px solid rgba(255,255,255,.1); color:#94a3b8; font-size:.7rem; white-space:nowrap; padding:.35rem .7rem; border-radius:.5rem; z-index:99; }

  .skel { background:linear-gradient(90deg,rgba(255,255,255,.04) 25%,rgba(255,255,255,.08) 50%,rgba(255,255,255,.04) 75%); background-size:600px 100%; animation:shimmer 1.4s infinite; border-radius:.75rem; }

  .pred-progress { animation:progressPulse 1.8s ease-in-out infinite; }
`;

// ─── static data ──────────────────────────────────────────────────────────────
const STOCKS = [
  { ticker:"AAPL",  name:"Apple Inc.",       price:189.30, change:+1.42, pct:+0.76, color:"#34d399", mktCap:"$2.93T", sector:"Technology",    spark:[174,178,180,176,182,185,183,186,188,189] },
  { ticker:"TSLA",  name:"Tesla Inc.",        price:248.50, change:-3.21, pct:-1.27, color:"#f87171", mktCap:"$792B",  sector:"Automotive",     spark:[260,255,258,252,256,250,248,245,249,248] },
  { ticker:"NVDA",  name:"NVIDIA Corp.",      price:875.40, change:+12.8, pct:+1.48, color:"#34d399", mktCap:"$2.16T", sector:"Semiconductors", spark:[830,840,845,855,848,860,865,870,872,875] },
  { ticker:"MSFT",  name:"Microsoft Corp.",   price:415.70, change:+2.10, pct:+0.51, color:"#34d399", mktCap:"$3.09T", sector:"Technology",    spark:[405,408,410,407,411,413,412,414,415,415] },
  { ticker:"GOOGL", name:"Alphabet Inc.",     price:178.20, change:-0.85, pct:-0.47, color:"#f87171", mktCap:"$2.21T", sector:"Technology",    spark:[182,181,180,179,178,179,177,178,179,178] },
  { ticker:"AMZN",  name:"Amazon.com",        price:202.10, change:+3.55, pct:+1.79, color:"#34d399", mktCap:"$2.09T", sector:"E-Commerce",    spark:[192,194,196,198,197,199,200,201,202,202] },
  { ticker:"META",  name:"Meta Platforms",    price:504.60, change:+6.20, pct:+1.24, color:"#34d399", mktCap:"$1.29T", sector:"Social Media",  spark:[490,492,496,498,500,499,502,503,504,504] },
  { ticker:"BRK.B", name:"Berkshire Hathaway",price:378.90, change:-1.10, pct:-0.29, color:"#f87171", mktCap:"$832B",  sector:"Financials",    spark:[382,381,380,379,378,379,377,378,379,378] },
];

const BLOG_POSTS = [
  { id:1, tag:"AI Research",    color:"#22d3ee", title:"How LSTM Networks Predict Stock Reversals 72 Hours Early",         date:"Mar 15, 2025", read:"8 min", author:"Dr. Anika Sharma", avatar:"AS", likes:342, comments:28, views:"12.4K", img:"📈", excerpt:"We trained our LSTM model on 14 years of tick data and earnings calls. Here's what we discovered about pattern recognition at market inflection points — and why traditional TA misses them." },
  { id:2, tag:"Strategy",       color:"#818cf8", title:"Building a Momentum Portfolio Using AI Confidence Scores",          date:"Mar 10, 2025", read:"6 min", author:"James Liu",         avatar:"JL", likes:218, comments:15, views:"8.1K",  img:"💼", excerpt:"A step-by-step walkthrough of constructing a momentum portfolio weighted by StockOracle confidence scores — backtested against SPY over 5 years." },
  { id:3, tag:"Market Insight", color:"#f472b6", title:"Sentiment Analysis: Why Twitter Predicted the NVDA Squeeze",       date:"Mar 5, 2025",  read:"5 min", author:"Priya Nair",       avatar:"PN", likes:567, comments:43, views:"21.7K", img:"🔥", excerpt:"Three days before NVDA jumped 18%, our NLP engine scored social sentiment at +94. Here's a breakdown of the signal and why it worked." },
  { id:4, tag:"Education",      color:"#fbbf24", title:"RSI vs. AI Confidence: Which Signal Should You Trust More?",        date:"Feb 28, 2025", read:"7 min", author:"Carlos Mendez",    avatar:"CM", likes:189, comments:21, views:"6.8K",  img:"⚖️", excerpt:"A deep-dive comparison between classic RSI indicator signals and our AI confidence score on the same dataset. The results might surprise you." },
  { id:5, tag:"AI Research",    color:"#22d3ee", title:"Earnings Call NLP: Detecting CEO Hedging Language in Real-Time",   date:"Feb 20, 2025", read:"9 min", author:"Dr. Anika Sharma", avatar:"AS", likes:421, comments:36, views:"15.2K", img:"🎙️", excerpt:"Language models trained on earnings call transcripts can detect hesitation and hedge words with 91% accuracy. We show you how." },
  { id:6, tag:"Portfolio",      color:"#34d399", title:"Reducing Drawdown by 40% with AI-Powered Stop-Loss Placement",     date:"Feb 14, 2025", read:"5 min", author:"Sarah Kim",        avatar:"SK", likes:303, comments:19, views:"9.3K",  img:"🛡️", excerpt:"Dynamic stop-loss levels powered by volatility prediction cut average drawdown by 40% in our backtests. Here's the exact methodology." },
];

const TEAM = [
  { name:"Dr. Anika Sharma", role:"CEO & Co-Founder",     avatar:"AS", g:"from-cyan-500 to-indigo-500",   bio:"Former Google DeepMind researcher, PhD in ML from MIT. 12 years in quantitative finance." },
  { name:"James Liu",        role:"CTO & Co-Founder",     avatar:"JL", g:"from-indigo-500 to-purple-500", bio:"Ex-Jane Street quant developer, MS Computer Science Stanford. Built HFT systems handling $2B daily." },
  { name:"Priya Nair",       role:"Head of Data Science", avatar:"PN", g:"from-purple-500 to-pink-500",   bio:"Previously at Two Sigma. Specialist in NLP and alternative data integration for equity prediction." },
  { name:"Carlos Mendez",    role:"Head of Product",      avatar:"CM", g:"from-pink-500 to-rose-500",     bio:"10 years in fintech product. Built trading tools used by 200K+ traders at Robinhood and Webull." },
  { name:"Sarah Kim",        role:"Head of Research",     avatar:"SK", g:"from-rose-500 to-orange-500",   bio:"Quant researcher, 8 years at hedge funds. Published 14 papers on predictive market microstructure." },
  { name:"Marcus Reed",      role:"VP Engineering",       avatar:"MR", g:"from-orange-500 to-amber-500",  bio:"15 years building real-time financial systems. Architected ultra-low-latency pipelines at Bloomberg." },
];

const TIMELINE = [
  { year:"2019", title:"Founded in San Francisco",    desc:"Dr. Sharma and Liu quit their jobs to build the AI prediction engine that would become StockOracle." },
  { year:"2020", title:"Seed Round — $4.2M",           desc:"Raised from a16z and First Round Capital. First 500 beta users achieve avg. 34% annual returns." },
  { year:"2021", title:"Series A — $18M",              desc:"Launched publicly. 10,000 users in week one. Featured in WSJ and Bloomberg." },
  { year:"2022", title:"Institutional Tier Launched",  desc:"Onboarded first hedge fund clients. API launched for quant firms. 50,000 active traders." },
  { year:"2023", title:"Series B — $55M",              desc:"Expanded to 40 global exchanges. Launched mobile apps. Crossed 100,000 active users." },
  { year:"2025", title:"120K+ Traders Worldwide",      desc:"94.2% avg prediction accuracy. $2.8B in assets analyzed daily. World's most trusted AI trading platform." },
];

const STATS = [
  { value:"94.2%", label:"Prediction Accuracy",  icon:"🎯", desc:"Backtested over 8 years" },
  { value:"$2.8B", label:"Assets Analyzed Daily", icon:"💰", desc:"Across 40+ exchanges" },
  { value:"120K+", label:"Active Traders",         icon:"👥", desc:"In 62 countries" },
  { value:"0.08s", label:"Avg Signal Latency",    icon:"⚡", desc:"Real-time WebSocket feeds" },
];

const FEATURES = [
  { icon:"🧠", title:"AI Prediction Engine",  desc:"LSTM neural networks trained on 10 years of market data, earnings reports, and sentiment analysis to deliver precise price forecasts." },
  { icon:"📡", title:"Real-Time Data Feed",    desc:"Live market feeds refreshed every 100ms with WebSocket connections to 50+ exchanges worldwide, zero delay." },
  { icon:"📊", title:"Advanced Charting",      desc:"Multi-timeframe charts with 50+ indicators: RSI, MACD, Bollinger Bands, Volume Profile, and custom script overlays." },
  { icon:"🔔", title:"Smart Alerts",           desc:"AI-powered price alerts that fire before significant moves — not after. SMS, push, and email delivery in under 0.1s." },
  { icon:"📰", title:"Sentiment Analysis",     desc:"NLP engine scans millions of news articles, Reddit posts, earnings calls, and SEC filings to score real-time market mood." },
  { icon:"🛡️", title:"Risk Scoring",          desc:"Every prediction ships with a confidence score, volatility rating, and auto-calculated stop-loss to keep your capital protected." },
];

const PLANS = [
  { name:"Starter",       price:"$29",  per:"/mo", features:["5 AI Predictions / day","Basic Charts","Email Alerts","1 Portfolio","Community Access"],                                                  cta:"Get Started",    accent:"#22d3ee" },
  { name:"Pro",           price:"$79",  per:"/mo", features:["Unlimited Predictions","Advanced Charts + 50 Indicators","SMS + Push Alerts","10 Portfolios","Sentiment Feed","API (1K req/day)"],         cta:"Start Free Trial",accent:"#818cf8", popular:true },
  { name:"Institutional", price:"$299", per:"/mo", features:["Everything in Pro","Unlimited API Access","White-Glove Onboarding","Custom AI Models","Dedicated Account Manager","SLA 99.99% Uptime"],   cta:"Contact Sales",  accent:"#f472b6" },
];

const FAQS = [
  { q:"How accurate are the AI predictions?", a:"Our models achieve 94.2% directional accuracy over a 7-day horizon, backtested across 8 years of market data on 500+ equities. Individual predictions include a confidence score so you always know the model's certainty level." },
  { q:"What data sources power the predictions?", a:"We ingest price & volume data from 40+ global exchanges, earnings call transcripts, SEC filings, news from 3,000+ sources, Reddit/X sentiment, options flow, and insider transaction reports — all synthesized in real time." },
  { q:"Is this financial advice?", a:"No. StockOracle is an AI-powered analytics tool, not a licensed financial advisor. All predictions are for informational and educational purposes only. Always do your own research before making investment decisions." },
  { q:"Can I cancel anytime?", a:"Yes. All plans are month-to-month with no lock-in contracts. Cancel at any time from your account settings and you'll retain access until the end of your billing period." },
  { q:"Do you offer an API?", a:"Yes! Pro plans include 1,000 API requests per day. Institutional plans have unlimited access. Check our API docs for endpoint references, code samples in Python, JS, and Go, and WebSocket streaming docs." },
];

// ─── auth context ─────────────────────────────────────────────────────────────
const AuthCtx = createContext(null);
const useAuth = () => useContext(AuthCtx);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [liked, setLiked] = useState({});
  const [saved, setSaved] = useState({});
  const [watchlist, setWatchlist] = useState(["AAPL","NVDA","MSFT"]);
  const [notifs, setNotifs] = useState([
    { id:1, text:"NVDA hit your price target of $870", time:"2m ago",  read:false, icon:"🎯" },
    { id:2, text:"New AI signal: AAPL BUY — 91% confidence", time:"15m ago", read:false, icon:"🧠" },
    { id:3, text:"Your portfolio is up 3.2% today", time:"1h ago",  read:true,  icon:"📈" },
    { id:4, text:"TSLA alert: fell below $250 support", time:"3h ago",  read:true,  icon:"🔔" },
  ]);

  const login = (userData) => setUser(userData);
  const logout = () => setUser(null);
  const toggleLike = id => { if(!user) return false; setLiked(p=>({...p,[id]:!p[id]})); return true; };
  const toggleSave = id => { if(!user) return false; setSaved(p=>({...p,[id]:!p[id]})); return true; };
  const toggleWatch= t  => setWatchlist(p => p.includes(t) ? p.filter(x=>x!==t) : [...p,t]);
  const markRead   = ()  => setNotifs(p=>p.map(n=>({...n,read:true})));
  const unread     = notifs.filter(n=>!n.read).length;

  return (
    <AuthCtx.Provider value={{ user, login, logout, liked, saved, watchlist, toggleLike, toggleSave, toggleWatch, notifs, markRead, unread }}>
      {children}
    </AuthCtx.Provider>
  );
}

// ─── shared components ────────────────────────────────────────────────────────
const Spark = ({ data, color="#22d3ee", h=36 }) => {
  const mx=Math.max(...data), mn=Math.min(...data);
  const pts=data.map((v,i)=>`${(i/(data.length-1))*200},${h-((v-mn)/(mx-mn||1))*h}`).join(" ");
  return (
    <svg viewBox={`0 0 200 ${h}`} style={{height:h,width:"100%",display:"block"}}>
      <polyline fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={pts}/>
    </svg>
  );
};

const Pill = ({ children, color="#22d3ee", sm }) => (
  <span style={{background:`${color}18`,color,fontSize:sm?".65rem":".72rem",fontWeight:700,padding:sm?"2px 8px":"3px 11px",borderRadius:99,display:"inline-flex",alignItems:"center",border:`1px solid ${color}28`,letterSpacing:".02em"}}>{children}</span>
);

const SH = ({ eye, title, sub }) => (
  <div style={{textAlign:"center",marginBottom:"3.5rem"}}>
    <Pill color="#22d3ee">{eye}</Pill>
    <div className="section-h" style={{color:"#fff",fontWeight:900,marginTop:"1rem",marginBottom:sub?".9rem":0}}>{title}</div>
    {sub && <p style={{color:"#64748b",maxWidth:"38rem",margin:"0 auto",lineHeight:1.7,fontSize:".95rem"}}>{sub}</p>}
  </div>
);

const Spin = ({s=18}) => <div style={{width:s,height:s,border:`2px solid rgba(255,255,255,.15)`,borderTop:"2px solid #fff",borderRadius:"50%",animation:"spin360 .75s linear infinite",flexShrink:0}}/>;

function useInView(thr=0.12) {
  const ref=useRef(null);
  const [vis,setVis]=useState(false);
  useEffect(()=>{
    const o=new IntersectionObserver(([e])=>{if(e.isIntersecting)setVis(true);},{threshold:thr});
    if(ref.current)o.observe(ref.current);
    return ()=>o.disconnect();
  },[thr]);
  return [ref,vis];
}

// ─── auth modal ───────────────────────────────────────────────────────────────
function AuthModal({ mode, onClose, onSwitch }) {
  const { login } = useAuth();
  const [form, setForm] = useState({ name:"", email:"", password:"", confirm:"" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const isLogin = mode === "login";
  const set = k => e => setForm(f=>({...f,[k]:e.target.value}));

  const submit = async () => {
    setErr("");
    if(!form.email || !form.password) return setErr("Please fill all required fields.");
    if(!isLogin && !form.name) return setErr("Please enter your full name.");
    if(!isLogin && form.password !== form.confirm) return setErr("Passwords do not match.");
    if(!form.email.includes("@")) return setErr("Please enter a valid email address.");
    if(form.password.length < 6) return setErr("Password must be at least 6 characters.");

    setLoading(true);
    try {
      const endpoint = isLogin ? `${API_BASE}/auth/login/` : `${API_BASE}/auth/register/`;
      const payload = isLogin
        ? { username: form.email, password: form.password }
        : { username: form.email, email: form.email, password: form.password, password2: form.confirm };

      console.log("Auth request", { endpoint, payload });
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text || "{}");
      } catch (err) {
        data = { rawText: text };
      }
      console.log("Auth response", { status: res.status, ok: res.ok, data });

      if (!res.ok) {
        setErr(typeof data === "object" && data.detail ? data.detail : JSON.stringify(data));
        return;
      }

      const username = data.user?.username || data.username || form.email.split("@")[0];
      const email = data.user?.email || data.email || form.email;
      login({ name: username, email, avatar: username.slice(0, 2).toUpperCase(), plan: "Pro", joined: "March 2025" });
      setDone(true);
      setTimeout(onClose, 1000);
    } catch (error) {
      setErr(error.message || "Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  const socialLogin = (name, email) => { login({ name, email, avatar: name.slice(0,2).toUpperCase(), plan:"Pro", joined:"March 2025" }); setDone(true); setTimeout(onClose, 800); };
  const onBack = e => { if(e.target === e.currentTarget) onClose(); };

  return (
    <div onClick={onBack} style={{position:"fixed",inset:0,zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem",background:"rgba(0,0,0,.78)",backdropFilter:"blur(14px)"}}>
      <div className="aPop" style={{position:"relative",width:"100%",maxWidth:440,background:"#08111f",border:"1px solid rgba(255,255,255,.1)",borderRadius:24,padding:"clamp(1.5rem,5vw,2.2rem)",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-80,right:-80,width:220,height:220,borderRadius:"50%",background:"#22d3ee",opacity:.07,filter:"blur(60px)",pointerEvents:"none"}}/>
        <div style={{position:"absolute",bottom:-80,left:-80,width:200,height:200,borderRadius:"50%",background:"#818cf8",opacity:.07,filter:"blur(60px)",pointerEvents:"none"}}/>
        <div style={{position:"relative"}}>
          <button onClick={onClose} style={{position:"absolute",top:-4,right:-4,width:32,height:32,borderRadius:"50%",background:"rgba(255,255,255,.06)",color:"#94a3b8",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center",transition:"all .2s"}} onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,.12)"} onMouseOut={e=>e.currentTarget.style.background="rgba(255,255,255,.06)"}>✕</button>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:24}}>
            <div className="g-btn" style={{width:36,height:36,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:16}}>S</div>
            <span style={{color:"#fff",fontWeight:900,fontSize:"1.2rem"}}>Stock<span style={{color:"#22d3ee"}}>Oracle</span></span>
          </div>
          {done ? (
            <div className="aUp" style={{textAlign:"center",padding:"2rem 0"}}>
              <div style={{fontSize:"3.5rem",marginBottom:12}}>🎉</div>
              <div style={{color:"#fff",fontWeight:800,fontSize:"1.2rem"}}>{isLogin?"Welcome back!":"Account created!"}</div>
              <div style={{color:"#64748b",fontSize:".85rem",marginTop:6}}>Redirecting you to the platform…</div>
            </div>
          ) : (
            <>
              <h2 style={{color:"#fff",fontWeight:900,fontSize:"1.4rem",marginBottom:4}}>{isLogin?"Sign in to your account":"Create your account"}</h2>
              <p style={{color:"#64748b",fontSize:".85rem",marginBottom:22}}>{isLogin?"Welcome back, trader.":"Start predicting markets with AI — free for 14 days."}</p>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:18}}>
                {[{label:"🌐 Google",name:"Google User",email:"user@gmail.com"},{label:"🐙 GitHub",name:"GitHub User",email:"user@github.com"}].map(s=>(
                  <button key={s.label} onClick={()=>socialLogin(s.name,s.email)}
                    style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",color:"#cbd5e1",padding:"10px",borderRadius:12,fontWeight:600,fontSize:".82rem",transition:"all .2s"}}
                    onMouseOver={e=>{e.currentTarget.style.background="rgba(255,255,255,.09)";e.currentTarget.style.borderColor="rgba(255,255,255,.2)"}}
                    onMouseOut={e=>{e.currentTarget.style.background="rgba(255,255,255,.05)";e.currentTarget.style.borderColor="rgba(255,255,255,.1)"}}>
                    {s.label}
                  </button>
                ))}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
                <div style={{flex:1,height:1,background:"rgba(255,255,255,.08)"}}/>
                <span style={{color:"#475569",fontSize:".75rem"}}>OR</span>
                <div style={{flex:1,height:1,background:"rgba(255,255,255,.08)"}}/>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:12}}>
                {!isLogin && <InputF label="Full Name" value={form.name} onChange={set("name")} placeholder="John Doe" />}
                <InputF label="Email" type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" />
                <InputF label="Password" type="password" value={form.password} onChange={set("password")} placeholder="Min. 6 characters" />
                {!isLogin && <InputF label="Confirm Password" type="password" value={form.confirm} onChange={set("confirm")} placeholder="Repeat password" />}
              </div>
              {err && <div className="aUp" style={{marginTop:12,padding:"10px 14px",background:"rgba(248,113,113,.1)",border:"1px solid rgba(248,113,113,.25)",borderRadius:10,color:"#fca5a5",fontSize:".82rem"}}>{err}</div>}
              <button onClick={submit} disabled={loading}
                style={{width:"100%",marginTop:18,padding:"13px",borderRadius:12,fontWeight:800,fontSize:".9rem",display:"flex",alignItems:"center",justifyContent:"center",gap:8,transition:"opacity .2s",opacity:loading?.65:1}}
                className="g-btn" onMouseOver={e=>!loading&&(e.currentTarget.style.opacity=".88")} onMouseOut={e=>(e.currentTarget.style.opacity="1")}>
                <span style={{color:"#fff"}}>{loading ? <><Spin s={16}/> {isLogin?"Signing in…":"Creating account…"}</> : isLogin?"Sign In →":"Create Account →"}</span>
              </button>
              <p style={{textAlign:"center",color:"#475569",fontSize:".78rem",marginTop:16}}>
                {isLogin?"Don't have an account?":"Already have an account?"}{" "}
                <button onClick={onSwitch} style={{color:"#22d3ee",fontWeight:700,fontSize:".78rem"}} onMouseOver={e=>e.currentTarget.style.color="#67e8f9"} onMouseOut={e=>e.currentTarget.style.color="#22d3ee"}>
                  {isLogin?"Sign Up Free":"Sign In"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function InputF({ label, type="text", value, onChange, placeholder }) {
  const [focus,setFocus]=useState(false);
  return (
    <div>
      <label style={{color:"#64748b",fontSize:".72rem",fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",display:"block",marginBottom:6}}>{label}</label>
      <input type={type} value={value} onChange={onChange} placeholder={placeholder}
        onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)}
        style={{width:"100%",background:"rgba(255,255,255,.04)",border:`1px solid ${focus?"rgba(34,211,238,.4)":"rgba(255,255,255,.08)"}`,borderRadius:12,padding:"11px 14px",color:"#fff",fontSize:".88rem",transition:"border-color .2s"}}/>
    </div>
  );
}

// ─── nav ──────────────────────────────────────────────────────────────────────
function Nav({ page, setPage, openAuth }) {
  const { user, logout, notifs, markRead, unread } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mob, setMob] = useState(false);
  const [nOpen, setNOpen] = useState(false);
  const [pOpen, setPOpen] = useState(false);
  const nRef = useRef(null), pRef = useRef(null);

  useEffect(() => { const h=()=>setScrolled(window.scrollY>36); window.addEventListener("scroll",h); return ()=>window.removeEventListener("scroll",h); }, []);
  useEffect(() => {
    const h=e=>{ if(nRef.current&&!nRef.current.contains(e.target))setNOpen(false); if(pRef.current&&!pRef.current.contains(e.target))setPOpen(false); };
    document.addEventListener("mousedown",h); return ()=>document.removeEventListener("mousedown",h);
  },[]);

  const links = [
    { label:"Features", go:()=>{ setPage("home"); setTimeout(()=>document.getElementById("features")?.scrollIntoView({behavior:"smooth"}),80); }},
    { label:"Markets",  go:()=>{ setPage("home"); setTimeout(()=>document.getElementById("markets")?.scrollIntoView({behavior:"smooth"}),80); }},
    { label:"Pricing",  go:()=>{ setPage("home"); setTimeout(()=>document.getElementById("pricing")?.scrollIntoView({behavior:"smooth"}),80); }},
    { label:"Blog",     go:()=>setPage("blog") },
    { label:"About",    go:()=>setPage("about") },
  ];

  const navSt = { position:"fixed",top:0,left:0,right:0,zIndex:100,transition:"all .3s ease",
    background: scrolled?"rgba(5,11,24,.92)":"transparent",
    backdropFilter: scrolled?"blur(24px)":"none",
    borderBottom: scrolled?"1px solid rgba(255,255,255,.06)":"none",
    boxShadow: scrolled?"0 4px 40px rgba(0,0,0,.4)":"none",
  };

  return (
    <>
      <nav style={navSt}>
        <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)",display:"flex",alignItems:"center",justifyContent:"space-between",height:66}}>
          <button onClick={()=>setPage("home")} style={{display:"flex",alignItems:"center",gap:10,flexShrink:0}}>
            <div className="g-btn" style={{width:36,height:36,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:15,boxShadow:"0 4px 16px rgba(34,211,238,.3)"}}>S</div>
            <span style={{color:"#fff",fontWeight:900,fontSize:"1.15rem",letterSpacing:"-.01em"}}>Stock<span style={{color:"#22d3ee"}}>Oracle</span></span>
          </button>
          <div style={{display:"flex",alignItems:"center",gap:28}} className="hide-mobile">
            {links.map(l => (
              <button key={l.label} onClick={l.go} className="ulnk"
                style={{color: page===l.label.toLowerCase()?"#22d3ee":"#94a3b8",fontWeight:500,fontSize:".88rem",letterSpacing:".01em",transition:"color .2s",padding:"4px 0"}}
                onMouseOver={e=>e.currentTarget.style.color="#fff"} onMouseOut={e=>e.currentTarget.style.color=page===l.label.toLowerCase()?"#22d3ee":"#94a3b8"}>
                {l.label}
              </button>
            ))}
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8}} className="hide-mobile">
            {user ? (
              <>
                <div ref={nRef} style={{position:"relative"}}>
                  <button onClick={()=>{ setNOpen(!nOpen); if(!nOpen) markRead(); }} style={{width:38,height:38,borderRadius:10,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,position:"relative",transition:"all .2s"}} onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,.09)"} onMouseOut={e=>e.currentTarget.style.background="rgba(255,255,255,.05)"}>
                    🔔
                    {unread>0&&<span style={{position:"absolute",top:-4,right:-4,width:16,height:16,borderRadius:"50%",background:"#ef4444",color:"#fff",fontSize:".6rem",fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center"}}>{unread}</span>}
                  </button>
                  {nOpen && (
                    <div className="aSlide" style={{position:"absolute",right:0,top:48,width:320,background:"#0d1829",border:"1px solid rgba(255,255,255,.1)",borderRadius:18,boxShadow:"0 20px 60px rgba(0,0,0,.5)",overflow:"hidden",zIndex:200}}>
                      <div style={{padding:"14px 18px",borderBottom:"1px solid rgba(255,255,255,.06)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                        <span style={{color:"#fff",fontWeight:700,fontSize:".85rem"}}>Notifications</span>
                        <span style={{color:"#475569",fontSize:".72rem"}}>All read ✓</span>
                      </div>
                      {notifs.map(n=>(
                        <div key={n.id} style={{padding:"12px 18px",borderBottom:"1px solid rgba(255,255,255,.04)",display:"flex",gap:12,alignItems:"flex-start",opacity:n.read?.6:1,transition:"background .15s"}} onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,.03)"} onMouseOut={e=>e.currentTarget.style.background="transparent"}>
                          <span style={{fontSize:18,flexShrink:0}}>{n.icon}</span>
                          <div><div style={{color:"#cbd5e1",fontSize:".78rem",lineHeight:1.5}}>{n.text}</div><div style={{color:"#475569",fontSize:".68rem",marginTop:3}}>{n.time}</div></div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div ref={pRef} style={{position:"relative"}}>
                  <button onClick={()=>setPOpen(!pOpen)} style={{display:"flex",alignItems:"center",gap:8,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:12,padding:"6px 12px 6px 6px",transition:"all .2s"}} onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,.09)"} onMouseOut={e=>e.currentTarget.style.background="rgba(255,255,255,.05)"}>
                    <div className="g-btn" style={{width:28,height:28,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".7rem",fontWeight:900}}>{user.avatar}</div>
                    <span style={{color:"#fff",fontSize:".85rem",fontWeight:600}}>{user.name.split(" ")[0]}</span>
                    <span style={{color:"#475569",fontSize:".7rem"}}>▾</span>
                  </button>
                  {pOpen && (
                    <div className="aSlide" style={{position:"absolute",right:0,top:48,width:220,background:"#0d1829",border:"1px solid rgba(255,255,255,.1)",borderRadius:18,boxShadow:"0 20px 60px rgba(0,0,0,.5)",overflow:"hidden",zIndex:200}}>
                      <div style={{padding:"14px 16px",borderBottom:"1px solid rgba(255,255,255,.06)"}}>
                        <div style={{color:"#fff",fontWeight:700,fontSize:".88rem"}}>{user.name}</div>
                        <div style={{color:"#475569",fontSize:".72rem",margin:"2px 0 6px"}}>{user.email}</div>
                        <Pill color="#818cf8" sm>{user.plan} Plan</Pill>
                      </div>
                      {[{i:"👤",l:"Profile",a:()=>{setPage("profile");setPOpen(false);}},{i:"📊",l:"Dashboard",a:()=>{setPage("dashboard");setPOpen(false);}},{i:"🔔",l:"Alerts"},{i:"🔑",l:"API Keys"},{i:"⚙️",l:"Settings"}].map(m=>(
                        <button key={m.l} onClick={m.a} style={{width:"100%",textAlign:"left",display:"flex",alignItems:"center",gap:10,padding:"11px 16px",color:"#94a3b8",fontSize:".83rem",transition:"all .2s"}} onMouseOver={e=>{e.currentTarget.style.color="#fff";e.currentTarget.style.background="rgba(255,255,255,.04)"}} onMouseOut={e=>{e.currentTarget.style.color="#94a3b8";e.currentTarget.style.background="transparent"}}>
                          <span>{m.i}</span>{m.l}
                        </button>
                      ))}
                      <button onClick={()=>{logout();setPOpen(false);}} style={{width:"100%",textAlign:"left",display:"flex",alignItems:"center",gap:10,padding:"11px 16px",color:"#f87171",fontSize:".83rem",borderTop:"1px solid rgba(255,255,255,.06)",transition:"all .2s"}} onMouseOver={e=>e.currentTarget.style.background="rgba(248,113,113,.08)"} onMouseOut={e=>e.currentTarget.style.background="transparent"}>
                        <span>🚪</span>Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <button onClick={()=>openAuth("login")} style={{color:"#94a3b8",fontWeight:600,fontSize:".88rem",padding:"8px 14px",transition:"color .2s"}} onMouseOver={e=>e.currentTarget.style.color="#fff"} onMouseOut={e=>e.currentTarget.style.color="#94a3b8"}>Sign In</button>
                <button onClick={()=>openAuth("signup")} className="g-btn" style={{color:"#fff",fontWeight:700,fontSize:".85rem",padding:"9px 20px",borderRadius:12,boxShadow:"0 4px 20px rgba(34,211,238,.22)",transition:"opacity .2s"}} onMouseOver={e=>e.currentTarget.style.opacity=".88"} onMouseOut={e=>e.currentTarget.style.opacity="1"}>
                  Start Free Trial
                </button>
              </>
            )}
          </div>
          <button onClick={()=>setMob(!mob)} className="show-mobile" style={{padding:8,display:"flex",flexDirection:"column",gap:5}}>
            {[0,1,2].map(i=>(
              <div key={i} style={{width:22,height:2,background:"#94a3b8",borderRadius:99,transition:"all .25s ease",
                transform: mob ? (i===0?"rotate(45deg) translateY(7px)":i===2?"rotate(-45deg) translateY(-7px)":"none") : "none",
                opacity: mob&&i===1?0:1
              }}/>
            ))}
          </button>
        </div>
        <div style={{overflow:"hidden",maxHeight:mob?"460px":"0",transition:"max-height .3s ease",background:"rgba(5,11,24,.97)",backdropFilter:"blur(24px)",borderTop:mob?"1px solid rgba(255,255,255,.06)":"none"}}>
          <div style={{padding:"1.2rem 1.5rem",display:"flex",flexDirection:"column",gap:4}}>
            {links.map(l=>(
              <button key={l.label} onClick={()=>{l.go();setMob(false);}} style={{textAlign:"left",padding:"10px 0",color:"#94a3b8",fontWeight:500,fontSize:".92rem",borderBottom:"1px solid rgba(255,255,255,.04)",transition:"color .2s"}} onMouseOver={e=>e.currentTarget.style.color="#22d3ee"} onMouseOut={e=>e.currentTarget.style.color="#94a3b8"}>{l.label}</button>
            ))}
            {user ? (
              <>
                <button onClick={()=>{setPage("profile");setMob(false);}} style={{textAlign:"left",padding:"10px 0",color:"#94a3b8",fontSize:".92rem",borderBottom:"1px solid rgba(255,255,255,.04)"}}>👤 Profile</button>
                <button onClick={()=>{setPage("dashboard");setMob(false);}} style={{textAlign:"left",padding:"10px 0",color:"#94a3b8",fontSize:".92rem",borderBottom:"1px solid rgba(255,255,255,.04)"}}>📊 Dashboard</button>
                <button onClick={()=>{logout();setMob(false);}} style={{textAlign:"left",padding:"10px 0",color:"#f87171",fontSize:".92rem",fontWeight:600}}>🚪 Sign Out</button>
              </>
            ) : (
              <div style={{display:"flex",flexDirection:"column",gap:10,marginTop:8}}>
                <button onClick={()=>{openAuth("login");setMob(false);}} style={{padding:"11px",borderRadius:12,border:"1px solid rgba(255,255,255,.1)",color:"#fff",fontWeight:600,fontSize:".88rem"}}>Sign In</button>
                <button onClick={()=>{openAuth("signup");setMob(false);}} className="g-btn" style={{padding:"11px",borderRadius:12,color:"#fff",fontWeight:700,fontSize:".88rem"}}>Start Free Trial</button>
              </div>
            )}
          </div>
        </div>
      </nav>
      <style>{`.hide-mobile{display:flex}.show-mobile{display:none}@media(max-width:768px){.hide-mobile{display:none!important}.show-mobile{display:flex!important}}`}</style>
    </>
  );
}

// ─── prediction card (wired to real Django backend) ───────────────────────────
function PredictionCard() {
  const [ticker,   setTicker]   = useState("AAPL");
  const [pred,     setPred]     = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState(null);
  const [phase,    setPhase]    = useState("");   // loading phase label
  const [apiMode,  setApiMode]  = useState(true); // true = real API, false = demo

  const PHASES = [
    "Fetching 2 years of OHLCV data…",
    "Engineering RSI, MACD, Bollinger features…",
    "Training LSTM neural network…",
    "Running inference on latest window…",
    "Calculating confidence & price target…",
  ];

  const predict = useCallback(async () => {
    if (!ticker.trim()) return;
    setLoading(true); setPred(null); setError(null);

    // Cycle through phase labels while loading
    let phaseIdx = 0;
    setPhase(PHASES[0]);
    const phaseTimer = setInterval(() => {
      phaseIdx = (phaseIdx + 1) % PHASES.length;
      setPhase(PHASES[phaseIdx]);
    }, 2200);

    try {
      let result;
      if (apiMode) {
        result = await fetchPrediction(ticker);
        if (result.error) throw new Error(result.error);
      } else {
        // Demo mode — deterministic mock
        await new Promise(r => setTimeout(r, 2400));
        const up = ticker.charCodeAt(0) % 2 === 0;
        result = {
          direction:    up ? "BULLISH" : "BEARISH",
          confidence:   (Math.random() * 12 + 82).toFixed(1),
          price_delta:  (Math.random() * 8 + (up ? 2 : -7)).toFixed(2),
          current_price:(Math.random() * 200 + 100).toFixed(2),
          target_price: (Math.random() * 200 + 105).toFixed(2),
          timeframe:    "7 days",
          signal:       up ? "BUY" : "HOLD",
          risk:         "MODERATE",
          sparkline:    Array.from({length:10}, () => Math.random()*100),
          sources_scanned: 47,
        };
      }
      setPred(result);
    } catch (err) {
      // If the real API is unreachable, silently fall back to demo mode
      if (apiMode && (err.message.includes("fetch") || err.message.includes("NetworkError") || err.message.includes("Failed"))) {
        setApiMode(false);
        setError("Backend offline — showing demo prediction.");
        // retry in demo mode
        await new Promise(r => setTimeout(r, 1000));
        const up = ticker.charCodeAt(0) % 2 === 0;
        setPred({
          direction:    up ? "BULLISH" : "BEARISH",
          confidence:   (Math.random() * 12 + 82).toFixed(1),
          price_delta:  (Math.random() * 8 + (up ? 2 : -7)).toFixed(2),
          current_price:(Math.random() * 200 + 100).toFixed(2),
          target_price: (Math.random() * 200 + 105).toFixed(2),
          timeframe:    "7 days", signal: up ? "BUY" : "HOLD", risk: "MODERATE",
          sparkline:    Array.from({length:10}, () => Math.random()*100),
          sources_scanned: 47,
        });
        setError("⚠ Demo mode — start the Django backend for real predictions.");
      } else {
        setError(err.message || "Unknown error");
      }
    } finally {
      clearInterval(phaseTimer);
      setLoading(false);
      setPhase("");
    }
  }, [ticker, apiMode]);

  const signalColor = pred
    ? pred.signal === "BUY" ? "#34d399" : pred.signal === "SELL" ? "#f87171" : "#fbbf24"
    : "#22d3ee";

  const dirColor = pred
    ? pred.direction === "BULLISH" ? "#34d399" : "#f87171"
    : "#22d3ee";

  return (
    <div className="glass" style={{border:"1px solid rgba(255,255,255,.1)",borderRadius:24,padding:"clamp(1.2rem,4vw,1.8rem)",boxShadow:"0 24px 80px rgba(0,0,0,.5)"}}>
      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
        <span style={{color:"#64748b",fontSize:".72rem",fontWeight:700,letterSpacing:".1em",textTransform:"uppercase"}}>
          {apiMode ? "Live AI Prediction" : "Demo Mode"}
        </span>
        <div style={{display:"flex",alignItems:"center",gap:6,color:"#22d3ee",fontSize:".72rem",fontWeight:700}}>
          <div style={{width:6,height:6,borderRadius:"50%",background:"#22d3ee",animation:"glow 1.5s ease-in-out infinite"}}/>
          {apiMode ? "LIVE" : "DEMO"}
        </div>
      </div>

      {/* Input row */}
      <div style={{display:"flex",gap:10,marginBottom:18}}>
        <input value={ticker} onChange={e=>setTicker(e.target.value.toUpperCase())} maxLength={6} placeholder="AAPL"
          onKeyDown={e=>e.key==="Enter"&&predict()}
          style={{flex:1,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:12,padding:"12px 14px",color:"#fff",fontFamily:"monospace",fontSize:"1.1rem",fontWeight:700,letterSpacing:".15em",minWidth:0,transition:"border-color .2s"}}
          onFocus={e=>e.target.style.borderColor="rgba(34,211,238,.45)"} onBlur={e=>e.target.style.borderColor="rgba(255,255,255,.1)"}/>
        <button onClick={predict} disabled={loading} className="g-btn"
          style={{color:"#fff",fontWeight:800,padding:"12px 20px",borderRadius:12,opacity:loading?.65:1,display:"flex",alignItems:"center",gap:8,flexShrink:0,fontSize:".88rem",transition:"opacity .2s"}}>
          {loading ? <><Spin s={15}/> <span>…</span></> : "Predict"}
        </button>
      </div>

      {/* Loading state */}
      {loading && (
        <div style={{padding:"1.5rem 0",display:"flex",flexDirection:"column",alignItems:"center",gap:14}}>
          <div style={{position:"relative",width:52,height:52}}>
            <div style={{position:"absolute",inset:0,borderRadius:"50%",border:"3px solid rgba(34,211,238,.15)",borderTop:"3px solid #22d3ee",animation:"spin360 .9s linear infinite"}}/>
            <div style={{position:"absolute",inset:6,borderRadius:"50%",border:"3px solid rgba(129,140,248,.15)",borderBottom:"3px solid #818cf8",animation:"spin360 1.3s linear infinite reverse"}}/>
          </div>
          <span className="pred-progress" style={{color:"#64748b",fontSize:".78rem",textAlign:"center",maxWidth:260}}>{phase}</span>
          <div style={{width:"100%",height:3,background:"rgba(255,255,255,.06)",borderRadius:99,overflow:"hidden"}}>
            <div className="g-btn pred-progress" style={{height:"100%",width:"60%",borderRadius:99}}/>
          </div>
        </div>
      )}

      {/* Error banner */}
      {error && !loading && (
        <div className="aUp" style={{marginBottom:12,padding:"10px 14px",background:"rgba(251,191,36,.07)",border:"1px solid rgba(251,191,36,.2)",borderRadius:10,color:"#fbbf24",fontSize:".75rem"}}>{error}</div>
      )}

      {/* Result */}
      {pred && !loading && (
        <div className="aUp">
          {/* Direction badge */}
          <div style={{borderRadius:16,padding:"16px",border:`1px solid ${dirColor}28`,background:`${dirColor}0a`,marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div>
                <div style={{color:dirColor,fontWeight:900,fontSize:"1.8rem",marginBottom:4}}>
                  {pred.direction === "BULLISH" ? "BULLISH ↑" : "BEARISH ↓"}
                </div>
                <div style={{color:"#64748b",fontSize:".8rem"}}>{ticker.toUpperCase()} · {pred.timeframe} outlook</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{color:"#fff",fontWeight:900,fontSize:"1rem"}}>${pred.current_price}</div>
                <div style={{color:"#475569",fontSize:".7rem"}}>current</div>
              </div>
            </div>
          </div>

          {/* Metrics grid */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:12}}>
            {[
              {l:"AI Confidence", v:`${pred.confidence}%`, c:"#22d3ee", bar:true},
              {l:"Price Target Δ", v:`${parseFloat(pred.price_delta)>0?"+":""}${pred.price_delta}%`, c:dirColor},
              {l:"Signal", v:pred.signal, c:signalColor},
            ].map(m=>(
              <div key={m.l} style={{background:"rgba(255,255,255,.04)",borderRadius:14,padding:"12px 10px",border:"1px solid rgba(255,255,255,.06)",textAlign:"center"}}>
                <div style={{color:"#475569",fontSize:".65rem",marginBottom:5}}>{m.l}</div>
                <div style={{color:m.c,fontWeight:900,fontSize:"1.1rem"}}>{m.v}</div>
                {m.bar && (
                  <div style={{marginTop:6,height:3,background:"rgba(255,255,255,.08)",borderRadius:99,overflow:"hidden"}}>
                    <div className="g-btn" style={{height:"100%",width:`${pred.confidence}%`,borderRadius:99,transition:"width 1.2s ease"}}/>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Sparkline from real data */}
          {pred.sparkline && pred.sparkline.length > 0 && (
            <div style={{marginBottom:10}}>
              <Spark data={pred.sparkline} color={dirColor} h={36}/>
            </div>
          )}

          {/* Target + risk row */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
            <div style={{background:"rgba(255,255,255,.04)",borderRadius:12,padding:"10px 12px",border:"1px solid rgba(255,255,255,.06)"}}>
              <div style={{color:"#475569",fontSize:".65rem",marginBottom:3}}>Target Price</div>
              <div style={{color:"#fff",fontWeight:900,fontSize:"1rem"}}>${pred.target_price}</div>
            </div>
            <div style={{background:"rgba(255,255,255,.04)",borderRadius:12,padding:"10px 12px",border:"1px solid rgba(255,255,255,.06)"}}>
              <div style={{color:"#475569",fontSize:".65rem",marginBottom:3}}>Risk Level</div>
              <div style={{color:pred.risk==="LOW"?"#34d399":pred.risk==="HIGH"?"#f87171":"#fbbf24",fontWeight:900,fontSize:"1rem"}}>{pred.risk}</div>
            </div>
          </div>

          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div style={{color:"#334155",fontSize:".65rem"}}>⚠ Educational only — not financial advice.</div>
            <div style={{color:"#334155",fontSize:".65rem"}}>📡 {pred.sources_scanned} sources</div>
          </div>
        </div>
      )}

      {!pred && !loading && (
        <div style={{textAlign:"center",color:"#334155",padding:"1.5rem 0",fontSize:".82rem"}}>Enter a ticker and hit Predict to get a real LSTM signal.</div>
      )}
    </div>
  );
}

// ─── hero section ─────────────────────────────────────────────────────────────
function Hero({ openAuth }) {
  const [particles] = useState(()=>Array.from({length:22},(_,i)=>({id:i,x:Math.random()*100,y:Math.random()*100,s:Math.random()*2+1,d:3+Math.random()*7,dl:Math.random()*5})));

  return (
    <section style={{position:"relative",minHeight:"100svh",display:"flex",flexDirection:"column",overflow:"hidden",paddingTop:66}}>
      <div style={{position:"absolute",inset:0,background:"#050b18"}}/>
      <div className="grid-bg" style={{position:"absolute",inset:0}}/>
      <div style={{position:"absolute",inset:0,background:"linear-gradient(135deg,rgba(34,211,238,.08) 0%,transparent 50%,rgba(129,140,248,.08) 100%)"}}/>
      <div style={{position:"absolute",top:"20%",left:"25%",width:600,height:600,borderRadius:"50%",background:"rgba(34,211,238,.06)",filter:"blur(100px)",animation:"glow 8s ease-in-out infinite",pointerEvents:"none"}}/>
      <div style={{position:"absolute",bottom:"20%",right:"20%",width:500,height:500,borderRadius:"50%",background:"rgba(129,140,248,.06)",filter:"blur(100px)",animation:"glow 10s ease-in-out infinite",animationDelay:"3s",pointerEvents:"none"}}/>
      {particles.map(p=><div key={p.id} className="aFloat" style={{position:"absolute",left:`${p.x}%`,top:`${p.y}%`,width:p.s,height:p.s,borderRadius:"50%",background:"rgba(34,211,238,.3)",animationDuration:`${p.d}s`,animationDelay:`${p.dl}s`,pointerEvents:"none"}}/>)}

      <div style={{position:"relative",flex:1,display:"flex",alignItems:"center"}}>
        <div style={{maxWidth:1280,margin:"0 auto",padding:"3rem clamp(1rem,4vw,2rem)",width:"100%",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,440px),1fr))",gap:"clamp(2rem,5vw,4rem)",alignItems:"center"}}>

          {/* Left */}
          <div className="aL">
            <div style={{display:"inline-flex",alignItems:"center",gap:8,background:"rgba(34,211,238,.07)",border:"1px solid rgba(34,211,238,.18)",borderRadius:99,padding:"6px 14px",marginBottom:20}}>
              <div style={{width:8,height:8,borderRadius:"50%",background:"#22d3ee",animation:"glow 1.5s ease-in-out infinite"}}/>
              <span style={{color:"#22d3ee",fontSize:".72rem",fontWeight:700,letterSpacing:".1em",textTransform:"uppercase"}}>AI-Powered Market Intelligence</span>
            </div>
            <h1 className="hero-h" style={{color:"#fff",fontWeight:900,marginBottom:20}}>
              Predict<br/>
              <span className="g-text">Markets</span><br/>
              Before They<br/>
              Move
            </h1>
            <p style={{color:"#64748b",fontSize:"clamp(.9rem,2vw,1.05rem)",lineHeight:1.75,marginBottom:28,maxWidth:420}}>
              StockOracle uses a real LSTM neural network trained on live OHLCV data with <strong style={{color:"#e2e8f0"}}>RSI, MACD &amp; Bollinger</strong> features to forecast stock movements — powered by Django.
            </p>
            <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:32}}>
              <button onClick={()=>openAuth("signup")} className="g-btn"
                style={{color:"#fff",fontWeight:800,padding:"14px 28px",borderRadius:14,fontSize:".92rem",boxShadow:"0 8px 32px rgba(34,211,238,.28)",transition:"all .2s"}}
                onMouseOver={e=>{e.currentTarget.style.opacity=".88";e.currentTarget.style.transform="translateY(-1px)"}}
                onMouseOut={e=>{e.currentTarget.style.opacity="1";e.currentTarget.style.transform="none"}}>
                Start Free Trial →
              </button>
              <button style={{color:"#94a3b8",fontWeight:600,padding:"14px 28px",borderRadius:14,border:"1px solid rgba(255,255,255,.1)",fontSize:".92rem",background:"rgba(255,255,255,.03)",transition:"all .2s"}}
                onMouseOver={e=>{e.currentTarget.style.color="#fff";e.currentTarget.style.borderColor="rgba(255,255,255,.22)"}}
                onMouseOut={e=>{e.currentTarget.style.color="#94a3b8";e.currentTarget.style.borderColor="rgba(255,255,255,.1)"}}>
                ▶ Watch Demo
              </button>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
              <div style={{display:"flex"}}>
                {["EK","JL","MR","AS","TW"].map((a,i)=>(
                  <div key={i} style={{width:34,height:34,borderRadius:"50%",border:"2px solid #050b18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:".65rem",fontWeight:900,color:"#fff",marginLeft:i>0?-10:0,zIndex:5-i,background:`hsl(${i*45+170},50%,40%)`}}>{a}</div>
                ))}
              </div>
              <div>
                <div style={{color:"#fff",fontWeight:700,fontSize:".85rem"}}>120,000+ traders</div>
                <div style={{color:"#475569",fontSize:".72rem"}}>trust StockOracle daily</div>
              </div>
              <div style={{display:"flex",gap:2,alignItems:"center"}}>
                {[1,2,3,4,5].map(s=><span key={s} style={{color:"#fbbf24",fontSize:".85rem"}}>★</span>)}
                <span style={{color:"#475569",fontSize:".72rem",marginLeft:4}}>4.9/5</span>
              </div>
            </div>
          </div>

          {/* Right — real prediction card */}
          <div className="aR">
            <PredictionCard />

            {/* Mini ticker strip */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginTop:12}}>
              {STOCKS.slice(0,4).map(s=>(
                <div key={s.ticker} className="glass" style={{border:"1px solid rgba(255,255,255,.06)",borderRadius:14,padding:"10px 10px 8px"}}>
                  <div style={{color:"#fff",fontWeight:800,fontSize:".75rem"}}>{s.ticker}</div>
                  <div style={{color:"#64748b",fontSize:".65rem",margin:"2px 0"}}>${s.price}</div>
                  <div style={{color:s.color,fontWeight:700,fontSize:".72rem"}}>{s.pct>0?"+":""}{s.pct}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Ticker tape */}
      <div style={{borderTop:"1px solid rgba(255,255,255,.04)",background:"rgba(0,0,0,.25)",backdropFilter:"blur(12px)",padding:"10px 0",overflow:"hidden",flexShrink:0}}>
        <div className="aTicker" style={{display:"flex",whiteSpace:"nowrap"}}>
          {[...STOCKS,...STOCKS].map((s,i)=>(
            <span key={i} style={{display:"inline-flex",alignItems:"center",gap:12,padding:"0 24px",fontSize:".82rem"}}>
              <span style={{color:"#fff",fontWeight:800}}>{s.ticker}</span>
              <span style={{color:"#64748b"}}>${s.price}</span>
              <span style={{color:s.color,fontWeight:700}}>{s.pct>0?"+":""}{s.pct}%</span>
              <span style={{color:"#1e293b"}}>|</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── remaining sections (unchanged from original) ─────────────────────────────
function Stats() {
  const [ref,vis]=useInView(.15);
  return (
    <section ref={ref} style={{padding:"5rem clamp(1rem,4vw,2rem)",background:"linear-gradient(180deg,#050b18 0%,#070d1f 100%)"}}>
      <div style={{maxWidth:1280,margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:24}}>
        {STATS.map((s,i)=>(
          <div key={i} className="glass ch" style={{border:"1px solid rgba(255,255,255,.06)",borderRadius:20,padding:"28px 24px",textAlign:"center",transition:`all .6s ease ${i*90}ms`,opacity:vis?1:0,transform:vis?"none":"translateY(24px)"}}>
            <div style={{fontSize:"2rem",marginBottom:10}}>{s.icon}</div>
            <div className="g-text" style={{fontWeight:900,fontSize:"clamp(1.8rem,4vw,2.6rem)",marginBottom:4}}>{s.value}</div>
            <div style={{color:"#e2e8f0",fontWeight:600,fontSize:".88rem",marginBottom:3}}>{s.label}</div>
            <div style={{color:"#475569",fontSize:".72rem"}}>{s.desc}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Markets() {
  const [sel, setSel] = useState(STOCKS[0]);
  const [filter, setFilter] = useState("All");
  const { watchlist, toggleWatch, user } = useAuth();
  const filtered = STOCKS.filter(s=>filter==="All"||(filter==="Gainers"?s.pct>0:s.pct<0));

  return (
    <section id="markets" style={{padding:"5rem 0",background:"#070d1f"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <SH eye="Live Markets" title={<>Watch Every Move. <span className="g-text">Predict the Next.</span></>} sub="Real-time data for major equities with AI signals, confidence scoring, and interactive charts."/>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:20}}>
          <div>
            <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"}}>
              {["All","Gainers","Losers"].map(f=>(
                <button key={f} onClick={()=>setFilter(f)}
                  style={{padding:"7px 16px",borderRadius:99,fontWeight:700,fontSize:".78rem",transition:"all .2s",
                    ...(filter===f?{background:"linear-gradient(135deg,#22d3ee,#818cf8)",color:"#fff",boxShadow:"0 4px 16px rgba(34,211,238,.2)"}:{background:"rgba(255,255,255,.04)",color:"#64748b",border:"1px solid rgba(255,255,255,.07)"})
                  }}>
                  {f}
                </button>
              ))}
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {filtered.map(s=>(
                <button key={s.ticker} onClick={()=>setSel(s)}
                  style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",borderRadius:16,border:`1px solid ${sel.ticker===s.ticker?"rgba(34,211,238,.3)":"rgba(255,255,255,.05)"}`,background:sel.ticker===s.ticker?"rgba(255,255,255,.08)":"rgba(255,255,255,.02)",width:"100%",textAlign:"left",transition:"all .22s",cursor:"pointer"}}
                  onMouseOver={e=>{if(sel.ticker!==s.ticker){e.currentTarget.style.background="rgba(255,255,255,.05)";}}}
                  onMouseOut={e=>{if(sel.ticker!==s.ticker){e.currentTarget.style.background="rgba(255,255,255,.02)";}}}
                >
                  <div style={{width:38,height:38,borderRadius:10,background:"linear-gradient(135deg,#1e293b,#0f172a)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".7rem",fontWeight:900,flexShrink:0}}>{s.ticker.replace(".","").slice(0,3)}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{color:"#fff",fontWeight:700,fontSize:".85rem"}}>{s.ticker}</div>
                    <div style={{color:"#475569",fontSize:".7rem",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                  </div>
                  <div style={{width:60,flexShrink:0}}><Spark data={s.spark} color={s.color} h={28}/></div>
                  <div style={{textAlign:"right",flexShrink:0}}>
                    <div style={{color:"#fff",fontWeight:700,fontSize:".85rem"}}>${s.price}</div>
                    <div style={{color:s.color,fontWeight:700,fontSize:".72rem"}}>{s.pct>0?"+":""}{s.pct}%</div>
                  </div>
                  <button onClick={e=>{e.stopPropagation();if(user)toggleWatch(s.ticker);}}
                    style={{flexShrink:0,fontSize:"1rem",color:watchlist.includes(s.ticker)?"#fbbf24":"#334155",transition:"color .2s"}}
                    title={watchlist.includes(s.ticker)?"Remove from watchlist":"Add to watchlist"}>
                    {watchlist.includes(s.ticker)?"★":"☆"}
                  </button>
                </button>
              ))}
            </div>
          </div>
          <div className="glass" style={{border:"1px solid rgba(255,255,255,.08)",borderRadius:24,padding:"clamp(1.2rem,3vw,1.8rem)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:20,flexWrap:"wrap",gap:12}}>
              <div style={{display:"flex",alignItems:"center",gap:14}}>
                <div style={{width:48,height:48,borderRadius:14,background:"linear-gradient(135deg,#1e293b,#0f172a)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:".85rem",flexShrink:0}}>{sel.ticker.replace(".","").slice(0,3)}</div>
                <div>
                  <div style={{color:"#fff",fontWeight:900,fontSize:"1.3rem"}}>{sel.ticker}</div>
                  <div style={{color:"#475569",fontSize:".78rem"}}>{sel.name}</div>
                  <Pill color="#22d3ee" sm>{sel.sector}</Pill>
                </div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{color:"#fff",fontWeight:900,fontSize:"1.8rem"}}>${sel.price}</div>
                <div style={{color:sel.color,fontWeight:700,fontSize:".85rem"}}>{sel.change>0?"+":""}{sel.change} ({sel.pct>0?"+":""}{sel.pct}%)</div>
                <div style={{color:"#334155",fontSize:".72rem"}}>Mkt Cap: {sel.mktCap}</div>
              </div>
            </div>
            <div style={{background:"rgba(0,0,0,.25)",borderRadius:16,padding:16,marginBottom:16}}>
              <svg viewBox="0 0 400 120" style={{width:"100%",display:"block"}}>
                <defs>
                  <linearGradient id={`g-${sel.ticker}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={sel.color} stopOpacity=".4"/>
                    <stop offset="100%" stopColor={sel.color} stopOpacity="0"/>
                  </linearGradient>
                </defs>
                {(()=>{
                  const d=sel.spark,mx=Math.max(...d),mn=Math.min(...d);
                  const pts=d.map((v,i)=>[(i/(d.length-1))*380+10, 12+(1-(v-mn)/(mx-mn||1))*96]);
                  const poly=pts.map(p=>p.join(",")).join(" ");
                  const area=`M${pts[0].join(",")} `+pts.slice(1).map(p=>`L${p.join(",")}`).join(" ")+` L${pts[pts.length-1][0]},112 L${pts[0][0]},112 Z`;
                  return <>
                    <path d={area} fill={`url(#g-${sel.ticker})`}/>
                    <polyline fill="none" stroke={sel.color} strokeWidth="2.5" strokeLinecap="round" points={poly}/>
                    <circle cx={pts[pts.length-1][0]} cy={pts[pts.length-1][1]} r="4.5" fill={sel.color}/>
                    <circle cx={pts[pts.length-1][0]} cy={pts[pts.length-1][1]} r="10" fill={sel.color} opacity=".15"/>
                  </>;
                })()}
              </svg>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
              {[
                {l:"AI Signal",   v:sel.pct>0?"BUY":"HOLD",     c:sel.pct>0?"#34d399":"#fbbf24"},
                {l:"Confidence", v:`${(82+Math.abs(sel.pct)*2).toFixed(0)}%`,c:"#22d3ee"},
                {l:"Risk",       v:"MODERATE",                   c:"#f59e0b"},
              ].map(m=>(
                <div key={m.l} style={{background:"rgba(0,0,0,.25)",borderRadius:14,padding:"14px",textAlign:"center",border:"1px solid rgba(255,255,255,.05)"}}>
                  <div style={{color:"#475569",fontSize:".68rem",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>{m.l}</div>
                  <div style={{color:m.c,fontWeight:900,fontSize:"1.05rem"}}>{m.v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const [ref,vis]=useInView(.08);
  return (
    <section id="features" ref={ref} style={{padding:"5rem 0",background:"#050b18"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <SH eye="Capabilities" title={<>Everything You Need to <span className="g-text">Trade Smarter</span></>} sub="Six powerful modules working in concert to give you an institutional-grade edge."/>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,300px),1fr))",gap:18}}>
          {FEATURES.map((f,i)=>(
            <div key={i} className="glass ch" style={{border:"1px solid rgba(255,255,255,.06)",borderRadius:22,padding:"clamp(1.2rem,3vw,1.8rem)",cursor:"default",transition:`all .55s ease ${i*70}ms`,opacity:vis?1:0,transform:vis?"none":"translateY(28px)",position:"relative",overflow:"hidden"}}>
              <div style={{fontSize:"2.2rem",marginBottom:14}}>{f.icon}</div>
              <div style={{color:"#fff",fontWeight:700,fontSize:"1rem",marginBottom:10}}>{f.title}</div>
              <p style={{color:"#475569",fontSize:".83rem",lineHeight:1.7}}>{f.desc}</p>
              <div className="g-btn" style={{height:2,width:0,borderRadius:99,marginTop:18,transition:"width .45s ease"}} onMouseOver={e=>e.currentTarget.style.width="100%"} onMouseOut={e=>e.currentTarget.style.width="0"}/>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps=[{n:"01",title:"Connect",desc:"Link your brokerage or enter any ticker. 50+ global exchanges supported."},{n:"02",title:"AI Scans",desc:"Models analyze price action, news, earnings, and social sentiment simultaneously."},{n:"03",title:"Get Signal",desc:"Receive a clear BUY / SELL / HOLD with confidence score and price target."},{n:"04",title:"Trade Smart",desc:"Execute with built-in risk parameters. Track performance and refine your edge."}];
  const [ref,vis]=useInView(.1);
  return (
    <section ref={ref} style={{padding:"5rem 0",background:"#070d1f"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <SH eye="How It Works" title="Four Steps to Predictive Edge"/>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:24}}>
          {steps.map((s,i)=>(
            <div key={i} style={{textAlign:"center",transition:`all .6s ease ${i*110}ms`,opacity:vis?1:0,transform:vis?"none":"translateY(24px)"}}>
              <div className="g-btn" style={{width:56,height:56,margin:"0 auto 18px",borderRadius:16,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:"1.1rem",boxShadow:"0 8px 24px rgba(34,211,238,.22)"}}>{s.n}</div>
              <div style={{color:"#fff",fontWeight:700,fontSize:"1rem",marginBottom:8}}>{s.title}</div>
              <p style={{color:"#475569",fontSize:".83rem",lineHeight:1.65}}>{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  const T=[{name:"Sarah K.",role:"Hedge Fund Analyst",avatar:"SK",text:"StockOracle flagged NVDA's breakout 3 days early. We captured a 14% gain while everyone else was watching."},{name:"Marcus R.",role:"Retail Investor",avatar:"MR",text:"I was skeptical, but the prediction accuracy is genuinely impressive. Up 38% YTD following the signals."},{name:"Priya S.",role:"Quant Researcher",avatar:"PS",text:"The sentiment analysis layer is miles ahead of competition. Finally a tool built by people who understand markets."}];
  const [ref,vis]=useInView(.1);
  return (
    <section ref={ref} style={{padding:"5rem 0",background:"#050b18"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <SH eye="Social Proof" title="Trusted by Serious Traders"/>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,280px),1fr))",gap:18}}>
          {T.map((t,i)=>(
            <div key={i} className="glass ch" style={{border:"1px solid rgba(255,255,255,.06)",borderRadius:22,padding:"clamp(1.2rem,3vw,1.8rem)",transition:`all .55s ease ${i*80}ms`,opacity:vis?1:0,transform:vis?"none":"translateY(24px)"}}>
              <div style={{display:"flex",gap:2,marginBottom:14}}>{[1,2,3,4,5].map(s=><span key={s} style={{color:"#fbbf24"}}>★</span>)}</div>
              <p style={{color:"#cbd5e1",fontSize:".88rem",lineHeight:1.7,marginBottom:18,fontStyle:"italic"}}>"{t.text}"</p>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div className="g-btn" style={{width:38,height:38,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".72rem",fontWeight:900,flexShrink:0}}>{t.avatar}</div>
                <div>
                  <div style={{color:"#fff",fontWeight:700,fontSize:".85rem"}}>{t.name}</div>
                  <div style={{color:"#475569",fontSize:".72rem"}}>{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const [open,setOpen]=useState(null);
  return (
    <section style={{padding:"5rem 0",background:"#070d1f"}}>
      <div style={{maxWidth:820,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <SH eye="FAQ" title="Frequently Asked Questions" sub="Everything you need to know before you start trading smarter."/>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {FAQS.map((f,i)=>(
            <div key={i} style={{border:`1px solid ${open===i?"rgba(34,211,238,.28)":"rgba(255,255,255,.07)"}`,borderRadius:16,overflow:"hidden",transition:"border-color .25s"}}>
              <button onClick={()=>setOpen(open===i?null:i)} style={{width:"100%",textAlign:"left",padding:"18px 20px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,background:"transparent"}}>
                <span style={{color:"#e2e8f0",fontWeight:600,fontSize:".92rem",lineHeight:1.4}}>{f.q}</span>
                <span style={{color:"#22d3ee",fontSize:"1.1rem",flexShrink:0,transition:"transform .25s",transform:open===i?"rotate(45deg)":"none"}}>+</span>
              </button>
              <div style={{maxHeight:open===i?"300px":"0",overflow:"hidden",transition:"max-height .35s ease"}}>
                <p style={{padding:"0 20px 18px",color:"#64748b",fontSize:".86rem",lineHeight:1.75}}>{f.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing({ openAuth }) {
  const [annual, setAnnual] = useState(false);
  return (
    <section id="pricing" style={{padding:"5rem 0",background:"#050b18"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <SH eye="Pricing" title="Start Free. Scale as You Grow." sub="All plans include a 14-day free trial. No credit card required."/>
        <div style={{display:"flex",justifyContent:"center",alignItems:"center",gap:14,marginBottom:40}}>
          <span style={{color:annual?"#475569":"#e2e8f0",fontWeight:600,fontSize:".88rem"}}>Monthly</span>
          <button onClick={()=>setAnnual(!annual)} style={{width:48,height:26,borderRadius:99,background:annual?"linear-gradient(135deg,#22d3ee,#818cf8)":"rgba(255,255,255,.1)",border:"none",position:"relative",transition:"background .3s",cursor:"pointer"}}>
            <div style={{width:20,height:20,borderRadius:"50%",background:"#fff",position:"absolute",top:3,left:annual?24:4,transition:"left .3s",boxShadow:"0 2px 8px rgba(0,0,0,.3)"}}/>
          </button>
          <span style={{color:annual?"#e2e8f0":"#475569",fontWeight:600,fontSize:".88rem"}}>Annual <span style={{color:"#34d399",fontSize:".72rem",fontWeight:700}}>Save 20%</span></span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,280px),1fr))",gap:18,maxWidth:960,margin:"0 auto"}}>
          {PLANS.map((p,i)=>(
            <div key={i} style={{position:"relative",borderRadius:24,padding:"clamp(1.4rem,4vw,2rem)",border:`1px solid ${p.popular?"rgba(129,140,248,.4)":"rgba(255,255,255,.07)"}`,background:p.popular?"rgba(129,140,248,.06)":"rgba(255,255,255,.025)",transition:"transform .25s,box-shadow .25s",boxShadow:p.popular?"0 20px 60px rgba(129,140,248,.12)":"none"}}
              onMouseOver={e=>{e.currentTarget.style.transform="translateY(-5px)";e.currentTarget.style.boxShadow="0 24px 70px rgba(0,0,0,.35)";}}
              onMouseOut={e=>{e.currentTarget.style.transform="none";e.currentTarget.style.boxShadow=p.popular?"0 20px 60px rgba(129,140,248,.12)":"none";}}>
              {p.popular && <div className="g-btn" style={{position:"absolute",top:-14,left:"50%",transform:"translateX(-50%)",padding:"4px 16px",borderRadius:99,color:"#fff",fontSize:".72rem",fontWeight:800,boxShadow:"0 4px 16px rgba(34,211,238,.25)",whiteSpace:"nowrap"}}>Most Popular</div>}
              <Pill color={p.accent}>{p.name}</Pill>
              <div style={{display:"flex",alignItems:"flex-end",gap:4,margin:"18px 0"}}>
                <span style={{color:"#fff",fontWeight:900,fontSize:"2.4rem"}}>{annual?`$${Math.round(parseInt(p.price.replace("$",""))*.8)}`:p.price}</span>
                <span style={{color:"#475569",fontSize:".88rem",marginBottom:6}}>{p.per}</span>
                {annual && <span style={{color:"#34d399",fontSize:".7rem",fontWeight:700,marginBottom:6,marginLeft:4}}>billed annually</span>}
              </div>
              <ul style={{display:"flex",flexDirection:"column",gap:10,marginBottom:24}}>
                {p.features.map((f,j)=>(
                  <li key={j} style={{display:"flex",alignItems:"flex-start",gap:10,fontSize:".82rem",color:"#94a3b8"}}>
                    <span style={{width:18,height:18,borderRadius:"50%",background:`${p.accent}18`,color:p.accent,display:"flex",alignItems:"center",justifyContent:"center",fontSize:".65rem",fontWeight:800,flexShrink:0,marginTop:1}}>✓</span>{f}
                  </li>
                ))}
              </ul>
              <button onClick={()=>openAuth("signup")} style={{width:"100%",padding:"13px",borderRadius:14,fontWeight:800,fontSize:".88rem",transition:"all .2s",color:p.popular?"#fff":p.accent,...(p.popular?{background:"linear-gradient(135deg,#22d3ee,#818cf8)",boxShadow:"0 8px 24px rgba(34,211,238,.2)"}:{border:`1px solid ${p.accent}30`})}}
                onMouseOver={e=>e.currentTarget.style.opacity=".85"} onMouseOut={e=>e.currentTarget.style.opacity="1"}>
                {p.cta}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTA({ openAuth }) {
  return (
    <section style={{padding:"5rem 0",background:"#070d1f",position:"relative",overflow:"hidden"}}>
      <div style={{position:"absolute",inset:0,background:"linear-gradient(135deg,rgba(34,211,238,.07),rgba(129,140,248,.07))"}}/>
      <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:700,height:500,borderRadius:"50%",background:"rgba(34,211,238,.05)",filter:"blur(80px)",pointerEvents:"none"}}/>
      <div style={{position:"relative",maxWidth:760,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)",textAlign:"center"}}>
        <h2 className="section-h" style={{color:"#fff",fontWeight:900,marginBottom:16}}>Ready to Trade with an <span className="g-text">AI Edge?</span></h2>
        <p style={{color:"#64748b",fontSize:"clamp(.9rem,2vw,1.05rem)",lineHeight:1.75,marginBottom:36}}>Join 120,000+ traders who let StockOracle do the heavy lifting. Your first 14 days are completely free.</p>
        <button onClick={()=>openAuth("signup")} className="g-btn"
          style={{color:"#fff",fontWeight:900,fontSize:"clamp(.9rem,2.5vw,1.1rem)",padding:"16px clamp(2rem,5vw,3.5rem)",borderRadius:18,boxShadow:"0 12px 40px rgba(34,211,238,.28)",transition:"all .2s"}}
          onMouseOver={e=>{e.currentTarget.style.opacity=".88";e.currentTarget.style.transform="translateY(-2px)"}}
          onMouseOut={e=>{e.currentTarget.style.opacity="1";e.currentTarget.style.transform="none"}}>
          Start Your Free Trial →
        </button>
        <p style={{color:"#334155",fontSize:".78rem",marginTop:14}}>No credit card required · Cancel anytime · 14-day free trial</p>
      </div>
    </section>
  );
}

function Footer({ setPage }) {
  return (
    <footer style={{background:"#030810",borderTop:"1px solid rgba(255,255,255,.04)",padding:"4rem 0 2rem"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,200px),1fr))",gap:"clamp(2rem,4vw,3rem)",marginBottom:"3rem"}}>
          <div style={{gridColumn:"span 1"}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
              <div className="g-btn" style={{width:36,height:36,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900}}>S</div>
              <span style={{color:"#fff",fontWeight:900,fontSize:"1.1rem"}}>Stock<span style={{color:"#22d3ee"}}>Oracle</span></span>
            </div>
            <p style={{color:"#334155",fontSize:".82rem",lineHeight:1.7,marginBottom:16}}>AI-powered stock prediction platform trusted by professional traders worldwide.</p>
            <div style={{display:"flex",gap:10}}>
              {["𝕏","in","💬","🐙"].map((s,i)=>(
                <div key={i} style={{width:34,height:34,borderRadius:9,background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.08)",display:"flex",alignItems:"center",justifyContent:"center",color:"#475569",cursor:"pointer",transition:"all .2s",fontSize:".9rem"}}
                  onMouseOver={e=>{e.currentTarget.style.color="#fff";e.currentTarget.style.borderColor="rgba(255,255,255,.18)";}}
                  onMouseOut={e=>{e.currentTarget.style.color="#475569";e.currentTarget.style.borderColor="rgba(255,255,255,.08)";}}>
                  {s}
                </div>
              ))}
            </div>
          </div>
          {[
            {title:"Product",links:[{l:"Features"},{l:"Pricing"},{l:"API Docs"},{l:"Changelog"}]},
            {title:"Company",links:[{l:"About",p:"about"},{l:"Blog",p:"blog"},{l:"Careers"},{l:"Press"}]},
            {title:"Legal",  links:[{l:"Privacy"},{l:"Terms"},{l:"Disclaimer"},{l:"Cookies"}]},
          ].map(col=>(
            <div key={col.title}>
              <div style={{color:"#fff",fontWeight:700,fontSize:".85rem",marginBottom:14}}>{col.title}</div>
              {col.links.map(l=>(
                <div key={l.l} onClick={()=>l.p&&setPage(l.p)}
                  style={{color:"#334155",fontSize:".82rem",marginBottom:10,cursor:l.p?"pointer":"default",transition:"color .2s"}}
                  onMouseOver={e=>e.currentTarget.style.color="#94a3b8"} onMouseOut={e=>e.currentTarget.style.color="#334155"}>
                  {l.l}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div style={{borderTop:"1px solid rgba(255,255,255,.04)",paddingTop:"1.5rem",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}>
          <span style={{color:"#1e293b",fontSize:".75rem"}}>© 2025 StockOracle Inc. Not financial advice.</span>
          <span style={{color:"#1e293b",fontSize:".72rem"}}>Built with ❤️ in San Francisco · SOC 2 Type II Certified</span>
        </div>
      </div>
    </footer>
  );
}

// ─── page components ──────────────────────────────────────────────────────────
function HomePage({ openAuth }) {
  return <><Hero openAuth={openAuth}/><Stats/><Markets/><Features/><HowItWorks/><Testimonials/><FAQ/><Pricing openAuth={openAuth}/><CTA openAuth={openAuth}/></>;
}

function AboutPage({ openAuth }) {
  const [ref,vis]=useInView(.08);
  return (
    <div style={{paddingTop:66,background:"#050b18"}}>
      <section style={{position:"relative",padding:"5rem 0",overflow:"hidden"}}>
        <div className="grid-bg" style={{position:"absolute",inset:0,opacity:.5}}/>
        <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:800,height:400,borderRadius:"50%",background:"linear-gradient(135deg,rgba(34,211,238,.06),rgba(129,140,248,.06))",filter:"blur(60px)",pointerEvents:"none"}}/>
        <div className="aUp" style={{position:"relative",maxWidth:900,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)",textAlign:"center"}}>
          <Pill color="#22d3ee">About StockOracle</Pill>
          <h1 className="hero-h" style={{color:"#fff",fontWeight:900,margin:"1rem 0",lineHeight:1.08}}>We Built the AI<br/><span className="g-text">Wall Street Uses</span></h1>
          <p style={{color:"#64748b",fontSize:"clamp(.9rem,2vw,1.1rem)",lineHeight:1.75,maxWidth:"36rem",margin:"0 auto"}}>StockOracle was born from a simple belief: the same ML breakthroughs powering self-driving cars should be available to every trader — not just billion-dollar hedge funds.</p>
        </div>
      </section>
      <section style={{padding:"5rem 0",background:"#070d1f"}}>
        <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,380px),1fr))",gap:"clamp(2rem,5vw,4rem)",alignItems:"center"}}>
          <div className="aL">
            <Pill color="#818cf8">Our Mission</Pill>
            <h2 className="section-h" style={{color:"#fff",fontWeight:900,margin:"1rem 0 1.2rem",lineHeight:1.12}}>Democratizing Institutional-Grade Intelligence</h2>
            {["For decades, quantitative analysis at the highest level was locked behind Bloomberg terminals, proprietary data feeds, and PhDs on Wall Street payrolls. A retail trader had no chance.","StockOracle changes that. We rebuilt the same infrastructure that powers $50M/yr hedge fund algorithms — and made it accessible from $29/month.","Our AI simultaneously analyzes earnings transcripts, social sentiment, order flow anomalies, and 10 years of price patterns, surfacing signals no human eye could detect alone."].map((t,i)=>(
              <p key={i} style={{color:"#64748b",fontSize:".9rem",lineHeight:1.75,marginBottom:14}}>{t}</p>
            ))}
          </div>
          <div className="aR" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
            {[{icon:"🎯",n:"94.2%",l:"Prediction Accuracy"},{icon:"🏛️",n:"40+",l:"Global Exchanges"},{icon:"📡",n:"50+",l:"Data Sources"},{icon:"🏆",n:"3",l:"Industry Awards"}].map((s,i)=>(
              <div key={i} className="glass ch" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:20,padding:"24px 20px",textAlign:"center"}}>
                <div style={{fontSize:"2rem",marginBottom:8}}>{s.icon}</div>
                <div className="g-text" style={{fontWeight:900,fontSize:"1.8rem"}}>{s.n}</div>
                <div style={{color:"#64748b",fontSize:".75rem",marginTop:4}}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section style={{padding:"5rem 0",background:"#050b18"}}>
        <div style={{maxWidth:800,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
          <SH eye="Our Story" title="From Garage to Global Platform"/>
          <div style={{position:"relative"}}>
            <div style={{position:"absolute",left:24,top:0,bottom:0,width:1,background:"linear-gradient(180deg,#22d3ee55,#818cf855,transparent)"}}/>
            <div style={{display:"flex",flexDirection:"column",gap:20}}>
              {TIMELINE.map((t,i)=>(
                <div key={i} style={{display:"flex",gap:20,alignItems:"flex-start"}}>
                  <div className="g-btn" style={{width:48,height:48,borderRadius:14,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:".78rem",flexShrink:0,boxShadow:"0 6px 20px rgba(34,211,238,.2)"}}>{t.year.slice(2)}</div>
                  <div className="glass ch" style={{flex:1,border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:"18px 20px"}}>
                    <div style={{color:"#22d3ee",fontSize:".72rem",fontWeight:700,marginBottom:4}}>{t.year}</div>
                    <div style={{color:"#fff",fontWeight:700,fontSize:"1rem",marginBottom:6}}>{t.title}</div>
                    <p style={{color:"#64748b",fontSize:".82rem",lineHeight:1.65}}>{t.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section ref={ref} style={{padding:"5rem 0",background:"#070d1f"}}>
        <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
          <SH eye="The Team" title="Built by Traders, for Traders" sub="Former quants, researchers, and engineers from the world's top hedge funds and tech companies."/>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:18}}>
            {TEAM.map((m,i)=>(
              <div key={i} className="glass ch" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:22,padding:"clamp(1.2rem,3vw,1.6rem)",transition:`all .55s ease ${i*70}ms`,opacity:vis?1:0,transform:vis?"none":"translateY(24px)"}}>
                <div style={{width:52,height:52,borderRadius:16,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:"1.1rem",marginBottom:14,boxShadow:"0 8px 20px rgba(0,0,0,.3)",background:"linear-gradient(135deg,#22d3ee,#818cf8)"}}>{m.avatar}</div>
                <div style={{color:"#fff",fontWeight:700,fontSize:"1rem"}}>{m.name}</div>
                <div style={{color:"#22d3ee",fontSize:".75rem",fontWeight:600,margin:"4px 0 10px"}}>{m.role}</div>
                <p style={{color:"#475569",fontSize:".8rem",lineHeight:1.65}}>{m.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <CTA openAuth={openAuth}/>
    </div>
  );
}

function BlogCard({ post, setSelected }) {
  const { user, liked, saved, toggleLike, toggleSave } = useAuth();
  const [localLikes, setLocalLikes] = useState(post.likes);
  const [warn, setWarn] = useState(false);
  const doWarn = () => { setWarn(true); setTimeout(()=>setWarn(false),2200); };
  const handleLike = () => { const ok=toggleLike(post.id); if(!ok)doWarn(); else setLocalLikes(p=>liked[post.id]?p-1:p+1); };
  const handleSave = () => { const ok=toggleSave(post.id); if(!ok)doWarn(); };
  return (
    <div className="glass ch" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:22,overflow:"hidden",display:"flex",flexDirection:"column"}}>
      <div style={{height:160,display:"flex",alignItems:"center",justifyContent:"center",fontSize:"4rem",position:"relative",background:`linear-gradient(135deg,${post.color}18,${post.color}06)`,flexShrink:0}}>
        <div style={{position:"absolute",inset:0,background:`radial-gradient(circle at 30% 50%,${post.color}18,transparent 70%)`}}/>
        <span style={{position:"relative"}}>{post.img}</span>
      </div>
      <div style={{padding:"clamp(1rem,3vw,1.4rem)",display:"flex",flexDirection:"column",flex:1}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <Pill color={post.color} sm>{post.tag}</Pill>
          <span style={{color:"#334155",fontSize:".68rem"}}>👁 {post.views}</span>
        </div>
        <h3 onClick={()=>setSelected(post)} style={{color:"#e2e8f0",fontWeight:700,fontSize:".92rem",lineHeight:1.45,marginBottom:10,cursor:"pointer",flex:1,transition:"color .2s"}}
          onMouseOver={e=>e.currentTarget.style.color="#22d3ee"} onMouseOut={e=>e.currentTarget.style.color="#e2e8f0"}>
          {post.title}
        </h3>
        <p style={{color:"#475569",fontSize:".78rem",lineHeight:1.65,marginBottom:14,WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden",display:"-webkit-box"}}>{post.excerpt}</p>
        <div style={{borderTop:"1px solid rgba(255,255,255,.05)",paddingTop:12,display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8}}>
          <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
            <div className="g-btn" style={{width:26,height:26,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".6rem",fontWeight:900,flexShrink:0}}>{post.avatar}</div>
            <div style={{minWidth:0}}>
              <div style={{color:"#e2e8f0",fontSize:".72rem",fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{post.author}</div>
              <div style={{color:"#334155",fontSize:".65rem"}}>{post.date} · {post.read}</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:10,flexShrink:0}}>
            {warn && <span style={{color:"#fbbf24",fontSize:".65rem"}}>Sign in</span>}
            <button onClick={handleLike} style={{color:liked[post.id]?"#f472b6":"#334155",fontSize:".8rem",display:"flex",alignItems:"center",gap:4,fontWeight:700,transition:"all .2s"}}
              onMouseOver={e=>e.currentTarget.style.color="#f472b6"} onMouseOut={e=>e.currentTarget.style.color=liked[post.id]?"#f472b6":"#334155"}>
              {liked[post.id]?"❤️":"🤍"} {localLikes+(liked[post.id]?1:0)}
            </button>
            <button onClick={handleSave} style={{color:saved[post.id]?"#fbbf24":"#334155",fontSize:".9rem",transition:"color .2s"}}>{saved[post.id]?"🔖":"📌"}</button>
            <button onClick={()=>setSelected(post)} style={{color:"#22d3ee",fontSize:".72rem",fontWeight:700,transition:"color .2s"}}
              onMouseOver={e=>e.currentTarget.style.color="#67e8f9"} onMouseOut={e=>e.currentTarget.style.color="#22d3ee"}>Read →</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PostModal({ post, onClose }) {
  const { user, liked, saved, toggleLike, toggleSave } = useAuth();
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState([
    {id:1,author:"Alex T.",avatar:"AT",text:"Great breakdown! The LSTM explanation was particularly helpful.",time:"2 days ago"},
    {id:2,author:"Wei C.", avatar:"WC",text:"Been following this strategy for 3 months — results are solid.",time:"1 day ago"},
  ]);
  const [warn,setWarn]=useState("");
  const submitComment = () => {
    if(!user){setWarn("Sign in to comment.");setTimeout(()=>setWarn(""),2500);return;}
    if(!comment.trim())return;
    setComments(p=>[...p,{id:Date.now(),author:user.name,avatar:user.avatar,text:comment.trim(),time:"Just now"}]);
    setComment("");
  };
  return (
    <div onClick={e=>{if(e.target===e.currentTarget)onClose();}} style={{position:"fixed",inset:0,zIndex:150,display:"flex",alignItems:"flex-start",justifyContent:"center",padding:"clamp(.75rem,3vw,1.5rem)",paddingTop:80,overflowY:"auto",background:"rgba(0,0,0,.82)",backdropFilter:"blur(14px)"}}>
      <div className="aPop" style={{width:"100%",maxWidth:740,background:"#08111f",border:"1px solid rgba(255,255,255,.1)",borderRadius:24,overflow:"hidden",marginBottom:32}}>
        <div style={{height:180,display:"flex",alignItems:"center",justifyContent:"center",fontSize:"6rem",position:"relative",background:`linear-gradient(135deg,${post.color}22,${post.color}06)`,flexShrink:0}}>
          <div style={{position:"absolute",inset:0,background:`radial-gradient(circle at 30% 50%,${post.color}18,transparent 70%)`}}/>
          <span style={{position:"relative"}}>{post.img}</span>
          <button onClick={onClose} style={{position:"absolute",top:14,right:14,width:34,height:34,borderRadius:"50%",background:"rgba(0,0,0,.45)",color:"#fff",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center",transition:"background .2s"}}
            onMouseOver={e=>e.currentTarget.style.background="rgba(0,0,0,.65)"} onMouseOut={e=>e.currentTarget.style.background="rgba(0,0,0,.45)"}>✕</button>
        </div>
        <div style={{padding:"clamp(1.2rem,4vw,2rem)"}}>
          <Pill color={post.color}>{post.tag}</Pill>
          <h1 style={{color:"#fff",fontWeight:900,fontSize:"clamp(1.2rem,3vw,1.6rem)",lineHeight:1.3,margin:"14px 0 10px"}}>{post.title}</h1>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:10,paddingBottom:20,borderBottom:"1px solid rgba(255,255,255,.06)",marginBottom:20}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <div className="g-btn" style={{width:36,height:36,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:".78rem",flexShrink:0}}>{post.avatar}</div>
              <div>
                <div style={{color:"#fff",fontWeight:600,fontSize:".88rem"}}>{post.author}</div>
                <div style={{color:"#475569",fontSize:".72rem"}}>{post.date} · {post.read} · {post.views} views</div>
              </div>
            </div>
            <div style={{display:"flex",gap:12,alignItems:"center"}}>
              <button onClick={()=>toggleLike(post.id)} style={{color:liked[post.id]?"#f472b6":"#475569",fontWeight:700,fontSize:".85rem",display:"flex",alignItems:"center",gap:5,transition:"color .2s"}}>{liked[post.id]?"❤️":"🤍"} {post.likes}</button>
              <button onClick={()=>toggleSave(post.id)} style={{color:saved[post.id]?"#fbbf24":"#475569",fontSize:"1.1rem",transition:"color .2s"}}>{saved[post.id]?"🔖":"📌"}</button>
            </div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:16,marginBottom:28}}>
            <p style={{color:"#cbd5e1",lineHeight:1.8,fontSize:".9rem"}}>{post.excerpt}</p>
            <p style={{color:"#64748b",lineHeight:1.8,fontSize:".88rem"}}>The implications for retail traders are significant. When our model scores above 85% confidence, historical data shows a 91.3% win rate over 5 trading days — a statistically robust edge that compounds meaningfully over a full year.</p>
            <blockquote style={{borderLeft:"3px solid #22d3ee",paddingLeft:18,color:"rgba(34,211,238,.8)",fontStyle:"italic",fontSize:"1rem",lineHeight:1.7}}>"The signal isn't the price. The signal is everything that moves before the price does."</blockquote>
            <p style={{color:"#64748b",lineHeight:1.8,fontSize:".88rem"}}>Key takeaways: volume divergence at key support levels often precedes the move by 48–72 hours. Earnings sentiment scores above +80 correlate with post-earnings drift in 78% of cases. Combining these with options flow anomalies increases accuracy by ~6 percentage points.</p>
          </div>
          <div style={{borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:20}}>
            <h3 style={{color:"#fff",fontWeight:700,marginBottom:16,fontSize:"1rem"}}>Comments ({comments.length})</h3>
            {warn && <div className="aUp" style={{marginBottom:12,padding:"10px 14px",background:"rgba(251,191,36,.08)",border:"1px solid rgba(251,191,36,.2)",borderRadius:12,color:"#fbbf24",fontSize:".8rem"}}>{warn}</div>}
            <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:16}}>
              {comments.map(c=>(
                <div key={c.id} style={{display:"flex",gap:10}}>
                  <div className="g-btn" style={{width:30,height:30,borderRadius:9,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".62rem",fontWeight:900,flexShrink:0}}>{c.avatar}</div>
                  <div style={{flex:1,background:"rgba(255,255,255,.04)",borderRadius:"0 14px 14px 14px",padding:"10px 14px"}}>
                    <div style={{display:"flex",gap:8,marginBottom:5}}>
                      <span style={{color:"#e2e8f0",fontWeight:700,fontSize:".82rem"}}>{c.author}</span>
                      <span style={{color:"#334155",fontSize:".72rem"}}>{c.time}</span>
                    </div>
                    <p style={{color:"#64748b",fontSize:".82rem",lineHeight:1.6}}>{c.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div style={{display:"flex",gap:10}}>
              <div style={{width:30,height:30,borderRadius:9,background:"rgba(255,255,255,.08)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".62rem",fontWeight:900,flexShrink:0}}>{user?user.avatar:"?"}</div>
              <div style={{flex:1,display:"flex",gap:8}}>
                <input value={comment} onChange={e=>setComment(e.target.value)} onKeyDown={e=>e.key==="Enter"&&submitComment()}
                  placeholder={user?"Write a comment…":"Sign in to comment…"} disabled={!user}
                  style={{flex:1,minWidth:0,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.08)",borderRadius:12,padding:"9px 14px",color:"#fff",fontSize:".82rem",opacity:user?1:.5,transition:"border-color .2s"}}
                  onFocus={e=>e.target.style.borderColor="rgba(34,211,238,.4)"} onBlur={e=>e.target.style.borderColor="rgba(255,255,255,.08)"}/>
                <button onClick={submitComment} disabled={!comment.trim()||!user} className="g-btn"
                  style={{padding:"9px 16px",borderRadius:12,color:"#fff",fontWeight:700,fontSize:".82rem",opacity:(!comment.trim()||!user)?.4:1,flexShrink:0,transition:"opacity .2s"}}>Post</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BlogPage({ openAuth }) {
  const [search,setSearch]=useState("");
  const [tag,setTag]=useState("All");
  const [sel,setSel]=useState(null);
  const [showSaved,setShowSaved]=useState(false);
  const { saved } = useAuth();
  const tags=["All",...new Set(BLOG_POSTS.map(p=>p.tag))];
  const filtered=BLOG_POSTS.filter(p=>{
    if(showSaved&&!saved[p.id])return false;
    if(tag!=="All"&&p.tag!==tag)return false;
    if(search&&!p.title.toLowerCase().includes(search.toLowerCase())&&!p.author.toLowerCase().includes(search.toLowerCase()))return false;
    return true;
  });
  return (
    <div style={{paddingTop:66,background:"#050b18",minHeight:"100vh"}}>
      {sel && <PostModal post={sel} onClose={()=>setSel(null)}/>}
      <section style={{position:"relative",padding:"4.5rem 0 3.5rem",overflow:"hidden"}}>
        <div className="grid-bg" style={{position:"absolute",inset:0,opacity:.4}}/>
        <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:700,height:300,borderRadius:"50%",background:"linear-gradient(135deg,rgba(34,211,238,.07),rgba(129,140,248,.07))",filter:"blur(60px)",pointerEvents:"none"}}/>
        <div className="aUp" style={{position:"relative",maxWidth:800,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)",textAlign:"center"}}>
          <Pill color="#22d3ee">Research & Insights</Pill>
          <h1 className="hero-h" style={{color:"#fff",fontWeight:900,margin:"1rem 0 .8rem"}}>The <span className="g-text">StockOracle</span> Blog</h1>
          <p style={{color:"#64748b",lineHeight:1.7,marginBottom:28,fontSize:".95rem"}}>Deep dives into AI trading, quant strategies, and market analysis from our research team.</p>
          <div style={{maxWidth:460,margin:"0 auto",position:"relative"}}>
            <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",color:"#475569",fontSize:"1rem"}}>🔍</span>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search articles, authors…"
              style={{width:"100%",background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:14,padding:"12px 14px 12px 42px",color:"#fff",fontSize:".88rem",transition:"border-color .2s"}}
              onFocus={e=>e.target.style.borderColor="rgba(34,211,238,.4)"} onBlur={e=>e.target.style.borderColor="rgba(255,255,255,.1)"}/>
          </div>
        </div>
      </section>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem) 1.5rem"}}>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
          {tags.map(t=>(
            <button key={t} onClick={()=>setTag(t)}
              style={{padding:"7px 16px",borderRadius:99,fontWeight:700,fontSize:".78rem",transition:"all .2s",...(tag===t?{background:"linear-gradient(135deg,#22d3ee,#818cf8)",color:"#fff"}:{background:"rgba(255,255,255,.04)",color:"#64748b",border:"1px solid rgba(255,255,255,.07)"})}}>{t}</button>
          ))}
          <button onClick={()=>setShowSaved(!showSaved)} style={{marginLeft:"auto",padding:"7px 16px",borderRadius:99,fontWeight:700,fontSize:".78rem",display:"flex",alignItems:"center",gap:6,transition:"all .2s",...(showSaved?{background:"rgba(251,191,36,.12)",color:"#fbbf24",border:"1px solid rgba(251,191,36,.25)"}:{background:"rgba(255,255,255,.04)",color:"#64748b",border:"1px solid rgba(255,255,255,.07)"})}}>🔖 Saved</button>
        </div>
      </div>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem) 5rem"}}>
        {filtered.length===0 ? (
          <div style={{textAlign:"center",padding:"5rem 0"}}>
            <div style={{fontSize:"3rem",marginBottom:12}}>🔍</div>
            <div style={{color:"#475569",fontSize:"1rem",fontWeight:600}}>No articles found</div>
            <div style={{color:"#334155",fontSize:".82rem",marginTop:6}}>Try a different search or filter</div>
          </div>
        ) : (
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,300px),1fr))",gap:18}}>
            {filtered.map(p=><BlogCard key={p.id} post={p} setSelected={setSel}/>)}
          </div>
        )}
      </div>
    </div>
  );
}

function SignInWall({ openAuth, msg }) {
  return (
    <div style={{paddingTop:66,minHeight:"100vh",background:"#050b18",display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div className="aUp" style={{textAlign:"center",padding:"clamp(1.5rem,4vw,2.5rem)"}}>
        <div style={{fontSize:"3.5rem",marginBottom:16}}>🔐</div>
        <h2 style={{color:"#fff",fontWeight:900,fontSize:"1.6rem",marginBottom:8}}>Sign In Required</h2>
        <p style={{color:"#64748b",marginBottom:24,fontSize:".9rem"}}>{msg||"Please sign in to access this page."}</p>
        <button onClick={()=>openAuth("login")} className="g-btn" style={{padding:"12px 28px",borderRadius:14,color:"#fff",fontWeight:800,boxShadow:"0 8px 24px rgba(34,211,238,.22)"}}>Sign In</button>
      </div>
    </div>
  );
}

function ProfilePage({ openAuth }) {
  const { user, logout, saved } = useAuth();
  const [tab,setTab]=useState("overview");
  const [notifOn,setNotifOn]=useState(true);
  const [theme,setTheme]=useState("dark");
  if(!user) return <SignInWall openAuth={openAuth} msg="Sign in to view your profile and settings."/>;
  const savedPosts = BLOG_POSTS.filter(p=>saved[p.id]);
  return (
    <div style={{paddingTop:66,background:"#050b18",minHeight:"100vh"}}>
      <div style={{background:"linear-gradient(180deg,rgba(34,211,238,.06) 0%,transparent 100%)",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
        <div style={{maxWidth:1000,margin:"0 auto",padding:"2.5rem clamp(1rem,4vw,2rem)",display:"flex",alignItems:"flex-end",gap:20,flexWrap:"wrap"}}>
          <div className="g-btn" style={{width:72,height:72,borderRadius:20,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:900,fontSize:"1.6rem",boxShadow:"0 12px 36px rgba(34,211,238,.28)",flexShrink:0}}>{user.avatar}</div>
          <div style={{flex:1,minWidth:180}}>
            <h1 style={{color:"#fff",fontWeight:900,fontSize:"clamp(1.3rem,3vw,1.8rem)"}}>{user.name}</h1>
            <div style={{color:"#475569",fontSize:".85rem",margin:"4px 0 8px"}}>{user.email}</div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><Pill color="#818cf8">{user.plan} Plan</Pill><Pill color="#34d399">Active</Pill><span style={{color:"#334155",fontSize:".72rem",alignSelf:"center"}}>Member since {user.joined}</span></div>
          </div>
          <button onClick={logout} style={{padding:"9px 18px",borderRadius:12,border:"1px solid rgba(248,113,113,.25)",color:"#f87171",fontWeight:600,fontSize:".85rem",transition:"all .2s"}} onMouseOver={e=>{e.currentTarget.style.background="rgba(248,113,113,.08)"}} onMouseOut={e=>{e.currentTarget.style.background="transparent"}}>Sign Out</button>
        </div>
      </div>
      <div style={{maxWidth:1000,margin:"0 auto",padding:"0 clamp(1rem,4vw,2rem)"}}>
        <div style={{display:"flex",borderBottom:"1px solid rgba(255,255,255,.06)",marginBottom:24,overflowX:"auto",gap:0}}>
          {[{k:"overview",l:"📊 Overview"},{k:"saved",l:`🔖 Saved (${savedPosts.length})`},{k:"settings",l:"⚙️ Settings"}].map(t=>(
            <button key={t.k} onClick={()=>setTab(t.k)} style={{padding:"14px 20px",fontWeight:600,fontSize:".83rem",borderBottom:`2px solid ${tab===t.k?"#22d3ee":"transparent"}`,color:tab===t.k?"#22d3ee":"#64748b",whiteSpace:"nowrap",flexShrink:0,transition:"all .2s"}}>{t.l}</button>
          ))}
        </div>
        {tab==="overview" && (
          <div className="aUp" style={{paddingBottom:"3rem"}}>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,200px),1fr))",gap:14,marginBottom:20}}>
              {[{icon:"📈",l:"Portfolio Return",v:"+34.2%",sub:"YTD performance",c:"#34d399"},{icon:"🎯",l:"Prediction Accuracy",v:"81%",sub:"Your personal rate",c:"#22d3ee"},{icon:"✅",l:"Win Rate",v:"78%",sub:"Last 90 days",c:"#818cf8"}].map((s,i)=>(
                <div key={i} className="glass" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:20}}>
                  <div style={{fontSize:"1.5rem",marginBottom:8}}>{s.icon}</div>
                  <div style={{color:s.c,fontWeight:900,fontSize:"1.4rem"}}>{s.v}</div>
                  <div style={{color:"#e2e8f0",fontWeight:600,fontSize:".82rem",margin:"3px 0"}}>{s.l}</div>
                  <div style={{color:"#475569",fontSize:".72rem"}}>{s.sub}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        {tab==="saved" && (
          <div className="aUp" style={{paddingBottom:"3rem"}}>
            {savedPosts.length===0 ? (
              <div style={{textAlign:"center",padding:"4rem 0"}}><div style={{fontSize:"3rem",marginBottom:12}}>🔖</div><div style={{color:"#475569",fontWeight:600}}>No saved articles yet</div></div>
            ) : (
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,280px),1fr))",gap:14}}>
                {savedPosts.map(p=>(
                  <div key={p.id} className="glass ch" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:16,display:"flex",gap:14,alignItems:"flex-start"}}>
                    <div style={{width:48,height:48,borderRadius:14,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:"1.6rem",background:`${p.color}12`}}>{p.img}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <Pill color={p.color} sm>{p.tag}</Pill>
                      <div style={{color:"#e2e8f0",fontWeight:600,fontSize:".82rem",margin:"6px 0 4px",lineHeight:1.4}}>{p.title}</div>
                      <div style={{color:"#334155",fontSize:".68rem"}}>{p.date} · {p.read}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {tab==="settings" && (
          <div className="aUp" style={{paddingBottom:"3rem"}}>
            <div className="glass" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:"clamp(1.2rem,3vw,1.8rem)"}}>
              <h3 style={{color:"#fff",fontWeight:700,marginBottom:20}}>Account Settings</h3>
              <div style={{display:"flex",flexDirection:"column",gap:16,maxWidth:500}}>
                {[{label:"Display Name",val:user.name,type:"text"},{label:"Email",val:user.email,type:"email"},{label:"New Password",val:"",placeholder:"Leave blank to keep current",type:"password"}].map(f=>(
                  <InputF key={f.label} label={f.label} type={f.type} value={f.val} onChange={()=>{}} placeholder={f.placeholder||f.val}/>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"16px 0",borderTop:"1px solid rgba(255,255,255,.06)"}}>
                  <div><div style={{color:"#e2e8f0",fontWeight:600,fontSize:".88rem"}}>Email Notifications</div><div style={{color:"#475569",fontSize:".75rem"}}>AI signals and price alerts</div></div>
                  <button onClick={()=>setNotifOn(!notifOn)} style={{width:46,height:26,borderRadius:99,position:"relative",transition:"background .3s",background:notifOn?"linear-gradient(135deg,#22d3ee,#818cf8)":"rgba(255,255,255,.1)"}}>
                    <div style={{width:20,height:20,borderRadius:"50%",background:"#fff",position:"absolute",top:3,left:notifOn?22:4,transition:"left .3s",boxShadow:"0 2px 6px rgba(0,0,0,.3)"}}/>
                  </button>
                </div>
                <button className="g-btn" style={{padding:"12px 24px",borderRadius:12,color:"#fff",fontWeight:800,fontSize:".88rem",maxWidth:180,boxShadow:"0 6px 20px rgba(34,211,238,.2)",transition:"opacity .2s"}} onMouseOver={e=>e.currentTarget.style.opacity=".85"} onMouseOut={e=>e.currentTarget.style.opacity="1"}>Save Changes</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DashboardPage({ openAuth }) {
  const { user } = useAuth();
  const [activeTab,setActiveTab]=useState("overview");
  if(!user) return <SignInWall openAuth={openAuth} msg="Access your trading dashboard"/>;
  const portfolioItems = STOCKS.slice(0,6).map((s,i)=>({...s,shares:(i+1)*5,avgCost:s.price*0.88}));
  const totalValue = portfolioItems.reduce((a,s)=>a+s.price*s.shares,0);
  const totalCost  = portfolioItems.reduce((a,s)=>a+s.avgCost*s.shares,0);
  const totalGain  = totalValue-totalCost;
  const gainPct    = ((totalGain/totalCost)*100).toFixed(2);
  return (
    <div style={{paddingTop:66,background:"#050b18",minHeight:"100vh"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"2rem clamp(1rem,4vw,2rem)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:14,marginBottom:24}}>
          <div>
            <h1 style={{color:"#fff",fontWeight:900,fontSize:"clamp(1.4rem,3vw,2rem)"}}>Dashboard</h1>
            <p style={{color:"#475569",fontSize:".85rem"}}>Welcome back, {user.name.split(" ")[0]} 👋</p>
          </div>
          <button className="g-btn" style={{padding:"10px 20px",borderRadius:12,color:"#fff",fontWeight:700,fontSize:".85rem"}}>+ New Alert</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,200px),1fr))",gap:14,marginBottom:24}}>
          {[
            {icon:"💼",l:"Portfolio Value",v:`$${totalValue.toFixed(0)}`,sub:"Total holdings",c:"#22d3ee"},
            {icon:"📈",l:"Total Gain",v:`+$${totalGain.toFixed(0)}`,sub:`+${gainPct}% all time`,c:"#34d399"},
            {icon:"🎯",l:"AI Signals Today",v:"12",sub:"7 BUY · 3 HOLD · 2 SELL",c:"#818cf8"},
            {icon:"✅",l:"Win Rate",v:"78%",sub:"Last 90 days",c:"#fbbf24"},
          ].map((s,i)=>(
            <div key={i} className="glass" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:"20px"}}>
              <div style={{fontSize:"1.6rem",marginBottom:8}}>{s.icon}</div>
              <div style={{color:s.c,fontWeight:900,fontSize:"1.5rem"}}>{s.v}</div>
              <div style={{color:"#e2e8f0",fontWeight:600,fontSize:".82rem",margin:"3px 0"}}>{s.l}</div>
              <div style={{color:"#475569",fontSize:".72rem"}}>{s.sub}</div>
            </div>
          ))}
        </div>
        <div style={{display:"flex",gap:4,borderBottom:"1px solid rgba(255,255,255,.06)",marginBottom:20,overflowX:"auto"}}>
          {[{k:"overview",l:"📊 Overview"},{k:"portfolio",l:"💼 Portfolio"},{k:"signals",l:"🧠 AI Signals"},{k:"watchlist",l:"★ Watchlist"}].map(t=>(
            <button key={t.k} onClick={()=>setActiveTab(t.k)} style={{padding:"10px 18px",fontWeight:600,fontSize:".83rem",borderBottom:`2px solid ${activeTab===t.k?"#22d3ee":"transparent"}`,color:activeTab===t.k?"#22d3ee":"#64748b",whiteSpace:"nowrap",flexShrink:0,transition:"all .2s"}}>{t.l}</button>
          ))}
        </div>
        {activeTab==="overview" && (
          <div className="aUp">
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:16}}>
              <div className="glass" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:20}}>
                <div style={{color:"#fff",fontWeight:700,marginBottom:16}}>Recent AI Signals</div>
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  {STOCKS.slice(0,5).map(s=>(
                    <div key={s.ticker} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 12px",background:"rgba(255,255,255,.03)",borderRadius:12}}>
                      <div style={{width:34,height:34,borderRadius:10,background:"linear-gradient(135deg,#1e293b,#0f172a)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".68rem",fontWeight:900,flexShrink:0}}>{s.ticker.slice(0,3)}</div>
                      <div style={{flex:1,minWidth:0}}><div style={{color:"#fff",fontWeight:700,fontSize:".82rem"}}>{s.ticker}</div><div style={{color:"#475569",fontSize:".68rem"}}>${s.price}</div></div>
                      <div style={{width:50,flexShrink:0}}><Spark data={s.spark} color={s.color} h={24}/></div>
                      <div style={{background:s.pct>0?"rgba(52,211,153,.12)":"rgba(248,113,113,.12)",color:s.pct>0?"#34d399":"#f87171",fontWeight:800,fontSize:".7rem",padding:"4px 10px",borderRadius:99,flexShrink:0}}>{s.pct>0?"BUY":"HOLD"}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="glass" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:20}}>
                <div style={{color:"#fff",fontWeight:700,marginBottom:16}}>Portfolio Allocation</div>
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  {portfolioItems.map((s,i)=>{
                    const pct = ((s.price*s.shares/totalValue)*100).toFixed(1);
                    return (
                      <div key={s.ticker}>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                          <span style={{color:"#e2e8f0",fontSize:".8rem",fontWeight:600}}>{s.ticker}</span>
                          <span style={{color:"#64748b",fontSize:".75rem"}}>{pct}%</span>
                        </div>
                        <div style={{height:6,background:"rgba(255,255,255,.07)",borderRadius:99,overflow:"hidden"}}>
                          <div style={{height:"100%",width:`${pct}%`,background:`hsl(${i*35+170},65%,55%)`,borderRadius:99}}/>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
        {activeTab==="portfolio" && (
          <div className="aUp" style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"separate",borderSpacing:"0 8px",minWidth:560}}>
              <thead>
                <tr>{["Stock","Price","Shares","Value","Gain","Signal"].map(h=>(
                  <th key={h} style={{color:"#475569",fontWeight:600,fontSize:".72rem",textTransform:"uppercase",letterSpacing:".06em",padding:"0 12px 8px",textAlign:"left"}}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {portfolioItems.map(s=>{
                  const val=s.price*s.shares, cost=s.avgCost*s.shares, gain=val-cost, gPct=((gain/cost)*100).toFixed(1);
                  return (
                    <tr key={s.ticker}>
                      <td style={{padding:"12px",background:"rgba(255,255,255,.03)",borderRadius:"12px 0 0 12px"}}>
                        <div style={{display:"flex",alignItems:"center",gap:10}}>
                          <div style={{width:32,height:32,borderRadius:9,background:"linear-gradient(135deg,#1e293b,#0f172a)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".65rem",fontWeight:900}}>{s.ticker.slice(0,3)}</div>
                          <div><div style={{color:"#fff",fontWeight:700,fontSize:".85rem"}}>{s.ticker}</div><div style={{color:"#475569",fontSize:".7rem"}}>{s.name}</div></div>
                        </div>
                      </td>
                      <td style={{padding:"12px",background:"rgba(255,255,255,.03)",color:"#fff",fontWeight:600}}>${s.price}</td>
                      <td style={{padding:"12px",background:"rgba(255,255,255,.03)",color:"#64748b"}}>{s.shares}</td>
                      <td style={{padding:"12px",background:"rgba(255,255,255,.03)",color:"#fff",fontWeight:700}}>${val.toFixed(0)}</td>
                      <td style={{padding:"12px",background:"rgba(255,255,255,.03)",color:gain>0?"#34d399":"#f87171",fontWeight:700}}>{gain>0?"+":""}{gPct}%</td>
                      <td style={{padding:"12px",background:"rgba(255,255,255,.03)",borderRadius:"0 12px 12px 0"}}>
                        <span style={{background:s.pct>0?"rgba(52,211,153,.12)":"rgba(248,113,113,.12)",color:s.pct>0?"#34d399":"#f87171",fontWeight:800,fontSize:".7rem",padding:"4px 10px",borderRadius:99}}>{s.pct>0?"BUY":"HOLD"}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {activeTab==="signals" && (
          <div className="aUp" style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,260px),1fr))",gap:14}}>
            {STOCKS.map((s,i)=>{
              const conf=(82+Math.abs(s.pct)*2).toFixed(0);
              return (
                <div key={s.ticker} className="glass ch" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:18}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      <div style={{width:38,height:38,borderRadius:11,background:"linear-gradient(135deg,#1e293b,#0f172a)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:".72rem",fontWeight:900}}>{s.ticker.slice(0,3)}</div>
                      <div><div style={{color:"#fff",fontWeight:700,fontSize:".88rem"}}>{s.ticker}</div><div style={{color:"#475569",fontSize:".7rem"}}>{s.sector}</div></div>
                    </div>
                    <span style={{background:s.pct>0?"rgba(52,211,153,.12)":"rgba(248,113,113,.12)",color:s.pct>0?"#34d399":"#f87171",fontWeight:800,fontSize:".72rem",padding:"4px 10px",borderRadius:99}}>{s.pct>0?"BUY":"HOLD"}</span>
                  </div>
                  <Spark data={s.spark} color={s.color} h={36}/>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:12}}>
                    <div style={{background:"rgba(0,0,0,.2)",borderRadius:10,padding:"10px",textAlign:"center"}}><div style={{color:"#475569",fontSize:".65rem",marginBottom:3}}>Confidence</div><div style={{color:"#22d3ee",fontWeight:900,fontSize:".95rem"}}>{conf}%</div></div>
                    <div style={{background:"rgba(0,0,0,.2)",borderRadius:10,padding:"10px",textAlign:"center"}}><div style={{color:"#475569",fontSize:".65rem",marginBottom:3}}>Signal</div><div style={{color:s.color,fontWeight:900,fontSize:".95rem"}}>{s.pct>0?"BUY":"HOLD"}</div></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {activeTab==="watchlist" && (
          <div className="aUp">
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,280px),1fr))",gap:14}}>
              {STOCKS.filter(s=>["AAPL","NVDA","MSFT"].includes(s.ticker)).map(s=>(
                <div key={s.ticker} className="glass ch" style={{border:"1px solid rgba(255,255,255,.07)",borderRadius:18,padding:18}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                    <div><div style={{color:"#fff",fontWeight:700}}>{s.ticker}</div><div style={{color:"#475569",fontSize:".75rem"}}>{s.name}</div></div>
                    <div style={{textAlign:"right"}}><div style={{color:"#fff",fontWeight:700}}>${s.price}</div><div style={{color:s.color,fontWeight:700,fontSize:".78rem"}}>{s.pct>0?"+":""}{s.pct}%</div></div>
                  </div>
                  <Spark data={s.spark} color={s.color} h={44}/>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── root ─────────────────────────────────────────────────────────────────────
function Inner() {
  const [page, setPage] = useState("home");
  const [auth, setAuth] = useState(null);
  const openAuth = m => setAuth(m);
  useEffect(()=>{ window.scrollTo({top:0,behavior:"smooth"}); },[page]);

  return (
    <div style={{background:"#050b18",minHeight:"100vh"}}>
      <style>{G}</style>
      {auth && <AuthModal mode={auth} onClose={()=>setAuth(null)} onSwitch={()=>setAuth(m=>m==="login"?"signup":"login")}/>}
      <Nav page={page} setPage={setPage} openAuth={openAuth}/>
      {page==="home"      && <HomePage openAuth={openAuth}/>}
      {page==="about"     && <AboutPage openAuth={openAuth}/>}
      {page==="blog"      && <BlogPage openAuth={openAuth}/>}
      {page==="profile"   && <ProfilePage openAuth={openAuth}/>}
      {page==="dashboard" && <DashboardPage openAuth={openAuth}/>}
      <Footer setPage={setPage}/>
    </div>
  );
}

export default function App() {
  return <AuthProvider><Inner/></AuthProvider>;
}
