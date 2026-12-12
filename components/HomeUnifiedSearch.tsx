"use client";

import { useEffect, useRef, useState } from "react";
import { SiteIcon } from "@/components/site-icons";
import { markProgress } from "@/lib/progress";

type DistrictOption = Readonly<{
  code: string;
  label: string;
  academicYear: string;
  dataStatus: string;
  updatedAt: string;
  calculator: boolean;
}>;

const DISTRICTS: readonly DistrictOption[] = [
  { code: "A", label: "基北區（台北市、新北市、基隆市）", academicYear: "116", dataStatus: "ready", updatedAt: "2025-08-15", calculator: true },
  { code: "B", label: "桃竹苗區（桃園市、新竹市、新竹縣、苗栗縣）", academicYear: "116", dataStatus: "ready", updatedAt: "2025-08-15", calculator: true },
  { code: "C", label: "中彰投區（台中市、彰化縣、南投縣）", academicYear: "116", dataStatus: "ready", updatedAt: "2025-08-15", calculator: true },
  { code: "D", label: "雲嘉南區（雲林縣、嘉義市、嘉義縣、台南市）", academicYear: "116", dataStatus: "ready", updatedAt: "2025-08-15", calculator: true },
  { code: "E", label: "高屏區（高雄市、屏東縣）", academicYear: "116", dataStatus: "ready", updatedAt: "2025-08-15", calculator: true },
  { code: "F", label: "宜花東區（宜蘭縣、花蓮縣、台東縣）", academicYear: "116", dataStatus: "reference", updatedAt: "2025-08-15", calculator: false },
  { code: "G", label: "金馬區（金門縣、連江縣）", academicYear: "116", dataStatus: "reference", updatedAt: "2025-08-15", calculator: false },
];

const STATUS_LABELS: Readonly<Record<string, string>> = { ready: "已校核", reference: "參考資料" };

export function HomeUnifiedSearch() {
  const [district, setDistrict] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => setDistrict(window.localStorage.getItem("jshs_district") || "");
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("jshs-progress", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("jshs-progress", sync);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        triggerRef.current && !triggerRef.current.contains(event.target as Node) &&
        panelRef.current && !panelRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selected = DISTRICTS.find((d) => d.code === district);
  const handleDistrictChange = (code: string) => {
    setDistrict(code);
    setIsOpen(false);
    markProgress("district", code);
    window.dispatchEvent(new CustomEvent("jshs-district-change", { detail: { code } }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const params = new URLSearchParams();
    if (district) params.set("district", district);
    params.set("q", q);
    window.location.href = `/schools?${params.toString()}`;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setIsOpen(false);
    if (e.key === "ArrowDown" && !isOpen) {
      e.preventDefault();
      setIsOpen(true);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="jshs-unified-search" role="search">
      <div className="jshs-district-wrapper">
        <button
          type="button"
          ref={triggerRef}
          className="jshs-district-trigger"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`選擇就學區，目前${selected ? selected.label : "未選擇"}`}
          onClick={() => setIsOpen(!isOpen)}
          onKeyDown={handleKeyDown}
        >
          <SiteIcon name="school" size={16} aria-hidden="true" />
          <span className="jshs-district-label">{selected ? selected.label.split("（")[0] : "15 就學區"}</span>
          <SiteIcon name="chevron-down" size={14} aria-hidden="true" className="jshs-district-chevron" />
        </button>

        {isOpen && (
          <div ref={panelRef} className="jshs-district-panel" role="listbox" aria-label="就學區選單">
            {DISTRICTS.map((option) => (
              <button
                key={option.code}
                type="button"
                role="option"
                aria-selected={option.code === district}
                className={`jshs-district-option ${option.code === district ? "is-selected" : ""} ${!option.calculator ? "is-limited" : ""}`}
                onClick={() => handleDistrictChange(option.code)}
              >
                <span className="jshs-district-option-label">{option.label}</span>
                <span className="jshs-district-option-meta">
                  {option.academicYear} 學年度 · {STATUS_LABELS[option.dataStatus] || option.dataStatus}
                  {!option.calculator && " · 僅提供查詢"}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <label htmlFor="unified-search-input" className="sr-only">搜尋學校、科系、地區或關鍵字</label>
      <input
        ref={inputRef}
        id="unified-search-input"
        type="search"
        name="q"
        autoComplete="off"
        placeholder="搜尋學校、科系、地區或關鍵字"
        className="jshs-search-input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setIsOpen(false)}
      />

      <button type="submit" className="jshs-search-submit" aria-label="搜尋">
        <SiteIcon name="search" size={20} aria-hidden="true" />
      </button>
    </form>
  );
}
