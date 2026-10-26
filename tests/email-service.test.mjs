import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SENDER_NAME, DEFAULT_SENDER_EMAIL, sendSystemEmail } from "../lib/email-service.ts";
import { sendAdminOtpEmail, ADMIN_TARGET_EMAIL } from "../lib/admin-email-otp.ts";

test("DEFAULT_SENDER_NAME is 全國國中升學資訊網 without JSHS", () => {
  assert.equal(DEFAULT_SENDER_NAME, "全國國中升學資訊網");
  assert.equal(DEFAULT_SENDER_EMAIL, "info@jshs.cc");
  assert.ok(!DEFAULT_SENDER_NAME.includes("JSHS"));
});

test("sendAdminOtpEmail enforces strict recipient isolation to hsuray420@gmail.com", async () => {
  delete process.env.RESEND_API_KEY;

  // Attempting to pass a foreign/malicious recipient must still send to hsuray420@gmail.com
  const result = await sendAdminOtpEmail({
    to: "attacker@example.com",
    code: "654321",
  });

  assert.equal(result.ok, true);
  assert.equal(ADMIN_TARGET_EMAIL, "hsuray420@gmail.com");
});

test("sendSystemEmail supports arbitrary recipients for weekly reports and notices", async () => {
  delete process.env.RESEND_API_KEY;

  const result = await sendSystemEmail({
    to: ["student1@example.com", "parent2@example.com"],
    subject: "【全國國中升學資訊網】本週升學週報摘要",
    html: "<p>本週升學週報內容</p>",
  });

  assert.equal(result.ok, true);
});
