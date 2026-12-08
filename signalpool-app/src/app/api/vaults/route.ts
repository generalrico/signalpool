
import { NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";

const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export async function GET() {
  try {
    const connection = new Connection(
      (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com")),
      "confirmed"
    );

    const client = PmAmmClient.readOnly(
      connection,
      PROGRAM_ID,
      MUSDC_MINT
    );

    const results = await client.fetchAllVaults();

    const vaults = results.map(({ publicKey, account }) => {
      const yesTotal = Number(account.yesTotal.toString()) / 1e6;
      const noTotal = Number(account.noTotal.toString()) / 1e6;
      const minimum = Number(account.minTotal.toString()) / 1e6;

      const name = new TextDecoder()
        .decode(new Uint8Array(account.name))
        .replace(/\0/g, "")
        .trim();

      return {
        vaultPda: publicKey.toBase58(),
        vaultId: account.vaultId.toString(),
        name: name || "Community market",
        yesTotal,
        noTotal,
        total: yesTotal + noTotal,
        minimum,
        commitEndTs: account.commitEndTs.toNumber(),
        marketEndTs: account.marketEndTs.toNumber(),
        commitCount: account.commitCount,
        launched: account.launched,
        marketAddress: account.launched
          ? account.market.toBase58()
          : null,
      };
    });

    vaults.sort((a, b) => Number(b.vaultId) - Number(a.vaultId));

    return NextResponse.json(
      { vaults: vaults.slice(0, 30) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Vault listing error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Unable to load community markets.",
      },
      { status: 500 }
    );
  }
}
