import { createCipheriv, randomBytes } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const key = Buffer.from(process.env.PREMIUM_CONTENT_KEY || '', 'hex');
if (key.length !== 32) throw new Error('Set PREMIUM_CONTENT_KEY to a 32-byte hex key.');
const output = 'sealed-chapters';
mkdirSync(output, { recursive: true });
const folders = readdirSync('episodes').filter(name => /^\d+$/.test(name) && Number(name) > 5);
function seal(folder, filename, path) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(folder + '/' + filename));
  const original = readFileSync(path);
  const content = filename === 'index.html'
    ? Buffer.from(original.toString().replace(/(<img[^>]+src=")(?![./]|https?:)([^"]+)"/g,
      (_, attribute, source) => attribute + '/episodes/' + folder + '/' + source + '"'))
    : original;
  const encrypted = Buffer.concat([cipher.update(content), cipher.final()]);
  const destination = join(output, folder, filename + '.bin');
  mkdirSync(join(destination, '..'), { recursive: true });
  writeFileSync(destination, Buffer.concat([iv, cipher.getAuthTag(), encrypted]));
}
function visit(folder, relative = '') {
  for (const entry of readdirSync(join('episodes', folder, relative), { withFileTypes: true })) {
    const name = join(relative, entry.name);
    if (entry.isDirectory()) visit(folder, name);
    else if (/\.(html|webp|png|jpe?g|avif)$/i.test(name)) seal(folder, name, join('episodes', folder, name));
    else throw new Error('Unexpected premium file: ' + name);
  }
}
for (const folder of folders) {
  if (existsSync(join('episodes', folder, 'index.html'))) visit(folder);
}
