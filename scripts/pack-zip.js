import { execSync } from 'child_process';
import path from 'path';

console.log('Packaging project into NOVA-Desktop-Buddy.zip...');
try {
  execSync('python3 scripts/pack-zip.py', { stdio: 'inherit' });
  console.log('ZIP archive ready at public/NOVA-Desktop-Buddy.zip');
} catch (err) {
  console.error('Failed to create ZIP package:', err);
  process.exit(1);
}
