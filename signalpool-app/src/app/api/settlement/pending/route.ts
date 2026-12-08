
import { NextResponse, connection } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";

const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const MINT = new PublicKey(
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
      MINT
    );

    const allMarkets = await client.fetchAllMarkets(443);
    const now = Math.floor(Date.now() / 1000);

    const pending = allMarkets
      .filter(({ account }) =>
        account.authority.equals(owner) &&
        !account.resolved &&
        account.endTs.toNumber() <= now
      )
      .map(({ publicKey, account }) => ({
        address: publicKey.toBase58(),
        name: new TextDecoder()
          .decode(new Uint8Array(account.name))
          .replace(/\0/g, "")
          .trim(),
        endTs: account.endTs.toNumber(),
        authority: account.authority.toBase58(),
      }));

    return NextResponse.json({ markets: pending });

  } catch (error) {
    console.error("Pending resolution API error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Unable to load pending resolutions.",
      },
      { status: 500 }
    );
  }
}
