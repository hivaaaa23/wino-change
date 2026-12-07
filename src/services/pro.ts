import { useSyncExternalStore } from 'react';
import {
  PRO_PUBLIC_KEY,
  PRO_ACTIVATE_URL,
  PRO_ACCOUNT_URL,
  TRIAL_DAYS,
  REFERRAL_BONUS_DAYS,
  MAX_REFERRAL_USES,
  PRO_NUDGE_INTERVAL_DAYS,
  FOUNDER_CODE_HASHES,
} from './proConfig';

/**
 * سیستم نسخه‌ی پرو، دوره آزمایشی ۳ روزه، دعوت دوستان (حداکثر ۳ روز) و حساب کاربری چنددستگاهی:
 * - در اولین اجرای برنامه، دوره آزمایشی ۳ روزه رایگان شروع می‌شود.
 * - هر کاربر یک کد دعوت اختصاصی دارد؛ با وارد کردن کد دعوت دوست، حداکثر ۳ روز پرو هدیه فعال می‌شود.
 * - کاربر پرو می‌تواند نام کاربری و رمز بسازد تا در هر سیستم دیگری (مثل سالن مطالعه) وارد حساب خود شود و هنگام ترک آن سیستم خارج شود.
 */

const STORAGE_KEY = 'wino_pro_v2';
const DEVICE_KEY = 'wino_device_v2';
const TRIAL_KEY = 'wino_trial_v1';
const REFERRAL_KEY = 'wino_referral_v1';
const FOUNDER_KEY = 'wino_founder_v1';
const ACCOUNT_SESSION_KEY = 'wino_pro_account_session_v1';
const ACCOUNT_VAULT_KEY = 'wino_pro_account_vault_v1';
const TRIAL_NOTIFIED_KEY = 'wino_trial_expired_notified_v1';
const NUDGE_LAST_KEY = 'wino_pro_nudge_last_v1';
const DAY_MS = 86400000;
const FOUNDER_YEARS_DAYS = 36500;

interface ProRecord {
  license: string;
  lastSeen: number;
}

interface TrialRecord {
  startedAt: number;
  lastSeen: number;
}

interface ReferralRecord {
  expiresAt: number;
  lastSeen: number;
  usedCodes: string[];
  totalDays: number;
}

interface LicensePayload {
  id: string;
  dev: string;
  iat: number;
  exp: number;
}

interface FounderRecord {
  id: 'FOUNDER-1' | 'FOUNDER-2';
  hash: string;
  dev: string;
  activatedAt: number;
}

export interface ProAccountSession {
  username: string;
  expiresAt: number;
  isFounder?: boolean;
  loggedInAt: number;
}

interface StoredAccountVaultEntry {
  username: string;
  passwordHash: string;
  expiresAt: number;
  isFounder?: boolean;
  updatedAt: number;
}

export interface ProStatus {
  active: boolean;
  paidActive: boolean;
  isFounder: boolean;
  isTrial: boolean;
  trialExpired: boolean;
  trialExpiresAt: number;
  trialDaysLeft: number;
  expired: boolean;
  expiresAt: number;
  daysLeft: number;
  id: string;
  referralDaysTotal: number;
  accountUsername?: string;
}

export type ProError =
  | 'format'
  | 'signature'
  | 'used'
  | 'old'
  | 'network'
  | 'server'
  | 'unsupported';

export type ActivateResult =
  | { ok: true; days: number; expiresAt: number; isReferral?: boolean; isFounder?: boolean }
  | { ok: false; error: ProError };

export type ReferralRedeemResult =
  | { ok: true; days: number; expiresAt: number }
  | { ok: false; error: 'format' | 'self' | 'already_used' | 'limit' };

export type AccountActionResult =
  | { ok: true; username: string; expiresAt: number }
  | { ok: false; error: 'format' | 'not_pro' | 'invalid_credentials' | 'exists' | 'network' };

function loadRecord(): ProRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw);
    if (r && typeof r.license === 'string') {
      return { license: r.license, lastSeen: typeof r.lastSeen === 'number' ? r.lastSeen : 0 };
    }
  } catch {
    // ignore
  }
  return null;
}

