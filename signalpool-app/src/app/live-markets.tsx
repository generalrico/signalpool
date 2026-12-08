
"use client";
import TradePanel from "./trade-panel";
import { useCallback, useEffect, useState } from "react";

type Market = {
  address: string;
  marketId: string;
  name: string;
  yesPrice: number;
  endTs: number;
  resolved: boolean;
  winningSide: number;
  startTs: number;
};

export default function LiveMarkets() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
  const [sortMode, setSortMode] = useState<"newest" | "expiring">("newest");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [now, setNow] = useState(0);

const matchingMarkets = markets.filter((market) => {
  const query = searchQuery.trim().toLowerCase();

  return (
    !query ||
    market.name.toLowerCase().includes(query) ||
    market.address.toLowerCase().includes(query)
  );
});

const displayedMarkets = [...matchingMarkets]
  .sort((a, b) =>
    sortMode === "newest"
      ? b.startTs - a.startTs
      : a.endTs - b.endTs
  )
  .slice(0, 30);

  const loadMarkets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/markets", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Market loading failed");
      }

      setMarkets(data.markets);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load markets"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    const clock = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    void loadMarkets();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadMarkets();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [loadMarkets]);

  return (
    <section className="w-full">

      <div className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-xs font-bold tracking-widest text-[#a3f75b]">
            SOLANA DEVNET
          </p>
          <h2 className="mt-2 text-3xl font-bold text-white">
            Live Markets
          </h2>
          <div className="mb-8 flex flex-wrap gap-3">
  <input
    type="text"
    value={searchInput}
    onChange={(e) => setSearchInput(e.target.value)}
    onKeyDown={(e) => {
      if (e.key === "Enter") {
        setSearchQuery(searchInput);
      }
    }}
    placeholder="Search sports markets..."
    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#101A22] px-4 py-3 text-white outline-none focus:border-[#a3f75b]"
  />

  <button
    onClick={() => setSearchQuery(searchInput)}
    className="rounded-xl bg-[#a3f75b] px-6 py-3 font-bold text-black"
  >
    Search
  </button>

  <button
    onClick={() => {
      setSearchInput("");
      setSearchQuery("");
    }}
    className="rounded-xl border border-white/20 px-5 py-3 text-white"
  >
    Clear
  </button>
</div>
        
          <p className="mt-2 text-sm text-gray-500">
            Retrieved directly from PREDICT on Solana.
          </p>
        </div>

        <button
          onClick={() => void loadMarkets()}
          disabled={loading}
          className="rounded-lg border border-white/20 px-4 py-2 text-sm text-white"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
        <select
  value={sortMode}
  onChange={(e) =>
    setSortMode(e.target.value as "newest" | "expiring")
  }
  className="rounded-lg border border-white/20 bg-[#101A22] px-4 py-3 text-sm text-white"
>
  <option value="newest">Newest created</option>
  <option value="expiring">Soon to expire</option>
</select>
      </div>

      {loading && markets.length === 0 && (
        <p className="text-gray-400">
          Loading on-chain markets...
        </p>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 p-5 text-red-400">
          {error}
          <button
            onClick={() => void loadMarkets()}
            className="ml-3 underline"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && markets.length === 0 && (
        <p className="rounded-xl border border-white/10 p-6 text-gray-400">
          No PREDICT markets found.
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {displayedMarkets.map((market) => {
          const yes = market.yesPrice * 100;
          const secondsRemaining = market.endTs - now;
          const countdown = formatMarketCountdown(secondsRemaining);
          const endingSoon = secondsRemaining > 0 && secondsRemaining <= 86400;
          const critical = secondsRemaining > 0 && secondsRemaining <= 60 * 60;

          return (
            <article
              key={market.address}
              className="rounded-2xl border border-white/10 bg-[#101A22] p-5"
            >
              <div className="market-card-topline">

  <span
    className={`market-countdown
      ${endingSoon ? "market-countdown-urgent" : ""}
      ${critical ? "market-countdown-critical" : ""}
      ${secondsRemaining <= 0 ? "market-countdown-ended" : ""}
    `}
  >
    {market.resolved
      ? "RESULT DECLARED"
      : secondsRemaining <= 0
        ? "TIME EXPIRED"
        : `ENDS IN ${countdown}`}
  </span>

  <div className="market-card-meta">
    <span className="market-onchain-label">
      <span className="market-onchain-dot" />
      ON-CHAIN
    </span>

    <span className={`market-state-label ${market.resolved ? "market-state-resolved" : secondsRemaining <= 0 ? "market-state-ended" : ""}`}>
      {market.resolved
        ? `RESOLVED: ${market.winningSide === 1 ? "YES" : "NO"}`
        : market.endTs <= now
          ? "ENDED · AWAITING RESOLUTION"
          : "ACTIVE"}
    </span>
  </div>

</div>

              <h3 className="min-h-14 text-lg font-bold text-white">
                {market.name}
              </h3>

              <div className="mt-5 flex justify-between text-sm">
                <span className="font-bold text-[#a3f75b]">
                  YES {yes.toFixed(1)}%
                </span>

                <span className="font-bold text-red-400">
                  NO {(100 - yes).toFixed(1)}%
                </span>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-red-500">
                <div
                  className="h-full rounded-full bg-[#a3f75b]"
                  style={{ width: `${yes}%` }}
                />
              </div>

              <p className="mt-5 text-xs text-gray-400">
                Ends: {new Date(market.endTs * 1000).toLocaleString()}
              </p>

              <p className="mt-3 break-all text-xs text-gray-600">
                {market.address}
              </p>
              <button
  type="button"
  onClick={() => setSelectedMarket(market)}
  disabled={
    market.resolved ||
    market.endTs <= now
  }
  className="mt-5 w-full rounded-xl bg-[#a3f75b] py-3 font-bold text-black hover:bg-[#b9ff7c] disabled:cursor-not-allowed disabled:opacity-30"
>
  {market.resolved
    ? "Market Resolved"
    : market.endTs <= now
      ? "Market Ended"
      : "Trade YES / NO"}
</button>
            </article>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-gray-500">
        Devnet testing only. No real-money trading.
      </p>
      {selectedMarket && (
  <TradePanel
    market={selectedMarket}
    onClose={() => setSelectedMarket(null)}
    onSuccess={() => {
      void loadMarkets();
    }}
  />
)}

    </section>
  );
}


function formatMarketCountdown(seconds: number) {
  if (seconds <= 0) return "Ended";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (days > 0) return `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;
  return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}
