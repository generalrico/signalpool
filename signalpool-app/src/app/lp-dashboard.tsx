

"use client";
import { useConnection } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";

type LPPosition = {
  vaultPda: string;
  marketPda: string;
  name: string;
  shares: number;
  totalShares: number;
  ownershipPct: number;
  collateralDeposited: number;
  pendingYes: number;
  pendingNo: number;
  endTs: number;
  resolved: boolean;
};

export default function LPDashboard() {
  const { connected, publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [positions, setPositions] = useState<LPPosition[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const walletAddress = publicKey?.toBase58();

  const refresh = useCallback(async () => {
    if (!walletAddress) {
      setPositions([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/lp?wallet=${encodeURIComponent(walletAddress)}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load LP positions.");
      }

      setPositions(data.positions || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "LP loading failed."
      );
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const totalShares = positions.reduce(
    (sum, position) => sum + position.shares, 0
  );

  const totalYes = positions.reduce(
    (sum, position) => sum + position.pendingYes, 0
  );

  const totalNo = positions.reduce(
    (sum, position) => sum + position.pendingNo, 0
  );
async function executeLPAction(
  marketPda: string,
  action: "claimResiduals" | "withdrawAll"
) {
  if (!publicKey) return;

  setError("");

  try {
    const response = await fetch("/api/lp/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wallet: publicKey.toBase58(),
        market: marketPda,
        action,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "LP action failed.");
    }

    const binary = atob(data.transaction);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const transaction = Transaction.from(bytes);


const latest = await connection.getLatestBlockhash("confirmed");
transaction.recentBlockhash = latest.blockhash;

const signature = await sendTransaction(transaction, connection);

const confirmation = await connection.confirmTransaction(
  {
    signature,
    ...latest,
  },
  "confirmed"
);


    if (confirmation.value.err) {
      throw new Error("The transaction failed on Solana.");
    }

    await refresh();

    alert(
      action === "claimResiduals"
        ? "YES/NO residuals claimed successfully!"
        : "LP shares withdrawn successfully! YES/NO tokens have been returned."
    );
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "LP transaction failed."
    );
  }
}
  return (
    <section id="lp-dashboard" className="mx-auto max-w-7xl px-6 py-20">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-3 text-sm font-bold tracking-widest text-[#a3f75b]">
            LIQUIDITY PROVIDERS
          </p>
          <h2 className="text-3xl font-bold text-white">
            My LP Dashboard
          </h2>
          <p className="mt-2 text-gray-500">
            Track your community-funded liquidity positions.
          </p>
        </div>

        <button
          onClick={() => void refresh()}
          disabled={loading || !connected}
          className="rounded-lg border border-white/20 px-5 py-3 text-sm text-white hover:bg-white/10 disabled:opacity-40"
        >
          {loading ? "Refreshing..." : "Refresh positions"}
        </button>
      </div>

      {!connected && (
        <p className="rounded-xl border border-white/10 p-6 text-gray-400">
          Connect Phantom to view your LP positions.
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-red-500/20 p-4 text-sm text-red-400">
          {error}
        </p>
      )}

      {connected && (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-[#101A22] p-5">
              <p className="text-xs text-gray-500">TOTAL LP SHARES</p>
              <p className="mt-3 text-3xl font-bold text-[#a3f75b]">
                {totalShares.toFixed(3)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#101A22] p-5">
              <p className="text-xs text-gray-500">PENDING YES TOKENS</p>
              <p className="mt-3 text-3xl font-bold text-white">
                {totalYes.toFixed(3)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#101A22] p-5">
              <p className="text-xs text-gray-500">PENDING NO TOKENS</p>
              <p className="mt-3 text-3xl font-bold text-white">
                {totalNo.toFixed(3)}
              </p>
            </div>
          </div>

          {loading && positions.length === 0 && (
            <p className="text-gray-400">Loading LP positions...</p>
          )}

          {!loading && !error && positions.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#101A22] p-8 text-gray-400">
              No LP positions found. Claim a community vault contribution after its market launches.
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {positions.map((position) => (
              <article
                key={position.marketPda}
                className="rounded-2xl border border-white/10 bg-[#101A22] p-6"
              >
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#a3f75b]">
                    LP POSITION
                  </span>
                  <span className="text-xs text-gray-400">
                    {position.resolved ? "RESOLVED" : "ACTIVE"}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-white">
                  {position.name}
                </h3>

                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500">YOUR SHARES</p>
                    <p className="mt-2 text-2xl font-bold text-[#a3f75b]">
                      {position.shares.toFixed(3)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">OWNERSHIP</p>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {position.ownershipPct.toFixed(2)}%
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      YES RESIDUALS
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {position.pendingYes.toFixed(5)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      NO RESIDUALS
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {position.pendingNo.toFixed(5)}
                    </p>
                  </div>
                </div>

                <div className="mt-6 border-t border-white/10 pt-4">
                  <div className="flex justify-between text-sm text-gray-400">
                    <span>Collateral deposited</span>
                    <span>
                      {position.collateralDeposited.toFixed(3)} mUSDC
                    </span>
                  </div>

                  <div className="mt-2 flex justify-between text-sm text-gray-400">
                    <span>Total market LP shares</span>
                    <span>{position.totalShares.toFixed(3)}</span>
                  </div>
                </div>
                <div className="mt-5 grid gap-3">
  <button
    onClick={() =>
      void executeLPAction(position.marketPda, "claimResiduals")
    }
    className="rounded-xl border border-[#a3f75b]/30 py-3 text-sm font-bold text-[#a3f75b] hover:bg-[#a3f75b]/10"
  >
    Claim YES/NO Residuals
  </button>

  {!position.resolved && (
    <button
      onClick={() => {
        if (
          window.confirm(
            "Withdraw ALL your LP shares? You will receive proportional YES and NO tokens, not USDC. This removes your liquidity position."
          )
        ) {
          void executeLPAction(position.marketPda, "withdrawAll");
        }
      }}
      className="rounded-xl border border-red-400/30 py-3 text-sm font-bold text-red-400 hover:bg-red-400/10"
    >
      Withdraw All LP Shares
    </button>
  )}
</div>

                <a
                  href={`https://explorer.solana.com/address/${position.marketPda}?cluster=devnet`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-block text-sm text-blue-400 hover:underline"
                >
                  View market on Explorer →
                </a>
              </article>
            ))}
          </div>
        </>
      )}

      <p className="mt-8 text-xs text-gray-500">
        Residuals are token amounts accrued to your LP position.
        They are not guaranteed profits or USDC balances.
      </p>
    </section>
  );
}