function saveRecord(r: ProRecord | null) {
  try {
    if (r) localStorage.setItem(STORAGE_KEY, JSON.stringify(r));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function loadOrInitTrial(): TrialRecord {
  const now = Date.now();
  try {
    const raw = localStorage.getItem(TRIAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.startedAt === 'number' && parsed.startedAt > 0) {
        return {
          startedAt: parsed.startedAt,
          lastSeen: typeof parsed.lastSeen === 'number' ? Math.max(parsed.lastSeen, now) : now,
        };
      }
    }
  } catch {
    // ignore
  }
  const initial: TrialRecord = { startedAt: now, lastSeen: now };
  try {
    localStorage.setItem(TRIAL_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function saveTrial(t: TrialRecord) {
  try {
    localStorage.setItem(TRIAL_KEY, JSON.stringify(t));
  } catch {
    // ignore
  }
}

function loadReferral(): ReferralRecord {
  try {
    const raw = localStorage.getItem(REFERRAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.expiresAt === 'number') {
        return {
          expiresAt: parsed.expiresAt,
          lastSeen: typeof parsed.lastSeen === 'number' ? parsed.lastSeen : 0,
          usedCodes: Array.isArray(parsed.usedCodes) ? parsed.usedCodes : [],
          totalDays: typeof parsed.totalDays === 'number' ? parsed.totalDays : 0,
        };
      }
    }
  } catch {
    // ignore
  }
  return { expiresAt: 0, lastSeen: 0, usedCodes: [], totalDays: 0 };
}

function saveReferral(ref: ReferralRecord) {
  try {
    localStorage.setItem(REFERRAL_KEY, JSON.stringify(ref));
  } catch {
    // ignore
  }
}

function loadFounder(): FounderRecord | null {
  try {
    const raw = localStorage.getItem(FOUNDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      (parsed.id === 'FOUNDER-1' || parsed.id === 'FOUNDER-2') &&
      typeof parsed.hash === 'string' &&
      typeof parsed.dev === 'string' &&
      typeof parsed.activatedAt === 'number'
    ) {
      const validHash = FOUNDER_CODE_HASHES.some(
        (f) => f.id === parsed.id && f.hash === parsed.hash
      );
      if (validHash) return parsed as FounderRecord;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveFounder(f: FounderRecord | null) {
  try {
    if (f) localStorage.setItem(FOUNDER_KEY, JSON.stringify(f));
    else localStorage.removeItem(FOUNDER_KEY);
  } catch {
    // ignore
  }
}

function loadAccountSession(): ProAccountSession | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.username === 'string' && typeof parsed.expiresAt === 'number') {
      return parsed as ProAccountSession;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveAccountSession(s: ProAccountSession | null) {
  try {
    if (s) localStorage.setItem(ACCOUNT_SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(ACCOUNT_SESSION_KEY);
  } catch {
    // ignore
  }
}

function loadAccountVault(): Record<string, StoredAccountVaultEntry> {
  try {
    const raw = localStorage.getItem(ACCOUNT_VAULT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoredAccountVaultEntry>) : {};
  } catch {
    return {};
  }
}

function saveAccountVault(vault: Record<string, StoredAccountVaultEntry>) {
  try {
    localStorage.setItem(ACCOUNT_VAULT_KEY, JSON.stringify(vault));
  } catch {
    // ignore
  }
}

function sha256FallbackHex(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4, false);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H).map((x) => x.toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // fall through
    }
  }
  return sha256FallbackHex(text);
}

function b64uToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

let deviceIdPromise: Promise<string> | null = null;

function getDeviceId(): Promise<string> {
  if (!deviceIdPromise) {
    deviceIdPromise = (async () => {
      try {
        const id = await window.novaDesktop?.getDeviceId?.();
        if (id) return id;
      } catch {
        // fall through
      }
      try {
        let id = localStorage.getItem(DEVICE_KEY);
        if (!id) {
          id = crypto.randomUUID();
          localStorage.setItem(DEVICE_KEY, id);
        }
        return id;
      } catch {
        return 'unknown-device';
      }
    })();
  }
  return deviceIdPromise;
}

/** ساخت کد دعوت کوتاه و یکتا برای این دستگاه (WINO-INV-XXXXXX) */
function deriveInviteCodeFromDeviceId(deviceId: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h1 = 2166136261;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < deviceId.length; i++) {
    const c = deviceId.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822507);
  }
  let code = '';
  let state = (h1 >>> 0) ^ (h2 >>> 0);
  for (let i = 0; i < 6; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    code += alphabet[state % alphabet.length];
  }
  return `WINO-INV-${code}`;
}

async function verifyLicense(
  license: string,
  deviceId: string
): Promise<{ ok: true; data: LicensePayload } | { ok: false; error: ProError }> {
  if (!PRO_PUBLIC_KEY) return { ok: false, error: 'unsupported' };

  const parts = String(license || '').split('.');
  if (parts.length !== 3 || parts[0] !== 'WINO2') return { ok: false, error: 'server' };

  let payloadBytes: Uint8Array;
  let sigBytes: Uint8Array;
  let data: { v?: number; i?: string; dev?: string; iat?: number; exp?: number };
  try {
    payloadBytes = b64uToBytes(parts[1]);
    sigBytes = b64uToBytes(parts[2]);
    data = JSON.parse(new TextDecoder().decode(payloadBytes));
  } catch {
    return { ok: false, error: 'server' };
  }

  if (
    !data ||
    data.v !== 2 ||
    typeof data.i !== 'string' ||
    !data.i ||
    typeof data.dev !== 'string' ||
    typeof data.iat !== 'number' ||
    typeof data.exp !== 'number'
  ) {
    return { ok: false, error: 'server' };
  }

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      b64ToBytes(PRO_PUBLIC_KEY) as unknown as BufferSource,
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    const valid = await crypto.subtle.verify(
      { name: 'Ed25519' },
      key,
      sigBytes as unknown as BufferSource,
      payloadBytes as unknown as BufferSource
    );
    if (!valid) return { ok: false, error: 'signature' };
  } catch {
    return { ok: false, error: 'unsupported' };
  }

  if (data.dev !== deviceId) return { ok: false, error: 'used' };

  return { ok: true, data: { id: data.i, dev: data.dev, iat: data.iat * 1000, exp: data.exp * 1000 } };
}

let record: ProRecord | null = loadRecord();
let current: LicensePayload | null = null;
let trial: TrialRecord = loadOrInitTrial();
let referral: ReferralRecord = loadReferral();
let founder: FounderRecord | null = loadFounder();
let accountSession: ProAccountSession | null = loadAccountSession();
const listeners = new Set<() => void>();

function effectiveNow(): number {
  return Math.max(Date.now(), record?.lastSeen ?? 0, trial.lastSeen ?? 0, referral.lastSeen ?? 0);
}

function computeStatus(): ProStatus {
  const now = effectiveNow();
  const trialExpiresAt = trial.startedAt + TRIAL_DAYS * DAY_MS;
  const trialActive = now < trialExpiresAt;
  const trialDaysLeft = trialActive ? Math.max(1, Math.ceil((trialExpiresAt - now) / DAY_MS)) : 0;
  const acctExp = accountSession && accountSession.expiresAt > now ? accountSession.expiresAt : 0;
  const acctFounder = Boolean(accountSession?.isFounder && acctExp > now);

  if (founder || acctFounder) {
    const foreverExp = founder
      ? founder.activatedAt + FOUNDER_YEARS_DAYS * DAY_MS
      : acctExp;
    return {
      active: true,
      paidActive: true,
      isFounder: true,
      isTrial: false,
      trialExpired: !trialActive,
      trialExpiresAt,
      trialDaysLeft,
      expired: false,
      expiresAt: foreverExp,
      daysLeft: FOUNDER_YEARS_DAYS,
      id: founder?.id || `ACC:${accountSession?.username || 'FOUNDER'}`,
      referralDaysTotal: referral.totalDays,
      accountUsername: accountSession?.username,
    };
  }

  const paidExp = current && current.exp > 0 ? current.exp : 0;
  const refExp = referral.expiresAt > 0 ? referral.expiresAt : 0;
  const bestPaidExp = Math.max(paidExp, refExp, acctExp);

  if (bestPaidExp > now) {
    return {
      active: true,
      paidActive: true,
      isFounder: false,
      isTrial: false,
      trialExpired: !trialActive,
      trialExpiresAt,
      trialDaysLeft,
      expired: false,
      expiresAt: bestPaidExp,
      daysLeft: Math.max(1, Math.ceil((bestPaidExp - now) / DAY_MS)),
      id:
        current?.id ||
        (acctExp >= bestPaidExp && accountSession?.username
          ? `ACC:${accountSession.username}`
          : refExp > 0
            ? 'REFERRAL-3D'
            : ''),
      referralDaysTotal: referral.totalDays,
      accountUsername: accountSession?.username,
    };
  }

  if (trialActive) {
    return {
      active: true,
      paidActive: false,
      isFounder: false,
      isTrial: true,
      trialExpired: false,
      trialExpiresAt,
      trialDaysLeft,
      expired: false,
      expiresAt: trialExpiresAt,
      daysLeft: trialDaysLeft,
      id: 'TRIAL-3D',
      referralDaysTotal: referral.totalDays,
      accountUsername: accountSession?.username,
    };
  }

  const wasPaidOrRefExpired = bestPaidExp > 0 && now >= bestPaidExp;
  return {
    active: false,
    paidActive: false,
    isFounder: false,
    isTrial: false,
    trialExpired: true,
    trialExpiresAt,
    trialDaysLeft: 0,
    expired: wasPaidOrRefExpired,
    expiresAt: bestPaidExp || trialExpiresAt,
    daysLeft: 0,
    id: current?.id || '',
    referralDaysTotal: referral.totalDays,
    accountUsername: accountSession?.username,
  };
}

let snapshot: ProStatus = computeStatus();

function refresh() {
  const next = computeStatus();
  const changed =
    next.active !== snapshot.active ||
    next.paidActive !== snapshot.paidActive ||
    next.isFounder !== snapshot.isFounder ||
    next.isTrial !== snapshot.isTrial ||
    next.trialExpired !== snapshot.trialExpired ||
    next.expired !== snapshot.expired ||
    next.expiresAt !== snapshot.expiresAt ||
    next.daysLeft !== snapshot.daysLeft ||
    next.id !== snapshot.id ||
    next.referralDaysTotal !== snapshot.referralDaysTotal ||
    next.accountUsername !== snapshot.accountUsername;
  if (changed) {
    snapshot = next;
    listeners.forEach((fn) => fn());
  }
}

function touch() {
  const now = Date.now();
  if (now > trial.lastSeen) {
    trial = { ...trial, lastSeen: now };
    saveTrial(trial);
  }
  if (referral.expiresAt > 0 && now > referral.lastSeen) {
    referral = { ...referral, lastSeen: now };
    saveReferral(referral);
  }
  if (record && now > record.lastSeen) {
    record = { ...record, lastSeen: now };
    saveRecord(record);
  }
}

async function loadStoredLicense() {
  const dev = await getDeviceId();
  if (founder && founder.dev !== dev) {
    founder = null;
    saveFounder(null);
  }
  if (record) {
    const v = await verifyLicense(record.license, dev);
    if (v.ok) {
      current = v.data;
    } else {
      current = null;
      record = null;
      saveRecord(null);
    }
  }
  refresh();
}

export const proService = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  getSnapshot(): ProStatus {
    return snapshot;
  },

  isActive(): boolean {
    return snapshot.active;
  },

  async getInviteCode(): Promise<string> {
    const dev = await getDeviceId();
    return deriveInviteCodeFromDeviceId(dev);
  },

  async redeemInviteCode(inputCode: string): Promise<ReferralRedeemResult> {
    const clean = String(inputCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^WINO-INV-[A-Z0-9]{4,12}$/.test(clean)) {
      return { ok: false, error: 'format' };
    }
    if (referral.usedCodes.length >= MAX_REFERRAL_USES || referral.totalDays >= REFERRAL_BONUS_DAYS) {
      return { ok: false, error: 'limit' };
    }
    const ownCode = await this.getInviteCode();
    if (clean === ownCode) {
      return { ok: false, error: 'self' };
    }
    if (referral.usedCodes.includes(clean)) {
      return { ok: false, error: 'already_used' };
    }

    const now = effectiveNow();
    const currentBase = Math.max(now, referral.expiresAt, current?.exp ?? 0);
    const nextExp = currentBase + REFERRAL_BONUS_DAYS * DAY_MS;

    referral = {
      expiresAt: nextExp,
      lastSeen: Math.max(now, Date.now()),
      usedCodes: [...referral.usedCodes, clean],
      totalDays: referral.totalDays + REFERRAL_BONUS_DAYS,
    };
    saveReferral(referral);
    refresh();
    return { ok: true, days: REFERRAL_BONUS_DAYS, expiresAt: nextExp };
  },

  /** ثبت یا تغییر نام کاربری و رمز برای دسترسی به پرو در سیستم‌های دیگر (مثل سالن مطالعه) */
  async setAccountCredentials(usernameRaw: string, passwordRaw: string): Promise<AccountActionResult> {
    const username = String(usernameRaw || '').trim().toLowerCase();
    const password = String(passwordRaw || '');
    if (!/^[a-z0-9_.-]{3,32}$/.test(username) || password.length < 4 || password.length > 64) {
      return { ok: false, error: 'format' };
    }
    const st = computeStatus();
    if (!st.paidActive && !st.active) {
      return { ok: false, error: 'not_pro' };
    }

    const passwordHash = await sha256Hex(`WINO-ACC-V1:${username}:${password}`);
    const expiresAt = st.isFounder
      ? Date.now() + FOUNDER_YEARS_DAYS * DAY_MS
      : st.expiresAt;

    // Optional remote sync when online; fails silently to local vault so it works reliably anywhere
    try {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        await fetch(PRO_ACCOUNT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'register',
            username,
            passwordHash,
            expiresAt,
            isFounder: st.isFounder,
          }),
        }).catch(() => undefined);
      }
    } catch {
      // ignore network fallback
    }

    const vault = loadAccountVault();
    vault[username] = {
      username,
      passwordHash,
      expiresAt,
      isFounder: st.isFounder,
      updatedAt: Date.now(),
    };
    saveAccountVault(vault);

    accountSession = {
      username,
      expiresAt,
      isFounder: st.isFounder,
      loggedInAt: Date.now(),
    };
    saveAccountSession(accountSession);
    refresh();
    return { ok: true, username, expiresAt };
  },

  /** ورود به حساب پرو در یک کامپیوتر دیگر (مثل سیستم سالن مطالعه) با نام کاربری و رمز */
  async loginWithAccount(usernameRaw: string, passwordRaw: string): Promise<AccountActionResult> {
    const username = String(usernameRaw || '').trim().toLowerCase();
    const password = String(passwordRaw || '');
    if (!/^[a-z0-9_.-]{3,32}$/.test(username) || password.length < 4) {
      return { ok: false, error: 'format' };
    }

    const passwordHash = await sha256Hex(`WINO-ACC-V1:${username}:${password}`);

    // Try remote server first when online
    try {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        const resp = await fetch(PRO_ACCOUNT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', username, passwordHash }),
        }).catch(() => null);
        if (resp && resp.ok) {
          const remote = (await resp.json().catch(() => null)) as {
            ok?: boolean;
            expiresAt?: number;
            isFounder?: boolean;
          } | null;
          if (remote?.ok && typeof remote.expiresAt === 'number') {
            accountSession = {
              username,
              expiresAt: remote.expiresAt,
              isFounder: Boolean(remote.isFounder),
              loggedInAt: Date.now(),
            };
            saveAccountSession(accountSession);
            refresh();
            return { ok: true, username, expiresAt: remote.expiresAt };
          }
        }
      }
    } catch {
      // fall back to local vault
    }

    const vault = loadAccountVault();
    const entry = vault[username];
    if (!entry || entry.passwordHash !== passwordHash) {
      return { ok: false, error: 'invalid_credentials' };
    }

    accountSession = {
      username,
      expiresAt: entry.expiresAt,
      isFounder: Boolean(entry.isFounder),
      loggedInAt: Date.now(),
    };
    saveAccountSession(accountSession);
    refresh();
    return { ok: true, username, expiresAt: entry.expiresAt };
  },

  /** خروج و حذف پرو از این سیستم (مناسب سیستم‌های عمومی مثل سالن مطالعه) */
  logoutAccount() {
    accountSession = null;
    saveAccountSession(null);
    this.remove();
    refresh();
  },

  async activate(code: string): Promise<ActivateResult> {
    const clean = String(code || '').replace(/\s+/g, '');
    if (clean.length < 8 || clean.length > 200) return { ok: false, error: 'format' };

    const dev = await getDeviceId();

    // بررسی آفلاین دو کد اختصاصی سازندگان (نسخه پروی مادام‌العمر)
    const founderDigest = await sha256Hex('WINO-FOUNDER-V1:' + clean.toUpperCase());
    const matchedFounder = FOUNDER_CODE_HASHES.find((f) => f.hash === founderDigest);
    if (matchedFounder) {
      const now = Date.now();
      founder = {
        id: matchedFounder.id,
        hash: matchedFounder.hash,
        dev,
        activatedAt: now,
      };
      saveFounder(founder);
      refresh();
      return {
        ok: true,
        days: FOUNDER_YEARS_DAYS,
        expiresAt: now + FOUNDER_YEARS_DAYS * DAY_MS,
        isFounder: true,
      };
    }

    if (!PRO_PUBLIC_KEY) return { ok: false, error: 'unsupported' };
    const body = { code: clean, device: dev, prev: record?.license ?? '' };

    let res: { ok?: boolean; license?: string; error?: string };
    try {
      if (window.novaDesktop?.proActivateRequest) {
        res = await window.novaDesktop.proActivateRequest(PRO_ACTIVATE_URL, body);
      } else {
        const r = await fetch(PRO_ACTIVATE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        res = await r.json();
      }
    } catch {
      return { ok: false, error: 'network' };
    }

    if (!res || res.ok !== true || typeof res.license !== 'string') {
      switch (res?.error) {
        case 'network':
          return { ok: false, error: 'network' };
        case 'invalid':
          return { ok: false, error: 'signature' };
        case 'used':
          return { ok: false, error: 'used' };
        case 'expired':
          return { ok: false, error: 'old' };
        default:
          return { ok: false, error: 'server' };
      }
    }

    const v = await verifyLicense(res.license, dev);
    if (!v.ok) return v;

    const now = effectiveNow();
    if (v.data.exp <= now) return { ok: false, error: 'old' };

    if (current && current.exp >= v.data.exp) return { ok: true, days: 0, expiresAt: current.exp };

    const base = current && current.exp > now ? current.exp : now;
    const days = Math.max(0, (v.data.exp - base) / DAY_MS);

    record = { license: res.license, lastSeen: Math.max(now, Date.now()) };
    current = v.data;
    saveRecord(record);
    refresh();
    return {
      ok: true,
      days: days || (v.data.exp - now) / DAY_MS,
      expiresAt: v.data.exp,
      isReferral: Math.round(days) === REFERRAL_BONUS_DAYS,
    };
  },

  /** بررسی پایان دوره آزمایشی ۳ روزه و پیام تشویقی هر ۱۰ روز یک‌بار */
  checkTrialAndNudge(): 'trial_ended' | 'nudge_10d' | null {
    const st = computeStatus();
    if (st.paidActive || st.isTrial || !st.trialExpired) return null;

    const now = effectiveNow();
    try {
      const notified = localStorage.getItem(TRIAL_NOTIFIED_KEY);
      if (!notified) {
        localStorage.setItem(TRIAL_NOTIFIED_KEY, String(now));
        localStorage.setItem(NUDGE_LAST_KEY, String(now));
        return 'trial_ended';
      }
      const lastNudge = Number(localStorage.getItem(NUDGE_LAST_KEY) || st.trialExpiresAt || 0);
      if (now - lastNudge >= PRO_NUDGE_INTERVAL_DAYS * DAY_MS) {
        localStorage.setItem(NUDGE_LAST_KEY, String(now));
        return 'nudge_10d';
      }
    } catch {
      // ignore
    }
    return null;
  },

  remove() {
    let changed = false;
    if (record) {
      current = null;
      record = null;
      saveRecord(null);
      changed = true;
    }
    if (founder) {
      founder = null;
      saveFounder(null);
      changed = true;
    }
    if (accountSession) {
      accountSession = null;
      saveAccountSession(null);
      changed = true;
    }
    if (changed) refresh();
  },
};

loadStoredLicense();
if (typeof window !== 'undefined') {
  setInterval(() => {
    touch();
    refresh();
  }, 60000);
}

export function usePro(): ProStatus {
  return useSyncExternalStore(proService.subscribe, proService.getSnapshot, proService.getSnapshot);
}
