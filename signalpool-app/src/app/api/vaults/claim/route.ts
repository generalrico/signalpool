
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

const RPC = (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com"));

function getClient() {
  const connection = new Connection(RPC, "confirmed");
  return {
    connection,
    client: PmAmmClient.readOnly(connection, PROGRAM_ID, MINT),
  };
}

export async function GET(request: Request) {
  try {
    const wallet = new URL(request.url).searchParams.get("wallet");

    if (!wallet) {
      return NextResponse.json({ error: "Wallet required." }, { status: 400 });
    }

    const owner = new PublicKey(wallet);
    const { client } = getClient();
    const vaults = await client.fetchAllVaults();

    const results = await Promise.all(
      vaults.filter(({ account }) => account.launched).map(
        async ({ publicKey, account }) => {
          const position = await client.fetchCommitPosition(
            publicKey,
            owner
          );

          if (!position) return null;

          const yes = BigInt(position.yesAmount.toString());
          const no = BigInt(position.noAmount.toString());

          return {
            vaultPda: publicKey.toBase58(),
            marketPda: account.market.toBase58(),
            name: new TextDecoder()
              .decode(new Uint8Array(account.name))
              .replace(/\0/g, "")
              .trim(),
            claimed: position.claimed,
            yesCommit: Number(yes) / 1_000_000,
            noCommit: Number(no) / 1_000_000,
            lpShares: Number(yes + no) / 1_000_000,
          };
        }
      )
    );

    return NextResponse.json({
      claims: results.filter(Boolean),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Claim lookup failed." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const owner = new PublicKey(body.wallet);
    const vaultPda = new PublicKey(body.vault);

    const { connection, client } = getClient();

    const vault = await client.fetchVault(vaultPda);

    if (!vault || !vault.launched) {
      return NextResponse.json(
        { error: "This vault has not launched." },
        { status: 400 }
      );
    }

    const position = await client.fetchCommitPosition(vaultPda, owner);

    if (!position) {
      return NextResponse.json(
        { error: "This wallet did not contribute to this vault." },
        { status: 403 }
      );
    }

    if (position.claimed) {
      return NextResponse.json(
        { error: "This LP position has already been claimed." },
        { status: 400 }
      );
    }

    if (vault.market.equals(PublicKey.default)) {
      return NextResponse.json(
        { error: "The launched market address is invalid." },
        { status: 400 }
      );
    }

    const instruction = await client.ix.claimCommitter({
      signer: owner,
      vault: vaultPda,
      market: vault.market,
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
    });
  } catch (error) {
    console.error("LP claim preparation error:", error);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not prepare LP claim." },
      { status: 500 }
    );
  }
}
