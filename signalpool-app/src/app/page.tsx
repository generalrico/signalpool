"use client";

import { useEffect, useState } from "react";
import WalletConnect from "./wallet-connect";
import LiveMarkets from "./live-markets";
import Portfolio from "./portfolio";
import CommunityLaunchpad from "./community-launchpad";
import LPDashboard from "./lp-dashboard";
import ResolutionPanel from "./resolution-panel";

const navigation = [
  { href: "#portfolio", icon: "▤", label: "My portfolio", detail: "Your YES / NO positions" },
  { href: "#markets", icon: "◉", label: "Explore markets", detail: "Browse active markets" },
  { href: "#community-markets", icon: "◈", label: "Community", detail: "Create and fund markets" },
  { href: "#lp-dashboard", icon: "▥", label: "Liquidity", detail: "Your LP positions" },
  { href: "#market-resolution", icon: "◇", label: "Resolutions", detail: "Resolve eligible markets" },
];

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeSection, setActiveSection] = useState("#portfolio");

  useEffect(() => {
    if (window.matchMedia("(max-width: 820px)").matches) {
      setSidebarOpen(false);
    }

    const observed = navigation
      .map((item) => document.querySelector(item.href))
      .filter((node): node is Element => Boolean(node));

    if (!("IntersectionObserver" in window) || observed.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActiveSection(`#${visible.target.id}`);
      },
      { rootMargin: "-18% 0px -62% 0px", threshold: [0, 0.15, 0.35, 0.6] }
    );

    observed.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  function navigate(href: string) {
    setActiveSection(href);
    if (window.matchMedia("(max-width: 820px)").matches) setSidebarOpen(false);
  }

  return (
    <main className={`signalpool-app ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
      <button
        type="button"
        className="sidebar-scrim"
        aria-label="Close navigation"
        onClick={() => setSidebarOpen(false)}
      />

      <aside className="app-sidebar" aria-label="Main navigation">
        <div className="sidebar-brand-row">
          <a href="#top" className="brand-lockup" aria-label="SignalPool home" onClick={() => navigate("#portfolio")}>
            <span className="brand-mark">S</span>
            <span className="brand-name">signal<span>pool</span></span>
          </a>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            title="Close sidebar"
          >
            ×
          </button>
        </div>

        <div className="sidebar-label">YOUR WORKSPACE</div>
        <nav className="sidebar-nav">
          {navigation.map((item, index) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => navigate(item.href)}
              className={`sidebar-link ${activeSection === item.href ? "sidebar-link-active" : ""}`}
              aria-current={activeSection === item.href ? "location" : undefined}
              title={item.label}
            >
              <span className="sidebar-icon" aria-hidden="true">{item.icon}</span>
              <span className="sidebar-link-copy">
                <span className="sidebar-link-title">{item.label}</span>
                <span className="sidebar-link-detail">{item.detail}</span>
              </span>
              {index === 0 && <span className="sidebar-current-dot" aria-hidden="true" />}
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="network-card">
            <span className="network-pulse" />
            <div>
              <strong>Solana Devnet</strong>
              <span>Connected test network</span>
            </div>
            <span className="network-tag">TEST</span>
          </div>
          <p className="sidebar-disclaimer">SignalPool is running on Devnet. mUSDC is test collateral and has no real monetary value.</p>
          <div className="sidebar-build">SIGNALPOOL <span>·</span> COMMUNITY MARKETS</div>
        </div>
      </aside>

      <div className="app-main" id="top">
        <header className="app-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="sidebar-toggle"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Open sidebar"}
              aria-expanded={sidebarOpen}
              title={sidebarOpen ? "Collapse sidebar" : "Open sidebar"}
            >
              <span /><span /><span />
            </button>
            <div className="topbar-heading">
              <span className="eyebrow">SIGNALPOOL <span className="eyebrow-divider">/</span> TRADING TERMINAL</span>
              <h1>Market workspace</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <span className="topbar-network"><span className="network-pulse" /> DEVNET</span>
            <WalletConnect />
          </div>
        </header>

        <div className="dashboard-content">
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
            <span>Community <i>·</i> Conviction <i>·</i> Liquidity</span>
            <span>Built on Solana</span>
          </footer>
        </div>
      </div>
    </main>
  );
}
