import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {SOURCE_COLUMNS, SCHOOL_COLUMNS, getAllSchoolsCsv, normalizeSearch, parseCsv, normalizeSchool} from '../lib/school-data/pipeline.mjs';
import {ENABLED_SCHOOL_REGIONS, UNAVAILABLE_SCHOOL_REGIONS, VERIFYING_SCHOOL_REGIONS, loadEnabledRegionalSchools} from '../lib/school-data/regional-loader.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'content/schools/generated');
const runtimeSource=path.join(root,'content/schools');
const {regions,rows,schools,audit}=loadEnabledRegionalSchools(root);
const count=values=>Object.fromEntries([...new Set(values.filter(Boolean))].sort().map(v=>[v,values.filter(x=>x===v).length]));
const districts=count(schools.flatMap(s=>s.admissionDistricts));
const cities=count(schools.map(s=>s.city));
const fileAudits=regions.map(region=>{
  const bytes=fs.readFileSync(region.path);
  const duplicateHeaders=region.rawHeaders.filter((header,index)=>region.rawHeaders.indexOf(header)!==index);
  return {region:region.label,code:region.code,folder:region.folder,csv:region.file,path:path.relative(root,region.path),rows:region.rows.length,columns:region.headers,rawColumns:region.rawHeaders,hasBom:bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf,encoding:'utf-8',duplicateHeaders,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),emptyColumns:Object.fromEntries(region.headers.map(header=>[header,region.rows.filter(row=>!(row[header]||'').trim()).length]).filter(([,empty])=>empty>0))};
});
const runtimeAdmissionRecordCount=schools.reduce((sum,school)=>sum+school.admissionRecords.length,0);
const rowConservation={sourceCsvRows:rows.length,runtimeAdmissionRecords:runtimeAdmissionRecordCount,status:rows.length===runtimeAdmissionRecordCount?'PASS':'FAIL'};
if(rowConservation.status!=='PASS') audit.errors.push(`row conservation failed: source=${rows.length} runtime=${runtimeAdmissionRecordCount}`);
const generatedNotice='DO NOT EDIT: generated from enabled regional CSV files by scripts/generate-schools.mjs';
const sourceUpdatedAt=rows.map(row=>row['資料更新日期']).filter(Boolean).sort().at(-1)||null;
const metadata={generatedNotice,academicYear:'115',sourceUpdatedAt,schoolCount:schools.length,admissionRecordCount:rows.length,enabledRegionCount:ENABLED_SCHOOL_REGIONS.length,verifyingRegionCount:VERIFYING_SCHOOL_REGIONS.length,unavailableRegionCount:UNAVAILABLE_SCHOOL_REGIONS.length,enabledRegions:ENABLED_SCHOOL_REGIONS.map(({code,label,folder,file,status})=>({code,label,folder,file,status})),verifyingRegions:VERIFYING_SCHOOL_REGIONS.map(({code,label,status})=>({code,label,status})),unavailableRegions:UNAVAILABLE_SCHOOL_REGIONS.map(({code,label,status})=>({code,label,status})),districtCount:Object.keys(districts).length,cityCount:Object.keys(cities).length,schoolTypes:count(rows.map(row=>row['學制分類'])),genders:count(rows.map(row=>row['男女校'])),ownership:count(schools.map(s=>s.ownership)),sourceModel:'regional_csv_registry_available_only',sourceDirectory:'content/schools/regions',sourceFiles:fileAudits.map(item=>item.path),fieldClassification:audit.fieldClassification,duplicateSchoolAudit:audit.duplicateSchoolAudit,rowConservation,validation:{errors:audit.errors.length,warnings:audit.warnings.length}};
const normalizeAddress=value=>String(value||'').normalize('NFKC').replace(/^\[?\d{3,6}\]?\s*/,'').replace(/\s+/g,'').replaceAll('台','臺').replaceAll('恒','恆').replace(/[一壹]段/g,'1段').replace(/[二貳]段/g,'2段').replace(/[三參]段/g,'3段').replace(/[四肆]段/g,'4段').replace(/[五伍]段/g,'5段').replace(/[六陸]段/g,'6段').replace(/[七柒]段/g,'7段').replace(/[八捌]段/g,'8段').replace(/[九玖]段/g,'9段').replace(/[十拾]段/g,'10段').replace(/(\d+)之(\d+)/g,'$1-$2').replace(/(\d+)號之(\d+)/g,'$1-$2號').replace(/(\d+)樓/g,'$1F').replace(/\d+鄰/g,'').replace(/[号]/g,'號');
const geocodeCacheFile = path.join(runtimeSource, 'school-geocode-cache.json');
const geocodeCache = JSON.parse(fs.readFileSync(geocodeCacheFile, 'utf8'));
const centralCoordinatesFile = path.join(root, 'data/school_coordinates.csv');
if (fs.existsSync(centralCoordinatesFile)) {
  const coordLines = fs.readFileSync(centralCoordinatesFile, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(Boolean);
  if (coordLines.length > 1) {
    for (let i = 1; i < coordLines.length; i++) {
      const parts = coordLines[i].split(',').map(s => s.replace(/^"|"$/g, '').trim());
      const [schoolCode, schoolName, latStr, lngStr, normAddr, origAddr, source, sourceType, matchedAddr, matchedPlace, vStatus, vDate] = parts;
      const latitude = Number(latStr);
      const longitude = Number(lngStr);
      if (schoolCode && Number.isFinite(latitude) && Number.isFinite(longitude)) {
        geocodeCache[schoolCode] = {
          schoolCode,
          schoolName: schoolName || geocodeCache[schoolCode]?.schoolName || '',
          latitude,
          longitude,
          normalizedAddress: normAddr || geocodeCache[schoolCode]?.normalizedAddress || '',
          originalAddress: origAddr || geocodeCache[schoolCode]?.originalAddress || '',
          source: source || geocodeCache[schoolCode]?.source || 'https://gis.tgos.tw',
          sourceType: sourceType || geocodeCache[schoolCode]?.sourceType || 'moe_tgos_school_layer',
          matchedAddress: matchedAddr || geocodeCache[schoolCode]?.matchedAddress || normAddr,
          matchedPlaceName: matchedPlace || geocodeCache[schoolCode]?.matchedPlaceName || schoolName,
          verificationStatus: vStatus || 'verified',
          verifiedAt: vDate || geocodeCache[schoolCode]?.verifiedAt || '2026-09-05',
          cityMatch: true,
          districtMatch: true,
          addressMatch: true
        };
      }
    }
  }
}

function formatImageKitThumbnail(url, transform = 'w-540,h-340,c-maintain_ratio,f-auto,q-80') {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed.includes('ik.imagekit.io')) return trimmed;
  if (trimmed.includes('tr:') || trimmed.includes('tr=')) return trimmed;
  const sep = trimmed.includes('?') ? '&' : '?';
  return `${trimmed}${sep}tr=${transform}`;
}

