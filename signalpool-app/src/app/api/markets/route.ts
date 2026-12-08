
import { NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";
import {
  i80f48ToNumber,
  priceFromReserves,
} from "@pm-amm/sdk/math";

const RPC_URL = (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com"));

const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export async function GET() {
  try {
    const connection = new Connection(RPC_URL, "confirmed");

    const client = PmAmmClient.readOnly(
      connection,
      PROGRAM_ID,
      MUSDC_MINT
    );

    // Fetch ordinary markets and community vaults together.
    const [listedMarkets, vaults] = await Promise.all([
      client.fetchAllMarkets(),
      client.fetchAllVaults(),
    ]);

    type MarketEntry = (typeof listedMarkets)[number];

    const marketRecords = new Map<string, MarketEntry>();

    // Add every market already found by the SDK.
    for (const entry of listedMarkets) {
      marketRecords.set(
        entry.publicKey.toBase58(),
        entry
      );
    }

    // Explicitly retrieve the market attached to every launched vault.
    for (const { account: vault } of vaults) {
      if (!vault.launched) continue;

      const marketPda = vault.market;
      const address = marketPda.toBase58();

      // Avoid adding an existing market twice.
      if (marketRecords.has(address)) continue;

      const account = await client.fetchMarket(marketPda);

      if (account) {
        marketRecords.set(address, {
          publicKey: marketPda,
          account,
        });
      }
    }

    const now = Math.floor(Date.now() / 1000);

    const markets = Array.from(marketRecords.values())
.filter(({ account }) =>
  account.collateralMint.equals(MUSDC_MINT) &&
  !account.resolved &&
  account.endTs.toNumber() > now
)
      .map(({ publicKey, account }) => {
        const endTs = account.endTs.toNumber();
        const lastAccrualTs = account.lastAccrualTs.toNumber();

        const lZero = i80f48ToNumber(account.lZero);

        let yesPrice = 0.5;

        if (account.resolved) {
          yesPrice = account.winningSide === 1 ? 1 : 0;
        } else {
          const lEff =
            lZero * Math.sqrt(Math.max(endTs - now, 1));

          const lLast =
            lZero *
            Math.sqrt(Math.max(endTs - lastAccrualTs, 1));

          if (lEff > 0 && lLast > 0) {
            const ratio = lEff / lLast;

            const reserveYes =
              i80f48ToNumber(account.reserveYes) * ratio;

            const reserveNo =
              i80f48ToNumber(account.reserveNo) * ratio;

            yesPrice = priceFromReserves(
              reserveYes,
              reserveNo,
              lEff
            );
          }
        }

        const name = new TextDecoder()
          .decode(new Uint8Array(account.name))
          .replace(/\0/g, "")
          .trim();

        return {
          address: publicKey.toBase58(),
          marketId: account.marketId.toString(),
          name: name || "Unnamed market",
          yesPrice: Math.max(0, Math.min(1, yesPrice)),
          endTs,
          resolved: account.resolved,
          winningSide: account.winningSide,
          startTs: account.startTs.toNumber(),
          authority: account.authority.toBase58(),
        };
      })
      // Keep all markets. Don't silently discard markets after the first 12.
      .sort((a, b) =>
        Number(BigInt(b.marketId) - BigInt(a.marketId))
      );

    return NextResponse.json(
      { markets },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );

  } catch (error) {
    console.error("Live markets API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load markets.",
      },
      { status: 500 }
    );
  }
}
