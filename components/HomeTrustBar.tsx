"use client";

import { SiteIcon } from "@/components/site-icons";

const trustIndicators = [
  {
    label: "官方資料同步",
    description: "教育部 116 學年度官方簡章、免試比序規則",
    icon: "shield",
    tone: "trust",
  },
  {
    label: "15 就學區全覆蓋",
    description: "全台 15 個免試入學就學區官方邊界與規則",
    icon: "school",
    tone: "trust",
  },
  {
    label: "演算法經實測驗證",
    description: "積分試算、比序排序、超額比序邏輯皆經歷年實測",
    icon: "calculator",
    tone: "trust",
  },
  {
    label: "隱私優先設計",
    description: "無追蹤、無廣告、本地端運算、資料不上傳",
    icon: "shield",
    tone: "trust",
  },
  {
    label: "開源透明可查",
    description: "核心試算邏輯開源，社群共同維護驗證",
    icon: "more",
    tone: "trust",
  },
] as const;

export function HomeTrustBar() {
  return (
    <section className="jshs-home-trust-bar" aria-labelledby="trust-bar-title">
      <div className="jshs-v2-container">
        <p id="trust-bar-title" className="jshs-trust-bar-eyebrow" aria-hidden="true">
          <span className="jshs-trust-bar-dot" aria-hidden="true" />
          信任與資料承諾
        </p>
        <div className="jshs-trust-bar-grid" role="list">
          {trustIndicators.map((item, index) => (
            <div key={item.label} className={`jshs-trust-bar-item is-${item.tone}`} role="listitem">
              <div className="jshs-trust-bar-icon" aria-hidden="true">
                <SiteIcon name={item.icon} size={22} />
              </div>
              <div className="jshs-trust-bar-content">
                <strong>{item.label}</strong>
                <span>{item.description}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}