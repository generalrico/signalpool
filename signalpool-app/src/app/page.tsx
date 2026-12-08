import WalletConnect from "./wallet-connect";
import LiveMarkets from "./live-markets";
import Portfolio from "./portfolio";
import CommunityLaunchpad from "./community-launchpad";
import LPDashboard from "./lp-dashboard";
import ResolutionPanel from "./resolution-panel";

const navigation = [
  { href: "#portfolio", icon: "▦", label: "My portfolio", detail: "Your YES / NO positions" },
  { href: "#markets", icon: "◉", label: "Explore markets", detail: "Find your next position" },
  { href: "#community-markets", icon: "◎", label: "Community", detail: "Create and fund markets" },
  { href: "#lp-dashboard", icon: "◫", label: "Liquidity pools", detail: "Track LP positions" },
  { href: "#market-resolution", icon: "◇", label: "Resolutions", detail: "Market administration" },
];

export default function Home() {
  return (
    <main className="signalpool-app">
      <aside className="app-sidebar">
        <a href="#top" className="brand-lockup" aria-label="SignalPool home">
          <span className="brand-mark">S</span>
          <span className="brand-name">signal<span>pool</span></span>
        </a>

        <div className="sidebar-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item, index) => (
            <a
              key={item.href}
              href={item.href}
              className={`sidebar-link ${index === 0 ? "sidebar-link-active" : ""}`}
            >
              <span className="sidebar-icon" aria-hidden="true">{item.icon}</span>
              <span className="sidebar-link-copy">
                <span className="sidebar-link-title">{item.label}</span>
                <span className="sidebar-link-detail">{item.detail}</span>
              </span>
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="network-card">
            <span className="network-pulse" />
            <div>
              <strong>Solana Devnet</strong>
              <span>Test environment</span>
            </div>
          </div>
          <p className="sidebar-disclaimer">SignalPool is currently running on Devnet. mUSDC has no real monetary value.</p>
        </div>
      </aside>

      <div className="app-main" id="top">
        <header className="app-topbar">
          <div className="topbar-heading">
            <span className="eyebrow">SIGNALPOOL / WORKSPACE</span>
            <h1>Your trading dashboard</h1>
          </div>
          <div className="topbar-actions">
            <span className="topbar-network"><span className="network-pulse" /> DEVNET</span>
            <WalletConnect />
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Mobile navigation">
          {navigation.map((item) => (
            <a key={item.href} href={item.href}>{item.label}</a>
          ))}
        </nav>

        <div className="dashboard-content">
          <section className="welcome-strip">
            <div>
              <span className="eyebrow">YOUR ACTIVITY, AT A GLANCE</span>
              <h2>Make your next move with clarity.</h2>
              <p>Your positions come first. Explore markets, manage liquidity and follow settlement activity from one workspace.</p>
            </div>
            <a href="#markets" className="welcome-action">Explore markets <span aria-hidden="true">↗</span></a>
          </section>

          <section className="dashboard-section portfolio-section" aria-label="Your portfolio">
            <Portfolio />
          </section>

          <section id="markets" className="dashboard-section market-section">
            <LiveMarkets />
          </section>

          <section className="dashboard-section community-section">
            <CommunityLaunchpad />
          </section>

          <section className="dashboard-section liquidity-section">
            <LPDashboard />
          </section>

          <section className="dashboard-section resolution-section">
            <ResolutionPanel />
          </section>

          <footer className="app-footer">
            <span>© 2026 SignalPool</span>
            <span>Community · Conviction · Liquidity</span>
            <span>Built on Solana</span>
          </footer>
        </div>
      </div>
    </main>
  );
}
