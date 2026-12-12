"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { SchoolMedia } from "@/components/school-media";
import { SiteIcon } from "@/components/site-icons";
import { getSchoolCardName } from "@/lib/school-card-name";
import { getSchoolSearchIndex } from "@/lib/school-search-index";
import { getDistrictOptions, readStoredDistrict } from "@/lib/district-context";
import { DISTRICT_CHANGED_EVENT } from "@/lib/district-context";

const featuredCodesByDistrict: Record<string, string[]> = {
  北一區: ["353301", "353303", "330301", "194303", "353305", "353306"],
  基隆市: ["170301", "170302", "170303", "170304", "171301", "171302"],
  新北市: ["353301", "353303", "330301", "194303", "353305", "353306", "331301", "331302", "331303"],
  臺北市: ["353301", "353303", "330301", "194303", "353305", "353306", "331301", "331302"],
  桃園市: ["330301", "330303", "330305", "331301", "331303", "331304", "331305"],
  新竹縣: ["194303", "194304", "194305", "194306", "194307"],
  新竹市: ["180301", "180302", "180303", "180304", "180305"],
  苗栗縣: ["350301", "350302", "350303", "350304", "350305"],
  臺中市: ["150301", "150302", "150303", "150304", "150305", "151301", "151302"],
  彰化縣: ["370301", "370302", "370303", "370304", "370305", "370306"],
  南投縣: ["380301", "380302", "380303", "380304", "380305"],
  雲林縣: ["390301", "390302", "390303", "390304", "390305"],
  嘉義縣: ["400301", "400302", "400303", "400304"],
  嘉義市: ["410301", "410302", "410303", "410304"],
  臺南市: ["420301", "420302", "420303", "420304", "421301", "421302"],
  高雄市: ["430301", "430302", "430303", "430304", "431301", "431302", "431303"],
  屏東縣: ["440301", "440302", "440303", "440304", "440305"],
  宜蘭縣: ["450301", "450302", "450303", "450304"],
  花蓮縣: ["460301", "460302", "460303", "460304"],
  臺東縣: ["470301", "470302", "470303"],
  澎湖縣: ["480301", "480302"],
  金門縣: ["490301", "490302"],
  連江縣: ["500301"],
};

const districtDisplayNames: Record<string, string> = {
  北一區: "基北區",
  基隆市: "基隆市",
  新北市: "新北市",
  臺北市: "臺北市",
  桃園市: "桃園市",
  新竹縣: "新竹縣",
  新竹市: "新竹市",
  苗栗縣: "苗栗縣",
  臺中市: "臺中市",
  彰化縣: "彰化縣",
  南投縣: "南投縣",
  雲林縣: "雲林縣",
  嘉義縣: "嘉義縣",
  嘉義市: "嘉義市",
  臺南市: "臺南市",
  高雄市: "高雄市",
  屏東縣: "屏東縣",
  宜蘭縣: "宜蘭縣",
  花蓮縣: "花蓮縣",
  臺東縣: "臺東縣",
  澎湖縣: "澎湖縣",
  金門縣: "金門縣",
  連江縣: "連江縣",
};

const defaultDistrict = "基北區";

export function HomePopularSchoolsByDistrict() {
  const [selectedDistrict, setSelectedDistrict] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return readStoredDistrict() || defaultDistrict;
    }
    return defaultDistrict;
  });

  useEffect(() => {
    function handleDistrictChange() {
      const newDistrict = readStoredDistrict();
      if (newDistrict) setSelectedDistrict(newDistrict);
    }
    window.addEventListener("storage", handleDistrictChange);
    window.addEventListener(DISTRICT_CHANGED_EVENT, handleDistrictChange);
    return () => {
      window.removeEventListener("storage", handleDistrictChange);
      window.removeEventListener(DISTRICT_CHANGED_EVENT, handleDistrictChange);
    };
  }, []);

  const schools = useMemo(() => getSchoolSearchIndex(), []);
  const districtOptions = useMemo(() => getDistrictOptions(), []);

  const codes = featuredCodesByDistrict[selectedDistrict] || featuredCodesByDistrict[defaultDistrict];
  const featured = codes
    .map((code) => schools.find((school) => school.code === code))
    .filter(Boolean)
    .slice(0, 6);

  return (
    <section className="jshs-home-popular-district" aria-labelledby="popular-schools-title">
      <div className="jshs-v2-container">
        <div className="jshs-home-section-heading">
          <div>
            <p className="jshs-home-section-label"><span aria-hidden="true" />探索學校</p>
            <h2 id="popular-schools-title">認識更多學校</h2>
            <p>查看高中、高職與五專的官方資料，找到適合你的選擇。</p>
          </div>
          <div className="jshs-popular-district-selector">
            <label htmlFor="district-select" className="sr-only">選擇就學區</label>
            <select
              id="district-select"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="jshs-district-select"
              aria-label="切換就學區以查看該區熱門學校"
            >
              {districtOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>{districtDisplayNames[opt.code] || opt.label}</option>
              ))}
            </select>
            <SiteIcon name="chevron-down" size={16} className="jshs-district-select-arrow" aria-hidden="true" />
          </div>
        </div>

        <div className="jshs-home-school-grid">
          {featured.map((school) =>
            school ? (
              <Link
                href={`/schools/${school.code}`}
                aria-label={`${school.name}，${school.city}`}
                className="jshs-home-school-card"
                key={school.code}
              >
                <div className="jshs-card-media-wrap">
                  <SchoolMedia
                    code={school.code}
                    name={school.name}
                    address={`${school.city}${school.area}`}
                  />
                </div>
                <span className="jshs-card-meta">
                  <strong>{getSchoolCardName(school.name)}</strong>
                  <small>
                    <SiteIcon name="school" size={14} />
                    {school.city}
                  </small>
                </span>
                <SiteIcon name="chevron-right" size={17} className="jshs-card-arrow" />
              </Link>
            ) : null
          )}
        </div>

        <div className="jshs-popular-view-all">
          <Link href={`/schools?district=${encodeURIComponent(selectedDistrict)}`} className="jshs-popular-view-all-link">
            查看 {districtDisplayNames[selectedDistrict] || selectedDistrict} 所有學校 <SiteIcon name="chevron-right" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}