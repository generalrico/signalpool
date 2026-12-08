"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { getAssociatedTokenAddress } from "@solana/spl-token";
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export default function WalletConnect() {
  const { connection } = useConnection();
  const { connected, publicKey, disconnect } = useWallet();
  const { setVisible } = useWalletModal();

  const [balances, setBalances] = useState<{
    sol: number;
    musdc: number | null;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshBalances = useCallback(async () => {
    if (!connected || !publicKey) {
      setBalances(null);
      return;
    }

    setLoading(true);
    try {
      const lamports = await connection.getBalance(publicKey, "confirmed");
      let musdc: number | null = null;

      try {
        const tokenAccount = await getAssociatedTokenAddress(MUSDC_MINT, publicKey);
        const tokenBalance = await connection.getTokenAccountBalance(tokenAccount, "confirmed");
        musdc = Number(tokenBalance.value.uiAmountString ?? "0");
      } catch {
        musdc = null;
      }

      setBalances({ sol: lamports / LAMPORTS_PER_SOL, musdc });
    } catch (error) {
      console.error("Balance loading failed:", error);
    } finally {
      setLoading(false);
    }
  }, [connection, connected, publicKey]);

  useEffect(() => {
    void refreshBalances();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refreshBalances();
    }, 30000);
    return () => clearInterval(interval);
  }, [refreshBalances]);

  async function handleClick() {
    if (connected) await disconnect();
    else setVisible(true);
  }

  const address = publicKey?.toBase58();

  return (
    <div className="wallet-control">
      <button
        type="button"
        onClick={handleClick}
        className={`wallet-connect-trigger ${connected ? "is-connected" : ""}`}
        title={connected ? "Click to disconnect wallet" : "Connect your Phantom wallet"}
        aria-label={connected ? "Disconnect wallet" : "Connect wallet"}
      >
        <span className="wallet-dot" aria-hidden="true" />
        {connected && address ? (
          <>
            <span>Connected</span>
            <span>{`${address.slice(0, 4)}…${address.slice(-4)}`}</span>
          </>
        ) : (
          <>
            <span>Connect wallet</span>
            <span aria-hidden="true">↗</span>
          </>
        )}
      </button>

      {connected && (
        <div className="wallet-balances" aria-label="Wallet balances">
          <div className="wallet-balance">
            <span className="wallet-balance-label">SOL</span>
            <span className="wallet-balance-value">
              {loading && !balances ? "Loading" : balances?.sol.toFixed(3) ?? "—"}
            </span>
          </div>
          <div className="wallet-balance">
            <span className="wallet-balance-label">mUSDC</span>
            <span className="wallet-balance-value">{balances?.musdc?.toFixed(2) ?? "—"}</span>
          </div>
        </div>
      )}
    </div>
  );
}
