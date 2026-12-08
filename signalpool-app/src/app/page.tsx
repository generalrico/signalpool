"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import WalletConnect from "./wallet-connect";
import LiveMarkets from "./live-markets";
import Portfolio from "./portfolio";
import CommunityLaunchpad from "./community-launchpad";
import LPDashboard from "./lp-dashboard";
import ResolutionPanel from "./resolution-panel";

type Section = "home" | "portfolio" | "markets" | "community" | "liquidity" | "resolutions" | "rewards";
type TourRect = { top: number; left: number; width: number; height: number };

const navigation: { id: Exclude<Section, "home" | "rewards">; icon: string; label: string; detail: string; target: string }[] = [
  { id: "portfolio", icon: "▤", label: "My portfolio", detail: "Your YES / NO positions", target: "portfolio" },
  { id: "markets", icon: "◉", label: "Explore markets", detail: "Browse active markets", target: "markets" },
  { id: "community", icon: "◈", label: "Community funding", detail: "Create and fund markets", target: "community" },
  { id: "liquidity", icon: "▥", label: "Liquidity providers", detail: "Track your LP positions", target: "liquidity" },
  { id: "resolutions", icon: "◇", label: "Resolutions", detail: "Settle eligible markets", target: "resolutions" },
];

const tourSteps: { target: string; section: Section; title: string; body: string }[] = [
  { target: "home", section: "home", title: "Your SignalPool home", body: "Home brings your workspace together: portfolio, markets, community funding, liquidity and resolutions." },
  { target: "portfolio", section: "portfolio", title: "My portfolio", body: "See the YES and NO shares held by your connected wallet, market status and eligible winnings claims." },
  { target: "markets", section: "markets", title: "Explore markets", body: "Discover active PREDICT markets, compare YES/NO prices and open a market to trade." },
  { target: "community", section: "community", title: "Community funding", body: "Create a funding vault, let the community commit to YES or NO, then launch when the funding conditions are met." },
  { target: "liquidity", section: "liquidity", title: "Liquidity providers", body: "Track your LP shares, ownership and outstanding YES/NO residual tokens." },
  { target: "resolutions", section: "resolutions", title: "Market resolutions", body: "The recorded market authority can resolve an eligible market after verifying the real-world outcome." },
  { target: "wallet", section: "home", title: "Your wallet", body: "Connect Phantom, view your SOL and mUSDC balances, copy your address, refresh balances or hide them." },
  { target: "rewards", section: "rewards", title: "Rewards", body: "The rewards area is reserved for upcoming SignalPool reward features." },
  { target: "chat", section: "home", title: "Help and chat", body: "Open the chat launcher to see the upcoming support experience. More support features will be added later." },
];

const sectionTitles: Record<Section, { title: string; eyebrow: string }> = {
  home: { title: "Your workspace", eyebrow: "SIGNALPOOL / HOME" },
  portfolio: { title: "My portfolio", eyebrow: "YOUR POSITIONS" },
  markets: { title: "Explore markets", eyebrow: "PREDICT / MARKETS" },
  community: { title: "Community funding", eyebrow: "COMMUNITY / LAUNCHPAD" },
  liquidity: { title: "Liquidity providers", eyebrow: "YOUR LIQUIDITY" },
  resolutions: { title: "Market resolutions", eyebrow: "MARKET / SETTLEMENT" },
  rewards: { title: "Rewards", eyebrow: "SIGNALPOOL / REWARDS" },
};

