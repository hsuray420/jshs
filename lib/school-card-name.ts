const administrativePrefix =
  /^(?:(?:臺北|台北|新北|桃園|臺中|台中|臺南|台南|高雄|基隆|新竹|嘉義)市(?:立|私立)?|(?:宜蘭|桃園|新竹|苗栗|彰化|南投|雲林|嘉義|屏東|臺東|台東|花蓮|澎湖|金門|連江)縣(?:立|私立)?|國立|私立|市立|縣立)+/u;
const foundationCity =
  /^(.*(?:學校財團法人|財團法人).*(?:臺北市|台北市|新北市|桃園市|臺中市|台中市|臺南市|台南市|高雄市|基隆市|新竹市|嘉義市|宜蘭縣|桃園縣|新竹縣|苗栗縣|彰化縣|南投縣|雲林縣|嘉義縣|屏東縣|臺東縣|台東縣|花蓮縣|澎湖縣|金門縣|連江縣)(?:市立|縣立|私立)?)(.+)$/u;

export function getSchoolCardName(officialName: string): string {
  const cleanName = officialName.trim().replace(/（含進修部）|(?:附設)?進修部$/u, "");
  const foundationMatch = cleanName.match(foundationCity);
  const name = (foundationMatch ? foundationMatch[2] : cleanName).replace(administrativePrefix, "");
  const numberedHighSchool = name.match(/^(.*?)(?:第)?([一二三四五六七八九十]+)高級(?:中等)?(?:學校|中學)$/u);

  if (numberedHighSchool) return `${numberedHighSchool[1]}${numberedHighSchool[2]}中`;

  return name
    .replace(/高級家事商業職業學校$/u, "家商")
    .replace(/家事商業職業學校$/u, "家商")
    .replace(/高級工業家事職業學校$/u, "工家")
    .replace(/工業家事職業學校$/u, "工家")
    .replace(/高級商工職業學校$/u, "商工")
    .replace(/高級工商職業學校$/u, "工商")
    .replace(/高級工業職業學校$/u, "工職")
    .replace(/高級商業職業學校$/u, "商職")
    .replace(/高級農業職業學校$/u, "農職")
    .replace(/高級(?:商工|工商)職業學校$/u, "商工")
    .replace(/高級(?:中等)?(?:學校|中學)$/u, "中學")
    .replace(/高級職業學校$/u, "職校");
}
