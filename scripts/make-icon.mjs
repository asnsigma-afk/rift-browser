// Builds build/icon.png and build/icon.ico from build/icon.svg.
// Run with: npm run icons
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = await readFile(path.join(root, 'build', 'icon.svg'));
const sizes = [16, 24, 32, 48, 64, 128, 256];

const pngs = [];
for (const size of sizes) {
  pngs.push(await sharp(svg, { density: 384 }).resize(size, size).png().toBuffer());
}

await writeFile(path.join(root, 'build', 'icon.png'), pngs[pngs.length - 1]);
await writeFile(path.join(root, 'build', 'icon.ico'), await pngToIco(pngs));
console.log(`Wrote build/icon.png and build/icon.ico (${sizes.join(', ')} px)`);
