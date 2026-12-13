# 全站模組進度表（PROGRESS.md）

## [H1] Header / Mega Menu 緊急視覺修復 — 完成（2026-12-13）

- Mega Menu 使用已定義的導覽 token，桌面面板固定為視窗可容納的 880px，限制水平溢位並修正項目負邊距。
- Header 在 1024px 起採品牌／主導航／工具列三區水平排列；搜尋與登入不換行，手機和平板使用觸控抽屜。
- 遮罩調淡；抽屜保留外點關閉區；Escape、方向鍵、焦點返回與所有既有導覽連結可用。
- Playwright：六個 Header 導覽群組 × 1440、1280、1024、768、390、375px，共 36 組；溢位／重疊／水平捲動檢查全通過，行動項目最小高 62px。
- `pnpm test`：423/423 通過（含內容驗證、typecheck、build）；`pnpm run lint`：0 errors、66 個既有 warnings。
- 前後截圖：`artifacts/header-mega-menu/{before,after}/`；已包含於 commit `bdfd497` 並部署至 Cloudflare（GitHub Actions #335 成功）。

## [H2] 首頁 Hero 排版對照修復 — 完成（2026-12-13）

- 正式站 1097px 截圖重現 Header 內層退化成 block 且超出 68px Header 高度；本機修改版在同寬維持品牌／導航／工具列水平對齊。
- Hero 說明文字寬度改為跟隨左欄，1280px / 1440px 由孤行收為單行；手機仍依可用寬度自然換行。
- Playwright 驗收 1440、1280、1024、768、390、375px：頁面水平溢位皆為 0；Header 高 68px；桌面與觸控導覽依斷點顯示正常。
- `pnpm typecheck` 通過；`pnpm lint` 0 errors、66 個既有 warnings；`pnpm test` 423/423 通過（含 build）。
- 正式站 Playwright 七尺寸皆 HTTP 200、水平溢位 0；1097px Header 內層為 y=0 / 68px 高。前後截圖：`artifacts/homepage-visual-repair/{before,after}/`。
- commit `bdfd497` 已推送 `main`；GitHub Actions #335 的測試、部署與生產 secrets 設定皆成功。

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
