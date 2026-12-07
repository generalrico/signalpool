
"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";

type PendingMarket = {
  address: string;
  name: string;
  endTs: number;
  authority: string;
};

function decodeBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) =>
    character.charCodeAt(0)
  );
}

export default function ResolutionPanel() {
  const { connection } = useConnection();
  const { connected, publicKey, sendTransaction } = useWallet();

  const [markets, setMarkets] = useState<PendingMarket[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const walletAddress = publicKey?.toBase58();

  const refresh = useCallback(async () => {
    if (!walletAddress) {
      setMarkets([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
     const response = await fetch(`/api/settlement/pending?wallet=${encodeURIComponent(walletAddress)}`, { cache: "no-store" });
      const raw = await response.text();

let data;

try {
  data = JSON.parse(raw);
} catch {
  throw new Error(
    `Pending API returned HTML instead of JSON. Status: ${response.status}. Response: ${raw.slice(0, 150)}`
  );
}
      
      if (!response.ok) {
        throw new Error(data.error || "Unable to load pending markets.");
      }

      setMarkets(data.markets || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Resolution lookup failed."
      );
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function resolveMarket(
    marketAddress: string,
    side: "yes" | "no"
  ) {
    if (!publicKey || !sendTransaction) return;

    const confirmed = window.confirm(
      `You are recording ${side.toUpperCase()} as the winning outcome. ` +
      "This is an irreversible on-chain action. Have you verified the real-world result?"
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/settlement/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet: publicKey.toBase58(),
          market: marketAddress,
          side,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not prepare resolution.");
      }

      const transaction = Transaction.from(
        decodeBase64(data.transaction)
      );

      const signature = await sendTransaction(
        transaction,
        connection
      );

      const result = await connection.confirmTransaction(
        {
          signature,
          blockhash: data.blockhash,
          lastValidBlockHeight: data.lastValidBlockHeight,
        },
        "confirmed"
      );

      if (result.value.err) {
        throw new Error("Market resolution transaction failed.");
      }

      setNotice(
        `Market resolved as ${side.toUpperCase()}. Transaction: ${signature}`
      );

      await refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Resolution failed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="market-resolution" className="mx-auto max-w-7xl px-6 py-16">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold tracking-widest text-[#a3f75b]">
            MARKET ADMINISTRATION
          </p>
          <h2 className="text-3xl font-bold text-white">
            Pending Resolutions
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Markets awaiting an authorized outcome.
          </p>
        </div>

        <button
          onClick={() => void refresh()}
          disabled={loading || busy}
          className="rounded-lg border border-white/20 px-4 py-3 text-sm text-white disabled:opacity-40"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {!connected && (
        <p className="rounded-xl border border-white/10 p-5 text-gray-400">
          Connect the market authority wallet to view pending resolutions.
        </p>
      )}

      {error && (
        <p className="mb-5 rounded-xl border border-red-500/20 p-4 text-sm text-red-400">
          {error}
        </p>
      )}

      {notice && (
        <p className="mb-5 break-all rounded-xl border border-[#a3f75b]/20 p-4 text-sm text-[#a3f75b]">
          {notice}
        </p>
      )}

      {connected && !loading && markets.length === 0 && !error && (
        <p className="rounded-xl border border-white/10 p-6 text-gray-400">
          No expired markets are awaiting resolution for this wallet.
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {markets.map((market) => (
          <article
            key={market.address}
            className="rounded-2xl border border-white/10 bg-[#101A22] p-6"
          >
            <span className="text-xs font-bold text-yellow-400">
              AWAITING OUTCOME
            </span>

            <h3 className="mt-3 text-xl font-bold text-white">
              {market.name}
            </h3>

            <p className="mt-3 text-xs text-gray-500">
              Expired: {new Date(market.endTs * 1000).toLocaleString()}
            </p>

            <p className="mt-2 break-all text-xs text-gray-600">
              {market.address}
            </p>

            <p className="my-5 text-xs leading-5 text-yellow-200/80">
              Verify the actual event outcome and supporting evidence
              before resolving. This action cannot be reversed through
              the normal market flow.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => void resolveMarket(market.address, "yes")}
                disabled={busy}
                className="rounded-xl bg-[#a3f75b] py-3 font-bold text-black disabled:opacity-40"
              >
                Resolve YES
              </button>

              <button
                onClick={() => void resolveMarket(market.address, "no")}
                disabled={busy}
                className="rounded-xl bg-red-400 py-3 font-bold text-black disabled:opacity-40"
              >
                Resolve NO
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