function RewardsView() {
  const [giftAnimating, setGiftAnimating] = useState(true);
  return (
    <section className="rewards-view" aria-labelledby="rewards-title">
      <span className="sp-kicker"><span className="sp-kicker-line" /> COMING SOON</span>
      <h2 id="rewards-title">SignalPool rewards</h2>
      <p>We're preparing ways to recognise participation across the SignalPool community.</p>
      <button
        type="button"
        className={`rewards-gift-card ${giftAnimating ? "gift-is-animating" : "gift-is-paused"}`}
        onClick={() => setGiftAnimating((value) => !value)}
        aria-pressed={!giftAnimating}
        aria-label={giftAnimating ? "Pause gift animation" : "Play gift animation"}
      >
        <span className="rewards-gift-art" aria-hidden="true">
          <span className="gift-spark gift-spark-one">✦</span>
          <span className="gift-spark gift-spark-two">✧</span>
          <span className="gift-reveal">✦</span>
          <span className="gift-box">
            <span className="gift-lid" />
            <span className="gift-ribbon-vertical" />
            <span className="gift-ribbon-horizontal" />
            <span className="gift-bow" />
          </span>
        </span>
        <strong>Rewards coming soon</strong>
        <span>{giftAnimating ? "Tap to pause the animation" : "Tap to play the animation"}</span>
        <span className="rewards-gift-hint">A little something is on its way.</span>
      </button>
    </section>
  );
}

