import { UPDATE_CHECK_URL } from './proConfig';

export const APP_VERSION = '1.2.0';

export interface UpdateCheckResult {
  checkedAt: number;
  online: boolean;
  hasUpdate: boolean;
  latestVersion: string;
  releaseNotesFa?: string;
  releaseNotesEn?: string;
  downloadUrl?: string;
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function checkForWinoUpdate(): Promise<UpdateCheckResult> {
  const checkedAt = Date.now();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      checkedAt,
      online: false,
      hasUpdate: false,
      latestVersion: APP_VERSION,
    };
  }

  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
    const res = await fetch(UPDATE_CHECK_URL, {
      method: 'GET',
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) {
      return { checkedAt, online: true, hasUpdate: false, latestVersion: APP_VERSION };
    }
    const data = (await res.json()) as {
      version?: string;
      notesFa?: string;
      notesEn?: string;
      downloadUrl?: string;
    };
    const latest = String(data?.version || APP_VERSION).trim();
    const hasUpdate = compareSemver(latest, APP_VERSION) > 0;
    return {
      checkedAt,
      online: true,
      hasUpdate,
      latestVersion: latest,
      releaseNotesFa: data?.notesFa,
      releaseNotesEn: data?.notesEn,
      downloadUrl: data?.downloadUrl || 'http://wino-buddy-desktop.ir/',
    };
  } catch {
    return {
      checkedAt,
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
      hasUpdate: false,
      latestVersion: APP_VERSION,
    };
  }
}
