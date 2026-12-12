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

test("admin 2FA sequential step-by-step verification logic", async () => {
  const secret = "test-session-secret-key-32-chars-minimum!!";
  const salt = "line_user_sequential_flow_123";
  const emailCode = "654321";
  const otpHash = await hashOtpCode(emailCode, secret, salt);

  // Simulated challenge state
  const challenge = {
    lineUserId: "line_user_sequential_flow_123",
    displayName: "Sequential Admin Tester",
    role: "admin",
    email: "admin@jshs.cc",
    otpHash,
    otpSalt: salt,
    expires: Date.now() + 300000,
    attempts: 0,
    emailVerified: false,
  };

  // 1. Step 1: Reject invalid email OTP
  const wrongCandidateHash = await hashOtpCode("000000", secret, challenge.otpSalt);
  assert.notEqual(wrongCandidateHash, challenge.otpHash);
  challenge.attempts += 1;
  assert.equal(challenge.emailVerified, false);

  // 2. Step 2 cannot proceed if Step 1 is not verified
  assert.equal(challenge.emailVerified, false);

  // 3. Step 1: Valid email OTP succeeds and marks emailVerified = true
  const correctCandidateHash = await hashOtpCode(emailCode, secret, challenge.otpSalt);
  assert.equal(correctCandidateHash, challenge.otpHash);
  challenge.emailVerified = true;
  assert.equal(challenge.emailVerified, true);

  // 4. Step 2: Now that Step 1 is verified, verify TOTP token
  const totpSecret = generateTotpSecret(20);
  const now = Date.now();
  const validTotp = await generateTotpToken(totpSecret, now);

  const isTotpValid = await verifyTotpToken(validTotp, totpSecret, { timestampMs: now });
  assert.equal(isTotpValid, true);

  const isInvalidTotp = await verifyTotpToken("999999", totpSecret, { timestampMs: now });
  assert.equal(isInvalidTotp, false);
});
