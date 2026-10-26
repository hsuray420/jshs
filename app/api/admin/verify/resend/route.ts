import { resendAdminOtpEmail } from "@/lib/admin-2fa";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || undefined;
  const result = await resendAdminOtpEmail(ip);

  if (!result.ok) {
    return Response.redirect(new URL("/admin/verify?error=resend_failed", url.origin), 303);
  }

  return Response.redirect(new URL("/admin/verify?status=email_resent", url.origin), 303);
}
