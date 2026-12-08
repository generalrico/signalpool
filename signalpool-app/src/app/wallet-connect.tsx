"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { getAssociatedTokenAddress } from "@solana/spl-token";
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

const MUSDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");

export default function WalletConnect() {
  const { connection } = useConnection();
  const { connected, publicKey, disconnect, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  const [balances, setBalances] = useState<{ sol: number; musdc: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  const [balanceError, setBalanceError] = useState("");

  const walletAddress = publicKey?.toBase58();
  const shortAddress = walletAddress ? `${walletAddress.slice(0, 5)}…${walletAddress.slice(-5)}` : "";

  const refreshBalances = useCallback(async () => {
    if (!connected || !publicKey) {
      setBalances(null);
      setBalanceError("");
      return;
    }

    setLoading(true);
    setBalanceError("");
    try {
      const [lamports, tokenAccount] = await Promise.all([
        connection.getBalance(publicKey, "confirmed"),
        getAssociatedTokenAddress(MUSDC_MINT, publicKey),
      ]);

      let musdc = 0;
      try {
        const tokenBalance = await connection.getTokenAccountBalance(tokenAccount, "confirmed");
        musdc = Number(tokenBalance.value.uiAmountString ?? "0");
      } catch {
        // A wallet with no mUSDC associated token account has a zero balance.
        musdc = 0;
      }

      setBalances({ sol: lamports / LAMPORTS_PER_SOL, musdc });
    } catch (error) {
      console.error("Balance loading failed:", error);
      setBalanceError("Balance unavailable");
    } finally {
      setLoading(false);
    }
  }, [connection, connected, publicKey]);

  useEffect(() => {
    void refreshBalances();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshBalances();
    }, 45000);
    return () => window.clearInterval(interval);
  }, [refreshBalances]);

  async function copyAddress() {
    if (!walletAddress || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  if (!connected || !walletAddress) {
    return (
      <div className="wallet-control wallet-disconnected sidebar-wallet-disconnected">
        <span className="wallet-network-caption"><span className="network-pulse" /> PHANTOM WALLET</span>
        <button
          type="button"
          onClick={() => setVisible(true)}
          className="wallet-connect-trigger"
          disabled={connecting}
        >
          <span className="wallet-button-mark">◈</span>
          {connecting ? "Connecting…" : "Connect wallet"}
          <span className="wallet-button-arrow">↗</span>
        </button>
      </div>
    );
  }

  return (
    <div className="wallet-control wallet-connected-card sidebar-wallet-connected" aria-label="Connected wallet and balances">
      <div className="wallet-identity">
        <span className="wallet-avatar" aria-hidden="true">P</span>
        <div className="wallet-identity-copy">
          <span className="wallet-overline"><span className="wallet-live-dot" /> WALLET CONNECTED</span>
          <strong>{shortAddress}</strong>
        </div>
        <button type="button" className="wallet-icon-button" onClick={() => void copyAddress()} title="Copy wallet address" aria-label="Copy wallet address">
          {copied ? "✓" : "▢"}
        </button>
      </div>

      <div className="wallet-balance-group">
        <div className="wallet-balance">
          <span className="wallet-balance-label">SOL BALANCE</span>
          <strong className={`wallet-balance-value ${hidden ? "wallet-balance-hidden" : ""}`}>{hidden ? "••••••" : loading && !balances ? "…" : balances?.sol.toFixed(3) ?? "—"}</strong>
        </div>
        <div className="wallet-balance">
          <span className="wallet-balance-label">MUSDC BALANCE</span>
          <strong className={`wallet-balance-value ${hidden ? "wallet-balance-hidden" : ""}`}>{hidden ? "••••••" : loading && !balances ? "…" : balances?.musdc.toFixed(2) ?? "—"}</strong>
        </div>
      </div>

      <div className="wallet-actions">
        <button type="button" className="wallet-icon-button visibility-button" onClick={() => setHidden((value) => !value)} aria-label={hidden ? "Show balances" : "Hide balances"} aria-pressed={hidden} title={hidden ? "Show balances" : "Hide balances"}>
          {hidden ? "◉" : "◎"}
        </button>
        <button type="button" className="wallet-refresh-button" onClick={() => void refreshBalances()} disabled={loading} title="Refresh wallet balances">↻</button>
        <button type="button" className="wallet-disconnect-button" onClick={() => void disconnect()}>Disconnect</button>
      </div>
      {balanceError && <span className="wallet-balance-error">{balanceError}</span>}
    </div>
  );
}
