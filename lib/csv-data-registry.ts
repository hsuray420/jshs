/**
 * 4 大功能獨立分割槽 (Segmented Slots) 資料登錄中心
 * 
 * 全站依功能強制切分為 4 個獨立分割槽，絕不將資料雜揉或自製肥大總表：
 * 
 * 1. 【找學校】15 就學區獨立 CSV 槽 (15 District Slots)：
 *    直接讀取 content/schools/regions/ 下 15 區獨立 CSV，一區一檔，改哪一區就只動該區。
 * 2. 【學校地圖】經緯度座標 CSV 槽：
 *    data/school_coordinates.csv（TGOS 與地政核對經緯度 538 筆）
 * 3. 【歷年錄取成績】分數落點 CSV 槽：
 *    data/admission_scores.csv（44 筆歷年會考錄取標準）
 * 4. 【學長姐分享】經驗分享 CSV 與稽核槽：
 *    data/senior_shares.csv（經管理員後台核准之真實經驗分享）
 */

export const GITHUB_REPO_BASE = "https://github.com/hsuray420/jshs";
export const GITHUB_BRANCH = "main";

export const getGitHubEditUrl = (path: string) =>
  `${GITHUB_REPO_BASE}/edit/${GITHUB_BRANCH}/${path.replace(/^\//, "")}`;

export const getGitHubRawUrl = (path: string) =>
  `${GITHUB_REPO_BASE}/blob/${GITHUB_BRANCH}/${path.replace(/^\//, "")}`;

export type RegionalSchoolSlot = Readonly<{
  id: string;
  name: string;
  fileName: string;
  csvPath: string;
  rowCount: number;
  schoolYear: number;
  status: "available" | "verifying";
  githubEditUrl: string;
  githubRawUrl: string;
}>;