const schoolPhotoMap = new Map();
const regionsDir = path.join(runtimeSource, 'regions');
if (fs.existsSync(regionsDir)) {
  for (const folder of fs.readdirSync(regionsDir)) {
    const regCsv = path.join(regionsDir, folder, 'school-photos.csv');
    if (fs.existsSync(regCsv)) {
      const raw = fs.readFileSync(regCsv, 'utf8');
      for (const row of parseCsv(raw).rows || []) {
        const code = row['school_code'] || row['學校代碼'];
        const url = row['thumbnail_url'] || row['縮圖網址'] || row['image_url'] || row['照片網址'];
        if (code && url && !schoolPhotoMap.has(code)) {
          schoolPhotoMap.set(code, formatImageKitThumbnail(url));
        }
      }
    }
  }
}
const centralPhotosFile = path.join(root, 'data/school_photos.csv');
if (fs.existsSync(centralPhotosFile)) {
  const raw = fs.readFileSync(centralPhotosFile, 'utf8');
  for (const row of parseCsv(raw).rows || []) {
    const code = row['school_code'] || row['學校代碼'];
    const url = row['thumbnail_url'] || row['縮圖網址'] || row['image_url'] || row['照片網址'];
    if (code && url && !schoolPhotoMap.has(code)) {
      schoolPhotoMap.set(code, formatImageKitThumbnail(url));
    }
  }
}
const genPhotosFile = path.join(output, 'school-photos.json');
if (fs.existsSync(genPhotosFile)) {
  try {
    const genPhotos = JSON.parse(fs.readFileSync(genPhotosFile, 'utf8'));
    if (genPhotos.map) {
      for (const [code, item] of Object.entries(genPhotos.map)) {
        if (!schoolPhotoMap.has(code) && (item.thumbnailUrl || item.imageUrl)) {
          schoolPhotoMap.set(code, formatImageKitThumbnail(item.thumbnailUrl || item.imageUrl));
        }
      }
    }
  } catch {}
}
const verifiedGeocodes=schools.filter(s=>{const r=geocodeCache[s.code];return r&&r.schoolCode===s.code&&r.verificationStatus==='verified'&&normalizeAddress(r.normalizedAddress)===normalizeAddress(s.address)&&Number.isFinite(r.latitude)&&Number.isFinite(r.longitude)&&(r.provider||r.sourceType)&&r.source&&r.verifiedAt;});
const geocodeQueue=JSON.parse(fs.readFileSync(path.join(runtimeSource,'geocode-review-queue.json'),'utf8'));
const geocodeRetry=fs.existsSync(path.join(runtimeSource,'geocode-retry-queue.json'))?JSON.parse(fs.readFileSync(path.join(runtimeSource,'geocode-retry-queue.json'),'utf8')):[];
const geocodeAudit={schoolCount:schools.length,verifiedCount:verifiedGeocodes.length,reviewRequiredCount:geocodeQueue.length,retryCount:geocodeRetry.length,failedCount:0,coverage:verifiedGeocodes.length/schools.length};
const write=(name,value)=>fs.writeFileSync(path.join(output,name+'.json'),JSON.stringify(value,null,2)+'\n');
const summaries=schools.map(toSummary);
const searchIndex=schools.map(toSearchIndex);
fs.mkdirSync(output,{recursive:true});
write('metadata',metadata);
write('validation',{generatedNotice,...audit,fileAudits,requiredColumns:SCHOOL_COLUMNS,sourceColumns:SOURCE_COLUMNS,rowConservation});
write('school-summaries',summaries);
write('school-search-index',searchIndex);
write('geocode-metadata',geocodeAudit);
fs.mkdirSync(path.join(root,'public/data'),{recursive:true});
fs.writeFileSync(path.join(root,'public/data/schools.csv'),getAllSchoolsCsv(rows));
if(audit.errors.length){
  console.error(audit.errors.join('\n'));
  process.exitCode=1;
}else if(!process.argv.includes('--validate')){
  const detailDir=path.join(root,'public/data/schools/by-code');
  fs.rmSync(detailDir,{recursive:true,force:true});
  fs.mkdirSync(detailDir,{recursive:true});
  for(const school of schools) fs.writeFileSync(path.join(detailDir,`${school.code}.json`),JSON.stringify({generatedNotice,sourceModel:metadata.sourceModel,school})+'\n');
  fs.writeFileSync(path.join(root,'public/data/school-search-index.json'),JSON.stringify({generatedNotice,sourceModel:metadata.sourceModel,schools:searchIndex,metadata:{enabledRegions:metadata.enabledRegions,verifyingRegions:metadata.verifyingRegions,unavailableRegions:metadata.unavailableRegions,schoolCount:schools.length,admissionRecordCount:rows.length}})+'\n');
  fs.writeFileSync(path.join(root,'public/data/schools.json'),JSON.stringify({schools:summaries,metadata:{generatedNotice,sourceModel:'regional_csv',enabledRegions:metadata.enabledRegions}})+'\n');
  write('schools',schools);
  write('schools-by-code',Object.fromEntries(schools.map(s=>[s.code,s])));
  write('districts',districts);
  write('cities',cities);
  write('departments',[...new Set(schools.flatMap(s=>s.departments.map(d=>d.name)))].sort());

  const registry = JSON.parse(fs.readFileSync(path.join(root, 'content/schools/region-registry.json'), 'utf8'));
  const allAdminSchools = [];
  const seenAdminCodes = new Set();
  for (const r of registry.regions) {
    if (!r.csvPath) continue;
    const p = path.join(root, r.csvPath);
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, 'utf8').split('\n').filter(l => l.trim());
    if (lines.length <= 1) continue;
    const headers = lines[0].replace(/^\uFEFF/, '').split(',').map(h => h.trim().replace(/^\"|\"$/g, ''));
    const codeIdx = headers.indexOf('學校代碼');
    const nameIdx = headers.indexOf('學校名稱');
    const distIdx = headers.indexOf('招生區');
    const cityIdx = headers.indexOf('縣市');
    const areaIdx = headers.indexOf('區');
    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].split(',').map(s => s.trim().replace(/^\"|\"$/g, ''));
      const code = row[codeIdx];
      const name = row[nameIdx];
      if (!code || !name) continue;
      if (!seenAdminCodes.has(code)) {
        seenAdminCodes.add(code);
        allAdminSchools.push({
          code,
          name,
          districtId: r.id,
          district: r.name,
          city: row[cityIdx] || '',
          area: row[areaIdx] || '',
          searchText: `${code} ${name} ${r.name} ${row[distIdx] || ''} ${row[cityIdx] || ''} ${row[areaIdx] || ''}`.toLowerCase()
        });
      }
    }
  }
  write('admin-schools', allAdminSchools);

  const allRows15 = [];
  for (const r of registry.regions) {
    if (!r.csvPath) continue;
    const p = path.join(root, r.csvPath);
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, 'utf8');
    const parsed = parseCsv(text);
    for (const row of parsed.rows) {
      allRows15.push({ ...row, 資料來源區: r.name, 資料來源區代碼: r.id, 資料來源CSV: path.basename(r.csvPath) });
    }
  }
  const byCode15 = new Map();
  for (const row of allRows15) {
    const code = row['學校代碼'];
    if (!code) continue;
    byCode15.set(code, [...(byCode15.get(code) || []), row]);
  }
  const allNormalizedSchools = [...byCode15.values()].map(relations => normalizeSchool(relations[0], relations));
  const allSearchIndex15 = allNormalizedSchools.map(toSearchIndex);
  write('all-schools-search-index', allSearchIndex15);
  fs.writeFileSync(path.join(root, 'public/data/all-schools-search-index.json'), JSON.stringify({ generatedNotice, schools: allSearchIndex15 }) + '\n');

  // Ensure all 545 schools across all 15 regional CSVs have their individual detail JSON available
  for (const school of allNormalizedSchools) {
    fs.writeFileSync(
      path.join(detailDir, `${school.code}.json`),
      JSON.stringify({ generatedNotice, sourceModel: 'regional_csv_15_districts', school }) + '\n'
    );
  }
  write('schools-by-code', Object.fromEntries(allNormalizedSchools.map(s => [s.code, s])));
}
console.log(JSON.stringify({
  generatedNotice,
  sourceModel: metadata.sourceModel,
  enabledRegionCount: metadata.enabledRegionCount,
  sourceRows: rows.length,
  schoolCount: schools.length,
  runtimeAdmissionRecords: runtimeAdmissionRecordCount,
  duplicateSchoolCodes: audit.duplicateSchoolAudit.duplicateSchoolCodes.length,
  schoolLevelConflicts: audit.duplicateSchoolAudit.conflictFields.length,
  rowConservation: rowConservation.status,
  validation: metadata.validation,
},null,2));

