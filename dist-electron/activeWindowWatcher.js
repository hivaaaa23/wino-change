"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startActiveWindowWatcher = startActiveWindowWatcher;
exports.stopActiveWindowWatcher = stopActiveWindowWatcher;
const child_process_1 = require("child_process");
const FOCUS_PROCESSES = new Set([
    'code',
    'code - insiders',
    'cursor',
    'windsurf',
    'devenv',
    'webstorm64',
    'pycharm64',
    'idea64',
    'rider64',
    'clion64',
    'sublime_text',
    'notepad++',
    'obsidian',
    'notion',
    'winword',
    'excel',
    'powerpnt',
    'onenote',
    'figma',
    'photoshop',
    'illustrator',
    'afterfx',
    'premiere',
    'blender',
    'unity',
    'godot',
    'acrobat',
    'acrord32',
    'foxitpdfreader',
    'zotero',
    'anki',
    'windowsterminal',
    'powershell',
    'pwsh',
    'cmd',
]);
const SOCIAL_PROCESSES = new Set([
    'telegram',
    'whatsapp',
    'discord',
    'instagram',
    'tiktok',
]);
const FOCUS_TITLE_RE = /\b(github|gitlab|stackoverflow|developer\.mozilla|mdn|docs\.google|notion|figma|localhost|coursera|udemy|leetcode|codepen|vercel|classroom|maktabkhooneh|faradars|quera|trello|jira|linear)\b|پروژه|کدنویسی|مطالعه|درس|آموزش|جزوه/i;
const SOCIAL_TITLE_RE = /\b(instagram|youtube|youtu\.be|tiktok|twitter|x\.com|reddit|twitch|aparat|netflix|sora|reels|shorts)\b|اینستاگرام|یوتیوب|تلگرام|آپارات|تیک‌تاک|اکسپلور/i;
const PS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class WinoWinInfo {
  [StructLayout(LayoutKind.Sequential)]
  public struct LASTINPUTINFO {
    public uint cbSize;
    public uint dwTime;
  }
  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")]
  public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
}
"@
while ($true) {
  $hwnd = [WinoWinInfo]::GetForegroundWindow()
  $procName = ""
  $winTitle = ""
  if ($hwnd -ne [IntPtr]::Zero) {
    [uint32]$pidOut = 0
    [void][WinoWinInfo]::GetWindowThreadProcessId($hwnd, [ref]$pidOut)
    if ($pidOut -gt 0) {
      $p = [System.Diagnostics.Process]::GetProcessById([int]$pidOut)
      if ($p) { $procName = $p.ProcessName }
    }
    $sb = New-Object System.Text.StringBuilder 256
    [void][WinoWinInfo]::GetWindowText($hwnd, $sb, 256)
    $winTitle = $sb.ToString()
  }
  $lii = New-Object WinoWinInfo+LASTINPUTINFO
  $lii.cbSize = [uint32][System.Runtime.InteropServices.Marshal]::SizeOf($lii)
  $activeInput = 0
  if ([WinoWinInfo]::GetLastInputInfo([ref]$lii)) {
    $tick = [uint32]([Environment]::TickCount -band 0xFFFFFFFF)
    $idle = $tick - $lii.dwTime
    if ($idle -lt 2200) { $activeInput = 1 }
  }
  $cleanTitle = ($winTitle -replace "[\\r\\n\\t|]+", " ").Trim()
  [Console]::Out.WriteLine("$procName|$activeInput|$cleanTitle")
  [Console]::Out.Flush()
  Start-Sleep -Seconds 3
}
`;
function classifyWindow(procName, title) {
    const proc = procName.trim().toLowerCase();
    if (!proc || proc === 'wino' || proc === 'electron' || proc === 'explorer' || proc === 'searchhost') {
        return 'neutral';
    }
    if (FOCUS_PROCESSES.has(proc))
        return 'focus';
    if (SOCIAL_PROCESSES.has(proc))
        return 'social';
    if (SOCIAL_TITLE_RE.test(title))
        return 'social';
    if (FOCUS_TITLE_RE.test(title))
        return 'focus';
    return 'neutral';
}
let child = null;
let lastKey = '';
function startActiveWindowWatcher(onChange) {
    if (process.platform !== 'win32' || child)
        return;
    try {
        const encoded = Buffer.from(PS_SCRIPT, 'utf16le').toString('base64');
        child = (0, child_process_1.spawn)('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
        let buffer = '';
        child.stdout?.on('data', (chunk) => {
            buffer += chunk.toString('utf8');
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() || '';
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed)
                    continue;
                const firstSep = trimmed.indexOf('|');
                if (firstSep === -1)
                    continue;
                const secondSep = trimmed.indexOf('|', firstSep + 1);
                if (secondSep === -1)
                    continue;
                const appName = trimmed.slice(0, firstSep).trim();
                const isActiveInput = trimmed.slice(firstSep + 1, secondSep).trim() === '1';
                const title = trimmed.slice(secondSep + 1).trim();
                const category = classifyWindow(appName, title);
                const nextKey = `${category}|${appName.toLowerCase()}|${isActiveInput ? 1 : 0}`;
                if (nextKey !== lastKey) {
                    lastKey = nextKey;
                    onChange({ category, appName, title, isActiveInput });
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
function stopActiveWindowWatcher() {
    if (child) {
        try {
            child.kill();
        }
        catch {
            // ignore
        }
        child = null;
    }
    lastKey = '';
}