export const REGIONAL_SCHOOL_SLOTS: readonly RegionalSchoolSlot[] = [
  {
    id: "tp",
    name: "基北區",
    fileName: "JSHS_基北區_135校_完成版_無排序分數_2026-09-07.csv",
    csvPath: "content/schools/regions/基北區_tp/JSHS_基北區_135校_完成版_無排序分數_2026-09-07.csv",
    rowCount: 135,
    schoolYear: 115,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/基北區_tp/JSHS_基北區_135校_完成版_無排序分數_2026-09-07.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/基北區_tp/JSHS_基北區_135校_完成版_無排序分數_2026-09-07.csv"),
  },
  {
    id: "taoyuan-lienchiang",
    name: "桃連區",
    fileName: "JSHS_桃連區_50校_最終完成版_2026-09-08.csv",
    csvPath: "content/schools/regions/桃連區_taoyuan-lienchiang/JSHS_桃連區_50校_最終完成版_2026-09-08.csv",
    rowCount: 50,
    schoolYear: 115,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/桃連區_taoyuan-lienchiang/JSHS_桃連區_50校_最終完成版_2026-09-08.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/桃連區_taoyuan-lienchiang/JSHS_桃連區_50校_最終完成版_2026-09-08.csv"),
  },
  {
    id: "hsinchu-miaoli",
    name: "竹苗區",
    fileName: "JSHS_竹苗區_39校_最終完成版_2026-09-08.csv",
    csvPath: "content/schools/regions/竹苗區_hsinchu-miaoli/JSHS_竹苗區_39校_最終完成版_2026-09-08.csv",
    rowCount: 39,
    schoolYear: 115,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/竹苗區_hsinchu-miaoli/JSHS_竹苗區_39校_最終完成版_2026-09-08.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/竹苗區_hsinchu-miaoli/JSHS_竹苗區_39校_最終完成版_2026-09-08.csv"),
  },
  {
    id: "ct",
    name: "中投區",
    fileName: "JSHS_中投區_96校_最終版_2026-09-07.csv",
    csvPath: "content/schools/regions/中投區_ct/JSHS_中投區_96校_最終版_2026-09-07.csv",
    rowCount: 96,
    schoolYear: 115,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/中投區_ct/JSHS_中投區_96校_最終版_2026-09-07.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/中投區_ct/JSHS_中投區_96校_最終版_2026-09-07.csv"),
  },
  {
    id: "kaohsiung",
    name: "高雄區",
    fileName: "JSHS_高雄區_53校_最終完成版_2026-09-07.csv",
    csvPath: "content/schools/regions/高雄區_kaohsiung/JSHS_高雄區_53校_最終完成版_2026-09-07.csv",
    rowCount: 53,
    schoolYear: 115,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/高雄區_kaohsiung/JSHS_高雄區_53校_最終完成版_2026-09-07.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/高雄區_kaohsiung/JSHS_高雄區_53校_最終完成版_2026-09-07.csv"),
  },
  {
    id: "changhua",
    name: "彰化區",
    fileName: "JSHS_彰化區_49校_最終完成版_2026-09-08.csv",
    csvPath: "content/schools/regions/彰化區_changhua/JSHS_彰化區_49校_最終完成版_2026-09-08.csv",
    rowCount: 49,
    schoolYear: 115,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/彰化區_changhua/JSHS_彰化區_49校_最終完成版_2026-09-08.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/彰化區_changhua/JSHS_彰化區_49校_最終完成版_2026-09-08.csv"),
  },
  {
    id: "yunlin",
    name: "雲林區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/雲林區_yunlin/schools.csv",
    rowCount: 22,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/雲林區_yunlin/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/雲林區_yunlin/schools.csv"),
  },
  {
    id: "chiayi",
    name: "嘉義區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/嘉義區_chiayi/schools.csv",
    rowCount: 21,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/嘉義區_chiayi/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/嘉義區_chiayi/schools.csv"),
  },
  {
    id: "tainan",
    name: "臺南區",
    fileName: "JSHS_臺南區_73校_最終完成版_2026-09-08.csv",
    csvPath: "content/schools/regions/臺南區_tainan/JSHS_臺南區_73校_最終完成版_2026-09-08.csv",
    rowCount: 73,
    schoolYear: 115,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺南區_tainan/JSHS_臺南區_73校_最終完成版_2026-09-08.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺南區_tainan/JSHS_臺南區_73校_最終完成版_2026-09-08.csv"),
  },
  {
    id: "pingtung",
    name: "屏東區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/屏東區_pingtung/schools.csv",
    rowCount: 23,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/屏東區_pingtung/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/屏東區_pingtung/schools.csv"),
  },
  {
    id: "ilan",
    name: "宜蘭區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/宜蘭區_ilan/schools.csv",
    rowCount: 12,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/宜蘭區_ilan/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/宜蘭區_ilan/schools.csv"),
  },
  {
    id: "hualien",
    name: "花蓮區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/花蓮區_hualien/schools.csv",
    rowCount: 16,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/花蓮區_hualien/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/花蓮區_hualien/schools.csv"),
  },
  {
    id: "taitung",
    name: "臺東區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/臺東區_taitung/schools.csv",
    rowCount: 11,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺東區_taitung/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺東區_taitung/schools.csv"),
  },
  {
    id: "penghu",
    name: "澎湖區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/澎湖區_penghu/schools.csv",
    rowCount: 2,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/澎湖區_penghu/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/澎湖區_penghu/schools.csv"),
  },
  {
    id: "kinmen",
    name: "金門區",
    fileName: "schools.csv",
    csvPath: "content/schools/regions/金門區_kinmen/schools.csv",
    rowCount: 2,
    schoolYear: 115,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/金門區_kinmen/schools.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/金門區_kinmen/schools.csv"),
  },
];

export const SCHOOL_PHOTOS_SLOT = {
  id: "school_photos",
  name: "學校實景照片與 CC 授權資料庫 (15 區獨立分槽)",
  featureName: "校園相片與 CC 授權",
  featureHref: "/schools",
  fileName: "school-photos.csv",
  filePath: "content/schools/regions/*/school-photos.csv",
  rowCount: 9,
  columnsCount: 14,
  lastUpdated: "2026-10-30",
  description: "全臺 15 就學區獨立分割槽與 ImageKit CDN 管理；在 GitHub 修改個別分區或由後台即刻同步。",
  githubEditUrl: getGitHubEditUrl("data/school_photos.csv"),
  githubRawUrl: getGitHubRawUrl("data/school_photos.csv"),
} as const;

