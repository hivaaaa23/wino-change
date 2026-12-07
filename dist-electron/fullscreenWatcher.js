"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startFullscreenWatcher = startFullscreenWatcher;
exports.stopFullscreenWatcher = stopFullscreenWatcher;
const child_process_1 = require("child_process");
/**
 * Detects "a fullscreen app / game / presentation is running" on Windows.
 *
 * It uses the same Windows API that Teams/Slack use to decide when NOT to disturb you
 * (SHQueryUserNotificationState). One small hidden PowerShell process is started ONCE and
 * prints the state every few seconds, so it costs almost nothing (no repeated spawning).
 *
 * States: 2 = fullscreen app, 3 = fullscreen Direct3D game, 4 = presentation mode.
 */
const PS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @"
using System.Runtime.InteropServices;
public class WinoQs {
  [DllImport("shell32.dll")]
  public static extern int SHQueryUserNotificationState(out int state);
}
"@
while ($true) {
  $s = 0
  [void][WinoQs]::SHQueryUserNotificationState([ref]$s)
  [Console]::Out.WriteLine($s)
  [Console]::Out.Flush()
  Start-Sleep -Seconds 4
}
`;
let child = null;
let current = false;
let pendingEnter = 0;
function startFullscreenWatcher(onChange) {
    if (process.platform !== 'win32' || child)
        return;
    try {
        const encoded = Buffer.from(PS_SCRIPT, 'utf16le').toString('base64');
        child = (0, child_process_1.spawn)('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
        let buffer = '';
        child.stdout?.on('data', (chunk) => {
            buffer += chunk.toString();
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() || '';
            for (const line of lines) {
                const state = parseInt(line.trim(), 10);
                if (Number.isNaN(state))
                    continue;
                const isFullscreen = state === 2 || state === 3 || state === 4;
                if (isFullscreen && !current) {
                    // Need 2 readings in a row (~8s) so a quick flicker doesn't hide the character
                    pendingEnter++;
                    if (pendingEnter >= 2) {
                        current = true;
                        pendingEnter = 0;
                        onChange(true);
                    }
                }
                else if (!isFullscreen) {
                    pendingEnter = 0;
                    if (current) {
                        current = false;
                        onChange(false);
                    }
                }
            }
        });
        child.on('exit', () => {
            child = null;
        });
        child.on('error', () => {
            child = null;
        });
    }
    catch {
        child = null;
    }
}
function stopFullscreenWatcher() {
    if (child) {
        try {
            child.kill();
        }
        catch {
            // ignore
        }
        child = null;
    }
}
