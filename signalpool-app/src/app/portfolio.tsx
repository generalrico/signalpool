
"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useConnection } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";

type Position = {
  marketAddress: string;
  marketId: string;
  name: string;
  yesTokens: number;
  noTokens: number;
  endTs: number;
  resolved: boolean;
};

export default function Portfolio() {
 const { connected, publicKey, sendTransaction } = useWallet();
const { connection } = useConnection();
const [claimingMarket, setClaimingMarket] = useState<string | null>(null);

  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const walletAddress = publicKey?.toBase58();

  const refresh = useCallback(async () => {
    if (!walletAddress) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/portfolio?wallet=${encodeURIComponent(walletAddress)}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Portfolio request failed.");
      }

      setPositions(data.positions);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load portfolio."
      );
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    if (!connected || !walletAddress) {
      setPositions([]);
      return;
    }

    void refresh();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, 30000);


    return () => clearInterval(interval);
  }, [connected, walletAddress, refresh]);

async function claimWinnings(marketAddress: string) {
  if (!publicKey) return;

  setClaimingMarket(marketAddress);
  setError("");

  try {
    const response = await fetch("/api/settlement/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wallet: publicKey.toBase58(),
        market: marketAddress,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not prepare winnings claim.");
    }

    const binary = atob(data.transaction);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    const transaction = Transaction.from(bytes);

    const signature = await sendTransaction(transaction, connection);

    const confirmation = await connection.confirmTransaction(
      {
        signature,
        blockhash: data.blockhash,
        lastValidBlockHeight: data.lastValidBlockHeight,
      },
      "confirmed"
    );

    if (confirmation.value.err) {
      throw new Error("Winnings claim transaction failed.");
    }

    alert("Winnings successfully redeemed!");
    await refresh();

  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Winnings claim failed."
    );
  } finally {
    setClaimingMarket(null);
  }
}
  return (
    <section
      id="portfolio"
      className="mx-auto max-w-7xl px-6 py-20"
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-3 text-sm font-bold tracking-widest text-[#a3f75b]">
            YOUR POSITIONS
          </p>
          <h2 className="text-3xl font-bold text-white">
            My Portfolio
          </h2>
          <p className="mt-2 text-gray-500">
            Your actual YES and NO holdings on Solana.
          </p>
        </div>

        {connected && (
          <button
            onClick={() => void refresh()}
            disabled={loading}
            className="rounded-lg border border-white/20 px-5 py-3 text-sm text-white hover:bg-white/10"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        )}
      </div>

      {!connected && (
        <div className="rounded-2xl border border-white/10 bg-[#101A22] p-8 text-gray-400">
          Connect your Phantom wallet to view your positions.
        </div>
      )}

      {connected && loading && positions.length === 0 && (
        <p className="text-gray-400">
          Loading your on-chain positions...
        </p>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/20 p-5 text-red-400">
          {error}
        </div>
      )}

      {connected && !loading && !error && positions.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#101A22] p-8 text-gray-400">
          You don't have any YES or NO positions yet.
          Trade a market to see your holdings here.
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {positions.map((position) => {
          const ended = position.endTs <= Date.now() / 1000;

          return (
            <article
              key={position.marketAddress}
              className="rounded-2xl border border-white/10 bg-[#101A22] p-6"
            >
              <div className="mb-5 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-[#a3f75b]">
                  ON-CHAIN POSITION
                </span>

                <span className="text-xs text-gray-400">
                  {position.resolved
                    ? "RESOLVED"
                    : ended
                      ? "ENDED · AWAITING RESOLUTION"
                      : "OPEN"}
                </span>
              </div>

              <h3 className="mb-6 text-xl font-bold text-white">
                {position.name}
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#a3f75b]/20 bg-[#a3f75b]/5 p-4">
                  <p className="text-xs text-gray-400">YES SHARES</p>
                  <p className="mt-2 text-2xl font-bold text-[#a3f75b]">
                    {position.yesTokens.toFixed(3)}
                  </p>
                  <p className="mt-2 text-xs text-gray-500">
                    If YES wins: {position.yesTokens.toFixed(3)} mUSDC
                  </p>
                </div>

                <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4">
                  <p className="text-xs text-gray-400">NO SHARES</p>
                  <p className="mt-2 text-2xl font-bold text-red-400">
                    {position.noTokens.toFixed(3)}
                  </p>
                  <p className="mt-2 text-xs text-gray-500">
                    If NO wins: {position.noTokens.toFixed(3)} mUSDC
                  </p>
                </div>
              </div>

              <a
                href={`https://explorer.solana.com/address/${position.marketAddress}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-block text-xs text-blue-400 hover:underline"
              >
                View market on Solana Explorer →
              </a>
              {position.resolved &&
  (position.yesTokens > 0 || position.noTokens > 0) && (
    <button
      onClick={() => void claimWinnings(position.marketAddress)}
      disabled={claimingMarket === position.marketAddress}
      className="mt-5 w-full rounded-xl bg-[#a3f75b] py-3 font-bold text-black disabled:opacity-40"
    >
      {claimingMarket === position.marketAddress
        ? "Claiming..."
        : "Claim Winnings"}
    </button>
  )}
            </article>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-gray-500">
        Conditional payouts are illustrative: only winning tokens redeem
        for 1 mUSDC each after authorized market resolution. This view
        tracks token holdings, not historical cost basis or profit/loss.
      </p>
    </section>
  );
}
