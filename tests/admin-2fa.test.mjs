import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateOtpCode,
  hashOtpCode,
} from "../lib/admin-email-otp.ts";
import {
  generateTotpSecret,
  generateTotpToken,
  verifyTotpToken,
} from "../lib/totp.ts";

test("admin 2FA end-to-end verification logic", async () => {
  const secret = "test-session-secret-key-32-chars-minimum!!";
  const salt = "line_user_123_test";
  const emailCode = generateOtpCode();
  const otpHash = await hashOtpCode(emailCode, secret, salt);

  // 1. Verify valid email code
  const candidateHash = await hashOtpCode(emailCode, secret, salt);
  assert.equal(candidateHash, otpHash);

  // 2. Verify invalid email code rejected
  const wrongCandidateHash = await hashOtpCode("000000", secret, salt);
  assert.notEqual(wrongCandidateHash, otpHash);

  // 3. Verify TOTP token matching
  const totpSecret = generateTotpSecret(20);
  const now = Date.now();
  const validTotp = await generateTotpToken(totpSecret, now);

  const isTotpValid = await verifyTotpToken(validTotp, totpSecret, { timestampMs: now });
  assert.equal(isTotpValid, true);

  const isWrongTotpValid = await verifyTotpToken("111111", totpSecret, { timestampMs: now });
  assert.equal(isWrongTotpValid, false);
});
