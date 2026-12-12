import Link from "next/link";
import { notFound } from "next/navigation";
import { SchoolDetailClient } from "@/components/school-detail-client";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDynamicRegionById } from "@/lib/region-registry";
import { getSchoolSearchEntryByCode, getAllSchoolsSearchIndex } from "@/lib/school-search-index";
import { getEffectiveRegionStatuses } from "@/db/admin-store";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return getAllSchoolsSearchIndex().map((s) => ({ district: s.code }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ district: string }>;
}) {
  const value = (await params).district;
  const overrides = await getEffectiveRegionStatuses();
  const region = getDynamicRegionById(value, overrides);
  if (region && region.schoolDataStatus !== "available") {
    return { title: `${region.name}學校資料尚未開放｜全國國中升學資訊網` };
  }
  const s = getSchoolSearchEntryByCode(value);
  return s
    ? {
        title: `${s.name}｜招生科別、交通、住宿與課程｜全國國中升學資訊網`,
        description: `${s.name}位於${s.city}${s.area}，${s.ownership}${s.schoolType}、${s.gender}。查看115學年度招生科別、課程方向、交通與住宿公開資訊及資料來源。`,
        alternates: { canonical: `/schools/${s.code}` },
      }
    : {};
}

export default async function SchoolCodePage({
  params,
}: {
  params: Promise<{ district: string }>;
}) {
  const value = (await params).district;
  const overrides = await getEffectiveRegionStatuses();
  const region = getDynamicRegionById(value, overrides);

  if (region && region.schoolDataStatus !== "available") {
    return (
      <main className="min-h-screen jshs-page-shell">
        <SiteHeader activeHref="/schools" />
        <section className="mx-auto w-[min(880px,calc(100%-32px))] py-16">
          <p className="jshs-eyebrow">找學校 · 資料驗證中</p>
          <h1 className="mt-3 text-4xl font-black">{region.name}資料驗證中</h1>
          <p className="mt-4 text-base leading-8 jshs-muted-copy">
            本區學校資料仍在驗證，學校查詢與成績試算尚未開放。完成驗證後將開放正式資料。
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="jshs-button-primary px-4 py-3" href="/schools">
              查看已開放學校資料
            </Link>
            <Link className="jshs-button-secondary px-4 py-3" href="/districts">
              查看各區驗證狀態
            </Link>
          </div>
        </section>
        <SiteFooter />
      </main>
    );
  }

  const s = getSchoolSearchEntryByCode(value);
  if (!s) notFound();
  return (
    <main className="jshs-page-shell jshs-feature-school">
      <SiteHeader activeHref="/schools" />
      <div className="sv-root">
        <SchoolDetailClient code={s.code} />
      </div>
      <SiteFooter />
    </main>
  );
}