export type RegionalPhotoSlot = Readonly<{
  id: string;
  name: string;
  fileName: string;
  csvPath: string;
  rowCount: number;
  status: "available" | "verifying";
  githubEditUrl: string;
  githubRawUrl: string;
}>;

export const REGIONAL_PHOTO_SLOTS: readonly RegionalPhotoSlot[] = [
  {
    id: "tp",
    name: "基北區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/基北區_tp/school-photos.csv",
    rowCount: 4,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/基北區_tp/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/基北區_tp/school-photos.csv"),
  },
  {
    id: "taoyuan-lienchiang",
    name: "桃連區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/桃連區_taoyuan-lienchiang/school-photos.csv",
    rowCount: 1,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/桃連區_taoyuan-lienchiang/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/桃連區_taoyuan-lienchiang/school-photos.csv"),
  },
  {
    id: "hsinchu-miaoli",
    name: "竹苗區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/竹苗區_hsinchu-miaoli/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/竹苗區_hsinchu-miaoli/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/竹苗區_hsinchu-miaoli/school-photos.csv"),
  },
  {
    id: "ct",
    name: "中投區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/中投區_ct/school-photos.csv",
    rowCount: 2,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/中投區_ct/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/中投區_ct/school-photos.csv"),
  },
  {
    id: "kaohsiung",
    name: "高雄區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/高雄區_kaohsiung/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/高雄區_kaohsiung/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/高雄區_kaohsiung/school-photos.csv"),
  },
  {
    id: "changhua",
    name: "彰化區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/彰化區_changhua/school-photos.csv",
    rowCount: 1,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/彰化區_changhua/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/彰化區_changhua/school-photos.csv"),
  },
  {
    id: "yunlin",
    name: "雲林區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/雲林區_yunlin/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/雲林區_yunlin/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/雲林區_yunlin/school-photos.csv"),
  },
  {
    id: "chiayi",
    name: "嘉義區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/嘉義區_chiayi/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/嘉義區_chiayi/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/嘉義區_chiayi/school-photos.csv"),
  },
  {
    id: "tainan",
    name: "臺南區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/臺南區_tainan/school-photos.csv",
    rowCount: 1,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺南區_tainan/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺南區_tainan/school-photos.csv"),
  },
  {
    id: "pingtung",
    name: "屏東區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/屏東區_pingtung/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/屏東區_pingtung/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/屏東區_pingtung/school-photos.csv"),
  },
  {
    id: "ilan",
    name: "宜蘭區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/宜蘭區_ilan/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/宜蘭區_ilan/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/宜蘭區_ilan/school-photos.csv"),
  },
  {
    id: "hualien",
    name: "花蓮區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/花蓮區_hualien/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/花蓮區_hualien/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/花蓮區_hualien/school-photos.csv"),
  },
  {
    id: "taitung",
    name: "臺東區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/臺東區_taitung/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺東區_taitung/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺東區_taitung/school-photos.csv"),
  },
  {
    id: "penghu",
    name: "澎湖區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/澎湖區_penghu/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/澎湖區_penghu/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/澎湖區_penghu/school-photos.csv"),
  },
  {
    id: "kinmen",
    name: "金門區",
    fileName: "school-photos.csv",
    csvPath: "content/schools/regions/金門區_kinmen/school-photos.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/金門區_kinmen/school-photos.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/金門區_kinmen/school-photos.csv"),
  },
];

export const MAP_COORDINATES_SLOT = {
  id: "coordinates",
  name: "學校經緯度座標主檔 (15 區獨立分槽)",
  featureName: "學校地圖",
  featureHref: "/schools/map",
  fileName: "school-coordinates.csv",
  filePath: "content/schools/regions/*/school-coordinates.csv",
  rowCount: 538,
  columnsCount: 12,
  lastUpdated: "2026-10-30",
  description: "TGOS 官方與地政核對經緯度座標檔，全臺 15 就學區各自獨立一檔 school-coordinates.csv，絕無人工捏造或漂移假點。",
  githubEditUrl: getGitHubEditUrl("data/school_coordinates.csv"),
  githubRawUrl: getGitHubRawUrl("data/school_coordinates.csv"),
} as const;

