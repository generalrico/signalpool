
"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";

type Vault = {
  vaultPda: string;
  vaultId: string;
  name: string;
  yesTotal: number;
  noTotal: number;
  total: number;
  minimum: number;
  commitEndTs: number;
  marketEndTs: number;
  commitCount: number;
  launched: boolean;
  marketAddress: string | null;
};

type PreparedTransaction = {
  transaction: string;
  blockhash: string;
  lastValidBlockHeight: number;
  vaultPda?: string;
  marketPda?: string;
};

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

function formatDate(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleString();
}

export default function CommunityLaunchpad() {

  const { connection } = useConnection();
  const { connected, publicKey, sendTransaction } = useWallet();
  const walletAddress = publicKey?.toBase58();
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [claims, setClaims] = useState<any[]>([]);

  const [name, setName] = useState("");
  const [commitMinutes, setCommitMinutes] = useState("5");
  const [marketHours, setMarketHours] = useState("24");
  const [minimum, setMinimum] = useState("10");
  const [contribution, setContribution] = useState("1");

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadVaults = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/vaults", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load vaults.");
      }

      setVaults(data.vaults);
      if (walletAddress) {
  const claimResponse = await fetch(
    `/api/vaults/claim?wallet=${encodeURIComponent(walletAddress)}`,
    { cache: "no-store" }
  );

  const claimData = await claimResponse.json();
  async function claimLP(vaultPda: string) {
  setError("");
  setNotice("");
  setBusy(true);

  try {
    const result = await executePreparedTransaction(
      "/api/vaults/claim",
      { vault: vaultPda }
    );

    setNotice("LP position successfully claimed!");

    await loadVaults();
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "LP claim failed."
    );
  } finally {
    setBusy(false);
  }
}
  if (claimResponse.ok) {
    setClaims(claimData.claims);
  }
} else {
  setClaims([]);
}
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Vault loading failed."
      );
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    void loadVaults();
  }, [loadVaults]);

  async function executePreparedTransaction(
    endpoint: string,
    payload: Record<string, unknown>
  ): Promise<PreparedTransaction & { signature: string }> {
    if (!connected || !publicKey) {
      throw new Error("Connect your Phantom wallet first.");
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        wallet: publicKey.toBase58(),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Transaction preparation failed.");
    }

    const transaction = Transaction.from(
      decodeBase64(data.transaction)
    );

    const signature = await sendTransaction(
      transaction,
      connection
    );

    const confirmation = await connection.confirmTransaction(
      {
        signature,
        blockhash: data.blockhash,
        lastValidBlockHeight: data.lastValidBlockHeight,
      },
      "confirmed"
    );

    if (confirmation.value.err) {
      throw new Error("The Solana transaction failed.");
    }

    return { ...data, signature };
  }

  async function createMarket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!connected || !publicKey) {
      setError("Connect Phantom before creating a market.");
      return;
    }

    setBusy(true);

    try {
      const result = await executePreparedTransaction(
        "/api/vaults/prepare",
        {
          name,
          commitDurationSecs: Number(commitMinutes) * 60,
          marketDurationSecs: Number(marketHours) * 3600,
          minTotalUsdc: Number(minimum),
        }
      );

      setNotice(
        `Community funding vault created! Address: ${result.vaultPda}`
      );

      setName("");
      await loadVaults();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Market creation failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function commitToVault(vaultPda: string, side: "yes" | "no") {
    setError("");
    setNotice("");

    if (!connected || !publicKey) {
      setError("Connect Phantom before contributing.");
      return;
    }

    setBusy(true);

    try {
      const result = await executePreparedTransaction(
        "/api/vaults/commit/prepare",
        {
          vault: vaultPda,
          side,
          amount: Number(contribution),
        }
      );

      setNotice(
        `Your ${side.toUpperCase()} liquidity commitment is confirmed. Transaction: ${result.signature}`
      );

      await loadVaults();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Commitment failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function launchVault(vaultPda: string) {
    setError("");
    setNotice("");

    if (!connected || !publicKey) {
      setError("Connect Phantom before launching.");
      return;
    }

    setBusy(true);

    try {
      const result = await executePreparedTransaction(
        "/api/vaults/launch/prepare",
        { vault: vaultPda }
      );

      setNotice(
        `Community market launched! Market: ${result.marketPda}`
      );

      await loadVaults();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Market launch failed."
      );
    } finally {
      setBusy(false);
    }
  }
  async function claimLP(vaultPda: string) {
  setError("");
  setNotice("");
  setBusy(true);

  try {
    const result = await executePreparedTransaction(
      "/api/vaults/claim",
      { vault: vaultPda }
    );

    setNotice("LP position successfully claimed!");

    await loadVaults();
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "LP claim failed."
    );
  } finally {
    setBusy(false);
  }
}

  return (
    <section
      id="community-markets"
      className="border-y border-white/10 bg-[#0b121b]"
    >
      <div className="mx-auto max-w-7xl px-6 py-20">

        <div className="mb-12">
          <p className="mb-3 text-sm font-bold tracking-widest text-[#a3f75b]">
            POWERED BY THE COMMUNITY
          </p>

          <h2 className="text-3xl font-bold text-white md:text-4xl">
            Community Launchpad
          </h2>

          <p className="mt-4 max-w-2xl leading-7 text-gray-400">
            Propose sports markets, gather YES/NO liquidity commitments
            and launch funded markets together. Contributors become
            liquidity providers after launch.
          </p>
        </div>

        {error && (
          <div className="mb-6 break-words rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {notice && (
          <div className="mb-6 break-words rounded-xl border border-[#a3f75b]/20 bg-[#a3f75b]/5 p-4 text-sm text-[#a3f75b]">
            {notice}
          </div>
        )}

        <div className="mb-16 grid gap-8 lg:grid-cols-[1fr_1.2fr]">

          <div className="rounded-2xl border border-white/10 bg-[#101A22] p-6">
            <h3 className="mb-2 text-xl font-bold text-white">
              Propose a market
            </h3>

            <p className="mb-6 text-sm leading-6 text-gray-500">
              Create a commitment vault. The community will help fund
              the starting liquidity.
            </p>

            <form onSubmit={createMarket} className="space-y-5">

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Market question
                </label>

                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={64}
                  placeholder="Will Arsenal win their next match?"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#a3f75b]"
                />

                <p className="mt-2 text-xs text-gray-600">
                  Maximum 64 bytes for the on-chain market name.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Commitment window (minutes)
                </label>

                <input
                  type="number"
                  min="1"
                  max="43200"
                  value={commitMinutes}
                  onChange={(e) => setCommitMinutes(e.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#a3f75b]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Market duration (hours)
                </label>

                <input
                  type="number"
                  min="1"
                  max="438000"
                  value={marketHours}
                  onChange={(e) => setMarketHours(e.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#a3f75b]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Minimum funding target (mUSDC)
                </label>

                <input
                  type="number"
                  min="1"
                  max="1000"
                  step="1"
                  value={minimum}
                  onChange={(e) => setMinimum(e.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#a3f75b]"
                />
              </div>

              <button
                type="submit"
                disabled={busy || !connected}
                className="w-full rounded-xl bg-[#a3f75b] py-4 font-bold text-black transition hover:bg-[#b9ff7c] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? "Processing..." : "Create Community Market"}
              </button>

              {!connected && (
                <p className="text-center text-xs text-gray-500">
                  Connect Phantom to create a market.
                </p>
              )}

            </form>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#101A22] p-6">
            <h3 className="mb-4 text-xl font-bold text-white">
              How community funding works
            </h3>

            <div className="space-y-5">
              <div>
                <p className="font-semibold text-[#a3f75b]">
                  01 — Create
                </p>
                <p className="mt-1 text-sm leading-6 text-gray-400">
                  A community member creates a question and sets the
                  minimum liquidity target.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#a3f75b]">
                  02 — Commit
                </p>
                <p className="mt-1 text-sm leading-6 text-gray-400">
                  Members contribute mUSDC to YES or NO. Their
                  contributions determine the opening probability.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#a3f75b]">
                  03 — Launch
                </p>
                <p className="mt-1 text-sm leading-6 text-gray-400">
                  After the commitment period ends and the funding
                  target is met, anyone can launch the market.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#a3f75b]">
                  04 — Become an LP
                </p>
                <p className="mt-1 text-sm leading-6 text-gray-400">
                  Contributors claim LP positions in the launched
                  market.
                </p>
              </div>
            </div>

            <p className="mt-7 rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-4 text-xs leading-5 text-yellow-200/80">
              Contributions are liquidity commitments, not guaranteed
              returns. This is Solana Devnet and mUSDC has no real value.
            </p>
          </div>
        </div>

        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="text-2xl font-bold text-white">
              Community funding activity
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              On-chain commitment vaults across PREDICT Devnet.
            </p>
          </div>

          <button
            onClick={() => void loadVaults()}
            disabled={loading || busy}
            className="rounded-lg border border-white/20 px-5 py-3 text-sm text-white hover:bg-white/10 disabled:opacity-40"
          >
            {loading ? "Loading..." : "Refresh vaults"}
          </button>
        </div>

        <div className="mb-6 max-w-xs">
          <label className="mb-2 block text-sm text-gray-300">
            Your contribution amount (mUSDC)
          </label>

          <input
            type="number"
            min="1"
            max="1000"
            step="0.5"
            value={contribution}
            onChange={(e) => setContribution(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#a3f75b]"
          />
        </div>

        {loading && vaults.length === 0 && (
          <p className="text-gray-400">
            Loading community vaults from Solana...
          </p>
        )}

        {!loading && vaults.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#101A22] p-8 text-center text-gray-400">
            No community funding vaults found yet. Create the first one!
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {vaults.map((vault) => {
            const progress = Math.min(
              100,
              (vault.total / vault.minimum) * 100
            );

            const commitOpen =
              Date.now() / 1000 < vault.commitEndTs;

            const canLaunch =
              !vault.launched &&
              !commitOpen &&
              vault.total >= vault.minimum;

            return (
              <article
                key={vault.vaultPda}
                className="rounded-2xl border border-white/10 bg-[#101A22] p-6"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="text-xs font-bold tracking-wider text-[#a3f75b]">
                    COMMUNITY VAULT
                  </span>

                  <span className="text-xs text-gray-400">
                    {vault.launched
                      ? "MARKET LAUNCHED"
                      : commitOpen
                        ? "FUNDING OPEN"
                        : vault.total >= vault.minimum
                          ? "READY TO LAUNCH"
                          : "TARGET NOT MET"}
                  </span>
                </div>

                <h4 className="mb-5 text-xl font-bold text-white">
                  {vault.name}
                </h4>

                <div className="mb-3 flex justify-between text-sm">
                  <span className="text-gray-400">
                    {vault.total.toFixed(2)} / {vault.minimum.toFixed(2)} mUSDC
                  </span>

                  <span className="font-bold text-[#a3f75b]">
                    {progress.toFixed(0)}%
                  </span>
                </div>

                <div className="mb-6 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#a3f75b]"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <div className="mb-6 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#a3f75b]/5 p-4">
                    <p className="text-xs text-gray-500">YES COMMITMENTS</p>
                    <p className="mt-2 text-xl font-bold text-[#a3f75b]">
                      {vault.yesTotal.toFixed(2)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-red-400/5 p-4">
                    <p className="text-xs text-gray-500">NO COMMITMENTS</p>
                    <p className="mt-2 text-xl font-bold text-red-400">
                      {vault.noTotal.toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="mb-6 space-y-2 text-xs text-gray-500">
                  <p>Contributors: {vault.commitCount}</p>
                  <p>Commitment closes: {formatDate(vault.commitEndTs)}</p>
                  <p>Market ends: {formatDate(vault.marketEndTs)}</p>
                </div>

                {!vault.launched && commitOpen && (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => void commitToVault(vault.vaultPda, "yes")}
                      disabled={busy || !connected}
                      className="rounded-xl bg-[#a3f75b] py-3 font-bold text-black hover:bg-[#b9ff7c] disabled:opacity-40"
                    >
                      Commit YES
                    </button>

                    <button
                      onClick={() => void commitToVault(vault.vaultPda, "no")}
                      disabled={busy || !connected}
                      className="rounded-xl bg-red-400 py-3 font-bold text-black hover:bg-red-300 disabled:opacity-40"
                    >
                      Commit NO
                    </button>
                  </div>
                )}

                {canLaunch && (
                  <button
                    onClick={() => void launchVault(vault.vaultPda)}
                    disabled={busy || !connected}
                    className="w-full rounded-xl bg-[#a3f75b] py-3 font-bold text-black hover:bg-[#b9ff7c] disabled:opacity-40"
                  >
                    Launch Funded Market
                  </button>
                )}

{vault.launched && vault.marketAddress && (() => {
  const claim = claims.find(
    (item) => item.vaultPda === vault.vaultPda
  );

  return (
    <div className="space-y-3">
      <a
        href={`https://explorer.solana.com/address/${vault.marketAddress}?cluster=devnet`}
        target="_blank"
        rel="noreferrer"
        className="block rounded-xl border border-white/20 py-3 text-center text-sm text-white"
      >
        View Launched Market →
      </a>

      {claim && (
        claim.claimed ? (
          <p className="text-center text-sm text-[#a3f75b]">
            LP position claimed · {claim.lpShares.toFixed(2)} shares
          </p>
        ) : (
          <button
            onClick={() => void claimLP(vault.vaultPda)}
            disabled={busy || !connected}
            className="w-full rounded-xl bg-[#a3f75b] py-3 font-bold text-black disabled:opacity-40"
          >
            Claim LP Position · {claim.lpShares.toFixed(2)} shares
          </button>
        )
      )}
    </div>
  );
})()}

                {!vault.launched && !commitOpen && vault.total < vault.minimum && (
                  <p className="rounded-xl border border-yellow-500/20 p-3 text-xs text-yellow-300">
                    Funding target not reached. The vault cannot launch yet.
                  </p>
                )}

                <p className="mt-5 break-all text-xs text-gray-600">
                  Vault: {vault.vaultPda}
                </p>
              </article>
            );
          })}
        </div>

        <p className="mt-8 text-xs leading-5 text-gray-500">
          Funding vaults are on-chain. A successful launch moves the
          committed funds into the PREDICT market as liquidity. Each
          committer must subsequently claim their LP position.
        </p>
      </div>
    </section>
  );
}
