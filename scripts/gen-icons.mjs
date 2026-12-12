// Generates the placeholder app icons. Run with `pnpm icons`, commit the PNGs.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const OUT = new URL("../public/icons/", import.meta.url).pathname;

/** @param {{ radius: number, scale: number }} options */
const svg = ({ radius, scale }) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${radius}" fill="#171717"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M136 268l82 82 158-178" fill="none" stroke="#fafafa"
      stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

const icons = [
  { file: "icon-192.png", size: 192, radius: 112, scale: 1 },
  { file: "icon-512.png", size: 512, radius: 112, scale: 1 },
  // The OS crops these two to its own shape: no corners, smaller mark.
  { file: "maskable-512.png", size: 512, radius: 0, scale: 0.8 },
  { file: "apple-touch-icon.png", size: 180, radius: 0, scale: 0.9 },
];

await mkdir(OUT, { recursive: true });
for (const { file, size, radius, scale } of icons) {
  await sharp(Buffer.from(svg({ radius, scale })), { density: 144 })
    .resize(size, size)
    .png()
    .toFile(OUT + file);
}
