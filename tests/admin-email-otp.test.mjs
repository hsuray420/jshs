import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateOtpCode,
  hashOtpCode,
  sendAdminOtpEmail,
  ADMIN_TARGET_EMAIL,
  ADMIN_SENDER_EMAIL,
} from "../lib/admin-email-otp.ts";

test("generateOtpCode generates 6-digit string", () => {
  for (let i = 0; i < 20; i += 1) {
    const code = generateOtpCode();
    assert.equal(code.length, 6);
    assert.match(code, /^\d{6}$/);
  }
});

test("hashOtpCode creates consistent tamper-proof HMAC signature", async () => {
  const secret = "test-secret-key-32-chars-length!!";
  const salt = "user_123_1700000000";
  const code = "123456";

  const hash1 = await hashOtpCode(code, secret, salt);
  const hash2 = await hashOtpCode(code, secret, salt);
  assert.equal(hash1, hash2);

  // Different code
  const hash3 = await hashOtpCode("654321", secret, salt);
  assert.notEqual(hash1, hash3);

  // Different salt
  const hash4 = await hashOtpCode(code, secret, "different_salt");
  assert.notEqual(hash1, hash4);
});

test("sendAdminOtpEmail falls back gracefully in test/dev mode without API key", async () => {
  delete process.env.RESEND_API_KEY;
  const result = await sendAdminOtpEmail({
    to: ADMIN_TARGET_EMAIL,
    code: "888999",
  });
  assert.equal(result.ok, true);
  if ("mode" in result) {
    assert.equal(result.mode, "dev_logged");
  }
});
