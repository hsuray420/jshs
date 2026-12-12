/**
 * Unified transactional email dispatcher for 全國國中升學資訊網.
 * Powers general notifications (Weekly reports, Important date reminders, Member alerts)
 * and admin security notifications via Resend.
 */

export const DEFAULT_SENDER_NAME = "全國國中升學資訊網";
export const DEFAULT_SENDER_EMAIL = "info@jshs.cc";
export const FALLBACK_SENDER_EMAIL = "onboarding@resend.dev";

export type SendEmailOptions = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  fromEmail?: string;
};

export type SendEmailResult =
  | { ok: true; id?: string; mode: "resend" | "dev_logged" }
  | { ok: false; error: string };

/**
 * Send an email to any recipient (subscribers, members, admins).
 * Used for Weekly reports (週報), schedule reminders, and general member updates.
 */
export async function sendSystemEmail({
  to,
  subject,
  html,
  text,
  fromName = DEFAULT_SENDER_NAME,
  fromEmail = DEFAULT_SENDER_EMAIL,
}: SendEmailOptions): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const isDev = process.env.NODE_ENV !== "production";
  const recipients = Array.isArray(to) ? to : [to];

  if (!apiKey) {
    console.warn(
      `[Email Service Dev Log] To: ${recipients.join(", ")} | Subject: ${subject} (RESEND_API_KEY not configured)`,
    );
    if (isDev) {
      return { ok: true, mode: "dev_logged" };
    }
    return {
      ok: false,
      error: "resend_api_key_missing: 請先設定 RESEND_API_KEY",
    };
  }

  const plainText = text || html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

  try {
    let response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: recipients,
        subject,
        html,
        text: plainText,
      }),
    });

    // If custom domain is not yet verified on Resend, fallback to onboarding@resend.dev
    if (!response.ok && response.status === 403) {
      const errText = await response.text();
      if (errText.includes("not verified")) {
        console.warn(
          `[Email Service Warning] ${fromEmail} is not yet verified on Resend. Falling back to ${FALLBACK_SENDER_EMAIL}.`,
        );
        response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: `${fromName} <${FALLBACK_SENDER_EMAIL}>`,
            to: recipients,
            subject,
            html,
            text: plainText,
          }),
        });
      }
    }

    if (!response.ok) {
      const errText = await response.text();
      console.error("Resend API failed:", response.status, errText);
      return { ok: false, error: `resend_failed:${response.status}:${errText}` };
    }

    const data = (await response.json()) as { id: string };
    return { ok: true, id: data.id, mode: "resend" };
  } catch (error) {
    console.error("Error sending system email:", error);
    return { ok: false, error: error instanceof Error ? error.message : "unknown_email_error" };
  }
}
