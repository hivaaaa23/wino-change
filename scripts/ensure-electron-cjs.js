import fs from 'fs';
import path from 'path';

const outDir = path.resolve('dist-electron');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, 'package.json'),
  JSON.stringify({ type: 'commonjs' }, null, 2) + '\n',
  'utf-8'
);
