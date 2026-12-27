/**
 * Checks who is asking. Supabase signs a token for every person, guests
 * included, and the app sends it with each voice request. We check the signature
 * with Supabase's public keys, so this server needs no password, database or
 * Supabase secret.
 */
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";

/** One key set per project. Kept between requests, so the keys are rarely downloaded. */
const keySets = new Map<string, JWTVerifyGetKey>();

function publicKeys(issuer: string): JWTVerifyGetKey {
  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
    keySets.set(issuer, keys);
  }
  return keys;
}

/** Problems with reaching Supabase's keys. The person's token may be fine, so they can try again. */
const KEYS_UNREACHABLE = new Set(["ERR_JOSE_GENERIC", "ERR_JWKS_TIMEOUT", "ERR_JWKS_INVALID"]);

/**
 * Finds out who sent a request.
 *
 * @param header the Authorization header, "Bearer <token>"
 * @param supabaseUrl our project's address. Without it nobody can be checked, so everyone is refused.
 * @returns the person's ID, or null if the token is missing, fake, changed, expired or from another project
 * @throws if Supabase's public keys couldn't be downloaded
 */
export async function checkToken(header: string | undefined, supabaseUrl: string | undefined): Promise<string | null> {
  if (!supabaseUrl || !header?.startsWith("Bearer ")) return null;
  const issuer = `${supabaseUrl.replace(/\/+$/, "")}/auth/v1`;
  try {
    const { payload } = await jwtVerify(header.slice("Bearer ".length), publicKeys(issuer), {
      issuer,
      audience: "authenticated",
      // Refusing other types blocks tokens that name a weaker one, or none.
      algorithms: ["ES256", "RS256"],
      // jose skips a missing expiry unless we ask for it.
      requiredClaims: ["exp", "sub"],
    });
    return payload.sub || null;
  } catch (error) {
    if (error instanceof errors.JOSEError && !KEYS_UNREACHABLE.has(error.code)) return null;
    throw error;
  }
}
