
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
      const lamports = await connection.getBalance(
        publicKey,
        "confirmed"
      );

      let musdc: number | null = null;

      try {
        const tokenAccount = await getAssociatedTokenAddress(
          MUSDC_MINT,
          publicKey
        );

        const tokenBalance = await connection.getTokenAccountBalance(
          tokenAccount,
          "confirmed"
        );

        musdc = Number(tokenBalance.value.uiAmountString ?? "0");
      } catch {
        musdc = null;
      }

      setBalances({
        sol: lamports / LAMPORTS_PER_SOL,
        musdc,
      });
    } catch (error) {
      console.error("Balance loading failed:", error);
    } finally {
      setLoading(false);
    }
  }, [connection, connected, publicKey]);

  useEffect(() => {
    void refreshBalances();

    const interval = setInterval(() => {
      void refreshBalances();
    }, 30000);

    return () => clearInterval(interval);
  }, [refreshBalances]);

  async function handleClick() {
    if (connected) {
      await disconnect();
    } else {
      setVisible(true);
    }
  }

  const address = publicKey?.toBase58();

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={handleClick}
        className="rounded-xl bg-[#9AF25A] px-6 py-4 font-bold text-black hover:brightness-110 transition"
      >
        {connected && address
          ? `${address.slice(0, 4)}...${address.slice(-4)}`
          : "Connect Wallet"}
      </button>

      {connected && (
        <div className="flex gap-3 text-xs text-gray-300">
          <span>
            SOL: {loading && !balances
              ? "Loading..."
              : balances?.sol.toFixed(3) ?? "—"}
          </span>

          <span>
            mUSDC: {balances?.musdc?.toFixed(2) ?? "—"}
          </span>
        </div>
      )}
    </div>
  );
}