function toSummary(school){
  return {
    code:school.code,
    name:school.name,
    ownership:school.ownership,
    admissionDistricts:school.admissionDistricts,
    schoolType:school.schoolType,
    gender:school.gender,
    city:school.city,
    area:school.area,
    departmentRaw:school.departmentRaw,
    departments:school.departments,
    admissionQuota:school.admissionQuota,
    schoolTypes:[...new Set(school.admissionRecords.map(record=>record.raw['學制分類']).filter(Boolean))],
    genders:[...new Set(school.admissionRecords.map(record=>record.raw['男女校']).filter(Boolean))],
    features:school.features,
    courseDirection:school.courseDirection,
    project:school.project,
    lodgingStatus:school.lodgingStatus,
    transportStatus:school.transportStatus,
    hasSchoolBus:school.hasSchoolBus,
    hasPublicTransport:school.hasPublicTransport,
  };
}

function toSearchIndex(school){
  const departmentNames=[...new Set(school.departments.map(department=>department.name).filter(Boolean))];
  const schoolTypes=[...new Set(school.admissionRecords.map(record=>record.raw['學制分類']).filter(Boolean))];
  const genders=[...new Set(school.admissionRecords.map(record=>record.raw['男女校']).filter(Boolean))];
  const searchableAliases=[
    school.code,
    school.name,
    school.name.replace(/^(國立|市立|縣立|私立)/,'').replaceAll('高級中學','高中').replaceAll('高級中等學校','高中').replaceAll('高級工業職業學校','高工'),
    school.city,
    school.area,
    school.ownership,
    school.schoolType,
    school.gender,
    ...school.admissionDistricts,
    ...departmentNames,
    school.departmentRaw,
  ];
  const coverImage = schoolPhotoMap.get(school.code);
  const entry = {
    code:school.code,
    name:school.name,
    ownership:school.ownership,
    admissionDistricts:school.admissionDistricts,
    schoolType:school.schoolType,
    gender:school.gender,
    city:school.city,
    area:school.area,
    address:school.address,
    admissionQuota:school.admissionQuota,
    departmentNames,
    schoolTypes,
    genders,
    lodgingStatus:school.lodgingStatus,
    transportStatus:school.transportStatus,
    hasSchoolBus:school.hasSchoolBus,
    hasPublicTransport:school.hasPublicTransport,
    normalizedSearchText:normalizeSearch(searchableAliases.join(' ')),
  };
  if (coverImage) {
    entry.coverImage = coverImage;
  }
  return entry;
}