export type RegionalCoordinateSlot = Readonly<{
  id: string;
  name: string;
  fileName: string;
  csvPath: string;
  rowCount: number;
  status: "available" | "verifying";
  githubEditUrl: string;
  githubRawUrl: string;
}>;

export const REGIONAL_COORDINATE_SLOTS: readonly RegionalCoordinateSlot[] = [
  {
    id: "tp",
    name: "基北區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/基北區_tp/school-coordinates.csv",
    rowCount: 119,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/基北區_tp/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/基北區_tp/school-coordinates.csv"),
  },
  {
    id: "taoyuan-lienchiang",
    name: "桃連區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/桃連區_taoyuan-lienchiang/school-coordinates.csv",
    rowCount: 46,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/桃連區_taoyuan-lienchiang/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/桃連區_taoyuan-lienchiang/school-coordinates.csv"),
  },
  {
    id: "hsinchu-miaoli",
    name: "竹苗區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/竹苗區_hsinchu-miaoli/school-coordinates.csv",
    rowCount: 32,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/竹苗區_hsinchu-miaoli/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/竹苗區_hsinchu-miaoli/school-coordinates.csv"),
  },
  {
    id: "ct",
    name: "中投區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/中投區_ct/school-coordinates.csv",
    rowCount: 78,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/中投區_ct/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/中投區_ct/school-coordinates.csv"),
  },
  {
    id: "kaohsiung",
    name: "高雄區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/高雄區_kaohsiung/school-coordinates.csv",
    rowCount: 45,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/高雄區_kaohsiung/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/高雄區_kaohsiung/school-coordinates.csv"),
  },
  {
    id: "changhua",
    name: "彰化區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/彰化區_changhua/school-coordinates.csv",
    rowCount: 46,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/彰化區_changhua/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/彰化區_changhua/school-coordinates.csv"),
  },
  {
    id: "yunlin",
    name: "雲林區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/雲林區_yunlin/school-coordinates.csv",
    rowCount: 21,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/雲林區_yunlin/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/雲林區_yunlin/school-coordinates.csv"),
  },
  {
    id: "chiayi",
    name: "嘉義區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/嘉義區_chiayi/school-coordinates.csv",
    rowCount: 12,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/嘉義區_chiayi/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/嘉義區_chiayi/school-coordinates.csv"),
  },
  {
    id: "tainan",
    name: "臺南區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/臺南區_tainan/school-coordinates.csv",
    rowCount: 73,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺南區_tainan/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺南區_tainan/school-coordinates.csv"),
  },
  {
    id: "pingtung",
    name: "屏東區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/屏東區_pingtung/school-coordinates.csv",
    rowCount: 23,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/屏東區_pingtung/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/屏東區_pingtung/school-coordinates.csv"),
  },
  {
    id: "ilan",
    name: "宜蘭區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/宜蘭區_ilan/school-coordinates.csv",
    rowCount: 12,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/宜蘭區_ilan/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/宜蘭區_ilan/school-coordinates.csv"),
  },
  {
    id: "hualien",
    name: "花蓮區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/花蓮區_hualien/school-coordinates.csv",
    rowCount: 16,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/花蓮區_hualien/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/花蓮區_hualien/school-coordinates.csv"),
  },
  {
    id: "taitung",
    name: "臺東區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/臺東區_taitung/school-coordinates.csv",
    rowCount: 11,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺東區_taitung/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺東區_taitung/school-coordinates.csv"),
  },
  {
    id: "penghu",
    name: "澎湖區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/澎湖區_penghu/school-coordinates.csv",
    rowCount: 2,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/澎湖區_penghu/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/澎湖區_penghu/school-coordinates.csv"),
  },
  {
    id: "kinmen",
    name: "金門區",
    fileName: "school-coordinates.csv",
    csvPath: "content/schools/regions/金門區_kinmen/school-coordinates.csv",
    rowCount: 2,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/金門區_kinmen/school-coordinates.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/金門區_kinmen/school-coordinates.csv"),
  },
];

