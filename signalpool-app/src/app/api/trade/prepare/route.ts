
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
import { quoteSwap, minOutput } from "@/lib/pm-amm-helpers";

const RPC_URL = (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com"));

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
    const marketPda = new PublicKey(body.market);

    const side = body.side;
    const amount = Number(body.amount);

    if (side !== "yes" && side !== "no") {
      return NextResponse.json(
        { error: "Invalid trading side." },
        { status: 400 }
      );
    }

    // Devnet testing limit: 1–10 mUSDC per trade.
    if (!Number.isFinite(amount) || amount < 1 || amount > 10) {
      return NextResponse.json(
        { error: "Trade amount must be between 1 and 10 mUSDC." },
        { status: 400 }
      );
    }

    const amountIn = Math.round(amount * 1_000_000);

    const connection = new Connection(RPC_URL, "confirmed");

    const client = PmAmmClient.readOnly(
      connection,
      PROGRAM_ID,
      MUSDC_MINT
    );

    const market = await client.fetchMarket(marketPda);

    if (!market) {
      return NextResponse.json(
        { error: "Market not found." },
        { status: 404 }
      );
    }

    if (
      market.resolved ||
      market.endTs.toNumber() <= Math.floor(Date.now() / 1000)
    ) {
      return NextResponse.json(
        { error: "This market is no longer open for trading." },
        { status: 400 }
      );
    }

    const collateralAta = getAssociatedTokenAddressSync(
      MUSDC_MINT,
      owner
    );

    const balance = await connection.getTokenAccountBalance(
      collateralAta,
      "confirmed"
    );

    if (Number(balance.value.amount) < amountIn) {
      return NextResponse.json(
        { error: "Insufficient mUSDC balance." },
        { status: 400 }
      );
    }

    const direction =
      side === "yes" ? "usdcToYes" : "usdcToNo";

    // Official PREDICT exact quote, including its fee model.
    const quote = quoteSwap(market, direction, amountIn);
    const minOut = minOutput(quote, 100);

    const outputRaw = BigInt(String(quote.out));
    const feeRaw = BigInt(String(quote.fee));
    const minimumRaw = BigInt(String(minOut));

    if (outputRaw <= BigInt(0) || minimumRaw <= BigInt(0)) {
      return NextResponse.json(
        { error: "The market returned an invalid trade quote." },
        { status: 400 }
      );
    }

    const swapInstruction = await client.ix.swap({
      signer: owner,
      market: marketPda,
      direction,
      amountIn,
      minOutput: minimumRaw,
    });

    const yesMint = client.yesMint(marketPda);
    const noMint = client.noMint(marketPda);

    const yesAta = getAssociatedTokenAddressSync(yesMint, owner);
    const noAta = getAssociatedTokenAddressSync(noMint, owner);

    const [yesAccount, noAccount] =
      await connection.getMultipleAccountsInfo([yesAta, noAta]);

    const transaction = new Transaction();

    transaction.add(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: 1_400_000,
      }),
      ComputeBudgetProgram.setComputeUnitPrice({
        microLamports: 5_000,
      })
    );

    if (!yesAccount) {
      transaction.add(
        createAssociatedTokenAccountIdempotentInstruction(
          owner,
          yesAta,
          owner,
          yesMint
        )
      );
    }

    if (!noAccount) {
      transaction.add(
        createAssociatedTokenAccountIdempotentInstruction(
          owner,
          noAta,
          owner,
          noMint
        )
      );
    }

    transaction.add(swapInstruction);

    const latestBlockhash =
      await connection.getLatestBlockhash("confirmed");

    transaction.feePayer = owner;
    transaction.recentBlockhash = latestBlockhash.blockhash;

    const serialized = transaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });

    return NextResponse.json({
      transaction: serialized.toString("base64"),
      blockhash: latestBlockhash.blockhash,
      lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
      output: outputRaw.toString(),
      fee: feeRaw.toString(),
      minOutput: minimumRaw.toString(),
      side,
      amount,
    });
  } catch (error) {
    console.error("Trade preparation error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not prepare trade.",
      },
      { status: 500 }
    );
  }
}
