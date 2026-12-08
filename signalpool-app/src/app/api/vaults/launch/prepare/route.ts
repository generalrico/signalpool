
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

const RPC_URL = (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com"));

export async function GET() {
  return NextResponse.json({
    ready: true,
    endpoint: "SignalPool vault launch preparation",
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (!body.wallet || !body.vault) {
      return NextResponse.json(
        { error: "Wallet and vault addresses are required." },
        { status: 400 }
      );
    }

    const owner = new PublicKey(body.wallet);
    const vaultPda = new PublicKey(body.vault);

    const connection = new Connection(RPC_URL, "confirmed");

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
        { error: "This vault has already been launched." },
        { status: 409 }
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const commitEnd = vault.commitEndTs.toNumber();
    const marketEnd = vault.marketEndTs.toNumber();

    if (now < commitEnd) {
      return NextResponse.json(
        { error: "The commitment period is still open." },
        { status: 400 }
      );
    }

    const total =
      BigInt(vault.yesTotal.toString()) +
      BigInt(vault.noTotal.toString());

    const minimum = BigInt(vault.minTotal.toString());

    if (total < minimum) {
      return NextResponse.json(
        { error: "The funding target has not been reached." },
        { status: 400 }
      );
    }

    if (now + 300 >= marketEnd) {
      return NextResponse.json(
        { error: "The market launch window has expired." },
        { status: 400 }
      );
    }

    // Generate a unique market ID for the funded market.
    const marketId = randomU48();

    // Build the official PREDICT launch instruction.
    const launchInstruction = await client.ix.launchVaultMarket({
      payer: owner,
      vault: vaultPda,
      marketId,
    });

    const transaction = new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: 1_400_000,
      }),
      launchInstruction
    );

    const latestBlockhash =
      await connection.getLatestBlockhash("confirmed");

    transaction.feePayer = owner;
    transaction.recentBlockhash = latestBlockhash.blockhash;

    return NextResponse.json({
      transaction: transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      }).toString("base64"),

      blockhash: latestBlockhash.blockhash,
      lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
      marketId: marketId.toString(),
      marketPda: client.marketPda(marketId).toBase58(),
    });

  } catch (error) {
    console.error("Vault launch preparation error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to prepare market launch.",
      },
      { status: 500 }
    );
  }
}
