"""
一次建立「兩頁分頁式」LINE 圖文選單（升學工具 / 提醒與聯絡）
用法：
  1. pip install requests
  2. 把兩張 PNG 和這支檔案放在同一個資料夾
  3. 填好下面的 TOKEN 與各按鈕連結
  4. python setup_richmenu.py
"""
import requests, json, os

TOKEN = os.environ.get("LINE_CHANNEL_ACCESS_TOKEN", "")   # 用環境變數傳入，不要寫死在檔案裡
assert TOKEN, "請先設定環境變數 LINE_CHANNEL_ACCESS_TOKEN"

# ===== 各按鈕連結：改成你網站實際的網址 =====
URL_HOME      = "https://jshs.cc"
URL_INFO      = "https://jshs.cc/knowledge/admission-basics"   # 重要升學資訊
URL_SCORE     = "https://jshs.cc/tools"                        # 成績試算
URL_SCHOOL    = "https://jshs.cc/schools"                      # 找學校
URL_RANK      = "https://jshs.cc/planner/custom"               # 志願排序（落點分析）
URL_CALENDAR  = "https://jshs.cc/schedule"                     # 重要日程提醒
URL_CONTACT   = "https://jshs.cc/support"                      # 聯絡我們／小額捐款
URL_REPORT    = "https://jshs.cc/trust/report"                 # 錯誤資料回報
URL_AI        = "https://jshs.cc/ai"                           # 問問小幫手

ALIAS_1, ALIAS_2 = "tab-tools", "tab-contact"
H = {"Authorization": f"Bearer {TOKEN}"}
W, HT, TAB = 2500, 1686, 220

def uri(u):  return {"type": "uri", "uri": u}
def msg(t):  return {"type": "message", "text": t}
def switch(alias): return {"type": "richmenuswitch", "richMenuAliasId": alias, "data": f"to-{alias}"}
def area(x, y, w, h, action): return {"bounds": {"x": x, "y": y, "width": w, "height": h}, "action": action}

row2 = TAB + (HT - TAB) // 2          # 第二列起點 y = 953
ch = (HT - TAB) // 2                   # 每列高度 733
tabs = [area(0, 0, 1250, TAB, switch(ALIAS_1)), area(1250, 0, 1250, TAB, switch(ALIAS_2))]

menu1 = {"size": {"width": W, "height": HT}, "selected": True, "name": "tab-tools", "chatBarText": "選單",
  "areas": tabs + [
    area(0,    TAB, 833, ch, uri(URL_HOME)),
    area(833,  TAB, 834, ch, msg("問問小幫手")),
    area(1667, TAB, 833, ch, uri(URL_INFO)),
    area(0,    row2, 833, ch, uri(URL_SCORE)),
    area(833,  row2, 834, ch, uri(URL_SCHOOL)),
    area(1667, row2, 833, ch, uri(URL_RANK)),
  ]}

menu2 = {"size": {"width": W, "height": HT}, "selected": True, "name": "tab-contact", "chatBarText": "選單",
  "areas": tabs + [
    area(0,    TAB, 2500, ch, uri(URL_CALENDAR)),
    area(0,    row2, 1250, ch, uri(URL_CONTACT)),
    area(1250, row2, 1250, ch, uri(URL_REPORT)),
  ]}

def create(menu, png):
    r = requests.post("https://api.line.me/v2/bot/richmenu", headers={**H, "Content-Type": "application/json"},
                      data=json.dumps(menu).encode("utf-8")); r.raise_for_status()
    rid = r.json()["richMenuId"]
    with open(png, "rb") as f:
        r = requests.post(f"https://api-data.line.me/v2/bot/richmenu/{rid}/content",
                          headers={**H, "Content-Type": "image/png"}, data=f.read()); r.raise_for_status()
    return rid

id1 = create(menu1, "richmenu_1_tools.png")
id2 = create(menu2, "richmenu_2_contact.png")

# 設為預設（所有使用者先看到第 1 頁）
requests.post(f"https://api.line.me/v2/bot/user/all/richmenu/{id1}", headers=H).raise_for_status()

# 重跑時先刪掉舊別名（不存在會回 404，忽略即可）
for alias in (ALIAS_1, ALIAS_2):
    requests.delete(f"https://api.line.me/v2/bot/richmenu/alias/{alias}", headers=H)

# 建立別名，切換按鈕才找得到對方
for alias, rid in ((ALIAS_1, id1), (ALIAS_2, id2)):
    r = requests.post("https://api.line.me/v2/bot/richmenu/alias", headers={**H, "Content-Type": "application/json"},
                      data=json.dumps({"richMenuAliasId": alias, "richMenuId": rid}))
    r.raise_for_status()

print("完成！menu1 =", id1, " menu2 =", id2)
