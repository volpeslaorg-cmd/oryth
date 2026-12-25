// Builds the Android launcher icon and splash PNGs from the SVG sources in assets/.
// Usage: node scripts/make-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'assets');

await sharp(path.join(assets, 'icon.svg')).resize(1024, 1024).png().toFile(path.join(assets, 'icon.png'));
await sharp(path.join(assets, 'splash.svg')).resize(2732, 2732).png().toFile(path.join(assets, 'splash.png'));
fs.copyFileSync(path.join(assets, 'splash.png'), path.join(assets, 'splash-dark.png'));
console.log('assets generated: icon.png, splash.png, splash-dark.png');
