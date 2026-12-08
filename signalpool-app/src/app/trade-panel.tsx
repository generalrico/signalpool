
"use client";

import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import { useEffect } from "react";
import { createPortal } from "react-dom";

type Market = {
  address: string;
  name: string;
  yesPrice: number;
  endTs: number;
  resolved: boolean;
};

type PreparedTrade = {
  transaction: string;
  blockhash: string;
  lastValidBlockHeight: number;
  output: string;
  fee: string;
  minOutput: string;
  side: string;
  amount: number;
};

type Props = {
  market: Market;
  onClose: () => void;
  onSuccess: () => void;
};

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

export default function TradePanel({
  market,
  onClose,
  onSuccess,
}: Props) {
  const { connection } = useConnection();
  const { connected, publicKey, signTransaction } = useWallet();

  const [side, setSide] = useState<"yes" | "no">("yes");
  const [amount, setAmount] = useState("1");
  const [prepared, setPrepared] = useState<PreparedTrade | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [signature, setSignature] = useState("");
  const [portalReady, setPortalReady] = useState(false);

useEffect(() => {
  setPortalReady(true);
}, []);

  function changeSide(nextSide: "yes" | "no") {
    setSide(nextSide);
    setPrepared(null);
    setError("");
  }

  async function getQuote() {
    setError("");
    setPrepared(null);

    if (!connected || !publicKey) {
      setError("Connect your Phantom wallet first.");
      return;
    }

    const value = Number(amount);

    if (!Number.isFinite(value) || value < 1 || value > 10) {
      setError("Enter an amount between 1 and 10 mUSDC.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/trade/prepare", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          wallet: publicKey.toBase58(),
          market: market.address,
          side,
          amount: value,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to prepare trade.");
      }

      setPrepared(data as PreparedTrade);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Quote request failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function confirmTrade() {
    if (!prepared || !signTransaction || !publicKey) {
      setError("Connect a wallet that supports transaction signing.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
const unsignedTransaction = Transaction.from(
  decodeBase64(prepared.transaction)
);

const latest = await connection.getLatestBlockhash("confirmed");
unsignedTransaction.recentBlockhash = latest.blockhash;

const signedTransaction = await signTransaction(unsignedTransaction);

const txSignature = await connection.sendRawTransaction(
  signedTransaction.serialize(),
  {
    skipPreflight: false,
    maxRetries: 5,
  }
);

const confirmation = await connection.confirmTransaction(
  {
    signature: txSignature,
    ...latest,
  },
  "confirmed"
);

      if (confirmation.value.err) {
        throw new Error("The Solana transaction failed.");
      }

      setSignature(txSignature);
      setPrepared(null);
      onSuccess();
    } catch (err) {
      console.error("Trade transaction error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Transaction failed or expired. Request a fresh quote."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const estimatedTokens = prepared
    ? Number(prepared.output) / 1_000_000
    : 0;

  const minimumTokens = prepared
    ? Number(prepared.minOutput) / 1_000_000
    : 0;

  const fee = prepared
    ? Number(prepared.fee) / 1_000_000
    : 0;

if (!portalReady) return null;

return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4">
      <div className="my-auto w-full max-w-lg rounded-3xl border border-white/10 bg-[#101A22] p-6 shadow-2xl sm:p-8">

        <div className="mb-7 flex items-start justify-between">
          <div>
            <p className="text-xs font-bold tracking-widest text-[#a3f75b]">
              SIGNALPOOL TRADING
            </p>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Trade market
            </h2>
          </div>

          <button
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        <div className="mb-6 rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="text-xs text-gray-500">SELECTED MARKET</p>
          <p className="mt-2 font-semibold text-white">
            {market.name}
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Current YES probability:{" "}
            {(market.yesPrice * 100).toFixed(1)}%
          </p>
        </div>

        {!connected && (
          <p className="mb-5 rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-3 text-sm text-yellow-300">
            Connect Phantom before trading.
          </p>
        )}

        <p className="mb-3 text-sm font-semibold text-gray-300">
          Choose your position
        </p>

        <div className="mb-6 grid grid-cols-2 gap-3">
          <button
            onClick={() => changeSide("yes")}
            className={`rounded-xl border p-4 font-bold transition ${
              side === "yes"
                ? "border-[#a3f75b] bg-[#a3f75b]/10 text-[#a3f75b]"
                : "border-white/10 text-gray-400"
            }`}
          >
            BUY YES
          </button>

          <button
            onClick={() => changeSide("no")}
            className={`rounded-xl border p-4 font-bold transition ${
              side === "no"
                ? "border-red-400 bg-red-400/10 text-red-400"
                : "border-white/10 text-gray-400"
            }`}
          >
            BUY NO
          </button>
        </div>

        <label className="mb-2 block text-sm font-semibold text-gray-300">
          Amount in mUSDC
        </label>

        <input
          type="number"
          min="1"
          max="10"
          step="0.5"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
            setPrepared(null);
            setError("");
          }}
          className="mb-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-4 text-lg text-white outline-none focus:border-[#a3f75b]"
        />

        <p className="mb-6 text-xs text-gray-500">
          Devnet test limit: 1–10 mUSDC per transaction.
        </p>

        {prepared && (
          <div className="mb-6 space-y-3 rounded-xl border border-[#a3f75b]/20 bg-[#a3f75b]/5 p-4">
            <p className="font-bold text-[#a3f75b]">
              Trade preview
            </p>

            <div className="flex justify-between text-sm text-gray-300">
              <span>Estimated tokens</span>
              <span>{estimatedTokens.toFixed(5)}</span>
            </div>

            <div className="flex justify-between text-sm text-gray-300">
              <span>Minimum tokens (1% slippage)</span>
              <span>{minimumTokens.toFixed(5)}</span>
            </div>

            <div className="flex justify-between text-sm text-gray-300">
              <span>Protocol fee</span>
              <span>{fee.toFixed(5)} mUSDC</span>
            </div>

            <p className="text-xs text-gray-500">
              The quote is prepared against the current Devnet market.
              Confirm promptly; it may expire.
            </p>
          </div>
        )}

        {error && (
          <p className="mb-5 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {signature && (
          <div className="mb-5 rounded-xl border border-[#a3f75b]/20 p-4">
            <p className="font-bold text-[#a3f75b]">
              Transaction confirmed!
            </p>
            <a
              href={`https://explorer.solana.com/tx/${signature}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 block break-all text-sm text-blue-400 underline"
            >
              View transaction on Solana Explorer
            </a>
          </div>
        )}

        {!prepared ? (
          <button
            onClick={() => void getQuote()}
            disabled={!connected || loading || submitting}
            className="w-full rounded-xl bg-[#a3f75b] py-4 font-bold text-black transition hover:bg-[#b9ff7c] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Preparing trade..." : `Get ${side.toUpperCase()} quote`}
          </button>
        ) : (
          <button
            onClick={() => void confirmTrade()}
            disabled={submitting}
            className="w-full rounded-xl bg-[#a3f75b] py-4 font-bold text-black transition hover:bg-[#b9ff7c] disabled:opacity-40"
          >
            {submitting ? "Waiting for Phantom..." : "Confirm with Phantom"}
          </button>
        )}

        <p className="mt-5 text-center text-xs text-gray-500">
          Solana Devnet · Test funds only · 1% slippage protection
        </p>
      </div>
       </div>,
    document.body
  );
}