// Sinh icon/splash cho app native (mobile/assets) và ảnh cho Google Play (mobile/store):
//   node scripts/make-android-assets.mjs
import fs from "node:fs";
import sharp from "sharp";

const YELLOW = "#f5c518";
const BG = "#0b0b0b";

// Logo trong khung 512; mono = chỉ hình (lỗ trong suốt) cho icon đơn sắc Android 13+
const logo = ({ mono = false } = {}) => `
  <defs><mask id="m"><rect width="512" height="512" fill="white"/>
    <circle cx="256" cy="256" r="82" fill="black"/><circle cx="352" cy="160" r="18" fill="black"/></mask></defs>
  <rect x="96" y="96" width="320" height="320" rx="88" fill="${mono ? "white" : YELLOW}" mask="url(#m)"/>
  <circle cx="256" cy="256" r="50" fill="${mono ? "white" : YELLOW}"/>`;

const svg = (inner, { bg = null, scale = 1, w = 512, h = 512 } = {}) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    ${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ""}
    <g transform="translate(${w / 2} ${h / 2}) scale(${scale}) translate(-256 -256)">${inner}</g></svg>`);

const png = (buf, size, file) => sharp(buf).resize(size, size).png().toFile(file);

fs.mkdirSync("mobile/assets", { recursive: true });
fs.mkdirSync("mobile/store", { recursive: true });
await png(svg(logo(), { bg: BG, scale: 1.25 }), 1024, "mobile/assets/icon.png");
// Adaptive icon: phần an toàn là 66/108 ở giữa → thu logo lại
await png(svg(logo(), { scale: 0.95 }), 1024, "mobile/assets/android-icon-foreground.png");
await png(svg(logo({ mono: true }), { scale: 0.95 }), 1024, "mobile/assets/android-icon-monochrome.png");
await png(svg(logo(), { scale: 1.2 }), 512, "mobile/assets/splash-icon.png");
await png(svg(logo(), { bg: BG, scale: 1.25 }), 48, "mobile/assets/favicon.png");

await png(svg(logo(), { bg: BG, scale: 1.25 }), 512, "mobile/store/icon-512.png");
const feature = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500">
  <rect width="1024" height="500" fill="${BG}"/>
  <g transform="translate(120 90) scale(0.62)">${logo()}</g>
  <text x="470" y="235" fill="white" font-family="Helvetica, Arial, sans-serif" font-size="68" font-weight="700">Streakly</text>
  <text x="472" y="300" fill="#bbbbbb" font-family="Helvetica, Arial, sans-serif" font-size="32">One photo a day,</text>
  <text x="472" y="344" fill="#bbbbbb" font-family="Helvetica, Arial, sans-serif" font-size="32">keep the streak together</text>
</svg>`);
await sharp(feature).png().toFile("mobile/store/feature-graphic-1024x500.png");
console.log("mobile assets ok");
