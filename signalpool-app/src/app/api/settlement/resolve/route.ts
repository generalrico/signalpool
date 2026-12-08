
import { NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  Transaction,
  ComputeBudgetProgram,
} from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";

const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const owner = new PublicKey(body.wallet);
    const marketPda = new PublicKey(body.market);
    const side = body.side;

    if (side !== "yes" && side !== "no") {
      return NextResponse.json(
        { error: "Choose YES or NO." },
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
      MINT
    );

    const market = await client.fetchMarket(marketPda);

    if (!market) {
      return NextResponse.json(
        { error: "Market not found." },
        { status: 404 }
      );
    }

    if (!market.authority.equals(owner)) {
      return NextResponse.json(
        { error: "Only the market authority can resolve this market." },
        { status: 403 }
      );
    }

    if (market.resolved) {
      return NextResponse.json(
        { error: "Market is already resolved." },
        { status: 409 }
      );
    }

    if (market.endTs.toNumber() > Math.floor(Date.now() / 1000)) {
      return NextResponse.json(
        { error: "Market has not expired yet." },
        { status: 400 }
      );
    }

    const instruction = await client.ix.resolveMarket({
      signer: owner,
      market: marketPda,
      side,
    });

    const transaction = new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: 500_000,
      }),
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
      market: marketPda.toBase58(),
      selectedOutcome: side,
    });

  } catch (error) {
    console.error("Market resolution error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Unable to prepare market resolution.",
      },
      { status: 500 }
    );
  }
}
