
import { NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  Transaction,
  ComputeBudgetProgram,
} from "@solana/web3.js";
import { PmAmmClient, randomU48 } from "@pm-amm/sdk";

const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const owner = new PublicKey(body.wallet);
    const name = String(body.name ?? "").trim();
    const commitDurationSecs = Number(body.commitDurationSecs);
    const marketDurationSecs = Number(body.marketDurationSecs);
    const minTotalUsdc = Number(body.minTotalUsdc);

    const nameBytes = new TextEncoder().encode(name);

    if (nameBytes.length < 1 || nameBytes.length > 64) {
      return NextResponse.json(
        { error: "Market name must be between 1 and 64 bytes." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(commitDurationSecs) ||
      commitDurationSecs < 60 ||
      commitDurationSecs > 2_592_000
    ) {
      return NextResponse.json(
        { error: "Commit window must be between 1 minute and 30 days." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(marketDurationSecs) ||
      marketDurationSecs < 300 ||
      marketDurationSecs > 1_576_800_000
    ) {
      return NextResponse.json(
        { error: "Market duration must be at least 5 minutes." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(minTotalUsdc) ||
      minTotalUsdc < 1 ||
      minTotalUsdc > 1000
    ) {
      return NextResponse.json(
        { error: "Funding target must be between 1 and 1,000 mUSDC." },
        { status: 400 }
      );
    }

    const connection = new Connection(
      (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com")),
      "confirmed"
    );

    const client = PmAmmClient.readOnly(
      connection,
      PROGRAM_ID,
      MUSDC_MINT
    );

    const vaultId = randomU48();

    const instruction = await client.ix.initializeVault({
      authority: owner,
      vaultId,
      name,
      commitDurationSecs,
      marketDurationSecs,
      minTotal: BigInt(Math.round(minTotalUsdc * 1_000_000)),
    });

    const transaction = new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
      instruction
    );

    const latest = await connection.getLatestBlockhash("confirmed");

    transaction.feePayer = owner;
    transaction.recentBlockhash = latest.blockhash;

    return NextResponse.json({
      transaction: transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      }).toString("base64"),
      blockhash: latest.blockhash,
      lastValidBlockHeight: latest.lastValidBlockHeight,
      vaultId: vaultId.toString(),
      vaultPda: client.vaultPda(vaultId).toBase58(),
    });
  } catch (error) {
    console.error("Vault preparation error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Could not prepare community market.",
      },
      { status: 500 }
    );
  }
}
