import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SVG_CONTENT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2500 843" width="2500" height="843">
  <defs>
    <!-- Background Gradient -->
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b1329" />
      <stop offset="50%" stop-color="#111c38" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>

    <!-- Card Background Gradient -->
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="rgba(255, 255, 255, 0.07)" />
      <stop offset="100%" stop-color="rgba(255, 255, 255, 0.02)" />
    </linearGradient>

    <!-- Column 1 Button: Emerald -->
    <linearGradient id="btn1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#059669" />
      <stop offset="100%" stop-color="#10b981" />
    </linearGradient>

    <!-- Column 2 Button: Blue -->
    <linearGradient id="btn2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2563eb" />
      <stop offset="100%" stop-color="#3b82f6" />
    </linearGradient>

    <!-- Column 3 Button: Amber -->
    <linearGradient id="btn3" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#d97706" />
      <stop offset="100%" stop-color="#f59e0b" />
    </linearGradient>

    <!-- Column 4 Button: Purple -->
    <linearGradient id="btn4" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7c3aed" />
      <stop offset="100%" stop-color="#8b5cf6" />
    </linearGradient>

    <!-- Top Accent Line -->
    <linearGradient id="accentLine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#10b981" />
      <stop offset="33%" stop-color="#3b82f6" />
      <stop offset="66%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#8b5cf6" />
    </linearGradient>
  </defs>

  <!-- Deep Elegant Background -->
  <rect width="2500" height="843" fill="url(#bg)" />

  <!-- Top Accent Bar -->
  <rect x="0" y="0" width="2500" height="10" fill="url(#accentLine)" />

  <!-- Subtle Column Dividers -->
  <line x1="625" y1="40" x2="625" y2="803" stroke="rgba(255, 255, 255, 0.08)" stroke-width="2" />
  <line x1="1250" y1="40" x2="1250" y2="803" stroke="rgba(255, 255, 255, 0.08)" stroke-width="2" />
  <line x1="1875" y1="40" x2="1875" y2="803" stroke="rgba(255, 255, 255, 0.08)" stroke-width="2" />

  <!-- ==================== Column 1: 問小幫手 ==================== -->
  <g transform="translate(312.5, 0)">
    <!-- Card glow & frame -->
    <rect x="-285" y="36" width="570" height="770" rx="28" fill="#162238" stroke="rgba(16, 185, 129, 0.25)" stroke-width="2" />
    
    <!-- Icon Circle -->
    <circle cx="0" cy="200" r="95" fill="rgba(16, 185, 129, 0.15)" stroke="#10b981" stroke-width="4" />
    <!-- Chat Icon -->
    <path d="M-42,185 C-42,155 -15,140 0,140 C25,140 42,155 42,185 C42,205 30,222 10,230 L15,258 L-10,235 C-28,233 -42,215 -42,185 Z" fill="#10b981" />
    <circle cx="-16" cy="185" r="5" fill="#ffffff" />
    <circle cx="0" cy="185" r="5" fill="#ffffff" />
    <circle cx="16" cy="185" r="5" fill="#ffffff" />

    <!-- Title & Subtitle -->
    <text x="0" y="405" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="74" font-weight="800" fill="#ffffff" text-anchor="middle">問小幫手</text>
    <text x="0" y="480" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="34" font-weight="500" fill="#94a3b8" text-anchor="middle">升學諮詢 · 智能解答</text>
    
    <!-- Action Pill Button -->
    <rect x="-180" y="580" width="360" height="96" rx="48" fill="url(#btn1)" />
    <text x="0" y="642" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="38" font-weight="700" fill="#ffffff" text-anchor="middle">💬 點擊提問</text>
  </g>

  <!-- ==================== Column 2: 升學規則 ==================== -->
  <g transform="translate(937.5, 0)">
    <!-- Card glow & frame -->
    <rect x="-285" y="36" width="570" height="770" rx="28" fill="#162238" stroke="rgba(59, 130, 246, 0.25)" stroke-width="2" />

    <!-- Icon Circle -->
    <circle cx="0" cy="200" r="95" fill="rgba(59, 130, 246, 0.15)" stroke="#3b82f6" stroke-width="4" />
    <!-- Document Icon -->
    <rect x="-32" y="150" width="64" height="90" rx="8" fill="#3b82f6" />
    <line x1="-16" y1="176" x2="16" y2="176" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
    <line x1="-16" y1="195" x2="16" y2="195" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
    <line x1="-16" y1="214" x2="6" y2="214" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />

    <!-- Title & Subtitle -->
    <text x="0" y="405" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="74" font-weight="800" fill="#ffffff" text-anchor="middle">升學規則</text>
    <text x="0" y="480" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="34" font-weight="500" fill="#94a3b8" text-anchor="middle">超額比序 · 志願扣分</text>

    <!-- Action Pill Button -->
    <rect x="-180" y="580" width="360" height="96" rx="48" fill="url(#btn2)" />
    <text x="0" y="642" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="38" font-weight="700" fill="#ffffff" text-anchor="middle">📜 比序說明</text>
  </g>

  <!-- ==================== Column 3: 學校資訊 ==================== -->
  <g transform="translate(1562.5, 0)">
    <!-- Card glow & frame -->
    <rect x="-285" y="36" width="570" height="770" rx="28" fill="#162238" stroke="rgba(245, 158, 11, 0.25)" stroke-width="2" />

    <!-- Icon Circle -->
    <circle cx="0" cy="200" r="95" fill="rgba(245, 158, 11, 0.15)" stroke="#f59e0b" stroke-width="4" />
    <!-- School/Graduation Cap Icon -->
    <path d="M0,148 L44,170 L0,192 L-44,170 Z" fill="#f59e0b" />
    <path d="M-30,185 L-30,222 C-30,236 30,236 30,222 L30,185 L0,200 Z" fill="#f59e0b" />
    <line x1="36" y1="174" x2="36" y2="230" stroke="#f59e0b" stroke-width="5" />
    <circle cx="36" cy="233" r="5" fill="#f59e0b" />

    <!-- Title & Subtitle -->
    <text x="0" y="405" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="74" font-weight="800" fill="#ffffff" text-anchor="middle">學校資訊</text>
    <text x="0" y="480" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="34" font-weight="500" fill="#94a3b8" text-anchor="middle">高中職介紹 · 特色科別</text>

    <!-- Action Pill Button -->
    <rect x="-180" y="580" width="360" height="96" rx="48" fill="url(#btn3)" />
    <text x="0" y="642" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="38" font-weight="700" fill="#ffffff" text-anchor="middle">🏫 查高中職</text>
  </g>

  <!-- ==================== Column 4: 會考日程 ==================== -->
  <g transform="translate(2187.5, 0)">
    <!-- Card glow & frame -->
    <rect x="-285" y="36" width="570" height="770" rx="28" fill="#162238" stroke="rgba(139, 92, 246, 0.25)" stroke-width="2" />

    <!-- Icon Circle -->
    <circle cx="0" cy="200" r="95" fill="rgba(139, 92, 246, 0.15)" stroke="#8b5cf6" stroke-width="4" />
    <!-- Calendar Icon -->
    <rect x="-38" y="150" width="76" height="82" rx="12" fill="#8b5cf6" />
    <rect x="-38" y="150" width="76" height="26" rx="8" fill="#7c3aed" />
    <line x1="-20" y1="140" x2="-20" y2="155" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
    <line x1="20" y1="140" x2="20" y2="155" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
    <circle cx="-16" cy="198" r="4.5" fill="#ffffff" />
    <circle cx="0" cy="198" r="4.5" fill="#ffffff" />
    <circle cx="16" cy="198" r="4.5" fill="#ffffff" />
    <circle cx="-16" cy="216" r="4.5" fill="#ffffff" />
    <circle cx="0" cy="216" r="4.5" fill="#ffffff" />
    <circle cx="16" cy="216" r="4.5" fill="#ffffff" />

    <!-- Title & Subtitle -->
    <text x="0" y="405" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="74" font-weight="800" fill="#ffffff" text-anchor="middle">會考日程</text>
    <text x="0" y="480" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="34" font-weight="500" fill="#94a3b8" text-anchor="middle">重要時程 · 放榜報到</text>

    <!-- Action Pill Button -->
    <rect x="-180" y="580" width="360" height="96" rx="48" fill="url(#btn4)" />
    <text x="0" y="642" font-family="-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', sans-serif" font-size="38" font-weight="700" fill="#ffffff" text-anchor="middle">📅 查看日程</text>
  </g>
