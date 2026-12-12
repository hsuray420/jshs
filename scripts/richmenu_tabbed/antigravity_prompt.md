# 給 Antigravity 的提示詞（整段複製貼上）

我有一個 LINE 官方帳號，要設定「兩頁分頁式」圖文選單（點最上方分頁切換）。專案資料夾內已有三個檔案：

- richmenu_1_tools.png（第 1 頁「升學工具」，2500×1686）
- richmenu_2_contact.png（第 2 頁「提醒與聯絡」，2500×1686）
- setup_richmenu.py（用 LINE Messaging API 建立選單、上傳圖片、設定別名與預設選單）

請你：

1. 先讀 setup_richmenu.py，確認程式邏輯與按鈕座標沒問題。不要修改兩張 PNG，也不要改動各按鈕的連結與座標，除非你發現明確的錯誤，發現時先告訴我。
2. 確認 Python 與 requests 套件已安裝，沒有就幫我安裝。
3. Channel access token 一律用環境變數 LINE_CHANNEL_ACCESS_TOKEN 傳入。向我索取 token，但不要把它寫進任何檔案、不要印在終端機輸出、不要放進 git。
4. 執行 python setup_richmenu.py。成功會印出兩個 richMenuId。
5. 若出現錯誤（例如 401、400、圖片過大），把完整錯誤訊息與你判斷的原因告訴我，再提出修正方案，不要自己亂猜重試很多次。
6. 完成後，用 LINE Messaging API 查詢並回報：
   - 預設圖文選單是否為第 1 頁（GET https://api.line.me/v2/bot/user/all/richmenu）
   - 別名 tab-tools、tab-contact 是否都已建立（GET https://api.line.me/v2/bot/richmenu/alias/list）
7. 最後用繁體中文簡短回報結果，並提醒我用手機實際測試：兩個分頁能否來回切換、九個按鈕的連結是否都開對。

預期的按鈕連結：
- 進入網站 https://jshs.cc
- 問問小幫手 https://jshs.cc/ai
- 重要升學資訊 https://jshs.cc/knowledge/admission-basics
- 成績試算 https://jshs.cc/tools
- 找學校 https://jshs.cc/schools
- 志願排序 https://jshs.cc/planner/custom
- 重要日程提醒 https://jshs.cc/schedule
- 聯絡・小額捐款 https://jshs.cc/support
- 錯誤資料回報 https://jshs.cc/trust/report