export const ADMISSION_SCORES_SLOT = {
  id: "admission_scores",
  name: "歷年錄取分數與會考落點庫 (15 區獨立 CSV 槽)",
  featureName: "歷年錄取成績",
  featureHref: "/schools/history",
  fileName: "admission-history.csv",
  filePath: "content/schools/regions/*/admission-history.csv",
  rowCount: 287,
  columnsCount: 10,
  lastUpdated: "2026-10-26",
  description: "全臺 15 就學區獨立分割槽，依北中南東離島分類，改哪一區就只動該區的 admission-history.csv。",
  githubEditUrl: getGitHubEditUrl("content/schools/regions/"),
  githubRawUrl: getGitHubRawUrl("content/schools/regions/"),
} as const;

export type RegionalAdmissionSlot = Readonly<{
  id: string;
  name: string;
  fileName: string;
  csvPath: string;
  rowCount: number;
  schoolYear: number;
  status: "available" | "verifying";
  githubEditUrl: string;
  githubRawUrl: string;
}>;

export const REGIONAL_ADMISSION_SLOTS: readonly RegionalAdmissionSlot[] = [
  {
    id: "tp",
    name: "基北區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/基北區_tp/admission-history.csv",
    rowCount: 24,
    schoolYear: 113,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/基北區_tp/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/基北區_tp/admission-history.csv"),
  },
  {
    id: "taoyuan-lienchiang",
    name: "桃連區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/桃連區_taoyuan-lienchiang/admission-history.csv",
    rowCount: 3,
    schoolYear: 113,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/桃連區_taoyuan-lienchiang/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/桃連區_taoyuan-lienchiang/admission-history.csv"),
  },
  {
    id: "hsinchu-miaoli",
    name: "竹苗區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/竹苗區_hsinchu-miaoli/admission-history.csv",
    rowCount: 5,
    schoolYear: 113,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/竹苗區_hsinchu-miaoli/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/竹苗區_hsinchu-miaoli/admission-history.csv"),
  },
  {
    id: "ct",
    name: "中投區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/中投區_ct/admission-history.csv",
    rowCount: 242,
    schoolYear: 113,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/中投區_ct/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/中投區_ct/admission-history.csv"),
  },
  {
    id: "kaohsiung",
    name: "高雄區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/高雄區_kaohsiung/admission-history.csv",
    rowCount: 4,
    schoolYear: 113,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/高雄區_kaohsiung/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/高雄區_kaohsiung/admission-history.csv"),
  },
  {
    id: "changhua",
    name: "彰化區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/彰化區_changhua/admission-history.csv",
    rowCount: 4,
    schoolYear: 113,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/彰化區_changhua/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/彰化區_changhua/admission-history.csv"),
  },
  {
    id: "yunlin",
    name: "雲林區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/雲林區_yunlin/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/雲林區_yunlin/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/雲林區_yunlin/admission-history.csv"),
  },
  {
    id: "chiayi",
    name: "嘉義區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/嘉義區_chiayi/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/嘉義區_chiayi/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/嘉義區_chiayi/admission-history.csv"),
  },
  {
    id: "tainan",
    name: "臺南區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/臺南區_tainan/admission-history.csv",
    rowCount: 5,
    schoolYear: 113,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺南區_tainan/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺南區_tainan/admission-history.csv"),
  },
  {
    id: "pingtung",
    name: "屏東區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/屏東區_pingtung/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/屏東區_pingtung/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/屏東區_pingtung/admission-history.csv"),
  },
  {
    id: "ilan",
    name: "宜蘭區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/宜蘭區_ilan/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/宜蘭區_ilan/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/宜蘭區_ilan/admission-history.csv"),
  },
  {
    id: "hualien",
    name: "花蓮區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/花蓮區_hualien/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/花蓮區_hualien/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/花蓮區_hualien/admission-history.csv"),
  },
  {
    id: "taitung",
    name: "臺東區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/臺東區_taitung/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺東區_taitung/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺東區_taitung/admission-history.csv"),
  },
  {
    id: "penghu",
    name: "澎湖區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/澎湖區_penghu/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/澎湖區_penghu/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/澎湖區_penghu/admission-history.csv"),
  },
  {
    id: "kinmen",
    name: "金門區",
    fileName: "admission-history.csv",
    csvPath: "content/schools/regions/金門區_kinmen/admission-history.csv",
    rowCount: 0,
    schoolYear: 113,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/金門區_kinmen/admission-history.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/金門區_kinmen/admission-history.csv"),
  },
];

