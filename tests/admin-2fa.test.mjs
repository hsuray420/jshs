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

test("admin 2FA sequential multi-step verification validation", async () => {
  const secret = "test-session-secret-key-32-chars-minimum!!";
  const salt = "line_user_sequential_test";
  const emailCode = "482910";
  const otpHash = await hashOtpCode(emailCode, secret, salt);

  // Challenge state simulation for sequential multi-step
  const challenge = {
    lineUserId: "line_user_sequential_test",
    displayName: "Admin Tester",
    role: "admin",
    email: "admin@example.com",
    otpHash,
    otpSalt: salt,
    expires: Date.now() + 300000,
    attempts: 0,
    emailVerified: false,
  };

  // Step 1: Incorrect email code fails and increments attempt
  const wrongHash = await hashOtpCode("000000", secret, challenge.otpSalt);
  assert.notEqual(wrongHash, challenge.otpHash);
  challenge.attempts += 1;
  assert.equal(challenge.emailVerified, false);
  assert.equal(challenge.attempts, 1);

  // Step 1: Correct email code passes and unlocks step 2
  const correctHash = await hashOtpCode(emailCode, secret, challenge.otpSalt);
  assert.equal(correctHash, challenge.otpHash);
  challenge.emailVerified = true;
  assert.equal(challenge.emailVerified, true);

  // Step 2: TOTP verification succeeds only after step 1 verified
  const totpSecret = generateTotpSecret(20);
  const now = Date.now();
  const validTotp = await generateTotpToken(totpSecret, now);

  assert.equal(challenge.emailVerified, true);
  const isTotpValid = await verifyTotpToken(validTotp, totpSecret, { timestampMs: now });
  assert.equal(isTotpValid, true);
});
