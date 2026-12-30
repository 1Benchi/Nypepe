import crypto from "crypto";

export interface ClaimChallengePayload {
  address: string;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getHmacSecret(): string {
  return (
    process.env.CLAIM_HMAC_SECRET?.trim() ||
    "dev-ephemeral-hmac-secret-do-not-use-in-prod"
  );
}

/**
 * NOTE: Solana base58 wallet addresses are CASE-SENSITIVE — never call .toLowerCase()!
 */
function signPayload(payload: ClaimChallengePayload): string {
  const serialized = JSON.stringify({
    address: payload.address,
    issuedAt: payload.issuedAt,
    expiresAt: payload.expiresAt,
    nonce: payload.nonce,
  });
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(serialized)
    .digest("hex");
}

export function buildClaimMessage(payload: ClaimChallengePayload): string {
  return [
    "PEPE 2027 ($PEPE27) — Champagne Pop Claim",
    "",
    `Wallet: ${payload.address}`,
    `Reward: $10 in SOL (1 Claim per eligible Solana wallet)`,
    `Issued: ${new Date(payload.issuedAt).toISOString()}`,
    `Expires: ${new Date(payload.expiresAt).toISOString()}`,
    `Nonce: ${payload.nonce}`,
    "",
    "Sign to prove ownership. This request is gasless.",
  ].join("\n");
}

export function createClaimChallenge(address: string) {
  const now = Date.now();
  const payload: ClaimChallengePayload = {
    address: address.trim(),
    issuedAt: now,
    expiresAt: now + CHALLENGE_TTL_MS,
    nonce: crypto.randomBytes(12).toString("hex"),
  };
  const hmac = signPayload(payload);
  const message = buildClaimMessage(payload);
  return { message, payload, hmac };
}

export function verifyClaimChallenge(
  payload: ClaimChallengePayload,
  hmac: string
): { valid: boolean; reason?: string } {
  if (!payload || !hmac || typeof hmac !== "string") {
    return { valid: false, reason: "Missing challenge signature." };
  }
  if (Date.now() > payload.expiresAt) {
    return { valid: false, reason: "Challenge expired. Please pop again." };
  }
  const expectedHex = signPayload(payload);
  if (expectedHex.length !== hmac.length) {
    return { valid: false, reason: "Invalid challenge HMAC." };
  }
  const a = Buffer.from(expectedHex, "hex");
  const b = Buffer.from(hmac, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "Invalid challenge HMAC." };
  }
  return { valid: true };
}