export const SENIOR_SHARES_SLOT = {
  id: "senior_shares",
  name: "學長姐經驗分享正式資料庫 (15 區獨立分槽)",
  featureName: "學長姐經驗分享",
  featureHref: "/schools/alumni",
  fileName: "senior-shares.csv",
  filePath: "content/schools/regions/*/senior-shares.csv",
  rowCount: 4,
  columnsCount: 12,
  lastUpdated: "2026-10-30",
  description: "經後台管理員審核通過之經驗分享，全臺 15 就學區各自獨立一檔 senior-shares.csv，依分區維護與公開。",
  githubEditUrl: getGitHubEditUrl("data/senior_shares.csv"),
  githubRawUrl: getGitHubRawUrl("data/senior_shares.csv"),
} as const;

export type RegionalShareSlot = Readonly<{
  id: string;
  name: string;
  fileName: string;
  csvPath: string;
  rowCount: number;
  status: "available" | "verifying";
  githubEditUrl: string;
  githubRawUrl: string;
}>;

export const REGIONAL_SHARE_SLOTS: readonly RegionalShareSlot[] = [
  {
    id: "tp",
    name: "基北區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/基北區_tp/senior-shares.csv",
    rowCount: 2,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/基北區_tp/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/基北區_tp/senior-shares.csv"),
  },
  {
    id: "taoyuan-lienchiang",
    name: "桃連區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/桃連區_taoyuan-lienchiang/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/桃連區_taoyuan-lienchiang/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/桃連區_taoyuan-lienchiang/senior-shares.csv"),
  },
  {
    id: "hsinchu-miaoli",
    name: "竹苗區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/竹苗區_hsinchu-miaoli/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/竹苗區_hsinchu-miaoli/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/竹苗區_hsinchu-miaoli/senior-shares.csv"),
  },
  {
    id: "ct",
    name: "中投區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/中投區_ct/senior-shares.csv",
    rowCount: 1,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/中投區_ct/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/中投區_ct/senior-shares.csv"),
  },
  {
    id: "kaohsiung",
    name: "高雄區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/高雄區_kaohsiung/senior-shares.csv",
    rowCount: 1,
    status: "available",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/高雄區_kaohsiung/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/高雄區_kaohsiung/senior-shares.csv"),
  },
  {
    id: "changhua",
    name: "彰化區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/彰化區_changhua/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/彰化區_changhua/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/彰化區_changhua/senior-shares.csv"),
  },
  {
    id: "yunlin",
    name: "雲林區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/雲林區_yunlin/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/雲林區_yunlin/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/雲林區_yunlin/senior-shares.csv"),
  },
  {
    id: "chiayi",
    name: "嘉義區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/嘉義區_chiayi/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/嘉義區_chiayi/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/嘉義區_chiayi/senior-shares.csv"),
  },
  {
    id: "tainan",
    name: "臺南區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/臺南區_tainan/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺南區_tainan/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺南區_tainan/senior-shares.csv"),
  },
  {
    id: "pingtung",
    name: "屏東區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/屏東區_pingtung/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/屏東區_pingtung/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/屏東區_pingtung/senior-shares.csv"),
  },
  {
    id: "ilan",
    name: "宜蘭區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/宜蘭區_ilan/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/宜蘭區_ilan/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/宜蘭區_ilan/senior-shares.csv"),
  },
  {
    id: "hualien",
    name: "花蓮區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/花蓮區_hualien/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/花蓮區_hualien/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/花蓮區_hualien/senior-shares.csv"),
  },
  {
    id: "taitung",
    name: "臺東區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/臺東區_taitung/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/臺東區_taitung/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/臺東區_taitung/senior-shares.csv"),
  },
  {
    id: "penghu",
    name: "澎湖區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/澎湖區_penghu/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/澎湖區_penghu/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/澎湖區_penghu/senior-shares.csv"),
  },
  {
    id: "kinmen",
    name: "金門區",
    fileName: "senior-shares.csv",
    csvPath: "content/schools/regions/金門區_kinmen/senior-shares.csv",
    rowCount: 0,
    status: "verifying",
    githubEditUrl: getGitHubEditUrl("content/schools/regions/金門區_kinmen/senior-shares.csv"),
    githubRawUrl: getGitHubRawUrl("content/schools/regions/金門區_kinmen/senior-shares.csv"),
  },
];

