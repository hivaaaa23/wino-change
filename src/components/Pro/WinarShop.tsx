import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  Coins,
  Lock,
  Sparkles,
  Info,
  X,
  ShieldCheck,
} from 'lucide-react';
import { ThemePalette } from '../../services/themes';
import { tr, getLang } from '../../services/lang';
import { toPersianDigits } from '../../services/jalali';
import { storageService } from '../../services/storage';
import { soundEngine } from '../../services/audio';
import { AgeProfile } from '../../types/settings';
import {
  ACCESSORIES,
  SHOP_CATEGORIES,
  SLOT_LABELS,
  WINAR_EARNING_RULES,
  ShopCategory,
  getAccessoryById,
} from '../../services/accessories';

interface WinarShopProps {
  palette: ThemePalette;
  isPro: boolean;
  isFounder: boolean;
  ageProfile?: AgeProfile;
}

export const WinarShop: React.FC<WinarShopProps> = ({
  palette,
  isPro,
  isFounder,
  ageProfile = 'student',
}) => {
  const isFa = getLang() === 'fa';
  const [storeSnap, setStoreSnap] = useState(() => storageService.getData().settings);
  const [selectedAge, setSelectedAge] = useState<AgeProfile | 'all'>(ageProfile);
  const [selectedCat, setSelectedCat] = useState<ShopCategory | 'all'>('all');
  const [showEarnGuide, setShowEarnGuide] = useState(false);
  const [shopMsg, setShopMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    return storageService.subscribe(() => {
      setStoreSnap(storageService.getData().settings);
    });
  }, []);

  const unlockedList = storeSnap.accessoriesUnlocked ?? [];
  const equippedList = storeSnap.accessoriesEquipped ?? [];

  const filteredItems = ACCESSORIES.filter((item) => {
    const ageOk =
      selectedAge === 'all' ||
      item.ageGroup === selectedAge ||
      item.ageGroup === 'all';
    const catOk = selectedCat === 'all' || item.category === selectedCat;
    return ageOk && catOk;
  });

  const ageTabs: Array<{ id: AgeProfile | 'all'; label: string }> = [
    { id: 'teen', label: tr('نوجوان') },
    { id: 'student', label: tr('جوان') },
    { id: 'adult', label: tr('بزرگسال') },
    { id: 'all', label: tr('همه') },
  ];

  const ageBadgeLabel = (ag: AgeProfile | 'all') =>
    ag === 'teen'
      ? tr('نوجوان')
      : ag === 'student'
        ? tr('جوان')
        : ag === 'adult'
          ? tr('بزرگسال')
          : tr('همه سبک‌ها');

  return (
    <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-3">
      {/* Header + Balance */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="font-semibold flex items-center gap-1.5">
          <ShoppingBag className="w-3.5 h-3.5 text-amber-500" />
          <span>{tr('فروشگاه وینار و اکسسوری (پرو)')}</span>
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowEarnGuide((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-[10px] font-medium cursor-pointer hover:opacity-85"
          >
            <Info className="w-3 h-3" style={{ color: palette.primaryHex }} />
            <span>{tr('چطور وینار بگیرم؟')}</span>
          </button>

          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[11px] font-bold tabular-nums">
            <Coins className="w-3.5 h-3.5 text-amber-500" />
            <span>
              {isFa ? toPersianDigits(storeSnap.winarCoins ?? 0) : (storeSnap.winarCoins ?? 0)}{' '}
              {tr('وینار')}
            </span>
          </span>
        </div>
      </div>

      {/* Founder Unlimited Test Access Banner */}
      {isFounder && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10.5px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {tr('دسترسی ویژه سازنده فعاله — همه وسایل برای تست بدون نیاز به وینار باز هستن.')}
            </span>
          </div>
          {equippedList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                storageService.saveSettings({ accessoriesEquipped: [] });
                soundEngine.playClick(0.2);
              }}
              className="px-2 py-0.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-[10px] font-semibold shrink-0 cursor-pointer"
            >
              {tr('درآوردن همه')}
            </button>
          )}
        </div>
      )}

      {/* Collapsible Winar Earning Rules */}
      {showEarnGuide && (
        <div className="p-3 rounded-xl bg-white/95 dark:bg-[#0D1B2A]/90 border border-amber-400/30 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {tr('راه‌های جمع‌آوری سکه وینار:')}
            </span>
            <button
              type="button"
              onClick={() => setShowEarnGuide(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {WINAR_EARNING_RULES.map((rule) => (
              <div
                key={rule.actionFa}
                className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50/90 dark:bg-[#132133]/80 text-[10px]"
              >
                <span className="truncate">
                  {rule.emoji} {isFa ? rule.actionFa : rule.actionEn}
                </span>
                <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                  +{isFa ? toPersianDigits(rule.coins) : rule.coins}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Currently Equipped Slots Summary */}
      {equippedList.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] opacity-70">{tr('پوشیده‌شده روی وینو:')}</span>
          {equippedList.map((id) => {
            const info = getAccessoryById(id);
            if (!info) return null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  storageService.toggleEquipAccessory(id, isPro, isFounder);
                  soundEngine.playClick(0.2);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium border bg-white dark:bg-[#0D1B2A] hover:opacity-80 cursor-pointer"
                style={{ borderColor: `${palette.primaryHex}55` }}
              >
                <span>{info.emoji}</span>
                <span>{isFa ? info.nameFa : info.nameEn}</span>
                <X className="w-2.5 h-2.5 opacity-60" />
              </button>
            );
          })}
        </div>
      )}

      {/* Age Filter Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/80 dark:bg-[#0D1B2A]/80 border border-slate-200/70 dark:border-[#2B405B]/70">
        {ageTabs.map((tab) => {
          const active = selectedAge === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedAge(tab.id)}
              className={`py-1 rounded-lg text-[10.5px] font-medium transition-all cursor-pointer ${
                active ? 'text-white shadow-sm' : 'text-[#415A77] dark:text-[#778DA9] hover:opacity-80'
              }`}
              style={active ? { backgroundColor: palette.primaryHex } : undefined}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1">
        {SHOP_CATEGORIES.map((cat) => {
          const active = selectedCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                active
                  ? 'text-white border-transparent'
                  : 'bg-white/85 dark:bg-[#0D1B2A]/75 border-slate-200/80 dark:border-[#2B405B]/70 hover:opacity-85'
              }`}
              style={active ? { backgroundColor: palette.primaryHex } : undefined}
            >
              <span>{cat.emoji}</span>
              <span>{isFa ? cat.labelFa : cat.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Items List */}
      <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-0.5">
        {filteredItems.map((acc) => {
          const unlocked = isFounder || unlockedList.includes(acc.id);
          const equipped = unlocked && equippedList.includes(acc.id);
          const slotLabel = isFa ? SLOT_LABELS[acc.slot].fa : SLOT_LABELS[acc.slot].en;

          return (
            <div
              key={acc.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#0D1B2A]/85 border border-slate-200/80 dark:border-[#2B405B]/70"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[12px] font-semibold">
                    {acc.emoji} {isFa ? acc.nameFa : acc.nameEn}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1B263B] text-[9px] font-medium text-[#415A77] dark:text-[#9DB2CE]">
                    {ageBadgeLabel(acc.ageGroup)} · {tr('محل:')} {slotLabel}
                  </span>
                </div>
                <p className="text-[10px] text-[#415A77] dark:text-[#778DA9] truncate">
                  {isFa ? acc.descFa : acc.descEn}
                </p>
                {(acc.behaviorNoteFa || acc.behaviorNoteEn) && (
                  <p className="text-[9.5px] flex items-center gap-1" style={{ color: palette.primaryHex }}>
                    <Sparkles className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{isFa ? acc.behaviorNoteFa : acc.behaviorNoteEn}</span>
                  </p>
                )}
              </div>

              {unlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    storageService.toggleEquipAccessory(acc.id, isPro, isFounder);
                    soundEngine.playClick(0.2);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[10.5px] font-medium text-white shrink-0 cursor-pointer"
                  style={{ backgroundColor: equipped ? '#64748b' : palette.primaryHex }}
                >
                  {equipped ? tr('درآوردن') : tr('پوشیدن')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!isPro) {
                      setShopMsg({
                        ok: false,
                        text: tr('خرید اکسسوری با سکه‌ی وینار مخصوص نسخه‌ی پروئه.'),
                      });
                      return;
                    }
                    const res = storageService.unlockAccessoryWithWinar(
                      acc.id,
                      acc.priceWinar,
                      isFounder
                    );
                    if (res.ok) {
                      soundEngine.playSuccess(0.35);
                      setShopMsg({
                        ok: true,
                        text: tr('«{name}» خریداری و روی وینو پوشیده شد!', {
                          name: isFa ? acc.nameFa : acc.nameEn,
                        }),
                      });
                    } else if (res.error === 'insufficient') {
                      setShopMsg({
                        ok: false,
                        text: tr('وینارت کافی نیست! با پومودورو و تکمیل کارها وینار جمع کن.'),
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-700 dark:text-amber-300 shrink-0 cursor-pointer"
                >
                  {!isPro && <Lock className="w-3 h-3" />}
                  <span>
                    {isFa ? toPersianDigits(acc.priceWinar) : acc.priceWinar} {tr('وینار')}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {shopMsg && (
        <p
          className="text-[10.5px] font-medium"
          style={{ color: shopMsg.ok ? '#3F7D6B' : '#9E6270' }}
        >
          {shopMsg.text}
        </p>
      )}
    </div>
  );
};
