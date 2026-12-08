
import { NextResponse, connection } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";
import { i80f48ToNumber } from "@pm-amm/sdk/math";

const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export async function GET(request: Request) {await connection();
  try {
    const wallet = new URL(request.url).searchParams.get("wallet");

    if (!wallet) {
      return NextResponse.json(
        { error: "Wallet address required." },
        { status: 400 }
      );
    }

    const owner = new PublicKey(wallet);

    const connection = new Connection(
      (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com")),
      "confirmed"
    );

    const client = PmAmmClient.readOnly(
      connection,
      PROGRAM_ID,
      MUSDC_MINT
    );

    const vaults = await client.fetchAllVaults();
    const positions = [];

    for (const { publicKey: vaultPda, account: vault } of vaults) {
      if (!vault.launched) continue;

      const marketPda = vault.market;

      const [market, position] = await Promise.all([
        client.fetchMarket(marketPda),
        client.fetchLpPosition(marketPda, owner),
      ]);

      if (!market || !position) continue;

      const shares = i80f48ToNumber(position.shares);
      const totalShares = i80f48ToNumber(market.totalLpShares);

      if (shares <= 0) continue;

      const cumulativeYes = i80f48ToNumber(market.cumYesPerShare);
      const cumulativeNo = i80f48ToNumber(market.cumNoPerShare);

      const yesCheckpoint = i80f48ToNumber(
        position.yesPerShareCheckpoint
      );

      const noCheckpoint = i80f48ToNumber(
        position.noPerShareCheckpoint
      );

      const pendingYes = Math.max(
        0,
        (cumulativeYes - yesCheckpoint) * shares
      );

      const pendingNo = Math.max(
        0,
        (cumulativeNo - noCheckpoint) * shares
      );

      const name = new TextDecoder()
        .decode(new Uint8Array(market.name))
        .replace(/\0/g, "")
        .trim();

      positions.push({
        vaultPda: vaultPda.toBase58(),
        marketPda: marketPda.toBase58(),
        name: name || "Community market",
        shares,
        totalShares,
        ownershipPct:
          totalShares > 0 ? (shares / totalShares) * 100 : 0,
        collateralDeposited:
          Number(position.collateralDeposited.toString()) / 1_000_000,
    pendingYes: pendingYes / 1_000_000,
    pendingNo: pendingNo / 1_000_000,
        endTs: market.endTs.toNumber(),
        resolved: market.resolved,
      });
    }

    return NextResponse.json(
      { positions },
      { headers: { "Cache-Control": "no-store" } }
    );

  } catch (error) {
    console.error("LP dashboard API error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Could not load LP positions.",
      },
      { status: 500 }
    );
  }
}
