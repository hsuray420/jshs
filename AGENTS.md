# JSHS Project Rules（AGENTS.md）

> 本檔為 OpenCode / AI agent 開啟本專案時自動載入的規範。`CLAUDE.md` 另行保留（全站 UI 與文案鐵則）；若本檔與 CLAUDE.md 衝突，**以本檔 §0 的記憶系統與安全鐵則為準**。

## 0. 專案記憶系統鐵則（Memory System Integration — 最高優先）

1. **開始任何工作前，先讀取工作區長期記憶 `../MEMORY.md`**（絕對路徑 `/Users/ray/Desktop/hs/MEMORY.md`）。它保存全工作區架構、技術決策（ADR）、待辦與工作紀錄；不讀記憶就動手 = 違規。
2. **先理解現有架構，不重複建立功能**：實作任何頁面、元件、API、store 前，先查 `docs/ARCHITECTURE.md`、`MEMORY.md` §2–§3，以及既有 `app/`、`components/`、`lib/`、`db/`。找到既有實作就複用或擴充，嚴禁平行建立重複功能或第二套同義模組。
3. **每次修改前檢查 Git 狀態**：執行 `git status` 與 `git fetch`。working tree 不乾淨、或本地落後 `origin/main` 時，立即停止，列出差異檔案詢問以哪一邊為準；不得自行 stash、強制合併或覆蓋。
4. **修改後執行相關測試**：依變更範圍至少跑對應測試（`pnpm typecheck`、`pnpm test:unit`、特定 `tests/*.test.mjs`）；資料/建置管線變更跑 `pnpm build`；重大變更跑完整 `pnpm test`（含內容可信度驗證）。測試未過不得視為完成。
5. **完成後更新長期記憶**：在 `../MEMORY.md` 的「工作紀錄」新增一列（日期＋內容＋是否已 commit），並同步更新「後續工作／待辦」狀態；同時依既有慣例更新 `PROGRESS.md`。架構或技術決策有變時，更新 MEMORY.md 對應章節。
6. **未經授權不得 Git Push 或部署**：不得執行 `git push`、`wrangler deploy`、`pnpm cloudflare:deploy*`、`scripts/cloudflare-deploy*.mjs` 或任何對外發布／刪改 secrets 的動作，除非使用者在**當次對話**中明確授權。此規則優先於 CLAUDE.md 舊有的「每次任務後自動 push」條款。
7. **不得擅自刪除既有功能或資料**：刪除頁面、元件、API route、store、資料表、內容檔或生成資產前，必須先說明影響範圍並取得使用者同意。即使 git 可還原，也不得未經確認就刪。

## 1. Deployment Rule（保留原有）

For this project, every website change must follow this release path — **僅在使用者明確授權發布後執行（見 §0 規則 6）**:

1. Change the local files in this repository.
2. Run the relevant local verification before release.
3. Commit the local changes.
4. Push `main` to GitHub remote `github`.
5. Let GitHub Actions deploy `jshs.cc` from GitHub.
6. Verify the production URLs after the GitHub deployment finishes.

Do not use the Cloudflare direct deploy script as the normal release path unless the user explicitly asks for an emergency direct deployment.

## 2. UI & Design System Rule（保留原有）

For all UI, styling, and animation tasks:

1. Read `site/DESIGN_SYSTEM.md` before making any layout or visual modifications.
2. Adhere to Apple-inspired design principles: clean layout, generous whitespace, unified typography, and restrained physics-based micro-interactions.
3. All colors, borders, shadows, radii, and typography must reference design tokens from `public/design-tokens.css`. Do not introduce ad-hoc hardcoded values.
4. Verify responsive viewports (Desktop 1280px, Mobile 390px) and preserve accessibility (`prefers-reduced-motion` compliance).
5. Execute the 3-phase quality acceptance loop (Visual, Functional, Code) defined in `.agents/rules/frontend-quality-workflow.md`.
6. **Self-Explanatory Layout (Zero Explanatory Noise)**: Avoid unnecessary secondary labels, helper descriptions, and instructional copy. Form controls, cards, and interactive elements must be self-evident through intuitive grouping, whitespace, and affordance—let the layout do the explaining.

## 3. 規範與記憶文件索引

| 檔案 | 角色 |
|---|---|
| `/Users/ray/Desktop/hs/MEMORY.md` | 工作區長期記憶（架構、ADR、待辦、工作紀錄）— 每次工作前必讀、完成後必更新 |
| `CLAUDE.md` | 全站 UI/文案鐵則與 Git 紀律（保留；@參考展開 docs/、content/、tests/ 等規格文件） |
| `docs/ARCHITECTURE.md` | 系統架構交接真相（D1 三庫、API、worker、部署） |
| `PROGRESS.md` | 模組進度與當前任務 |
| `DESIGN_SYSTEM.md` | 設計系統規範（Apple 風 + WCAG 2.1 AA） |
| `docs/security-risk-register.md` | 已知資安風險（vinext/image-size advisory 等） |
