# JSHS 全站開發規範（CLAUDE.md）

本檔為全站永久記憶與開發鐵則，所有頁面、元件與程式碼變更必須遵守。相關既有說明檔請參閱：

@AGENTS.md @DESIGN_SYSTEM.md @README.md @WRITE_TEST.md
@docs/ARCHITECTURE.md @docs/architecture/storage-upgrade.md @docs/backend-storage-map.md @docs/domain-and-launch-checklist.md @docs/github-cloudflare-auto-deploy.md @docs/line-admin-and-monitoring.md @docs/line-go-live-checklist.md @docs/security-risk-register.md
@docs/testing/admission-rules-json.tdd.md @docs/testing/cloudflare-direct-route.tdd.md @docs/testing/feature-depth-batch1.tdd.md @docs/testing/feature-depth-batch2.tdd.md @docs/testing/feature-depth-batch3.tdd.md @docs/testing/final-site-map-refresh.tdd.md @docs/testing/five-district-admission-rules.tdd.md
@docs/testing/homepage-header-hero-regression.tdd.md @docs/testing/homepage-next-step.tdd.md @docs/testing/jshs-revamp.tdd.md @docs/testing/member-gate-and-workspace-routes.tdd.md @docs/testing/navigation-menu.tdd.md @docs/testing/news-guide-center.tdd.md @docs/testing/prd-batch-1.md @docs/testing/resource-limits.tdd.md
@docs/testing/school-admin-publishing.tdd.md @docs/testing/school-history-and-alumni.tdd.md @docs/testing/seven-district-score-calculator.tdd.md @docs/testing/storage-architecture-upgrade.tdd.md @docs/testing/visitor-experience-streamline.tdd.md @docs/找校科 CSV 欄位規格.md
@content/news/116-junior-high-exam-roadmap.md @content/news/general-vocational-five-year-choice.md @content/news/how-to-confirm-enrollment-district.md @content/news/parent-student-admission-meeting.md @content/news/score-ranking-placement-difference.md @content/news/wish-list-three-tiers.md
@content/schools/generated/README.md
@tests/central-school-pages.tdd.md @tests/design-system-v1.tdd.md @tests/full-site-refresh.tdd.md @tests/public-copy-sanitization.tdd.md
@scripts/richmenu_tabbed/antigravity_prompt.md @scripts/storage-migration/README.md @scripts/storage-migration/rollback.md
@data/admission/115/research/115基北桃連高雄開發規格.md
@public/data/README.md
@PROGRESS.md

## Git 與 GitHub 自動同步鐵則

- 每次修改任何程式碼前，先執行 `git status` 與 `git fetch` 確認本地與 `origin/main` 同步。
- 若發現本地有尚未 commit 的修改，或 GitHub 有本地尚未 pull 的新版本，立即停止並清楚列出差異檔案，詢問以哪一邊為準，不可自行強制合併。
- 每次完成單一任務後，必須自動更新 `PROGRESS.md`，並依序執行：
  `git add .` → `git commit -m "feat/fix: [任務代號] 清楚描述修改內容"` → `git push` 推送到 GitHub。
- 確保本地與 GitHub 永遠一致且保有完整版本紀錄。

## 全站 UI 與文案鐵則（所有頁面適用）

1. 極簡實用主義：服務對象為國中生與家長，嚴禁在任何頁面堆砌超過 2 行的說明小字或自我背書文案。
2. 禁止重複：同一頁面上，相同功能入口或介紹只能出現一次。
3. 元件樣式統一：所有膠囊標籤（Tag）與按鈕必須有明確間距（`gap`）、圓角與背景/邊框樣式，嚴禁純文字黏成一串；全站維持一致的藍色系主按鈕與卡片風格。
4. 零破圖與正確資料：圖片載入失敗必須顯示乾淨的 SVG 佔位圖；篩選特定就學區（如基北區）時，顯示的學校必須符合該區，不可出現跨區錯置資料或重疊浮水印文字。
5. 精準視覺焦點：倒數計時或狀態提醒，只高亮「目前最近期／最緊急的 1～2 項」，其餘保持低調中性色。

## 程式碼開發紀律

- 修改任何頁面或元件前，必須先完整讀取目標檔案與相關樣式，不可憑空重寫整頁。
- 不可破壞全站共用的導覽列（Navbar）與頁尾（Footer）。
- 每次對話只專注完成 `PROGRESS.md` 中的 1 個任務。
