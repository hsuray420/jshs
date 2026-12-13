# 全站模組進度表（PROGRESS.md）

## [VX] 全站視覺重構 — 第三階段完成（2026-12-13）

### 最終驗收基準
- `pnpm build`：✅ 通過
- `pnpm test`：422 筆 / 407 通過 / 15 失敗（與第二階段基準一致，皆為既有設計系統失敗，非本次變更造成）
- `pnpm typecheck`：✅ 零錯誤
- `pnpm lint`（已變更檔案）：✅ 零警告
- 未 Commit、未 Push、未 Deploy

### 瀏覽器視覺驗收（第三階段新增）
- 40 個路由 × 2 個視窗（1440px 桌面、390px 手機）= 80 個截圖，全部成功載入（0 失敗）
- 與第二階段 143 個截圖共 223 個截圖保存在 `visual-audit/` 目錄
- 所有關鍵路由在桌面與行動裝置皆可正常載入，無頁面錯誤

### CSS 整合（Phase 2b）— 已完成
- design-tokens.css：唯一 Token 來源（色彩/字體/間距/圓角/陰影/斷點/動畫/元件基礎）
- components/css/ 10 個模組化樣式檔案：
  header.css、footer.css、home.css、school.css、school-detail.css、school-pages.css
  scores.css、scores-pages.css、planner.css、schedule.css、trust.css、admin.css
- globals.css 已移除所有重複的 Header/Footer/首頁/學校/成績/志願/日程/信任樣式區塊
- globals.css 已移除 `.jshs-v2-home` 舊首頁系統死碼（約 50 行樣式區塊 + 2 個媒體查詢）
- design-tokens.css 作為唯一 Token 來源

### 頁面重構（Phase 3）— 已完成
- [x] 首頁（/）
- [x] 找學校（/schools + 子路由）：列表、詳細頁、地圖、比較、通勤、歷年錄取、學長姐分享、群科介紹、費用試算
- [x] 成績分析（/scores + /tools）：積分試算、積分規則、個人積分摘要、試算歷史
- [x] 模擬考（/scores/mock）：獨立一級入口、對答案、作答工作區、功能列表
- [x] 我的志願（/planner）：首頁、模擬選填、探索志願、分享
- [x] 升學日程（/schedule）：重要時程、現在該做什麼、就學區比較、我的待辦
- [x] 升學指南（/knowledge）：首頁、文章詳細頁
- [x] 資料與信任（/trust）：首頁 + 所有子頁（來源/狀態/進度/方法/版本/錯誤回報/可信度/關於/贊助/更新/隱私/條款）
- [x] 帳號頁（/account）

### 管理後台重構（Phase 3 第四批）— 已完成
- [x] components/admin-shell.tsx：重構為使用 design tokens（admin-shell-header、admin-shell-brand、admin-shell-btn 等）
- [x] components/css/admin.css：建立後台設計系統樣式（admin-card、admin-badge、admin-btn、admin-table、admin-toggle、admin-segmented-nav 等）
- [x] components/admin-segmented-console.tsx：頂層概覽列與分段控制重構為使用 design tokens（admin-overview-bar、admin-segmented-nav、admin-toggle--on/off）

### 細節優化（Phase 4）— 已部分完成
- [x] 元件一致性：所有頁面使用統一 sp-container/sp-header/sp-content 結構
- [x] 動畫與互動：Header 抽屜、下拉選單、按鈕按壓、hover 上浮（160–360ms）
- [x] prefers-reduced-motion：已在 design-tokens.css 中全站支援
- [x] 色彩對比檢查：--text-tertiary-muted 僅用於 input placeholder（次要資訊，可接受）
- [x] 焦點環：全域 :focus-visible 已定義（var(--focus-ring)）
- [ ] 手機版（375px/390px）完整瀏覽器驗收（部分透過 CSS 媒體查詢及 390px 截圖已處理）
- [ ] WCAG 2.2 AA 完整自動化驗證

### 尚未完成
- [ ] 管理後台子頁細項（學校照片管理、CSV 資料管理細節、儲存草稿/發佈流程 UI）— 主體已重構，子組件細節可進一步優化
- [ ] 學校開放日頁面（/schools/open-days）：目前 redirect 到 /schools
- [ ] 部分 schedule 子頁：countdown、export（目前 redirect）
- [ ] 瀏覽器實際檢查 375px 手機尺寸（已檢查 390px）
- [ ] WCAG 2.2 AA 色彩對比、鍵盤操作、Focus 狀態完整自動化驗證

---

## 保護原則（必遵守）
- 不 Commit、不 Push、不 Deploy
- 保留本地未提交修改（AGENTS.md 已修改未 commit）
- 不刪除既有功能；重構優先於重複建立元件
- 不更換技術架構、資料庫、API、驗證機制
- 不使用假資料或靜態畫面取代現有功能
- JSHS.CC 僅為網域，不得出現在使用者可見處
