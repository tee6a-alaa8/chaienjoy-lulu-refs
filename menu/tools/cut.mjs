// يفصل العنصر عن خلفيته محلياً: node cut.mjs <مجلد الصور> <مجلد الناتج> [كل كم صورة] [البداية]
import { removeBackground } from '@imgly/background-removal-node';
import { readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const [src, dst, step = '1', from = '0'] = process.argv.slice(2);
mkdirSync(dst, { recursive: true });
const all = readdirSync(src).filter((f) => /\.(png|webp|jpg)$/.test(f)).sort();
for (let i = +from; i < all.length; i += +step) {
  const out = `${dst}/${all[i].replace(/\.\w+$/, '.png')}`;
  if (existsSync(out)) continue;
  const t = Date.now();
  const blob = await removeBackground(pathToFileURL(resolve(src, all[i])).href, { model: 'medium', output: { format: 'image/png' } });
  writeFileSync(out, Buffer.from(await blob.arrayBuffer()));
  console.log(all[i], Date.now() - t, 'ms');
}
