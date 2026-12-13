"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/admin/login") return <>{children}</>;

  return (
    <div className="admin-app-shell">
      {/* Top bar */}
      <header className="admin-shell-header">
        <div className="admin-shell-brand">
          <div className="admin-shell-brand-icon" aria-hidden="true">J</div>
          <div>
            <span className="admin-shell-brand-text">全國國中升學資訊網 資料中控台</span>
            <span className="admin-shell-brand-tag">4 大獨立分割槽 (Segmented Slots)</span>
          </div>
        </div>

        <div className="admin-shell-actions">
          <Link
            href="/schools"
            target="_blank"
            className="admin-shell-btn"
          >
            查看前台 ↗
          </Link>
          <a
            href="/api/admin/logout"
            className="admin-shell-btn admin-shell-btn--danger"
          >
            登出
          </a>
        </div>
      </header>

      {/* Clean Full-Width Workspace */}
      <main className="admin-shell-main">
        {children}
      </main>
    </div>
  );
}
