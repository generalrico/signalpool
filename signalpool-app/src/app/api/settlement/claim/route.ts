
import { NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  Transaction,
  ComputeBudgetProgram,
} from "@solana/web3.js";

import {
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountIdempotentInstruction,
} from "@solana/spl-token";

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

    if (!market.resolved) {
      return NextResponse.json(
        { error: "This market has not been resolved." },
        { status: 400 }
      );
    }

    const yesMint = client.yesMint(marketPda);
    const noMint = client.noMint(marketPda);

    const collateralAta = getAssociatedTokenAddressSync(MINT, owner);
    const yesAta = getAssociatedTokenAddressSync(yesMint, owner);
    const noAta = getAssociatedTokenAddressSync(noMint, owner);

    const balances = await connection.getMultipleAccountsInfo([
      yesAta,
      noAta,
    ]);

    if (!balances[0] && !balances[1]) {
      return NextResponse.json(
        { error: "No YES or NO tokens found in this wallet." },
        { status: 400 }
      );
    }

    const transaction = new Transaction();

    transaction.add(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: 500_000,
      }),
      createAssociatedTokenAccountIdempotentInstruction(
        owner, collateralAta, owner, MINT
      ),
      createAssociatedTokenAccountIdempotentInstruction(
        owner, yesAta, owner, yesMint
      ),
      createAssociatedTokenAccountIdempotentInstruction(
        owner, noAta, owner, noMint
      )
    );

    const instruction = await client.ix.claimWinnings({
      signer: owner,
      market: marketPda,
      collateralMint: MINT,
    });

    transaction.add(instruction);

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
    });

  } catch (error) {
    console.error("Winnings preparation error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Unable to prepare winnings claim.",
      },
      { status: 500 }
    );
  }
}
