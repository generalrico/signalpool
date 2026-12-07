import WalletConnect from "./wallet-connect";
import LiveMarkets from "./live-markets";
import Portfolio from "./portfolio";
import CommunityLaunchpad from "./community-launchpad";
import LPDashboard from "./lp-dashboard";
import ResolutionPanel from "./resolution-panel";
export default function Home() {
  return (
    <main className="min-h-screen bg-[#080d13] text-white">
      <header className="border-b border-white/10 bg-[#0b121b]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <a href="/" className="text-2xl font-black tracking-tight">
            SIGNAL<span className="text-[#a3f75b]">POOL</span>
            <span className="ml-2 text-xs font-medium text-gray-500">BETA</span>
          </a>

          <nav className="hidden items-center gap-8 text-sm text-gray-400 md:flex">
            <a href="#markets" className="hover:text-white">Explore</a>
            <a href="#markets" className="hover:text-white">Markets</a>
            <a href="#community" className="hover:text-white">Community</a>
          </nav>

          
        </div>
        <WalletConnect />
      </header>

      <section className="mx-auto max-w-7xl px-6 pb-16 pt-20">
        <div className="max-w-3xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#a3f75b]/20 bg-[#a3f75b]/10 px-4 py-2 text-xs font-semibold text-[#a3f75b]">
            <span className="h-2 w-2 rounded-full bg-[#a3f75b]" />
            COMMUNITY-POWERED PREDICTION MARKETS
          </div>

          <h1 className="text-5xl font-black leading-tight tracking-tight md:text-7xl">
            Sports are better
            <br />
            when you have
            <br />
            <span className="text-[#a3f75b]">a stake in it.</span>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-8 text-gray-400">
            Discover sports prediction markets, back your convictions,
            and participate in a community-powered sports economy
            built on Solana.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <a href="#markets" className="rounded-lg bg-[#a3f75b] px-7 py-4 font-bold text-black hover:bg-[#b9ff7c]">
              Explore Markets →
            </a>
            <a href="#community" className="rounded-lg border border-white/15 px-7 py-4 font-semibold text-white hover:bg-white/5">
              How it works
            </a>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-4 border-y border-white/10 py-8 sm:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">BUILT ON</p>
            <p className="mt-2 text-2xl font-bold">Solana</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">MARKET ENGINE</p>
            <p className="mt-2 text-2xl font-bold">PREDICT pm-AMM</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">OUR PHILOSOPHY</p>
            <p className="mt-2 text-2xl font-bold">Community First</p>
          </div>
        </div>
            <LiveMarkets />
      </section>
  
      <ResolutionPanel />
         <CommunityLaunchpad />
      <Portfolio />
      <LPDashboard />

      <section id="markets" className="mx-auto max-w-7xl px-6 pb-24">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-3 text-sm font-bold tracking-widest text-[#a3f75b]">
              THE ACTION
            </p>
            <h2 className="text-3xl font-bold">Explore Markets</h2>
            <p className="mt-2 text-gray-500">
              Discover events and explore both sides of the market.
            </p>
          </div>
          <span className="rounded-full border border-white/10 px-4 py-2 text-xs text-gray-400">
            LIVE DEVNET MARKETS 
          </span>
        </div>

      </section> 
   

      <section id="community" className="border-y border-white/10 bg-[#0b121b]">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <p className="text-sm font-bold tracking-widest text-[#a3f75b]">
            THE SIGNALPOOL DIFFERENCE
          </p>
          <h2 className="mt-4 max-w-2xl text-3xl font-bold md:text-4xl">
            Markets built around communities, not just spectators.
          </h2>
          <p className="mt-5 max-w-2xl leading-8 text-gray-400">
            Communities can propose sporting events, contribute liquidity,
            and participate in prediction markets through transparent
            on-chain infrastructure.
          </p>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-wrap justify-between gap-4 px-6 py-8 text-sm text-gray-500">
        <p>© 2026 SignalPool. Built on Solana.</p>
        <p>Community · Conviction · Liquidity</p>
      </footer>
    </main>
  );
}
