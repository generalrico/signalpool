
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

const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const owner = new PublicKey(body.wallet);
    const vaultPda = new PublicKey(body.vault);
    const side = body.side;
    const amount = Number(body.amount);

    if (side !== "yes" && side !== "no") {
      return NextResponse.json(
        { error: "Choose YES or NO." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(amount) || amount < 1 || amount > 1000) {
      return NextResponse.json(
        { error: "Commit between 1 and 1,000 mUSDC." },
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

    const vault = await client.fetchVault(vaultPda);

    if (!vault) {
      return NextResponse.json(
        { error: "Community vault not found." },
        { status: 404 }
      );
    }

    if (vault.launched) {
      return NextResponse.json(
        { error: "This market has already launched." },
        { status: 400 }
      );
    }

    if (vault.commitEndTs.toNumber() <= Math.floor(Date.now() / 1000)) {
      return NextResponse.json(
        { error: "The commitment window has closed." },
        { status: 400 }
      );
    }

    const userAta = getAssociatedTokenAddressSync(
      MUSDC_MINT,
      owner
    );

    const tokenBalance = await connection.getTokenAccountBalance(
      userAta,
      "confirmed"
    );

    const amountRaw = Math.round(amount * 1_000_000);

    if (Number(tokenBalance.value.amount) < amountRaw) {
      return NextResponse.json(
        { error: "Insufficient mUSDC balance." },
        { status: 400 }
      );
    }

    const ataInstruction =
      createAssociatedTokenAccountIdempotentInstruction(
        owner,
        userAta,
        owner,
        MUSDC_MINT
      );

    const commitInstruction = await client.ix.vaultCommit({
      signer: owner,
      vault: vaultPda,
      side,
      amount: BigInt(amountRaw),
    });

    const transaction = new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
      ataInstruction,
      commitInstruction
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
    });
  } catch (error) {
    console.error("Vault commitment error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Could not prepare contribution.",
      },
      { status: 500 }
    );
  }
}
