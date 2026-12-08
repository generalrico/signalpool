
import { NextResponse, connection } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";

const RPC_URL = (process.env.SOLANA_RPC_URL || (process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com"));

const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export async function GET(request: Request) {await connection();
  try {
    const walletAddress = new URL(request.url)
      .searchParams.get("wallet");

    if (!walletAddress) {
      return NextResponse.json(
        { error: "Wallet address is required." },
        { status: 400 }
      );
    }

    let owner: PublicKey;

    try {
      owner = new PublicKey(walletAddress);
    } catch {
      return NextResponse.json(
        { error: "Invalid wallet address." },
        { status: 400 }
      );
    }

    const connection = new Connection(RPC_URL, "confirmed");

    const client = PmAmmClient.readOnly(
      connection,
      PROGRAM_ID,
      MUSDC_MINT
    );

    const [markets, tokenAccounts] = await Promise.all([
      client.fetchAllMarkets(443),
      connection.getParsedTokenAccountsByOwner(
        owner,
        { programId: TOKEN_PROGRAM_ID },
        "confirmed"
      ),
    ]);

    const balances = new Map<
      string,
      { amount: number; decimals: number }
    >();

    for (const entry of tokenAccounts.value) {
      const info = (
        entry.account.data as unknown as {
          parsed: {
            info: {
              mint: string;
              tokenAmount: {
                uiAmountString: string | null;
                decimals: number;
              };
            };
          };
        }
      ).parsed.info;

      const amount = Number(
        info.tokenAmount.uiAmountString ?? "0"
      );

      if (amount > 0) {
        balances.set(info.mint, {
          amount,
          decimals: info.tokenAmount.decimals,
        });
      }
    }

    const positions = markets.flatMap(({ publicKey, account }) => {
      const yesMint = client.yesMint(publicKey).toBase58();
      const noMint = client.noMint(publicKey).toBase58();

      const yes = balances.get(yesMint);
      const no = balances.get(noMint);

      const yesTokens = yes?.amount ?? 0;
      const noTokens = no?.amount ?? 0;

      if (yesTokens === 0 && noTokens === 0) {
        return [];
      }

      const name = new TextDecoder()
        .decode(new Uint8Array(account.name))
        .replace(/\0/g, "")
        .trim();

      return [{
        marketAddress: publicKey.toBase58(),
        marketId: account.marketId.toString(),
        name: name || "Unnamed market",
        yesTokens,
        noTokens,
        endTs: account.endTs.toNumber(),
        resolved: account.resolved,
      }];
    });

    return NextResponse.json(
      {
        wallet: owner.toBase58(),
        positions,
        count: positions.length,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );

  } catch (error) {
    console.error("Portfolio API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to retrieve portfolio.",
      },
      { status: 500 }
    );
  }
}