export const MOCK_EXAM_ANSWERS_SLOT = {
  id: "mock_answers",
  name: "模擬考對答案題號與標準答案",
  featureName: "模擬考對答案",
  featureHref: "/scores/mock",
  fileName: "mock_exam_answers.csv",
  filePath: "data/mock_exam_answers.csv",
  rowCount: 324,
  columnsCount: 8,
  lastUpdated: "2026-10-26",
  description: "模擬考各梯次、科目、題號、標準答案與配分備註；修改後前台對答案即刻連動。",
  githubEditUrl: getGitHubEditUrl("data/mock_exam_answers.csv"),
  githubRawUrl: getGitHubRawUrl("data/mock_exam_answers.csv"),
} as const;

export const SCHEDULES_SLOT = {
  id: "schedules",
  name: "升學總覽與重要時程主檔",
  featureName: "重要時程與倒數",
  featureHref: "/schedule",
  fileName: "schedules.csv",
  filePath: "data/schedules.csv",
  rowCount: 61,
  columnsCount: 8,
  lastUpdated: "2026-10-26",
  description: "全國會考與 15 區重要時程；修改日期前台倒數天數與時程表立即同步更新。",
  githubEditUrl: getGitHubEditUrl("data/schedules.csv"),
  githubRawUrl: getGitHubRawUrl("data/schedules.csv"),
} as const;

export const SCHEDULE_TASKS_SLOT = {
  id: "schedule_tasks",
  name: "各階段待辦任務清單範本",
  featureName: "我的待辦事項",
  featureHref: "/schedule/tasks",
  fileName: "schedule_tasks.csv",
  filePath: "data/schedule_tasks.csv",
  rowCount: 4,
  columnsCount: 4,
  lastUpdated: "2026-10-26",
  description: "升學各階段系統預設待辦任務範本與完成指引。",
  githubEditUrl: getGitHubEditUrl("data/schedule_tasks.csv"),
  githubRawUrl: getGitHubRawUrl("data/schedule_tasks.csv"),
} as const;

export const GUIDE_ARTICLES_SLOT = {
  id: "guide_articles",
  name: "升學指南與長文專欄文章庫",
  featureName: "升學指南",
  featureHref: "/knowledge",
  fileName: "guide_articles.csv",
  filePath: "data/guide_articles.csv",
  rowCount: 6,
  columnsCount: 8,
  lastUpdated: "2026-10-26",
  description: "升學入門、志願與積分、升學動態長文段落；修改後指南全站內容連動更新。",
  githubEditUrl: getGitHubEditUrl("data/guide_articles.csv"),
  githubRawUrl: getGitHubRawUrl("data/guide_articles.csv"),
} as const;

export const GUIDE_GLOSSARY_SLOT = {
  id: "guide_glossary",
  name: "升學百科名詞與特殊入學資格",
  featureName: "升學百科與迷思",
  featureHref: "/knowledge/glossary",
  fileName: "guide_glossary.csv",
  filePath: "data/guide_glossary.csv",
  rowCount: 16,
  columnsCount: 6,
  lastUpdated: "2026-10-26",
  description: "升學專有名詞、常見迷思破解與特殊入學管道資格檢核說明。",
  githubEditUrl: getGitHubEditUrl("data/guide_glossary.csv"),
  githubRawUrl: getGitHubRawUrl("data/guide_glossary.csv"),
} as const;

export const OFFICIAL_NEWS_SLOT = {
  id: "official_news",
  name: "官方公告與招生通知清冊",
  featureName: "官方公告",
  featureHref: "/news",
  fileName: "official_news.csv",
  filePath: "data/official_news.csv",
  rowCount: 6,
  columnsCount: 7,
  lastUpdated: "2026-10-26",
  description: "教育部及各招生區之正式官方公告紀錄與原始連結。",
  githubEditUrl: getGitHubEditUrl("data/official_news.csv"),
  githubRawUrl: getGitHubRawUrl("data/official_news.csv"),
} as const;

