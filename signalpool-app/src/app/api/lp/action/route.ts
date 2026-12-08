
import { NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  Transaction,
  ComputeBudgetProgram,
} from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";
import {
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountIdempotentInstruction,
} from "@solana/spl-token";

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
    const action = body.action;

    if (!["claimResiduals", "withdrawAll"].includes(action)) {
      return NextResponse.json(
        { error: "Invalid LP action." },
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

    const [market, position] = await Promise.all([
      client.fetchMarket(marketPda),
      client.fetchLpPosition(marketPda, owner),
    ]);

    if (!market || !position) {
      return NextResponse.json(
        { error: "LP position or market not found." },
        { status: 404 }
      );
    }

    const shares = BigInt(position.shares.toString());

    if (shares <= BigInt(0)) {
      return NextResponse.json(
        { error: "No LP shares available." },
        { status: 400 }
      );
    }

    if (action === "withdrawAll" && market.resolved) {
      return NextResponse.json(
        {
          error: "Liquidity cannot be withdrawn after resolution. Claim residuals and settle your winning tokens instead.",
        },
        { status: 400 }
      );
    }

    const yesMint = client.yesMint(marketPda);
    const noMint = client.noMint(marketPda);

    const yesAta = getAssociatedTokenAddressSync(yesMint, owner);
    const noAta = getAssociatedTokenAddressSync(noMint, owner);

    const transaction = new Transaction();

    transaction.add(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: 1_400_000,
      })
    );

    // Ensure the wallet can receive both outcome tokens.
    transaction.add(
      createAssociatedTokenAccountIdempotentInstruction(
        owner,
        yesAta,
        owner,
        yesMint
      ),
      createAssociatedTokenAccountIdempotentInstruction(
        owner,
        noAta,
        owner,
        noMint
      )
    );

    if (action === "claimResiduals") {
      const instruction = await client.ix.claimLpResiduals({
        signer: owner,
        market: marketPda,
      });

      transaction.add(instruction);
    } else {
      // Full withdrawal: shares are raw Q64.64 values.
      const instruction = await client.ix.withdrawLiquidity({
        signer: owner,
        market: marketPda,
        sharesToBurn: position.shares,
      });

      transaction.add(instruction);
    }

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
      action,
    });

  } catch (error) {
    console.error("LP action preparation error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Unable to prepare LP action.",
      },
      { status: 500 }
    );
  }
}
