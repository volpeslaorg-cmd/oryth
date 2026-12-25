// Builds the Android launcher icon and splash PNGs from the supplied ORYTH emblem.
// Usage: node scripts/make-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'assets');
const suppliedIcon = path.join(assets, 'oryth-launcher.jpg');

await sharp(suppliedIcon, { failOn: 'none' }).resize(1024, 1024, { fit: 'contain', background: '#ffffff' }).png().toFile(path.join(assets, 'icon.png'));
await sharp(path.join(assets, 'splash.svg')).resize(2732, 2732).png().toFile(path.join(assets, 'splash.png'));
fs.copyFileSync(path.join(assets, 'splash.png'), path.join(assets, 'splash-dark.png'));
console.log('assets generated: supplied launcher icon, splash.png, splash-dark.png');