export default function Home() {
  const [activeSection, setActiveSection] = useState<Section>("home");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourRect, setTourRect] = useState<TourRect | null>(null);
  const { connected, publicKey } = useWallet();
  const walletLabel = publicKey ? `${publicKey.toBase58().slice(0, 4)}…${publicKey.toBase58().slice(-4)}` : "Connect Phantom";

  useEffect(() => {
    const media = window.matchMedia("(max-width: 820px)");
    const syncViewport = () => {
      setIsMobile(media.matches);
      if (media.matches && localStorage.getItem("signalpool-onboarding-v1") === "done") {
        setSidebarOpen(false);
      }
    };
    syncViewport();
    media.addEventListener?.("change", syncViewport);

    const hasSeenGuide = localStorage.getItem("signalpool-onboarding-v1") === "done";
    if (!hasSeenGuide) {
      setSidebarOpen(true);
      setTourOpen(true);
      setActiveSection("home");
    }
    return () => media.removeEventListener?.("change", syncViewport);
  }, []);

  const currentTourStep = tourSteps[tourIndex];

  useEffect(() => {
    if (!tourOpen || !currentTourStep) {
      setTourRect(null);
      return;
    }

    setSidebarOpen(true);
    setActiveSection(currentTourStep.section);

    let frame = 0;
    const updateRect = () => {
      const element = document.querySelector<HTMLElement>(`[data-tour-target="${currentTourStep.target}"]`);
      if (!element) {
        setTourRect(null);
        return;
      }
      let bounds = element.getBoundingClientRect();
      if (bounds.top < 8 || bounds.bottom > window.innerHeight - 8) {
        element.scrollIntoView({ block: "nearest", behavior: "smooth" });
        bounds = element.getBoundingClientRect();
      }
      setTourRect({ top: bounds.top, left: bounds.left, width: bounds.width, height: bounds.height });
    };
    frame = window.requestAnimationFrame(updateRect);
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [tourOpen, tourIndex, currentTourStep]);

  const navigate = useCallback((section: Section) => {
    setActiveSection(section);
    if (isMobile && !tourOpen) setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [isMobile, tourOpen]);

  function finishTour() {
    localStorage.setItem("signalpool-onboarding-v1", "done");
    setTourOpen(false);
    setTourRect(null);
    if (isMobile) setSidebarOpen(false);
  }

  function moveTour(direction: -1 | 1) {
    const next = tourIndex + direction;
    if (next < 0) return;
    if (next >= tourSteps.length) {
      finishTour();
      return;
    }
    setTourIndex(next);
  }

  const showAll = activeSection === "home";
  const header = sectionTitles[activeSection];
  const rect = tourRect;
  const pad = 7;
  const left = rect ? Math.max(0, rect.left - pad) : 0;
  const top = rect ? Math.max(0, rect.top - pad) : 0;

  return (
    <main className={`signalpool-app ${sidebarOpen ? "sidebar-open" : "sidebar-closed"} ${isMobile ? "is-mobile" : ""}`}>
      <button type="button" className="sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />

      <aside className="app-sidebar" aria-label="SignalPool navigation">
        <div className="sidebar-brand-row">
          <a href="#home" className="brand-lockup" aria-label="SignalPool home" onClick={(event) => { event.preventDefault(); navigate("home"); }}>
            <span className="brand-mark">S</span>
            <span className="brand-name">signal<span>pool</span></span>
          </a>
          <button type="button" className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">×</button>
        </div>

        <button type="button" className={`sidebar-link sidebar-home-link ${activeSection === "home" ? "sidebar-link-active" : ""}`} onClick={() => navigate("home")} data-tour-target="home" title="Home">
          <span className="sidebar-icon" aria-hidden="true">⌂</span>
          <span className="sidebar-link-copy"><span className="sidebar-link-title">Home</span><span className="sidebar-link-detail">All of your workspace</span></span>
          {activeSection === "home" && <span className="sidebar-current-dot" />}
        </button>

        <div className="sidebar-label">YOUR WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Workspace sections">
          {navigation.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => navigate(item.id)}
              className={`sidebar-link ${activeSection === item.id ? "sidebar-link-active" : ""}`}
              aria-current={activeSection === item.id ? "page" : undefined}
              data-tour-target={item.target}
              title={item.label}
            >
              <span className="sidebar-icon" aria-hidden="true">{item.icon}</span>
              <span className="sidebar-link-copy"><span className="sidebar-link-title">{item.label}</span><span className="sidebar-link-detail">{item.detail}</span></span>
              {activeSection === item.id && <span className="sidebar-current-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-extras">
          <div className="sidebar-label">MORE</div>
          <button type="button" className={`sidebar-link ${activeSection === "rewards" ? "sidebar-link-active" : ""}`} onClick={() => navigate("rewards")} data-tour-target="rewards">
            <span className="sidebar-icon" aria-hidden="true">♧</span>
            <span className="sidebar-link-copy"><span className="sidebar-link-title">Rewards</span><span className="sidebar-link-detail">Community incentives</span></span>
          </button>
          <a className="sidebar-link sidebar-x-link" href="https://x.com/Predict_PM_AMM?s=20" target="_blank" rel="noreferrer" title="Follow PREDICT on X">
            <span className="sidebar-icon" aria-hidden="true">𝕏</span>
            <span className="sidebar-link-copy"><span className="sidebar-link-title">Follow us on X</span><span className="sidebar-link-detail">PREDICT pm-AMM</span></span>
            <span className="sidebar-external" aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="sidebar-wallet-section" data-tour-target="wallet">
          <div className="sidebar-wallet-heading"><span className="sidebar-label">YOUR WALLET</span><span className="wallet-network-mini">DEVNET</span></div>
          <WalletConnect />
        </div>

        <div className="sidebar-bottom">
          <div className="network-card"><span className="network-pulse" /><div><strong>Solana Devnet</strong><span>Test environment</span></div><span className="network-tag">TEST</span></div>
          <p className="sidebar-disclaimer">SignalPool is running on Devnet. mUSDC is test collateral and has no real monetary value.</p>
          <div className="sidebar-build">SIGNALPOOL <span>·</span> COMMUNITY MARKETS</div>
        </div>
      </aside>

      <div className="app-main" id="top">
        <header className="app-topbar">
          <div className="topbar-left">
            <button type="button" className="sidebar-toggle" onClick={() => setSidebarOpen((open) => !open)} aria-label={sidebarOpen ? "Collapse sidebar" : "Open sidebar"} aria-expanded={sidebarOpen} title={sidebarOpen ? "Collapse sidebar" : "Open sidebar"}>
              <span /><span /><span />
            </button>
            <div className="topbar-heading">
              <span className="eyebrow">{header.eyebrow}</span>
              <h1>{header.title}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <span className="topbar-network"><span className="network-pulse" /> SOLANA DEVNET</span>
            <button type="button" className={`topbar-wallet-shortcut ${connected ? "is-connected" : ""}`} onClick={() => setSidebarOpen(true)} aria-label="Open wallet panel">
              <span className="topbar-wallet-dot" />
              <span>{walletLabel}</span>
              <span className="topbar-wallet-arrow">↗</span>
            </button>
          </div>
        </header>

        <div className="dashboard-content">
          {showAll && <section className="welcome-strip"><div><span className="eyebrow">COMMUNITY · CONVICTION · LIQUIDITY</span><h2>Prediction markets, built around the community.</h2><p>Trade YES/NO outcomes, coordinate community funding and follow your liquidity from one workspace.</p></div><button type="button" className="welcome-action" onClick={() => navigate("markets")}>Explore markets <span>↗</span></button></section>}

          {(showAll || activeSection === "portfolio") && <section className="dashboard-section portfolio-section"><Portfolio /></section>}
          {(showAll || activeSection === "markets") && <section className="dashboard-section market-section"><LiveMarkets /></section>}
          {(showAll || activeSection === "community") && <section className="dashboard-section community-section"><CommunityLaunchpad /></section>}
          {(showAll || activeSection === "liquidity") && <section className="dashboard-section liquidity-section"><LPDashboard /></section>}
          {(showAll || activeSection === "resolutions") && <section className="dashboard-section resolution-section"><ResolutionPanel /></section>}
          {activeSection === "rewards" && <RewardsView />}

          <footer className="app-footer"><span>© 2026 SignalPool</span><span>Community <i>·</i> Conviction <i>·</i> Liquidity</span><span>Powered by <strong>PREDICT pm-AMM</strong> · Built on Solana</span></footer>
        </div>
      </div>

      <button type="button" className="chat-launcher" onClick={() => setChatOpen((open) => !open)} aria-label={chatOpen ? "Close chat" : "Open chat"} aria-expanded={chatOpen} data-tour-target="chat"><span className="chat-launcher-icon">{chatOpen ? "×" : "✦"}</span><span>Chat</span></button>
      {chatOpen && <section className="chat-coming-soon" role="dialog" aria-label="SignalPool chat"><div className="chat-panel-head"><span className="chat-panel-mark">✦</span><div><strong>SignalPool chat</strong><span>Support and community</span></div><button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat">×</button></div><div className="chat-panel-body"><span className="chat-coming-icon">✦</span><strong>Chat is coming soon</strong><p>We're preparing a place for the SignalPool community to connect and get help.</p></div></section>}

      {tourOpen && currentTourStep && <div className="tour-layer" role="presentation">
        {rect && <>
          <div className="tour-shade tour-shade-top" style={{ top: 0, left: 0, right: 0, height: top }} />
          <div className="tour-shade tour-shade-left" style={{ top, left: 0, width: left, height: rect.height + pad * 2 }} />
          <div className="tour-shade tour-shade-right" style={{ top, left: rect.left + rect.width + pad, right: 0, height: rect.height + pad * 2 }} />
          <div className="tour-shade tour-shade-bottom" style={{ top: rect.top + rect.height + pad, left: 0, right: 0, bottom: 0 }} />
          <div className="tour-spotlight" style={{ top, left, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        </>}
        {!rect && <div className="tour-shade tour-shade-full" />}
        <div className="tour-card">
          <div className="tour-card-top"><span>QUICK START GUIDE</span><strong>{tourIndex + 1} / {tourSteps.length}</strong></div>
          <h2>{currentTourStep.title}</h2>
          <p>{currentTourStep.body}</p>
          <div className="tour-progress"><span style={{ width: `${((tourIndex + 1) / tourSteps.length) * 100}%` }} /></div>
          <div className="tour-actions"><button type="button" className="tour-skip" onClick={finishTour}>Skip guide</button><div><button type="button" className="tour-previous" onClick={() => moveTour(-1)} disabled={tourIndex === 0}>Previous</button><button type="button" className="tour-next" onClick={() => moveTour(1)}>{tourIndex === tourSteps.length - 1 ? "Finish" : "Next"}</button></div></div>
        </div>
      </div>}
    </main>
  );
}