export const ADMISSION_GUIDES_SLOT = {
  id: "admission_guides",
  name: "15 就學區官方簡章與時程主檔",
  featureName: "官方簡章與規則",
  featureHref: "/admission-guides",
  fileName: "admission_guides.csv",
  filePath: "data/admission_guides.csv",
  rowCount: 15,
  columnsCount: 7,
  lastUpdated: "2026-10-26",
  description: "全臺 15 就學區免試入學官方簡章原始 PDF 連結、主辦學校與網站。",
  githubEditUrl: getGitHubEditUrl("data/admission_guides.csv"),
  githubRawUrl: getGitHubRawUrl("data/admission_guides.csv"),
} as const;

export const TRUST_SOURCES_SLOT = {
  id: "trust_sources",
  name: "資料來源清冊與更新紀錄主檔",
  featureName: "資料來源與校核",
  featureHref: "/trust/sources",
  fileName: "trust_sources.csv",
  filePath: "data/trust_sources.csv",
  rowCount: 39,
  columnsCount: 10,
  lastUpdated: "2026-10-26",
  description: "全站所有資料集來源、校核紀錄與版本異動紀錄；修改後資料與信任頁連動更新。",
  githubEditUrl: getGitHubEditUrl("data/trust_sources.csv"),
  githubRawUrl: getGitHubRawUrl("data/trust_sources.csv"),
} as const;

export type AdminCategoryKey =
  | "schools"
  | "mock"
  | "schedules"
  | "guide"
  | "official"
  | "trust";

export const ADMIN_CATEGORIES: readonly {
  id: AdminCategoryKey;
  label: string;
  emoji: string;
  badge: string;
}[] = [
  { id: "schools", label: "找學校", emoji: "🏫", badge: "15區·5槽" },
  { id: "mock", label: "模擬考", emoji: "📝", badge: "對答案" },
  { id: "schedules", label: "日程", emoji: "📅", badge: "時程·待辦" },
  { id: "guide", label: "升學指南", emoji: "📖", badge: "文章·百科" },
  { id: "official", label: "官方資訊", emoji: "🏛️", badge: "公告·簡章" },
  { id: "trust", label: "資料與信任", emoji: "🛡️", badge: "來源·回報" },
] as const;

export function formatReviewToCsvRow(review: {
  id: string;
  district: string;
  school_code: string;
  school_name: string;
  nickname: string;
  graduation_year?: string;
  exam_score?: string;
  admission_score?: string;
  admission_result?: string;
  content: string;
  created_at?: string;
}): string {
  const escape = (val: string | undefined | null) => {
    if (!val) return '""';
    return `"${String(val).replace(/"/g, '""')}"`;
  };
  return [
    escape(review.id),
    escape(review.district),
    escape(review.school_code),
    escape(review.school_name),
    escape(review.nickname || "匿名學長姐"),
    escape(review.graduation_year || ""),
    escape(review.exam_score || ""),
    escape(review.admission_score || ""),
    escape(review.admission_result || ""),
    escape(review.content),
    escape("published"),
    escape(new Date().toISOString()),
  ].join(",");
}

export function formatSchoolPhotoToCsvRow(photo: {
  school_code: string;
  school_name: string;
  image_url: string;
  thumbnail_url?: string;
  author_name: string;
  license_name: string;
  license_url?: string;
  source_type?: string;
  source_article_url?: string;
  source_file_page_url?: string;
  modification_notes?: string;
  verification_status?: string;
  publication_status?: string;
  updated_at?: string;
}): string {
  const escape = (val: string | undefined | null) => {
    if (!val) return '""';
    return `"${String(val).replace(/"/g, '""')}"`;
  };
  return [
    escape(photo.school_code),
    escape(photo.school_name),
    escape(photo.image_url),
    escape(photo.thumbnail_url || photo.image_url),
    escape(photo.author_name),
    escape(photo.license_name),
    escape(photo.license_url || ""),
    escape(photo.source_type || "wikimedia-commons"),
    escape(photo.source_article_url || ""),
    escape(photo.source_file_page_url || ""),
    escape(photo.modification_notes || "裁切為 16:9 封面，依原授權條款分享"),
    escape(photo.verification_status || "verified"),
    escape(photo.publication_status || "published"),
    escape(photo.updated_at || new Date().toISOString()),
  ].join(",");
}
