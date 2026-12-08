import type { Connection, Transaction } from "@solana/web3.js";

type SignTransaction = <T extends Transaction>(transaction: T) => Promise<T>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Signs with the wallet, then submits through the APP's own RPC connection
 * (the same path the working YES trade uses), so the transaction always goes
 * to the same cluster that we confirm against, regardless of which network
 * Phantom itself has selected.
 */
export async function signAndSend(
  connection: Connection,
  transaction: Transaction,
  signTransaction: SignTransaction | undefined
): Promise<string> {
  if (!signTransaction) {
    throw new Error("This wallet cannot sign transactions.");
  }

  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.recentBlockhash = latest.blockhash;

  const signed = await signTransaction(transaction);
  const raw = signed.serialize();

  const signature = await connection.sendRawTransaction(raw, {
    skipPreflight: false,
    preflightCommitment: "confirmed",
    maxRetries: 5,
  });

  // Keep re-broadcasting the same signed bytes until we are done confirming.
  let done = false;
  const rebroadcast = (async () => {
    while (!done) {
      await sleep(2000);
      if (done) break;
      try {
        await connection.sendRawTransaction(raw, {
          skipPreflight: true,
          maxRetries: 0,
        });
      } catch {
        // Ignore: already processed or blockhash expired.
      }
    }
  })();

  try {
    const confirmation = await connection.confirmTransaction(
      {
        signature,
        blockhash: latest.blockhash,
        lastValidBlockHeight: latest.lastValidBlockHeight,
      },
      "confirmed"
    );

    if (confirmation.value.err) {
      throw new Error(
        `Transaction ${signature} failed on Solana: ${JSON.stringify(
          confirmation.value.err
        )}`
      );
    }

    return signature;
  } catch (error) {
    // The client can report expiry even though the transaction landed.
    // Check the real status before declaring failure.
    const { value } = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const status = value[0];

    if (
      status &&
      !status.err &&
      (status.confirmationStatus === "confirmed" ||
        status.confirmationStatus === "finalized")
    ) {
      return signature;
    }

    if (status?.err) {
      throw new Error(
        `Transaction ${signature} failed on Solana: ${JSON.stringify(
          status.err
        )}`
      );
    }

    throw error;
  } finally {
    done = true;
    void rebroadcast;
  }
}
