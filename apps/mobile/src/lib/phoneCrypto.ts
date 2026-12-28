/**
 * Gives a phone the part of the browser's `crypto` that signing in with Google
 * needs. Without it, Supabase quietly makes the secret for the trip to Google
 * with Math.random and sends it unhashed, so another app that caught our link
 * could use it.
 */
import { CryptoDigestAlgorithm, digest, getRandomValues, randomUUID } from "expo-crypto";

export function addCrypto(): void {
  if (typeof globalThis.crypto !== "undefined") return;
  const subtle = {
    digest: async (name: string, data: BufferSource) => {
      if (name !== "SHA-256") throw new Error(`${name} isn't available on a phone`);
      return digest(CryptoDigestAlgorithm.SHA256, data);
    },
  };
  Object.defineProperty(globalThis, "crypto", { value: { getRandomValues, randomUUID, subtle }, configurable: true });
}
