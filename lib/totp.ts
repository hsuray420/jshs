/**
 * TOTP (Time-based One-Time Password) implementation adhering to RFC 6238 & RFC 4226.
 * Implemented using the standard Web Crypto API (supported by Cloudflare Workers and Node.js).
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const DEFAULT_PERIOD = 30; // 30 seconds
const DEFAULT_DIGITS = 6;

/**
 * Generate a cryptographically secure random Base32 secret for TOTP.
 * Default length: 20 bytes (160 bits), which results in a 32-character Base32 string.
 */
export function generateTotpSecret(byteLength = 20): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return encodeBase32(bytes);
}

/**
 * Generate a 6-digit TOTP token for a given Base32 secret and timestamp (defaults to Date.now()).
 */
export async function generateTotpToken(
  secret: string,
  timestampMs = Date.now(),
  period = DEFAULT_PERIOD,
  digits = DEFAULT_DIGITS,
): Promise<string> {
  const counter = Math.floor(timestampMs / 1000 / period);
  return generateHotp(secret, counter, digits);
}

/**
 * Verify a TOTP token against a secret.
 * Allows a time drift window of +/- window steps (default: 1 step = +/- 30 seconds).
 */
export async function verifyTotpToken(
  token: string,
  secret: string,
  options?: {
    timestampMs?: number;
    period?: number;
    digits?: number;
    window?: number;
  },
): Promise<boolean> {
  const cleanToken = token.trim();
  const digits = options?.digits ?? DEFAULT_DIGITS;
  if (!cleanToken || cleanToken.length !== digits || !/^\d+$/.test(cleanToken)) {
    return false;
  }

  const timestampMs = options?.timestampMs ?? Date.now();
  const period = options?.period ?? DEFAULT_PERIOD;
  const windowSteps = options?.window ?? 1;
  const currentStep = Math.floor(timestampMs / 1000 / period);

  for (let stepOffset = -windowSteps; stepOffset <= windowSteps; stepOffset += 1) {
    const candidateCounter = currentStep + stepOffset;
    if (candidateCounter < 0) continue;
    const expected = await generateHotp(secret, candidateCounter, digits);
    if (constantTimeCompare(cleanToken, expected)) {
      return true;
    }
  }

  return false;
}

/**
 * Build standard otpauth URI for scanning with Google Authenticator.
 * e.g. otpauth://totp/JSHS%20Admin:hsuray420@gmail.com?secret=JBSWY3DPEHPK3PXP&issuer=JSHS%20Admin&period=30&digits=6
 */
export function buildOtpauthUri({
  accountName,
  issuer = "JSHS Admin",
  secret,
  period = DEFAULT_PERIOD,
  digits = DEFAULT_DIGITS,
}: {
  accountName: string;
  issuer?: string;
  secret: string;
  period?: number;
  digits?: number;
}): string {
  const cleanSecret = secret.replace(/\s+/g, "").toUpperCase();
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const params = new URLSearchParams({
    secret: cleanSecret,
    issuer,
    algorithm: "SHA1",
    digits: String(digits),
    period: String(period),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * Internal HOTP generation (RFC 4226)
 */
async function generateHotp(secret: string, counter: number, digits: number): Promise<string> {
  const keyBytes = decodeBase32(secret);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes as unknown as ArrayBuffer,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );

  // 8-byte big-endian counter
  const counterBuffer = new ArrayBuffer(8);
  const counterView = new DataView(counterBuffer);
  // High 32 bits
  counterView.setUint32(0, Math.floor(counter / 0x100000000), false);
  // Low 32 bits
  counterView.setUint32(4, counter >>> 0, false);

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, counterBuffer);
  const hashBytes = new Uint8Array(signature);

  // Dynamic truncation
  const offset = hashBytes[hashBytes.length - 1] & 0x0f;
  const binaryCode =
    ((hashBytes[offset] & 0x7f) << 24) |
    ((hashBytes[offset + 1] & 0xff) << 16) |
    ((hashBytes[offset + 2] & 0xff) << 8) |
    (hashBytes[offset + 3] & 0xff);

  const modulo = 10 ** digits;
  const token = (binaryCode % modulo).toString().padStart(digits, "0");
  return token;
}

/**
 * Base32 Encoder (RFC 4648)
 */
export function encodeBase32(buffer: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < buffer.length; i += 1) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Base32 Decoder (RFC 4648)
 */
export function decodeBase32(input: string): Uint8Array {
  const cleanInput = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < cleanInput.length; i += 1) {
    const char = cleanInput[i];
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) {
      throw new Error(`Invalid Base32 character: ${char}`);
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return new Uint8Array(output);
}

function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
