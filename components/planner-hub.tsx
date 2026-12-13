"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type MemberScoreSnapshot = { total_score?: number };

export function PlannerHub({ isMember }: { isMember: boolean }) {
  const [score, setScore] = useState<number | null>(null);
  useEffect(() => {
    if (isMember) {
      fetch("/api/admission/scores", { headers: { accept: "application/json" } })
        .then((response) => response.ok ? response.json() as Promise<{ snapshots?: MemberScoreSnapshot[] }> : { snapshots: [] })
        .then((payload) => {
          const latest = payload.snapshots?.[0];
          setScore(typeof latest?.total_score === "number" ? latest.total_score : null);
        })
        .catch(() => setScore(null));
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        const latest = JSON.parse(window.localStorage.getItem("jshs_score_latest") || "null") as { result?: { totalScore?: number } } | null;
        setScore(typeof latest?.result?.totalScore === "number" ? latest.result.totalScore : null);
      } catch { setScore(null); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isMember]);
  const hasScore = score !== null;
  return <>
    <section className="jshs-planner-hub-hero" aria-labelledby="planner-hub-title">
      <div className="jshs-container">
        <p className="jshs-eyebrow" id="planner-hub-title">我的志願</p>
        <h1>先知道自己的分數，再開始排志願。</h1>
        <p className="jshs-muted-copy">流程保留兩種：依偏好探索校科，或自己排序學校並進行健檢。</p>
      </div>
    </section>

    <section className={`jshs-planner-action-card ${hasScore ? "has-score" : "no-score"}`}>
      <div>
        <p className="step-label">必要的第一步</p>
        <h2 className="step-title">{hasScore ? `已完成試算：${score} 分` : "還沒試算成績"}</h2>
        <p className="step-desc">{hasScore ? "你現在可以探索校科或自己排序志願。" : "填志願前先完成一次積分試算，讓規則與志願序健檢有一致的資料情境。"}</p>
      </div>
      <Link href="/tools" className="jshs-button-primary">{hasScore ? "重新試算成績" : "先去試算成績 →"}</Link>
    </section>

    <section className="jshs-planner-mode-grid" aria-label="志願模式選擇">
      <article className={`jshs-planner-mode-card ${!hasScore ? "is-disabled" : ""}`}>
        <span className="mode-number">01</span>
        <h2>志願探索</h2>
        <p>依就學區、學校類型、群科興趣、通勤與公私立偏好篩選候選校科；每筆都會說明出現原因。</p>
        <Link
          href={hasScore ? "/planner/recommend" : "/tools?return=/planner/recommend"}
          className={`mode-action ${hasScore ? "primary" : "secondary"} ${!hasScore ? "is-disabled" : ""}`}
          aria-disabled={!hasScore}
        >
          {hasScore ? "開始探索" : "先完成成績試算"}
          <span aria-hidden="true"> →</span>
        </Link>
      </article>
      <article className="jshs-planner-mode-card">
        <span className="mode-number">02</span>
        <h2>自己排</h2>
        <p>可以先收藏校科、調整志願順序；完成試算後再開啟分數與規則健檢。</p>
        <Link href="/planner/custom" className="mode-action primary">
          開始自己排
          <span aria-hidden="true"> →</span>
        </Link>
      </article>
    </section>
  </>;
}
