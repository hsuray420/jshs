import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getSchoolCardName } from "../lib/school-card-name.ts";

test("school card names remove ownership and city prefixes", () => {
  assert.equal(getSchoolCardName("臺北市立建國高級中學"), "建國中學");
  assert.equal(getSchoolCardName("臺中市立臺中第二高級中等學校"), "臺中二中");
});

test("school card names shorten numbered and vocational school names", () => {
  assert.equal(getSchoolCardName("國立臺中第一高級中學"), "臺中一中");
  assert.equal(getSchoolCardName("私立明道高級中學"), "明道中學");
  assert.equal(getSchoolCardName("臺北市立松山高級工業職業學校"), "松山工職");
});

test("school card names omit the continuing-education suffix", () => {
  assert.equal(getSchoolCardName("臺中市立臺中第二高級中等學校（含進修部）"), "臺中二中");
});

test("school card names remove duplicated foundation and location prefixes", () => {
  assert.equal(getSchoolCardName("華德學校財團法人高雄市華德高級工業家事職業學校"), "華德工家");
  assert.equal(getSchoolCardName("臺南光華學校財團法人臺南市光華高級中學"), "光華中學");
});

test("school card names shorten household, commerce, and industry schools", () => {
  assert.equal(getSchoolCardName("苗栗縣私立龍德家事商業職業學校"), "龍德家商");
  assert.equal(getSchoolCardName("彰化縣私立達德高級商工職業學校"), "達德商工");
  assert.equal(getSchoolCardName("臺南市私立育德工業家事職業學校"), "育德工家");
  assert.equal(getSchoolCardName("臺南市私立慈幼高級工商職業學校"), "慈幼工商");
});

test("homepage cards and photo placeholders use school short names", async () => {
  const [home, popularComp, media] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/HomePopularSchoolsByDistrict.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/school-media.tsx", import.meta.url), "utf8"),
  ]);

  // HomePopularSchoolsByDistrict component uses getSchoolCardName for school cards
  assert.match(popularComp, /<strong>\{getSchoolCardName\(school\.name\)\}<\/strong>/);
  assert.match(popularComp, /aria-label=\{\`\$\{school\.name\}，\$\{school\.city\}\`\}/);
  assert.match(media, /className="sv-poster-school-name"/);
  assert.match(media, /\{getSchoolCardName\(name\)\}/);
});
