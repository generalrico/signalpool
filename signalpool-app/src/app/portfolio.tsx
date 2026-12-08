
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
  const totalYes = positions.reduce((sum, position) => sum + position.yesTokens, 0);
  const totalNo = positions.reduce((sum, position) => sum + position.noTokens, 0);
  const resolvedCount = positions.filter((position) => position.resolved).length;

  return (
    <section id="portfolio" className="sp-portfolio-panel">
      <div className="sp-portfolio-heading">
        <div>
          <span className="sp-kicker"><span className="sp-kicker-line" /> YOUR POSITIONS</span>
          <h2>My portfolio</h2>
          <p>Your live YES and NO holdings, read directly from Solana.</p>
        </div>
        <div className="sp-portfolio-heading-actions">
          <span className="sp-position-count">{positions.length} {positions.length === 1 ? "POSITION" : "POSITIONS"}</span>
          {connected && (
            <button type="button" onClick={() => void refresh()} disabled={loading} className="sp-refresh-button">
              <span className={loading ? "sp-refresh-glyph sp-spinning" : "sp-refresh-glyph"}>↻</span>
              {loading ? "Refreshing" : "Refresh positions"}
            </button>
          )}
        </div>
      </div>

      {connected && (
        <div className="sp-portfolio-stats">
          <div className="sp-stat-card">
            <span className="sp-stat-label">TOTAL POSITIONS</span>
            <strong>{positions.length.toString().padStart(2, "0")}</strong>
            <span className="sp-stat-note">Markets you hold</span>
          </div>
          <div className="sp-stat-card sp-stat-yes">
            <span className="sp-stat-label">YES SHARES</span>
            <strong>{totalYes.toLocaleString(undefined, { maximumFractionDigits: 3 })}</strong>
            <span className="sp-stat-note">Conditional YES holdings</span>
          </div>
          <div className="sp-stat-card sp-stat-no">
            <span className="sp-stat-label">NO SHARES</span>
            <strong>{totalNo.toLocaleString(undefined, { maximumFractionDigits: 3 })}</strong>
            <span className="sp-stat-note">Conditional NO holdings</span>
          </div>
          <div className="sp-stat-card sp-stat-resolved">
            <span className="sp-stat-label">RESULTS DECLARED</span>
            <strong>{resolvedCount.toString().padStart(2, "0")}</strong>
            <span className="sp-stat-note">Resolved positions</span>
          </div>
        </div>
      )}

      {!connected && (
        <div className="sp-empty-state">
          <span className="sp-empty-icon">◈</span>
          <h3>Your positions will appear here</h3>
          <p>Connect your Phantom wallet to see the YES and NO shares you hold across markets.</p>
        </div>
      )}

      {connected && loading && positions.length === 0 && (
        <div className="sp-empty-state"><span className="sp-loader" /><h3>Loading your positions</h3><p>Reading your token accounts and market data from Solana.</p></div>
      )}

      {error && (
        <div className="sp-inline-error" role="alert">
          <strong>Portfolio couldn't refresh</strong>
          <span>{error}</span>
          <button type="button" onClick={() => void refresh()}>Try again</button>
        </div>
      )}

      {connected && !loading && !error && positions.length === 0 && (
        <div className="sp-empty-state">
          <span className="sp-empty-icon">◫</span>
          <h3>No positions yet</h3>
          <p>When you buy YES or NO shares, your positions will appear here.</p>
          <a href="#markets" className="sp-empty-link">Explore active markets <span>↗</span></a>
        </div>
      )}

      {positions.length > 0 && (
        <div className="sp-position-grid">
          {positions.map((position) => {
            const ended = position.endTs <= Date.now() / 1000;
            const status = position.resolved ? "RESOLVED" : ended ? "ENDED · AWAITING RESULT" : "ACTIVE";
            const statusClass = position.resolved ? "is-resolved" : ended ? "is-pending" : "is-active";

            return (
              <article key={position.marketAddress} className="sp-position-card">
                <div className="sp-position-card-top">
                  <span className="sp-position-type">PREDICTION POSITION</span>
                  <span className={`sp-status-pill ${statusClass}`}><i />{status}</span>
                </div>
                <h3>{position.name}</h3>
                <div className="sp-position-meta">
                  <span>MARKET ACCOUNT</span>
                  <span>{`${position.marketAddress.slice(0, 5)}…${position.marketAddress.slice(-5)}`}</span>
                </div>
                <div className="sp-holdings-grid">
                  <div className="sp-holding-box sp-holding-yes">
                    <span className="sp-holding-label"><i /> YES SHARES</span>
                    <strong>{position.yesTokens.toLocaleString(undefined, { maximumFractionDigits: 4 })}</strong>
                    <small>Conditional payout if YES wins</small>
                  </div>
                  <div className="sp-holding-box sp-holding-no">
                    <span className="sp-holding-label"><i /> NO SHARES</span>
                    <strong>{position.noTokens.toLocaleString(undefined, { maximumFractionDigits: 4 })}</strong>
                    <small>Conditional payout if NO wins</small>
                  </div>
                </div>
                <div className="sp-position-card-footer">
                  <a href={`https://explorer.solana.com/address/${position.marketAddress}?cluster=devnet`} target="_blank" rel="noreferrer">
                    View on Explorer <span>↗</span>
                  </a>
                  {position.resolved && (position.yesTokens > 0 || position.noTokens > 0) && (
                    <button
                      type="button"
                      onClick={() => void claimWinnings(position.marketAddress)}
                      disabled={claimingMarket === position.marketAddress}
                      className="sp-claim-button sp-claim-button-green"
                    >
                      {claimingMarket === position.marketAddress ? "Preparing claim…" : "Claim winnings"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="sp-portfolio-footnote">Displayed shares are on-chain token balances. Winning tokens may be redeemed for mUSDC after an authorized market resolution; balances shown here are not profit or loss calculations.</p>
    </section>
  );
}