</svg>`;

export function recompressPng(inputBuffer) {
  if (inputBuffer.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    throw new Error("Invalid PNG header");
  }

  let pos = 8;
  const chunks = [];
  const idatChunks = [];

  while (pos < inputBuffer.length) {
    const length = inputBuffer.readUInt32BE(pos);
    const type = inputBuffer.toString("ascii", pos + 4, pos + 8);
    const data = inputBuffer.subarray(pos + 8, pos + 8 + length);
    pos += 12 + length;

    if (type === "IDAT") {
      idatChunks.push(data);
    } else {
      chunks.push({ type, data });
    }
  }

  const rawIdat = Buffer.concat(idatChunks);
  const decompressed = zlib.inflateSync(rawIdat);
  const recompressed = zlib.deflateSync(decompressed, { level: 9 });

  const outParts = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])];

  for (const chunk of chunks) {
    if (chunk.type === "IEND") {
      // Append recompressed IDAT before IEND
      const idatLen = Buffer.alloc(4);
      idatLen.writeUInt32BE(recompressed.length, 0);
      const idatType = Buffer.from("IDAT", "ascii");
      const idatCrcVal = crc32(Buffer.concat([idatType, recompressed]));
      const idatCrc = Buffer.alloc(4);
      idatCrc.writeUInt32BE(idatCrcVal >>> 0, 0);

      outParts.push(idatLen, idatType, recompressed, idatCrc);
    }

    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(chunk.data.length, 0);
    const typeBuf = Buffer.from(chunk.type, "ascii");
    const crcVal = crc32(Buffer.concat([typeBuf, chunk.data]));
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crcVal >>> 0, 0);

    outParts.push(lenBuf, typeBuf, chunk.data, crcBuf);
  }

  return Buffer.concat(outParts);
}

// CRC32 table implementation
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function generateRichMenuImage(outputPath) {
  const assetsDir = path.dirname(outputPath);
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  const tmpSvg = path.join("/tmp", `richmenu-${Date.now()}.svg`);
  fs.writeFileSync(tmpSvg, SVG_CONTENT, "utf-8");

  // Use macOS qlmanage to render high-res SVG
  execSync(`qlmanage -t -s 2500 -o /tmp ${tmpSvg}`, { stdio: "ignore" });
  const renderedPng = `${tmpSvg}.png`;

  // Use sips to crop exact 2500x843 dimensions
  const tmpCropped = path.join("/tmp", `cropped-${Date.now()}.png`);
  execSync(`sips --cropToHeightWidth 843 2500 ${renderedPng} --out ${tmpCropped}`, {
    stdio: "ignore",
  });

  // Recompress with deflate level 9 to keep file size well under 1MB
  const croppedData = fs.readFileSync(tmpCropped);
  const compressed = recompressPng(croppedData);

  fs.writeFileSync(outputPath, compressed);

  // Clean up tmp files
  try {
    fs.unlinkSync(tmpSvg);
    fs.unlinkSync(renderedPng);
    fs.unlinkSync(tmpCropped);
  } catch {}

  return {
    path: outputPath,
    sizeBytes: compressed.length,
    sizeKb: Math.round(compressed.length / 1024),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const targetPath =
    process.argv[2] ||
    path.join(__dirname, "assets", "line-richmenu-compact.png");
  const result = generateRichMenuImage(targetPath);
  console.log(`Generated: ${result.path} (${result.sizeKb} KB, ${result.sizeBytes} bytes)`);
}
