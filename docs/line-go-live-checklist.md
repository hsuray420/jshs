# LINE 官方帳號 AI 小幫手完整上線檢查清單與操作手冊

本文件提供「LINE 官方帳號 AI 升學小幫手」從零到正式上線的完整標準作業程序（SOP）。包含 Cloudflare D1 資料庫遷移、環境變數金鑰配置、Workers 部署、LINE Developers / OA 後台設定、圖文選單（Rich Menu）部署、10 大手機端實測項目與常見問題排除。

---

## 目錄
1. [架構與運作原理](#1-架構與運作原理)
2. [第一步：Cloudflare D1 資料庫結構遷移](#2-第一步cloudflare-d1-資料庫結構遷移)
3. [第二步：Cloudflare Secrets 安全配置](#3-第二步cloudflare-secrets-安全配置)
4. [第三步：Cloudflare 專案建置與正式部署](#4-第三步cloudflare-專案建置與正式部署)
5. [第四步：LINE Developers Console 頻道設定](#5-第四步line-developers-console-頻道設定)
6. [第五步：LINE Official Account Manager 後台關閉預設干擾](#6-第五步line-official-account-manager-後台關閉預設干擾)
7. [第六步：圖文選單（Rich Menu）自動化部署](#7-第六步圖文選單rich-menu自動化部署)
8. [第七步：手機端 10 大完整功能驗證清單](#8-第七步手機端-10-大完整功能驗證清單)
9. [常見問題與排查指南（Troubleshooting）](#9-常見問題與排查指南troubleshooting)

---

## 1. 架構與運作原理

- **前端與對話體驗**：
  - 使用者在 LINE 官方帳號中點擊底部的「圖文選單」（2500x843 緊湊版），可發送固定指令或直接輸入文字提問。
  - 對話框下方會自動彈出「快速回覆按鈕（Quick Replies）」，使用者點擊即可一鍵帶入常見升學疑問。
  - 當收到提問時，系統會立即觸發 LINE 官方「載入中動畫（Loading Animation）」，為使用者提供即時互動回饋。
- **後端與儲存分工**：
  - **靜態與知識庫**：升學資料庫、15 區簡章規則與歷年會考常識，皆來自網站核心靜態資料與 Cloudflare Workers AI。
  - **動態儲存（Cloudflare D1）**：
    - `line_ai_rate_limits`：記錄使用者的每日提問次數（上限 20 則，SHA-256 去識別化雜湊儲存，零 PII 外洩）。
    - `line_webhook_dedup`：記錄 LINE Webhook 的 `webhookEventId`，配合記憶體快取雙重防止網路重試造成重複回覆。
  - **通訊協議鐵律**：全站一律使用 LINE Webhook 的 `replyToken` 進行非串流即時回覆，絕不呼叫 Push API，無額外收費風險。

---

## 2. 第一步：Cloudflare D1 資料庫結構遷移

在專案目錄 `site` 下，執行以下指令將限流表與去重表套用至正式 D1 資料庫：

```bash
cd site

# 1. 建立 LINE AI 每日額度限流表 (line_ai_rate_limits)
npx wrangler d1 execute jshs-core --remote --file=db/migrations/core/0002_line_ai_rate_limits.sql

# 2. 建立 Webhook 事件去重表 (line_webhook_dedup)
npx wrangler d1 execute jshs-core --remote --file=db/migrations/core/0003_line_webhook_dedup.sql
```

> **驗證**：若需確認資料表是否已成功建立，可執行：
> ```bash
> npx wrangler d1 execute jshs-core --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'line_%';"
> ```
> 終端機應列出 `line_ai_rate_limits` 與 `line_webhook_dedup`。

---

## 3. 第二步：Cloudflare Secrets 安全配置

LINE Webhook 驗證需要 Messaging API 的專屬金鑰。請確保使用 `wrangler secret put` 將金鑰寫入 Cloudflare：

```bash
# 1. 設定 Messaging API Channel Secret（用於驗證 Webhook 簽章 x-line-signature）
# 請輸入 LINE Developers 後台「Messaging API」頻道的「Channel secret」
npx wrangler secret put LINE_MESSAGING_CHANNEL_SECRET

# 2. 設定 Messaging API Channel Access Token（用於回覆訊息、打載入動畫與圖文選單）
# 請輸入 LINE Developers 後台「Messaging API」頻道的「Channel access token (long-lived)」
npx wrangler secret put LINE_CHANNEL_ACCESS_TOKEN
```

> ⚠️ **特別注意**：
> - `LINE_MESSAGING_CHANNEL_SECRET` 是 **Messaging API** 頻道的密鑰，請勿填成 LINE Login 頻道的密鑰。兩者在 LINE Developers 後台是不同的頻道！
> - 金鑰內容絕對不要寫入任何 `.env` 或提交至 Git 倉庫。

---

## 4. 第三步：Cloudflare 專案建置與正式部署

執行標準檢查與部署指令：

```bash
cd site

# 1. 執行型別檢查與單元測試
pnpm run typecheck
pnpm run test:unit

# 2. 部署到 Cloudflare
pnpm run cloudflare:deploy
```

部署完成後，確認正式站台網址可正常存取：
- 檢查站台健康度：`curl -I https://jshs.cc/api/health`
- 檢查 Webhook 端點連線：`curl -s https://jshs.cc/api/line/webhook`（應回傳 `{"ok":true,"service":"jshs_line_webhook"}`）

---

## 5. 第四步：LINE Developers Console 頻道設定

1. 登入 [LINE Developers Console](https://developers.line.biz/)。
2. 進入你的 **Messaging API** 頻道。
3. 切換至 **Messaging API** 標籤頁（Messaging API settings）：
   - **Webhook URL**：填入 `https://jshs.cc/api/line/webhook`
   - 點擊網址右側的 **Verify**（驗證）按鈕：
     - 系統會送出測試請求（`events: []`），並由 Webhook 回傳 200。
     - 畫面上應顯示綠色成功訊息 **Success**。
   - **Use webhook**：切換為 **啟用（ON / 綠色）**。
   - **Webhook redelivery**（選填）：建議開啟，確保網路短暫異常時 LINE 會重試發送。

---

## 6. 第五步：LINE Official Account Manager 後台關閉預設干擾

為了防止 LINE 官方預設的「機器人自動回話」與我們的 AI 小幫手產生衝突（例如同時出現兩則回覆），必須關閉 LINE 內建的自動回覆功能：

1. 登入 [LINE Official Account Manager](https://manager.line.biz/)。
2. 選擇你的官方帳號。
3. 點選右上角 **設定（齒輪圖示）** ➔ 點選左側選單 **回應設定**：
   - **回應模式**：選擇 **Bot（聊天機器人）** 或 **聊天**
   - **自動回應訊息**：**停用（關閉 / OFF）**（⚠️ 務必停用，否則 LINE 會插話發送預設罐頭訊息）
   - **加入好友的歡迎訊息**：**停用（關閉 / OFF）**（⚠️ 務必停用，小幫手會在使用者加好友時自動發送專屬迎賓詞與快速選單）
   - **Webhook**：**啟用（開啟 / ON）**

---

## 7. 第六步：圖文選單（Rich Menu）自動化部署

本專案已內建完整的圖文選單腳本與專屬 2500x843 緊湊版 Apple HIG 視覺圖片（位於 `site/scripts/assets/line-richmenu-compact.png`）。

### 7.1 在本機設定暫存環境變數

```bash
export LINE_CHANNEL_ACCESS_TOKEN="<你的_Messaging_API_Channel_Access_Token>"
```

### 7.2 執行三步驟部署指令

```bash
cd site

# 步驟 A：建立圖文選單結構（會輸出 richMenuId，例如 richmenu-abcdef123456...）
pnpm run line:richmenu:create

# 步驟 B：上傳專屬 2500x843 圖片（將 <richMenuId> 替換為上一步取得的 ID）
pnpm run line:richmenu:upload <richMenuId>

# 步驟 C：將該選單設定為全體使用者的預設選單
pnpm run line:richmenu:default <richMenuId>
```

### 7.3 驗證圖文選單清單

```bash
pnpm run line:richmenu:list
```
終端機應列出該選單，尺寸為 `2500x843`，名稱為「升學小幫手主選單」。

---

## 8. 第七步：手機端 10 大完整功能驗證清單

完成上述步驟後，請使用真實手機 LINE App 加入官方帳號，依照下列清單進行驗證：

| 編號 | 測試項目 | 測試操作 | 預期結果 | 通過狀態 |
| :--- | :--- | :--- | :--- | :---: |
| 1 | **Developers 驗證** | 在 LINE Developers 點擊 Webhook URL 的 **Verify** 按鈕 | 顯示綠色 Success，無任何報錯 | [ ] |
| 2 | **加好友歡迎詞** | 使用手機掃碼加入官方帳號好友 | 立即收到小幫手專屬迎賓詞，下方附 5 個快速回覆按鈕 | [ ] |
| 3 | **選單：問小幫手** | 點擊底部圖文選單第一格「💬 問小幫手」 | 立即收到指引訊息與常見問題膠囊，不扣除每日提問額度 | [ ] |
| 4 | **選單：升學規則** | 點擊底部圖文選單第二格「📜 升學規則」 | 立即收到各就學區規則引導語與超額比序常見問題膠囊 | [ ] |
| 5 | **選單：學校資訊** | 點擊底部圖文選單第三格「🏫 學校資訊」 | 立即收到高中職查詢引導語與建中、中一中、雄中等範例膠囊 | [ ] |
| 6 | **選單：會考日程** | 點擊底部圖文選單第四格「📅 會考日程」 | 立即收到 115 年重要時程概述與日程查詢膠囊 | [ ] |
| 7 | **快速回覆膠囊** | 點擊任意一個快速回覆膠囊（如「免試超額比序排法」） | 訊息框自動發送該問題，出現載入動畫，隨後 AI 回傳整理好重點之純文字回答與來源連結 | [ ] |
| 8 | **自訂文字發問** | 手動輸入「建國中學招生特色」或「中投區志願序扣分」 | 出現載入中動畫，AI 正確結合本站升學資料庫提供條列清晰解答 | [ ] |
| 9 | **非文字訊息拒絕** | 傳送貼圖、相片、語音訊息或檔案 | 小幫手禮貌提醒「目前只能回答文字問題」，並附官網連結與快速問題膠囊 | [ ] |
| 10 | **每日額度防禦** | 模擬或達到 20 則提問上限 | 收到額度用完通知，指引使用者前往 `https://jshs.cc/ai`，且不附快速回覆膠囊 | [ ] |

---

## 9. 常見問題與排查指南（Troubleshooting）

### Q1: LINE Developers 點擊 Verify 出現 401 Unauthorized？
- **原因**：`LINE_MESSAGING_CHANNEL_SECRET` 填寫錯誤，或填成了 LINE Login 的密鑰。
- **解法**：登入 LINE Developers，切換到 **Messaging API** 頻道，複製 Basic settings 頁面下方的 **Channel secret**，重新執行 `npx wrangler secret put LINE_MESSAGING_CHANNEL_SECRET` 並重新部署。

### Q2: 點擊 Verify 出現 503 Service Unavailable？
- **原因**：Cloudflare 環境變數中尚未設定 Secret，程式啟動安全防護阻止未配置通道運作。
- **解法**：依序執行 `npx wrangler secret put LINE_MESSAGING_CHANNEL_SECRET` 與 `npx wrangler secret put LINE_CHANNEL_ACCESS_TOKEN`。

### Q3: 使用者傳訊息後，機器人完全沒有回應？
- **排查步驟**：
  1. 檢查 LINE Developers 後台的 **Use webhook** 是否已開啟（綠色 ON）。
  2. 檢查 `LINE_CHANNEL_ACCESS_TOKEN` 是否已設定且具備長期有效性。
  3. 檢查 Cloudflare Logs（在 Cloudflare Dashboard > Workers & Pages > Logs 即時查看有無例外）。

### Q4: 收到使用者訊息後，官方帳號回覆了兩則訊息（一則是 AI，另一則是「感謝您的訊息」罐頭語）？
- **原因**：LINE Official Account Manager 裡的「自動回應訊息」未關閉。
- **解法**：請前往 LINE OA Manager > 設定 > 回應設定，將「自動回應訊息」改為 **停用**。

### Q5: 圖文選單沒有出現在手機 LINE 介面上？
- **排查步驟**：
  1. 確認已執行 `pnpm run line:richmenu:default <richMenuId>`。
  2. 在手機 LINE App 中，退出與該官方帳號的聊天視窗，或在多工選單中完全滑掉 LINE App 後重開，即可強制刷新圖文選單。

### Q6: 收到多餘的重複訊息？
- **說明**：本系統已內建 D1 與記憶體雙層去重機制（`isDuplicateWebhookEvent`），能自動攔截 LINE 伺服器因為網路延遲而發出的重送事件（Redelivery），確保每個事件只執行一次 `replyToken` 回覆。
