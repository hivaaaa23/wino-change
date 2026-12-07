import React, { useEffect, useState } from 'react';
import {
  Crown,
  Check,
  Lock,
  KeyRound,
  Gift,
  Copy,
  Globe,
  Mail,
  Send,
  Wifi,
  UserCheck,
  LogOut,
  LogIn,
} from 'lucide-react';
import { ThemePalette } from '../../services/themes';
import { proService, usePro, ProError } from '../../services/pro';
import {
  PRO_BUY_URL,
  PRO_PLANS,
  SITE_URL,
  SUPPORT_EMAIL,
  SUPPORT_TELEGRAM,
  SUPPORT_TELEGRAM_URL,
} from '../../services/proConfig';
import { tr, getLang } from '../../services/lang';
import { formatJalaliDate, toPersianDigits } from '../../services/jalali';
import { schedulerEngine } from '../../services/scheduler';
import { storageService } from '../../services/storage';
import { WinarShop } from './WinarShop';

interface ProPanelProps {
  palette: ThemePalette;
  notice?: string | null;
}

const errorText = (e: ProError): string => {
  switch (e) {
    case 'format':
      return tr('کد درست نیست. کامل و بدون تغییر کپی‌اش کن.');
    case 'signature':
      return tr('این کد معتبر نیست.');
    case 'used':
      return tr('این کد روی یک دستگاه دیگه فعال شده.');
    case 'old':
      return tr('مهلت فعال‌سازی این کد تموم شده.');
    case 'network':
      return tr('برای فعال‌سازی اینترنت لازمه. اتصال رو چک کن و دوباره امتحان کن.');
    case 'server':
      return tr('سرور جواب درست نداد. کمی بعد دوباره امتحان کن.');
    default:
      return tr('این دستگاه نتونست کد رو بررسی کنه.');
  }
};

