import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const out = 'public/icons';
mkdirSync(out, { recursive: true });

const svg = (padding) => `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
      <stop stop-color="#4f46e5"/>
      <stop offset="1" stop-color="#7c3aed"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${padding > 40 ? 0 : 110}" fill="url(#g)"/>
  <g transform="translate(256 256) scale(${1 - padding / 512}) translate(-256 -256)">
    <g stroke="#ffffff" stroke-width="34" stroke-linecap="round">
      <line x1="256" y1="178" x2="152" y2="318"/>
      <line x1="256" y1="178" x2="360" y2="318"/>
      <line x1="152" y1="318" x2="360" y2="318"/>
    </g>
    <circle cx="256" cy="178" r="56" fill="#ffffff"/>
    <circle cx="152" cy="318" r="56" fill="#ffffff"/>
    <circle cx="360" cy="318" r="56" fill="#ffffff"/>
  </g>
</svg>`;

const jobs = [
  ['icon-192.png', svg(0), 192],
  ['icon-512.png', svg(0), 512],
  ['icon-maskable-512.png', svg(90), 512],
  ['apple-touch-icon.png', svg(0), 180],
  ['favicon.png', svg(0), 32],
];

for (const [name, source, size] of jobs) {
  await sharp(Buffer.from(source)).resize(size, size).png().toFile(`${out}/${name}`);
  console.log('✓', name);
}

// PNG-in-ICO fallback for browsers that only look for favicon.ico
await sharp(Buffer.from(svg(0)))
  .resize(32, 32)
  .png()
  .toFile('src/app/favicon.ico');
console.log('✓ favicon.ico');
