"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

export type AdminTwoFactorFlowProps = {
  challenge: {
    displayName: string;
    email: string;
    maskedEmail: string;
  };
  totpConfig: {
    secret: string;
    confirmed: boolean;
  };
  initialError?: string;
  initialStatus?: string;
};

type Step = 1 | 2 | 3; // 1: Email OTP, 2: TOTP, 3: Success Celebration

type VerifyApiResponse = {
  success?: boolean;
  ok?: boolean;
  message?: string;
  reason?: string;
  error?: string;
  redirect?: string;
  attempts?: number;
};

export function AdminTwoFactorFlow({
  challenge,
  totpConfig,
  initialError,
  initialStatus,
}: AdminTwoFactorFlowProps) {
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState<number>(1); // 1 = forward, -1 = backward
  const [emailCode, setEmailCode] = useState<string>("");
  const [totpCode, setTotpCode] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(initialError ? getErrorMessage(initialError) : null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    initialStatus === "email_resent"
      ? `驗證碼已重新寄出，請檢查 ${challenge.maskedEmail} 收件匣或垃圾郵件。`
      : null,
  );
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [step1Passed, setStep1Passed] = useState<boolean>(false);
  const [copiedSecret, setCopiedSecret] = useState<boolean>(false);

  const prefersReducedMotion = useReducedMotion();

  // Cooldown timer for resending OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle Step 1: Submit Email OTP
  const handleVerifyEmail = useCallback(
    async (codeToVerify?: string) => {
      const code = (codeToVerify ?? emailCode).trim();
      if (code.length < 6) {
        setError("請輸入完整的 6 位數信件驗證碼");
        setShakeKey((k) => k + 1);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/admin/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            step: 1,
            emailCode: code,
          }),
        });

        const data = (await response.json()) as VerifyApiResponse;

        if (!response.ok || !data.success) {
          setError(data.message || getErrorMessage(data.reason || ""));
          setShakeKey((k) => k + 1);
          setIsLoading(false);
          return;
        }

        // Step 1 Passed!
        setStep1Passed(true);
        setIsLoading(false);

        // Transition smoothly to Step 2
        setDirection(1);
        setStep(2);
      } catch {
        setError("網路連線不穩定，請檢查連線後重試");
        setShakeKey((k) => k + 1);
        setIsLoading(false);
      }
    },
    [emailCode],
  );

  // Handle Step 2: Submit TOTP
  const handleVerifyTotp = useCallback(
    async (codeToVerify?: string) => {
      const code = (codeToVerify ?? totpCode).trim();
      if (code.length < 6) {
        setError("請輸入完整的 6 位數 Google 驗證碼");
        setShakeKey((k) => k + 1);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/admin/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            step: 2,
            totpCode: code,
          }),
        });

        const data = (await response.json()) as VerifyApiResponse;

        if (!response.ok || !data.success) {
          setError(data.message || getErrorMessage(data.reason || ""));
          setShakeKey((k) => k + 1);
          setIsLoading(false);
          return;
        }

        // Step 2 Passed! Show Celebration and redirect
        setStep(3);
        setIsLoading(false);

        setTimeout(() => {
          window.location.href = data.redirect || "/admin";
        }, 1100);
      } catch {
        setError("網路連線不穩定，請檢查連線後重試");
        setShakeKey((k) => k + 1);
        setIsLoading(false);
      }
    },
    [totpCode],
  );

  // Resend Email OTP
  const handleResendEmail = async () => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/verify/resend", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      });

      const data = (await response.json()) as { ok?: boolean; message?: string };
      if (response.ok && data.ok) {
        setStatusMessage(`驗證碼已重新寄送至 ${challenge.maskedEmail}，請查收。`);
        setResendCooldown(60);
      } else {
        setError(data.message || "重新發送驗證信失敗，請稍後再試。");
      }
    } catch {
      setError("重新發送驗證信失敗，請確認網路連線。");
    } finally {
      setIsResending(false);
    }
  };

  // Copy TOTP secret to clipboard
  const handleCopySecret = async () => {
    try {
      await navigator.clipboard.writeText(totpConfig.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2500);
    } catch {
      // ignore clipboard error
    }
  };

  // Step transition animation variants
  const slideVariants = {
    enter: (dir: number) => ({
      x: prefersReducedMotion ? 0 : dir > 0 ? 50 : -50,
      opacity: 0,
      scale: prefersReducedMotion ? 1 : 0.98,
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
      transition: prefersReducedMotion
        ? { duration: 0.15 }
        : {
            type: "spring" as const,
            stiffness: 340,
            damping: 28,
            mass: 0.8,
          },
    },
    exit: (dir: number) => ({
      x: prefersReducedMotion ? 0 : dir > 0 ? -50 : 50,
      opacity: 0,
      scale: prefersReducedMotion ? 1 : 0.98,
      transition: prefersReducedMotion ? { duration: 0.1 } : { duration: 0.22, ease: "easeInOut" as const },
    }),
  };

  return (
    <div className="relative">
      {/* Visual Step Progress Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
          <span>安全驗證關卡</span>
          <span className="font-mono text-slate-600">
            {step === 3 ? "全部完成" : `進度 ${step} / 2`}
          </span>
        </div>

        {/* Progress Bar Track */}
        <div className="relative h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/60">
          <motion.div
            className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500 rounded-full"
            initial={{ width: "20%" }}
            animate={{
              width: step === 1 ? "50%" : step === 2 ? "90%" : "100%",
            }}
            transition={{
              duration: prefersReducedMotion ? 0.1 : 0.5,
              ease: [0.16, 1, 0.3, 1],
            }}
          />
        </div>

        {/* Step Badges Row */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {/* Step 1 Badge */}
          <div
            className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-all duration-300 ${
              step === 1
                ? "border-blue-300 bg-blue-50/80 shadow-sm shadow-blue-500/10 text-blue-900"
                : step1Passed || step >= 2
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                : "border-slate-200 bg-slate-50/50 text-slate-500"
            }`}
          >
            <div
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-all ${
                step1Passed || step >= 2
                  ? "bg-emerald-600 text-white"
                  : step === 1
                  ? "bg-blue-600 text-white ring-2 ring-blue-400/40"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {step1Passed || step >= 2 ? (
                <motion.svg
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="h-3.5 w-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={3}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </motion.svg>
              ) : (
                "1"
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold leading-tight truncate">信件一次性代碼</p>
              <p className="text-[10px] leading-tight text-slate-500">
                {step1Passed || step >= 2 ? "已核驗通過" : "等待輸入"}
              </p>
            </div>
          </div>

          {/* Step 2 Badge */}
          <div
            className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-all duration-300 ${
              step === 2
                ? "border-indigo-300 bg-indigo-50/80 shadow-sm shadow-indigo-500/10 text-indigo-900"
                : step === 3
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                : "border-slate-200 bg-slate-50/50 text-slate-400"
            }`}
          >
            <div
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-all ${
                step === 3
                  ? "bg-emerald-600 text-white"
                  : step === 2
                  ? "bg-indigo-600 text-white ring-2 ring-indigo-400/40"
                  : "bg-slate-200 text-slate-500"
              }`}
            >
              {step === 3 ? (
                <motion.svg
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="h-3.5 w-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={3}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </motion.svg>
              ) : (
                "2"
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold leading-tight truncate">Google Authenticator</p>
              <p className="text-[10px] leading-tight text-slate-500">
                {step === 3 ? "已核驗通過" : step === 2 ? "進行中" : "待前項完成"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Global Status / Feedback alerts */}
      <AnimatePresence mode="wait">
        {statusMessage ? (
          <motion.div
            key="status-msg"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs font-semibold text-emerald-900 flex items-start gap-2 shadow-xs"
            role="status"
          >
            <span className="text-emerald-600 font-bold">✓</span>
            <span className="flex-1">{statusMessage}</span>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-emerald-700 hover:text-emerald-900 text-xs ml-1 font-bold"
              aria-label="關閉提示"
            >
              ✕
            </button>
          </motion.div>
        ) : null}

        {error ? (
          <motion.div
            key="error-msg"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs font-semibold text-rose-900 flex items-start gap-2 shadow-xs"
            role="alert"
          >
            <span className="text-rose-600 font-bold">⚠️</span>
            <span className="flex-1 leading-relaxed">{error}</span>
            <button
              onClick={() => setError(null)}
              className="text-rose-700 hover:text-rose-900 text-xs ml-1 font-bold"
              aria-label="關閉錯誤提示"
            >
              ✕
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Animated Step Container */}
      <div className="overflow-hidden min-h-[380px]">
        <AnimatePresence custom={direction} mode="wait">
          {/* ================= STEP 1: EMAIL OTP ================= */}
          {step === 1 && (
            <motion.div
              key="step-1"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="space-y-6"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 mb-2 border border-blue-200/60">
                  <span>📩 第 1 步 / 共 2 步</span>
                  <span>·</span>
                  <span>信件一次性驗證碼</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                  請輸入信件中的 6 位數驗證碼
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  系統已寄出動態驗證碼至{" "}
                  <strong className="text-slate-900 font-semibold">{challenge.maskedEmail}</strong>
                  ，驗證碼效期為 5 分鐘。
                </p>
              </div>

              {/* 6-Digit OTP Box Grid */}
              <div className="py-2">
                <OtpDigitInput
                  idPrefix="email-otp"
                  value={emailCode}
                  onChange={(val) => {
                    setEmailCode(val);
                    if (error) setError(null);
                  }}
                  onComplete={(val) => {
                    handleVerifyEmail(val);
                  }}
                  disabled={isLoading}
                  shakeKey={shakeKey}
                  autoFocus={true}
                />
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleVerifyEmail()}
                  disabled={isLoading || emailCode.length < 6}
                  className={`w-full rounded-xl py-3.5 px-4 font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                    emailCode.length === 6 && !isLoading
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-blue-500/25 hover:shadow-lg hover:shadow-blue-500/30 scale-[1.01] active:scale-[0.99]"
                      : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none"
                  }`}
                >
                  {isLoading ? (
                    <>
                      <LoadingSpinner />
                      <span>驗證信件碼中...</span>
                    </>
                  ) : (
                    <>
                      <span>下一步：驗證信件碼</span>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <button
                    type="button"
                    onClick={handleResendEmail}
                    disabled={resendCooldown > 0 || isResending}
                    className={`font-semibold transition-colors inline-flex items-center gap-1 ${
                      resendCooldown > 0 || isResending
                        ? "text-slate-400 cursor-not-allowed"
                        : "text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                    }`}
                  >
                    {isResending ? (
                      <>
                        <LoadingSpinner size="xs" />
                        <span>正在寄送...</span>
                      </>
                    ) : resendCooldown > 0 ? (
                      `沒收到信？重新寄送 (${resendCooldown}s)`
                    ) : (
                      "沒收到信件？重新寄送驗證碼"
                    )}
                  </button>

                  <Link
                    href="/admin/login"
                    className="text-slate-500 hover:text-slate-800 hover:underline transition-colors font-medium"
                  >
                    取消返回
                  </Link>
                </div>
              </div>
            </motion.div>
          )}

          {/* ================= STEP 2: TOTP CODE ================= */}
          {step === 2 && (
            <motion.div
              key="step-2"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="space-y-6"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 mb-2 border border-indigo-200/60">
                  <span>🔐 第 2 步 / 共 2 步</span>
                  <span>·</span>
                  <span>Google 驗證器動態碼</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                  請輸入手機 Google Authenticator 動態碼
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  請開啟手機 Google 驗證器 App，輸入顯示於「全國國中升學資訊網」的即時 6 位數代碼。
                </p>
              </div>

              {/* First-time setup box if not confirmed */}
              {!totpConfig.confirmed && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <span>✨ 首次綁定設定</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySecret}
                      className="text-[11px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                    >
                      {copiedSecret ? "已複製 ✓" : "複製金鑰"}
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    在 Google Authenticator App 點「＋」➜「輸入設定金鑰」➜ 貼上下方密鑰：
                  </p>
                  <div className="rounded-lg bg-white p-2.5 font-mono text-xs font-bold tracking-widest text-slate-900 border border-amber-200 select-all flex items-center justify-between">
                    <span className="truncate">{totpConfig.secret}</span>
                  </div>
                </div>
              )}

              {/* 6-Digit TOTP Box Grid */}
              <div className="py-2">
                <OtpDigitInput
                  idPrefix="totp-code"
                  value={totpCode}
                  onChange={(val) => {
                    setTotpCode(val);
                    if (error) setError(null);
                  }}
                  onComplete={(val) => {
                    handleVerifyTotp(val);
                  }}
                  disabled={isLoading}
                  shakeKey={shakeKey}
                  autoFocus={true}
                />
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleVerifyTotp()}
                  disabled={isLoading || totpCode.length < 6}
                  className={`w-full rounded-xl py-3.5 px-4 font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                    totpCode.length === 6 && !isLoading
                      ? "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-indigo-500/25 hover:shadow-lg hover:shadow-indigo-500/30 scale-[1.01] active:scale-[0.99]"
                      : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none"
                  }`}
                >
                  {isLoading ? (
                    <>
                      <LoadingSpinner />
                      <span>正在驗證身分並登入...</span>
                    </>
                  ) : (
                    <>
                      <span>完成驗證並登入後台</span>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
                      </svg>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <button
                    type="button"
                    onClick={() => {
                      setDirection(-1);
                      setStep(1);
                      setError(null);
                    }}
                    className="text-slate-600 hover:text-slate-900 hover:underline transition-colors font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    <span>返回修改信件驗證碼</span>
                  </button>

                  <Link
                    href="/admin/login"
                    className="text-slate-500 hover:text-slate-800 hover:underline transition-colors font-medium"
                  >
                    取消登入
                  </Link>
                </div>
              </div>
            </motion.div>
          )}

          {/* ================= STEP 3: CELEBRATION ================= */}
          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="py-10 flex flex-col items-center justify-center text-center space-y-4"
            >
              {/* Expanding Animated Checkmark Badge */}
              <div className="relative flex items-center justify-center">
                <motion.div
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: [0.7, 1.15, 1], opacity: 1 }}
                  transition={{ duration: 0.5, ease: [0.175, 0.885, 0.32, 1.275] }}
                  className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-xl shadow-emerald-500/30"
                >
                  <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.8}>
                    <motion.path
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.4, delay: 0.2, ease: "easeOut" }}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </motion.div>

                {/* Soft ambient pulsing halo */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: [0.3, 0.6, 0], scale: [0.8, 1.5, 1.8] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
                  className="absolute inset-0 rounded-full bg-emerald-400/20 pointer-events-none"
                />
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900">雙因子驗證通過！</h3>
                <p className="mt-1 text-xs text-slate-500">
                  管理員：{challenge.displayName}
                </p>
                <p className="mt-2 text-xs font-semibold text-emerald-700 animate-pulse">
                  正在為您開啟管理控制台...
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Progressive enhancement fallback for non-JS clients */}
      <noscript>
        <div className="mt-6 border-t border-slate-200 pt-6">
          <p className="text-xs text-slate-500 mb-3">若瀏覽器未啟用 JavaScript，可使用傳統表單：</p>
          <form className="space-y-4" action="/api/admin/verify" method="POST">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="no_js_email_code">
                1. 信件驗證碼
              </label>
              <input
                id="no_js_email_code"
                name="email_code"
                type="text"
                required
                maxLength={6}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="no_js_totp_code">
                2. Google 驗證碼
              </label>
              <input
                id="no_js_totp_code"
                name="totp_code"
                type="text"
                required
                maxLength={6}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 text-white py-3 font-bold text-sm"
            >
              提交驗證
            </button>
          </form>
        </div>
      </noscript>
    </div>
  );
}