export const ProPanel: React.FC<ProPanelProps> = ({ palette, notice }) => {
  const pro = usePro();
  const isFa = getLang() === 'fa';
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [inviteCode, setInviteCode] = useState('WINO-INV-...');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [friendCode, setFriendCode] = useState('');
  const [refMsg, setRefMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Multi-device Pro account (for public/study-hall computers)
  const [acctMode, setAcctMode] = useState<'login' | 'create'>(pro.active ? 'create' : 'login');
  const [acctUsername, setAcctUsername] = useState(pro.accountUsername || '');
  const [acctPassword, setAcctPassword] = useState('');
  const [acctBusy, setAcctBusy] = useState(false);
  const [acctMsg, setAcctMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Reactive age profile snapshot for default shop tab
  const [storeSnap, setStoreSnap] = useState(() => storageService.getData().settings);

  useEffect(() => {
    return storageService.subscribe(() => {
      setStoreSnap(storageService.getData().settings);
    });
  }, []);

  useEffect(() => {
    proService.getInviteCode().then(setInviteCode);
  }, []);

  const features = [
    tr('مدل سه‌بعدی دلخواه'),
    tr('حالت‌های انیمیشنی پرشدن تایمر پومودورو'),
    tr('تم‌ها و رنگ‌بندی‌های اضافه'),
    tr('حالت‌های نورپردازی کاراکتر'),
    tr('تنظیم زوم، چرخش و روشنایی کاراکتر'),
    tr('گزارش کامل و نمودار روزانه و تقویم شمسی'),
    tr('یادآور سفارشی بدون محدودیت'),
    tr('حالت‌های ژست و انیمیشن اضافه'),
  ];

  const dateText = pro.expiresAt
    ? isFa
      ? formatJalaliDate(pro.expiresAt, { withYear: true })
      : new Date(pro.expiresAt).toLocaleDateString('en-US')
    : '';

  const openExternal = (url: string) => {
    if (window.novaDesktop?.openExternal) {
      window.novaDesktop.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleActivate = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    const res = await proService.activate(code);
    setBusy(false);
    if (res.ok) {
      setCode('');
      const successText = res.isFounder
        ? tr('خوش اومدی سازنده! نسخه‌ی پروی مادام‌العمر برات فعال شد.')
        : res.isReferral
          ? tr('یه دوست جدید اومد! ۳ روز پرو برات فعال شد.')
          : tr('پرو فعال شد. {n} روز اضافه شد.', { n: Math.round(res.days * 100) / 100 });
      setMsg({ ok: true, text: successText });
      if (res.isFounder || res.isReferral) {
        schedulerEngine.triggerCustomMessage(
          res.isFounder ? tr('نسخه‌ی پروی سازنده') : tr('هدیه دعوت دوستان'),
          successText,
          'cheer',
          'chime'
        );
      }
    } else {
      setMsg({ ok: false, text: errorText(res.error) });
    }
  };

  const handleRedeemInvite = async () => {
    if (!friendCode.trim()) return;
    const res = await proService.redeemInviteCode(friendCode);
    if (res.ok) {
      setFriendCode('');
      const successText = tr('یه دوست جدید اومد! ۳ روز پرو برات فعال شد.');
      setRefMsg({ ok: true, text: successText });
      schedulerEngine.triggerCustomMessage(
        tr('هدیه دعوت دوستان'),
        successText,
        'cheer',
        'chime'
      );
    } else {
      const errMap = {
        format: tr('فرمت کد دعوت درست نیست (مثال: WINO-INV-AB12CD).'),
        self: tr('نمی‌تونی کد دعوت خودت رو وارد کنی.'),
        already_used: tr('این کد دعوت قبلاً روی این دستگاه استفاده شده.'),
        limit: tr('سقف ۳ روز هدیه دعوت روی این دستگاه قبلاً دریافت شده است.'),
      };
      setRefMsg({ ok: false, text: errMap[res.error] });
    }
  };

  const handleCopyInvite = () => {
    navigator.clipboard?.writeText(inviteCode).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleAccountSubmit = async () => {
    if (acctBusy) return;
    setAcctBusy(true);
    setAcctMsg(null);
    const res =
      acctMode === 'create'
        ? await proService.setAccountCredentials(acctUsername, acctPassword)
        : await proService.loginWithAccount(acctUsername, acctPassword);
    setAcctBusy(false);

    if (res.ok) {
      setAcctPassword('');
      setAcctMsg({
        ok: true,
        text:
          acctMode === 'create'
            ? tr('حساب کاربری «{u}» ذخیره شد. در سیستم‌های دیگه می‌تونی باهاش وارد پرو بشی.', {
                u: res.username,
              })
            : tr('خوش اومدی {u}! نسخه‌ی پرو روی این سیستم فعال شد.', { u: res.username }),
      });
    } else {
      const errMap: Record<string, string> = {
        format: tr('نام کاربری (حداقل ۳ کاراکتر انگلیسی/عدد) و رمز (حداقل ۴ کاراکتر) را درست وارد کن.'),
        not_pro: tr('ابتدا باید اشتراک پرو روی این دستگاه فعال باشد.'),
        invalid_credentials: tr('نام کاربری یا رمز عبور اشتباه است.'),
        exists: tr('این نام کاربری قبلاً ثبت شده است.'),
        network: tr('خطا در ارتباط با سرور.'),
      };
      setAcctMsg({ ok: false, text: errMap[res.error] || tr('خطا در عملیات حساب کاربری.') });
    }
  };

  return (
    <div className="space-y-3">
      {notice && (
        <div
          className="px-3.5 py-2.5 rounded-2xl text-[11.5px] font-medium flex items-center gap-2 border"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            borderColor: 'rgba(245, 158, 11, 0.35)',
            color: '#B45309',
          }}
        >
          <Lock className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span className="dark:text-amber-200">{notice}</span>
        </div>
      )}

      {/* Status */}
      <div
        className="p-4 rounded-2xl border space-y-1.5"
        style={{
          background:
            'linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(217, 119, 6, 0.06), transparent)',
          borderColor: 'rgba(245, 158, 11, 0.35)',
        }}
      >
        <div className="flex items-center gap-2 font-semibold">
          <div className="w-7 h-7 rounded-xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center">
            <Crown className="w-4 h-4 text-amber-500" />
          </div>
          {pro.isFounder ? (
            <span className="text-amber-700 dark:text-amber-300">
              {tr('نسخه‌ی پروی سازنده فعاله (مادام‌العمر)')}
            </span>
          ) : pro.paidActive ? (
            <span className="text-amber-700 dark:text-amber-300">{tr('نسخه‌ی پرو فعاله')}</span>
          ) : pro.isTrial ? (
            <span>{tr('دوره آزمایشی ۳ روزه فعاله')}</span>
          ) : pro.expired ? (
            <span>{tr('اشتراک پرو تموم شده')}</span>
          ) : (
            <span>{tr('دوره آزمایشی ۳ روزه تموم شده')}</span>
          )}
        </div>
        {pro.active && (
          <p className="text-[11px] text-[#415A77] dark:text-[#778DA9]">
            {pro.isFounder ? (
              tr('دسترسی دائمی بدون نیاز به تمدید')
            ) : (
              <>
                {tr('{n} روز مونده', { n: isFa ? toPersianDigits(pro.daysLeft) : pro.daysLeft })} —{' '}
                {tr('تا')} {dateText}
              </>
            )}
          </p>
        )}
        {!pro.active && (
          <p className="text-[11px] text-[#415A77] dark:text-[#778DA9]">
            {tr(
              'دوره آزمایشی ۳ روزه‌ات تموم شد. برای ادامه، پرو رو فعال کن: ماهانه ۱۰۰ هزار تومان یا ۳ ماهه ۲۵۰ هزار تومان.'
            )}
          </p>
        )}
      </div>

      {/* Pricing Plans (Monthly & 3-Month only, NO Annual) */}
      <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
        <p className="font-semibold flex items-center gap-1.5">
          <Crown className="w-3.5 h-3.5 text-amber-500" />
          <span>{tr('پلن‌های اشتراک پرو')}</span>
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {PRO_PLANS.map((plan) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => openExternal(PRO_BUY_URL)}
              className="p-3 rounded-xl bg-white/90 dark:bg-[#0D1B2A] border border-amber-500/30 dark:border-amber-500/35 text-start hover:border-amber-500/70 transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-[11.5px]">
                  {isFa ? plan.titleFa : plan.titleEn}
                </span>
                {plan.badgeFa && (
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[9.5px] text-white font-semibold shadow-sm"
                    style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}
                  >
                    {isFa ? plan.badgeFa : plan.badgeEn}
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                {isFa ? plan.priceFa : plan.priceEn}
              </p>
            </button>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-[10.5px] text-[#415A77] dark:text-[#778DA9]">
          <Wifi className="w-3.5 h-3.5 shrink-0 text-sky-500" />
          <span>{tr('بار اول برای فعال‌سازی اینترنت لازمه و بعد از آن برنامه آفلاین کار می‌کنه.')}</span>
        </p>
      </div>

      {/* Friend Referral (max 3 days Pro gift) */}
      <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
        <p className="font-semibold flex items-center gap-1.5">
          <Gift className="w-3.5 h-3.5 text-emerald-500" />
          <span>{tr('دعوت دوستان (حداکثر ۳ روز پرو)')}</span>
        </p>
        <p className="text-[11px] text-[#415A77] dark:text-[#778DA9] leading-relaxed">
          {tr('دوستت رو دعوت کن. حداکثر ۳ روز پرو هدیه می‌گیری.')}
        </p>

        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70">
          <span className="text-[10.5px] text-[#415A77] dark:text-[#778DA9]">
            {tr('کد دعوت تو:')}
          </span>
          <div className="flex items-center gap-2">
            <code dir="ltr" className="text-[11px] font-mono font-semibold select-all">
              {inviteCode}
            </code>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium text-white cursor-pointer bg-emerald-600 hover:bg-emerald-700"
            >
              <Copy className="w-3 h-3" />
              <span>{copiedInvite ? tr('کپی شد') : tr('کپی')}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            dir="ltr"
            type="text"
            value={friendCode}
            onChange={(e) => setFriendCode(e.target.value)}
            placeholder="WINO-INV-XXXXXX"
            className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-mono focus:outline-none"
          />
          <button
            type="button"
            onClick={handleRedeemInvite}
            disabled={!friendCode.trim()}
            className="px-3.5 py-1.5 rounded-xl text-white text-[11px] font-medium cursor-pointer disabled:opacity-50 bg-emerald-600 hover:bg-emerald-700"
          >
            {tr('ثبت کد دعوت')}
          </button>
        </div>

        {refMsg && (
          <p
            className="text-[11px] font-medium"
            style={{ color: refMsg.ok ? '#3F7D6B' : '#9E6270' }}
          >
            {refMsg.text}
          </p>
        )}
      </div>

      {/* Features */}
      <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
        <p className="font-semibold">{tr('امکانات پرو')}</p>
        <ul className="space-y-1.5">
          {features.map((f) => (
            <li key={f} className="flex items-center gap-2 text-[11.5px]">
              <Check className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Activation Code */}
      <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
        <p className="font-semibold flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5 text-amber-500" />
          <span>{tr('وارد کردن کد پرو')}</span>
        </p>
        <textarea
          dir="ltr"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="WINO-XXXX-XXXX-XXXX"
          rows={2}
          spellCheck={false}
          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-mono resize-none focus:outline-none break-all select-text"
        />
        {msg && (
          <p
            className="text-[11.5px] font-medium"
            style={{ color: msg.ok ? '#B08448' : '#9E6270' }}
          >
            {msg.text}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleActivate}
            disabled={busy || !code.trim()}
            className="px-4 py-1.5 rounded-xl text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}
          >
            {tr('فعال‌سازی')}
          </button>
          <button
            type="button"
            onClick={() => openExternal(PRO_BUY_URL)}
            className="px-4 py-1.5 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/35 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer"
          >
            {tr('خرید پرو')}
          </button>
          {pro.paidActive && (
            <button
              type="button"
              onClick={() => {
                proService.remove();
                setMsg(null);
              }}
              className="ms-auto text-[10px] text-[#415A77] dark:text-[#778DA9] hover:underline cursor-pointer"
            >
              {tr('حذف پرو از این دستگاه')}
            </button>
          )}
        </div>
      </div>

      {/* Multi-device Pro Account (Username + Password for Study Hall / Shared PCs) */}
      <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
            <span>{tr('حساب پرو چنددستگاهی (سالن مطالعه / سیستم دیگر)')}</span>
          </p>
          {pro.accountUsername && (
            <button
              type="button"
              onClick={() => {
                proService.logoutAccount();
                setAcctMsg({ ok: true, text: tr('از حساب پرو روی این سیستم خارج شدی و دسترسی حذف شد.') });
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-[10px] font-medium cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>{tr('خروج و حذف از این سیستم')}</span>
            </button>
          )}
        </div>

        <p className="text-[10.5px] text-[#415A77] dark:text-[#778DA9] leading-relaxed">
          {tr('برای استفاده از نسخه‌ی پرو روی کامپیوترهای عمومی مثل سالن مطالعه، نام کاربری و رمز بساز و بعد از پایان کارت از همین‌جا خارج شو.')}
        </p>

        {pro.accountUsername && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
            <span>{tr('حساب متصل روی این دستگاه:')}</span>
            <code dir="ltr" className="font-mono font-bold">{pro.accountUsername}</code>
          </div>
        )}

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/80 dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/60 text-[10.5px]">
          <button
            type="button"
            onClick={() => {
              setAcctMode('login');
              setAcctMsg(null);
            }}
            className={`flex-1 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
              acctMode === 'login' ? 'text-white' : 'text-[#415A77] dark:text-[#778DA9]'
            }`}
            style={acctMode === 'login' ? { backgroundColor: palette.primaryHex } : undefined}
          >
            {tr('ورود به حساب پرو')}
          </button>
          <button
            type="button"
            onClick={() => {
              setAcctMode('create');
              setAcctMsg(null);
            }}
            className={`flex-1 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
              acctMode === 'create' ? 'text-white' : 'text-[#415A77] dark:text-[#778DA9]'
            }`}
            style={acctMode === 'create' ? { backgroundColor: palette.primaryHex } : undefined}
          >
            {tr('ساخت / تغییر رمز حساب')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5" dir="ltr">
          <input
            type="text"
            value={acctUsername}
            onChange={(e) => setAcctUsername(e.target.value)}
            placeholder="username (e.g. ali_study)"
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-mono focus:outline-none"
          />
          <input
            type="password"
            value={acctPassword}
            onChange={(e) => setAcctPassword(e.target.value)}
            placeholder="password (min 4 chars)"
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-mono focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleAccountSubmit}
          disabled={acctBusy || !acctUsername.trim() || acctPassword.length < 4}
          className="w-full py-1.5 rounded-xl text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: palette.primaryHex }}
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>
            {acctMode === 'create'
              ? tr('ذخیره نام کاربری و رمز برای پرو')
              : tr('ورود و فعال‌سازی پرو روی این سیستم')}
          </span>
        </button>

        {acctMsg && (
          <p
            className="text-[10.5px] font-medium"
            style={{ color: acctMsg.ok ? '#3F7D6B' : '#9E6270' }}
          >
            {acctMsg.text}
          </p>
        )}
      </div>

      {/* Winar Coin Shop (Wearables, Handhelds, Tech & Badges) */}
      <WinarShop
        palette={palette}
        isPro={pro.active}
        isFounder={pro.isFounder}
        ageProfile={storeSnap.ageProfile || 'student'}
      />

      {/* Contact & Support */}
      <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
        <p className="font-semibold">{tr('پشتیبانی و ارتباط با ما')}</p>
        <div className="flex flex-wrap gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => openExternal(SITE_URL)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer hover:opacity-85"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-500" />
            <span dir="ltr">wino-buddy-desktop.ir</span>
          </button>
          <button
            type="button"
            onClick={() => openExternal(SUPPORT_TELEGRAM_URL)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer hover:opacity-85"
          >
            <Send className="w-3.5 h-3.5 text-sky-500" />
            <span dir="ltr">{SUPPORT_TELEGRAM}</span>
          </button>
          <button
            type="button"
            onClick={() => openExternal(`mailto:${SUPPORT_EMAIL}`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer hover:opacity-85"
          >
            <Mail className="w-3.5 h-3.5 text-rose-500" />
            <span dir="ltr">{SUPPORT_EMAIL}</span>
          </button>
        </div>
      </div>

      <p className="text-center text-[10px] text-slate-400 dark:text-slate-500 pt-1">
        {tr('ساخته شده توسط تیم زاویه صفر')}
      </p>
    </div>
  );
};
