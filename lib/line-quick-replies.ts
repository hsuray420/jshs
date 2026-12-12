export type LineQuickReplyItem = {
  type: "action";
  action: {
    type: "message";
    label: string;
    text: string;
  };
};

export type LineQuickReply = {
  items: LineQuickReplyItem[];
};

export type QuickReplyCategory =
  | "general"
  | "admission_rules"
  | "school_info"
  | "schedule"
  | "score_calc"
  | "human_service";

/**
 * Common junior high school admission questions in Taiwan.
 * Label constraints: max 20 characters.
 * Text constraints: max 300 characters.
 */
export const QUICK_REPLY_QUESTIONS: Record<
  QuickReplyCategory,
  readonly { label: string; text: string }[]
> = {
  general: [
    {
      label: "免試超額比序排法",
      text: "免試入學超額比序怎麼排？",
    },
    {
      label: "各就學區志願序",
      text: "各就學區志願序積分有什麼差別？",
    },
    {
      label: "115 會考重要日程",
      text: "115 年國中會考重要日程是什麼時候？",
    },
    {
      label: "明星高中特色查詢",
      text: "請介紹基北區建國中學的特色與科別",
    },
    {
      label: "我要試算會考積分",
      text: "算積分",
    },
  ],

  admission_rules: [
    {
      label: "超額比序怎麼比？",
      text: "免試入學超額比序是怎麼排順序的？",
    },
    {
      label: "志願序扣分規則",
      text: "各區免試入學志願序積分如何計算與扣分？",
    },
    {
      label: "多元學習表現項目",
      text: "多元學習表現包含哪些項目？如何拿滿分？",
    },
    {
      label: "會考三等四標示",
      text: "國中會考的三等級四標示和積點是怎麼換算的？",
    },
    {
      label: "特色招生考試管道",
      text: "什麼是特色招生？和一般免試入學有何不同？",
    },
  ],

  school_info: [
    {
      label: "基北區建國中學",
      text: "請介紹基北區建國中學的招生與特色",
    },
    {
      label: "中投區臺中一中",
      text: "請介紹中投區臺中一中的特色與科別",
    },
    {
      label: "高雄區高雄中學",
      text: "請介紹高雄區高雄中學的特色與升學表現",
    },
    {
      label: "高中與高職的差別",
      text: "普通高中和技術型高中（高職）有什麼不同？如何選擇？",
    },
    {
      label: "綜合高中是什麼？",
      text: "綜合高中的學制與課程特色是什麼？",
    },
  ],

  schedule: [
    {
      label: "115 會考考試日期",
      text: "115 年國中教育會考是哪兩天舉行？",
    },
    {
      label: "會考成績公布日",
      text: "115 年國中會考成績哪一天公布與寄發成績單？",
    },
    {
      label: "志願選填時間區間",
      text: "各就學區免試入學志願選填通常在什麼時間？",
    },
    {
      label: "放榜與報到流程",
      text: "免試入學放榜後什麼時候要到學校報到？",
    },
  ],

  score_calc: [
    {
      label: "中投區積分試算",
      text: "中投區積分試算怎麼算？",
    },
    {
      label: "基北區 108 方案",
      text: "基北區會考 108 方案積分怎麼算？",
    },
    {
      label: "高雄區多元比序",
      text: "高雄區免試入學超額比序積分怎麼算？",
    },
    {
      label: "彰化區會考積分",
      text: "彰化區免試入學超額比序積分怎麼算？",
    },
  ],

  human_service: [
    {
      label: "🤖 切換回 AI 發問",
      text: "問問小幫手",
    },
    {
      label: "免試超額比序排法",
      text: "免試入學超額比序怎麼排？",
    },
    {
      label: "各就學區志願序",
      text: "各就學區志願序積分有什麼差別？",
    },
    {
      label: "115 會考重要日程",
      text: "115 年國中會考重要日程是什麼時候？",
    },
  ],
};

/**
 * Build a valid LINE QuickReply object for a given category.
 * Enforces LINE limits: label <= 20 chars, text <= 300 chars, items <= 13.
 */
export function buildQuickReply(
  category: QuickReplyCategory = "general"
): LineQuickReply {
  const list = QUICK_REPLY_QUESTIONS[category] || QUICK_REPLY_QUESTIONS.general;
  const items: LineQuickReplyItem[] = list.slice(0, 12).map((item) => ({
    type: "action",
    action: {
      type: "message",
      label: item.label.slice(0, 20),
      text: item.text.slice(0, 300),
    },
  }));

  // Prepend human support button for non-human categories so it's immediately visible at the front
  if (category !== "human_service") {
    items.unshift({
      type: "action",
      action: {
        type: "message",
        label: "👤 聯繫真人客服",
        text: "聯繫真人客服",
      },
    });
  }

  return { items };
}
