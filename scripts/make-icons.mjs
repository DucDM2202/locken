// Sinh icon PWA từ SVG: node scripts/make-icons.mjs
import sharp from "sharp";

const svg = (pad) => Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${pad ? 0 : 112}" fill="#0b0b0b"/>
  <g transform="translate(256 256) scale(${pad ? 0.7 : 1}) translate(-256 -256)">
    <rect x="96" y="96" width="320" height="320" rx="88" fill="#f5c518"/>
    <circle cx="256" cy="256" r="82" fill="#0b0b0b"/>
    <circle cx="256" cy="256" r="50" fill="#f5c518"/>
    <circle cx="352" cy="160" r="18" fill="#0b0b0b"/>
  </g>
</svg>`);

await sharp(svg(false)).resize(192, 192).png().toFile("public/icons/icon-192.png");
await sharp(svg(false)).resize(512, 512).png().toFile("public/icons/icon-512.png");
await sharp(svg(true)).resize(512, 512).png().toFile("public/icons/maskable-512.png");
await sharp(svg(true)).resize(180, 180).png().toFile("public/icons/apple-touch-icon.png");
await sharp(svg(false)).resize(48, 48).png().toFile("public/icons/favicon-48.png");
console.log("icons ok");
