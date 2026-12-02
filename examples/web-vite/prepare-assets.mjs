import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = join(import.meta.dirname, 'public');
await mkdir(join(publicDir, 'vendor'), { recursive: true });
await cp(
  dirname(fileURLToPath(import.meta.resolve('@sakutto/runtime-wllama/assets/wllama.js'))),
  join(publicDir, 'vendor', 'wllama'),
  { recursive: true },
);
await cp(
  dirname(fileURLToPath(import.meta.resolve('@sakutto/ocr/assets/pp-ocrv6-chars.txt'))),
  join(publicDir, 'ocr'),
  { recursive: true },
);
