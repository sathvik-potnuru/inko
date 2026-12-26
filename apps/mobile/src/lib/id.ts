import { randomUUID } from "expo-crypto";

/** A new id. Made on the phone, so saving to Supabase twice never makes two rows. */
export function newId(): string {
  return randomUUID();
}