/**
 * 6-Digit Segmented OTP Input Box with smooth focus, paste, and spring physics.
 */
function OtpDigitInput({
  idPrefix,
  value,
  onChange,
  onComplete,
  disabled,
  shakeKey,
  autoFocus,
}: {
  idPrefix: string;
  value: string;
  onChange: (val: string) => void;
  onComplete: (val: string) => void;
  disabled?: boolean;
  shakeKey: number;
  autoFocus?: boolean;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const prefersReducedMotion = useReducedMotion();

  // Split value into 6 slots
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  // Auto focus first empty cell on mount or autoFocus
  useEffect(() => {
    if (autoFocus && inputRefs.current[0]) {
      const firstEmpty = digits.findIndex((d) => !d);
      const targetIndex = firstEmpty === -1 ? 0 : firstEmpty;
      inputRefs.current[targetIndex]?.focus();
    }
  }, [autoFocus]);

  const handleChange = (index: number, char: string) => {
    if (disabled) return;
    const sanitized = char.replace(/\D/g, "");
    if (!sanitized) {
      // Clear this digit
      const nextDigits = [...digits];
      nextDigits[index] = "";
      const nextVal = nextDigits.join("").trim();
      onChange(nextVal);
      return;
    }

    const lastChar = sanitized.slice(-1);
    const nextDigits = [...digits];
    nextDigits[index] = lastChar;
    const nextVal = nextDigits.join("");
    onChange(nextVal);

    // Auto-advance focus to next cell
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else if (nextVal.length === 6) {
      onComplete(nextVal);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!digits[index] && index > 0) {
        // Current slot is empty, backspace moves to previous and clears it
        const nextDigits = [...digits];
        nextDigits[index - 1] = "";
        onChange(nextDigits.join(""));
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (disabled) return;
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    onChange(pasted);
    const nextFocusIndex = Math.min(pasted.length, 5);
    inputRefs.current[nextFocusIndex]?.focus();

    if (pasted.length === 6) {
      onComplete(pasted);
    }
  };

  return (
    <motion.div
      key={shakeKey}
      animate={
        shakeKey > 0 && !prefersReducedMotion
          ? { x: [0, -9, 9, -7, 7, -4, 4, 0] }
          : undefined
      }
      transition={{ duration: 0.38, ease: "easeInOut" }}
      className="flex justify-between gap-2 sm:gap-2.5"
    >
      {Array.from({ length: 6 }).map((_, i) => {
        const val = digits[i] || "";
        const isFilled = val !== "";

        return (
          <input
            key={`${idPrefix}-${i}`}
            ref={(el) => {
              inputRefs.current[i] = el;
            }}
            id={`${idPrefix}-${i}`}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={1}
            value={val}
            disabled={disabled}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            aria-label={`第 ${i + 1} 位代碼`}
            className={`h-14 w-11 sm:h-16 sm:w-13 text-center text-2xl font-mono font-bold rounded-2xl border transition-all duration-150 select-all outline-none ${
              isFilled
                ? "border-blue-500 bg-white text-slate-900 shadow-xs ring-2 ring-blue-500/10 font-bold"
                : "border-slate-200 bg-slate-50/60 text-slate-800 hover:border-slate-300 hover:bg-slate-50"
            } focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-500/20 focus:scale-[1.03] disabled:opacity-50`}
          />
        );
      })}
    </motion.div>
  );
}

function LoadingSpinner({ size = "sm" }: { size?: "xs" | "sm" }) {
  const dim = size === "xs" ? "h-3 w-3" : "h-4 w-4";
  return (
    <svg className={`animate-spin ${dim} text-current`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

function getErrorMessage(error: string) {
  if (error === "invalid_email_code") return "電子郵件驗證碼錯誤，請確認最新郵件或重新寄送。";
  if (error === "invalid_totp_code") return "Google Authenticator 驗證碼錯誤或已過期，請重新對照手機動態碼。";
  if (error === "missing_fields") return "請輸入完整的 6 位數驗證碼。";
  if (error === "max_attempts") return "輸入錯誤次數過多，本次身分驗證已失效，請重新由 LINE 發起登入。";
  if (error === "expired") return "驗證作業已逾時（超過 5 分鐘），請重新發起登入。";
  if (error === "resend_failed") return "重新發送驗證信失敗，請稍後再試。";
  if (error === "email_not_verified") return "尚未通過信件驗證，請先完成步驟 1。";
  if (error === "no_challenge") return "驗證工作階段已過期，請重新登入。";
  return "驗證未通過，請重新確認後重試。";
}
