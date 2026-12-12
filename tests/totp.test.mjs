import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildOtpauthUri,
  decodeBase32,
  encodeBase32,
  generateTotpSecret,
  generateTotpToken,
  verifyTotpToken,
} from "../lib/totp.ts";

test("Base32 encoding and decoding round-trip", () => {
  const secret = generateTotpSecret(20);
  assert.equal(secret.length, 32);
  const bytes = decodeBase32(secret);
  assert.equal(bytes.length, 20);
  const reEncoded = encodeBase32(bytes);
  assert.equal(reEncoded, secret);
});

test("TOTP matches RFC 6238 reference vectors for SHA1", async () => {
  // Secret: ASCII "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
  const rfcBase32Secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

  // RFC Test Vector 1: Time = 59s
  const token59 = await generateTotpToken(rfcBase32Secret, 59 * 1000);
  assert.equal(token59, "287082");

  // RFC Test Vector 2: Time = 1111111109s
  const token1111111109 = await generateTotpToken(rfcBase32Secret, 1111111109 * 1000);
  assert.equal(token1111111109, "081804");

  // RFC Test Vector 3: Time = 1111111111s
  const token1111111111 = await generateTotpToken(rfcBase32Secret, 1111111111 * 1000);
  assert.equal(token1111111111, "050471");

  // RFC Test Vector 4: Time = 1234567890s
  const token1234567890 = await generateTotpToken(rfcBase32Secret, 1234567890 * 1000);
  assert.equal(token1234567890, "005924");

  // RFC Test Vector 5: Time = 2000000000s
  const token2000000000 = await generateTotpToken(rfcBase32Secret, 2000000000 * 1000);
  assert.equal(token2000000000, "279037");
});

test("verifyTotpToken validates token within tolerance window", async () => {
  const secret = generateTotpSecret(20);
  const now = 1700000000 * 1000;

  const currentToken = await generateTotpToken(secret, now);
  const isValidCurrent = await verifyTotpToken(currentToken, secret, { timestampMs: now });
  assert.equal(isValidCurrent, true);

  // Past 1 step (-30s)
  const prevToken = await generateTotpToken(secret, now - 30 * 1000);
  const isValidPrev = await verifyTotpToken(prevToken, secret, { timestampMs: now, window: 1 });
  assert.equal(isValidPrev, true);

  // Next 1 step (+30s)
  const nextToken = await generateTotpToken(secret, now + 30 * 1000);
  const isValidNext = await verifyTotpToken(nextToken, secret, { timestampMs: now, window: 1 });
  assert.equal(isValidNext, true);

  // Too old (-65s with window 1)
  const oldToken = await generateTotpToken(secret, now - 65 * 1000);
  const isInvalidOld = await verifyTotpToken(oldToken, secret, { timestampMs: now, window: 1 });
  assert.equal(isInvalidOld, false);

  // Random wrong token
  const isInvalidRandom = await verifyTotpToken("999999", secret, { timestampMs: now });
  assert.equal(isInvalidRandom, false);
});

test("buildOtpauthUri produces standard Google Authenticator URI", () => {
  const uri = buildOtpauthUri({
    accountName: "hsuray420@gmail.com",
    issuer: "JSHS Admin",
    secret: "JBSWY3DPEHPK3PXP",
  });
  assert.ok(uri.startsWith("otpauth://totp/"));
  assert.ok(uri.includes("hsuray420%40gmail.com"));
  assert.ok(uri.includes("secret=JBSWY3DPEHPK3PXP"));
  assert.ok(uri.includes("issuer=JSHS+Admin"));
});
