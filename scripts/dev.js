#!/usr/bin/env node
import { spawn } from 'child_process';
import http from 'http';

console.log('Starting NOVA Desktop Buddy development environment...');

// 1. Start Vite development server on port 3000
const vite = spawn('npx', ['vite', '--port=3000', '--host=0.0.0.0'], {
  stdio: 'inherit',
  shell: true,
  env: process.env,
});

vite.on('error', (err) => {
  console.error('Vite failed to start:', err);
});

// Check if running in a desktop interactive environment
const isWindows = process.platform === 'win32';
const hasDisplay = Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY || isWindows);
const isCloudContainer = Boolean(process.env.APP_URL && !isWindows);

if (hasDisplay && !isCloudContainer) {
  console.log('Desktop display detected. Compiling Electron and launching native window...');

  // Wait for Vite port 3000 to be ready
  const pollVite = () => {
    const req = http.get('http://127.0.0.1:3000', () => {
      // Vite is ready! Compile electron typescript and launch Electron
      const compile = spawn(
        'npx tsc -p tsconfig.electron.json && node scripts/ensure-electron-cjs.js',
        [],
        {
          stdio: 'inherit',
          shell: true,
        }
      );

      compile.on('close', (code) => {
        if (code === 0) {
          console.log('Launching NOVA Desktop Buddy Electron application...');
          const electron = spawn('npx', ['electron', '.'], {
            stdio: 'inherit',
            shell: true,
            env: { ...process.env, NODE_ENV: 'development' },
          });

          electron.on('close', () => {
            console.log('Electron closed. Terminating dev session.');
            vite.kill();
            process.exit(0);
          });
        }
      });
    });

    req.on('error', () => {
      setTimeout(pollVite, 500);
    });
  };

  setTimeout(pollVite, 1000);
} else {
  console.log('Vite server running on http://localhost:3000');
}

process.on('SIGINT', () => {
  vite.kill();
  process.exit(0);
});
process.on('SIGTERM', () => {
  vite.kill();
  process.exit(0);
});
