// Builds Android launcher assets from the exact supplied ORYTH orbital emblem.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'assets');
const encodedIcon = path.join(assets, 'oryth-official-icon.webp.base64');
const decodedIcon = path.join(assets, 'oryth-official-icon.webp');
const iconPng = path.join(assets, 'icon.png');

if (!fs.existsSync(encodedIcon)) throw new Error('Official ORYTH launcher emblem source is missing.');
const encoded = fs.readFileSync(encodedIcon, 'utf8').replace(/\\s/g, '');
const imageBytes = Buffer.from(encoded, 'base64');
if (imageBytes.length < 1000 || imageBytes.subarray(0, 4).toString('ascii') !== 'RIFF' || imageBytes.subarray(8, 12).toString('ascii') !== 'WEBP') {
  throw new Error('Official ORYTH launcher emblem is not a valid WebP image.');
}
fs.writeFileSync(decodedIcon, imageBytes);

await sharp(decodedIcon)
  .resize(1024, 1024, { fit: 'contain', background: '#ffffff' })
  .png()
  .toFile(iconPng);

await sharp(path.join(assets, 'splash.svg')).resize(2732, 2732).png().toFile(path.join(assets, 'splash.png'));
fs.copyFileSync(path.join(assets, 'splash.png'), path.join(assets, 'splash-dark.png'));
console.log('assets generated from verified official ORYTH orbital emblem');
