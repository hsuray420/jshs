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
  tp: ["353301", "353303", "330301", "194303", "353305", "353306"],
  ct: ["150301", "150302", "150303", "150304", "150305", "151301", "151302"],
  "hsinchu-miaoli": ["180301", "180302", "180303", "180304", "180305", "194303", "194304", "194305", "194306", "194307", "350301", "350302", "350303", "350304", "350305"],
  "taoyuan-lienchiang": ["330301", "330303", "330305", "331301", "331303", "331304", "331305"],
  changhua: ["370301", "370302", "370303", "370304", "370305", "370306"],
  yunlin: ["390301", "390302", "390303", "390304", "390305"],
  chiayi: ["400301", "400302", "400303", "400304", "410301", "410302", "410303", "410304"],
  tainan: ["420301", "420302", "420303", "420304", "421301", "421302"],
  kaohsiung: ["430301", "430302", "430303", "430304", "431301", "431302", "431303"],
  pingtung: ["440301", "440302", "440303", "440304", "440305"],
  ilan: ["450301", "450302", "450303", "450304"],
  hualien: ["460301", "460302", "460303", "460304"],
  taitung: ["470301", "470302", "470303"],
  penghu: ["480301", "480302"],
  kinmen: ["490301", "490302"],
};

const districtDisplayNames: Record<string, string> = {
  tp: "基北區",
  ct: "中投區",
  "hsinchu-miaoli": "竹苗區",
  "taoyuan-lienchiang": "桃連區",
  changhua: "彰化區",
  yunlin: "雲林區",
  chiayi: "嘉義區",
  tainan: "臺南區",
  kaohsiung: "高雄區",
  pingtung: "屏東區",
  ilan: "宜蘭區",
  hualien: "花蓮區",
  taitung: "臺東區",
  penghu: "澎湖區",
  kinmen: "金門區",
};

const defaultDistrict = "tp";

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