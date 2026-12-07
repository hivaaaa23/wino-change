import { getLang } from './lang';
import { AgeProfile } from '../types/settings';

export type AccessorySlot =
  | 'head'
  | 'face'
  | 'ears'
  | 'neck'
  | 'chest'
  | 'shoulder'
  | 'wrist'
  | 'belt'
  | 'back'
  | 'hand';

export type ShopCategory =
  | 'headwear'
  | 'wearables'
  | 'handheld'
  | 'decor'
  | 'tech'
  | 'rest'
  | 'special';

export type AccessoryId =
  | 'scarf'
  | 'glasses'
  | 'sleep_cap'
  | 'crown'
  | 'headphones_gold'
  | 'knit_beanie'
  | 'cap'
  | 'extra_antenna'
  | 'tie'
  | 'royal_cape'
  | 'glow_bracelet'
  | 'tool_belt'
  | 'water_bottle'
  | 'study_book'
  | 'umbrella_mini'
  | 'coffee_mug'
  | 'notebook_pen'
  | 'mini_laptop'
  | 'desk_lantern'
  | 'mini_camera'
  | 'star_pin'
  | 'leaf_brooch'
  | 'wino_pin'
  | 'shoulder_crest'
  | 'mini_backpack'
  | 'cat_headphones'
  | 'mini_tablet'
  | 'music_player'
  | 'vr_visor'
  | 'mini_pillow'
  | 'gamepad'
  | 'mech_wings';

export interface AccessoryInfo {
  id: AccessoryId;
  nameFa: string;
  nameEn: string;
  descFa: string;
  descEn: string;
  behaviorNoteFa?: string;
  behaviorNoteEn?: string;
  emoji: string;
  category: ShopCategory;
  slot: AccessorySlot;
  ageGroup: AgeProfile | 'all';
  /** days of regular-break streak needed (0 = shop-only or milestone optional) */
  needStreak: number;
  /** total finished pomodoro sessions needed (0 = shop-only) */
  needPomodoros: number;
  /** Winar coins price in shop */
  priceWinar: number;
}

export const SHOP_CATEGORIES: Array<{
  id: ShopCategory | 'all';
  labelFa: string;
  labelEn: string;
  emoji: string;
}> = [
  { id: 'all', labelFa: 'همه', labelEn: 'All', emoji: '✨' },
  { id: 'headwear', labelFa: 'سرپوش‌ها', labelEn: 'Headwear', emoji: '🧢' },
  { id: 'wearables', labelFa: 'پوشیدنی‌ها', labelEn: 'Wearables', emoji: '🧣' },
  { id: 'handheld', labelFa: 'وسایل دستی', labelEn: 'Handheld', emoji: '☕' },
  { id: 'decor', labelFa: 'تزئینات', labelEn: 'Badges', emoji: '📌' },
  { id: 'tech', labelFa: 'تکنولوژی', labelEn: 'Tech', emoji: '🎧' },
  { id: 'rest', labelFa: 'استراحت', labelEn: 'Rest', emoji: '🎮' },
  { id: 'special', labelFa: 'ویژه', labelEn: 'Special', emoji: '🪽' },
];

export const SLOT_LABELS: Record<AccessorySlot, { fa: string; en: string }> = {
  head: { fa: 'سر', en: 'Head' },
  face: { fa: 'چهره', en: 'Face' },
  ears: { fa: 'گوشی', en: 'Ears' },
  neck: { fa: 'گردن', en: 'Neck' },
  chest: { fa: 'سینه', en: 'Chest' },
  shoulder: { fa: 'شانه', en: 'Shoulder' },
  wrist: { fa: 'مچ', en: 'Wrist' },
  belt: { fa: 'کمر', en: 'Waist' },
  back: { fa: 'پشت', en: 'Back' },
  hand: { fa: 'دست', en: 'Hand' },
};

export const WINAR_EARNING_RULES: Array<{
  actionFa: string;
  actionEn: string;
  coins: number;
  emoji: string;
}> = [
  { actionFa: 'تکمیل هر کار روزانه (یک‌بار در روز)', actionEn: 'Complete a daily task', coins: 4, emoji: '✅' },
  { actionFa: 'پایان هر جلسه پومودورو (۲۵ دقیقه)', actionEn: 'Finish a 25m Pomodoro', coins: 10, emoji: '🍅' },
  { actionFa: 'انجام یادآور آب، چشم یا نرمش', actionEn: 'Complete water / eye / stretch alert', coins: 5, emoji: '💧' },
  { actionFa: 'تمرین چشم یا کشش میز (۲۰ تا ۳۰ ثانیه)', actionEn: 'Desk care / eye exercise', coins: 8, emoji: '🧘' },
  { actionFa: 'استراحت واقعی یا زدن «بلند شدم»', actionEn: 'Real desk break (20m+)', coins: 6, emoji: '🚶' },
  { actionFa: 'رسیدن به هدف مطالعه روزانه', actionEn: 'Daily study goal reached', coins: 30, emoji: '🏆' },
];

/** فروشگاه کامل وینار: اکسسوری‌های پوشیدنی، دستی و تزئینی با محل نصب مشخص */
export const ACCESSORIES: AccessoryInfo[] = [
  // ---- ۱. سرپوش‌ها (Headwear -> slot: 'head') ----
  {
    id: 'knit_beanie',
    nameFa: 'کلاه بافتنی',
    nameEn: 'Knit Beanie',
    descFa: 'کلاه بافتنی گرم و بامزه با منگوله روی سر',
    descEn: 'Cozy ribbed knit beanie with top pom-pom',
    emoji: '🧶',
    category: 'headwear',
    slot: 'head',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 180,
  },
  {
    id: 'cap',
    nameFa: 'کلاه کپ',
    nameEn: 'Sport Cap',
    descFa: 'کلاه کپ اسپرت آبی-سفید روی سر وینو',
    descEn: 'Sporty blue & white visor cap',
    emoji: '🧢',
    category: 'headwear',
    slot: 'head',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 200,
  },
  {
    id: 'sleep_cap',
    nameFa: 'کلاه خواب',
    nameEn: 'Sleep Cap',
    descFa: 'کلاه خواب پنبه‌ای آبی با منگوله نرم',
    descEn: 'Cozy nightcap with fluffy pom-pom',
    emoji: '🛌',
    category: 'rest',
    slot: 'head',
    ageGroup: 'teen',
    needStreak: 10,
    needPomodoros: 30,
    priceWinar: 150,
  },
  {
    id: 'extra_antenna',
    nameFa: 'آنتن اضافه',
    nameEn: 'Twin Spark Antenna',
    descFa: 'آنتن رباتی درخشان بالای سر وینو',
    descEn: 'Glowing cyber antenna on top of head',
    emoji: '📡',
    category: 'headwear',
    slot: 'head',
    ageGroup: 'all',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 160,
  },
  {
    id: 'crown',
    nameFa: 'تاج قهرمان',
    nameEn: 'Champion Crown',
    descFa: 'تاج طلایی ویژه برای تداوم و هدف‌های بزرگ',
    descEn: 'Golden crown for daily champions',
    emoji: '👑',
    category: 'headwear',
    slot: 'head',
    ageGroup: 'adult',
    needStreak: 30,
    needPomodoros: 90,
    priceWinar: 400,
  },

  // ---- ۲. وسایل پوشیدنی (Wearables) ----
  {
    id: 'scarf',
    nameFa: 'شال گردن',
    nameEn: 'Warm Scarf',
    descFa: 'شال بافتنی گرم دور گردن وینو',
    descEn: 'Cozy red knitted scarf around Wino',
    emoji: '🧣',
    category: 'wearables',
    slot: 'neck',
    ageGroup: 'student',
    needStreak: 7,
    needPomodoros: 25,
    priceWinar: 220,
  },
  {
    id: 'tie',
    nameFa: 'کراوات',
    nameEn: 'Formal Tie',
    descFa: 'کراوات شیک و رسمی روی یقه لباس وینو',
    descEn: 'Crisp formal tie at the collar',
    emoji: '👔',
    category: 'wearables',
    slot: 'neck',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 250,
  },
  {
    id: 'glow_bracelet',
    nameFa: 'دستبند نورانی',
    nameEn: 'Glow Bracelet',
    descFa: 'دستبند نئونی آبی روی مچ راست وینو',
    descEn: 'Pulsing neon cyan wrist band',
    behaviorNoteFa: 'پالس نوری ملایم همراه حرکت دست',
    behaviorNoteEn: 'Soft glowing pulse as Wino moves',
    emoji: '💠',
    category: 'wearables',
    slot: 'wrist',
    ageGroup: 'student',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 180,
  },
  {
    id: 'tool_belt',
    nameFa: 'کمربند ابزار',
    nameEn: 'Utility Belt',
    descFa: 'کمربند حرفه‌ای با جیب‌های ابزار فلزی',
    descEn: 'Sleek utility belt with metallic pouches',
    emoji: '🧰',
    category: 'wearables',
    slot: 'belt',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 320,
  },
  {
    id: 'royal_cape',
    nameFa: 'شنل تزئینی',
    nameEn: 'Ceremonial Cape',
    descFa: 'شنل دو‌لایه سرمه‌ای و طلایی پشت شانه‌ها',
    descEn: 'Layered navy & gold ceremonial cape',
    emoji: '🧥',
    category: 'wearables',
    slot: 'back',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 350,
  },

  // ---- ۳. وسایل دستی با انیمیشن (Handheld -> slot: 'hand') ----
  {
    id: 'water_bottle',
    nameFa: 'بطری آب',
    nameEn: 'Water Bottle',
    descFa: 'بطری آب شفاف همراه با یادآور جرعه‌جرعه',
    descEn: 'Translucent water bottle in hand',
    behaviorNoteFa: 'هر چند وقت یک‌بار بطری را بالا می‌آورد و آب می‌نوشد',
    behaviorNoteEn: 'Lifts bottle periodically to take a refreshing sip',
    emoji: '🧴',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 150,
  },
  {
    id: 'study_book',
    nameFa: 'کتاب مطالعه',
    nameEn: 'Study Book',
    descFa: 'کتاب جیبی که وینو موقع بیکاری ورق می‌زند',
    descEn: 'Pocket hardcover study book',
    behaviorNoteFa: 'هنگام آرامش کتاب را نگاه می‌کند و می‌خواند',
    behaviorNoteEn: 'Glances down & flips through while relaxing',
    emoji: '📖',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 180,
  },
  {
    id: 'umbrella_mini',
    nameFa: 'چتر کوچک',
    nameEn: 'Mini Umbrella',
    descFa: 'چتر کوچک آبی-سفید بامزه در دست راست',
    descEn: 'Cute compact blue-and-white parasol',
    behaviorNoteFa: 'چتر را آرام کنار خودش می‌چرخاند',
    behaviorNoteEn: 'Gently twirls the mini umbrella',
    emoji: '☂️',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 220,
  },
  {
    id: 'coffee_mug',
    nameFa: 'ماگ قهوه',
    nameEn: 'Coffee Mug',
    descFa: 'ماگ سرامیکی گرم برای شب‌زنده‌داری و درس',
    descEn: 'Warm ceramic coffee mug with handle',
    behaviorNoteFa: 'گاهی ماگ را بالا می‌آورد و یک جرعه می‌نوشد',
    behaviorNoteEn: 'Periodically lifts the mug for a cozy sip',
    emoji: '☕',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'student',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 180,
  },
  {
    id: 'notebook_pen',
    nameFa: 'دفتر و خودکار',
    nameEn: 'Notebook & Pen',
    descFa: 'دفترچه یادداشت فیروزه‌ای با خودکار کوچک',
    descEn: 'Pocket notebook with miniature pen',
    behaviorNoteFa: 'حرکت ملایم یادداشت‌برداری در بیکاری',
    behaviorNoteEn: 'Subtle note-jotting motion during idle',
    emoji: '📝',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'student',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 200,
  },
  {
    id: 'mini_laptop',
    nameFa: 'لپ‌تاپ کوچک',
    nameEn: 'Mini Laptop',
    descFa: 'لپ‌تاپ مینیاتوری روشن برای کار و برنامه‌نویسی',
    descEn: 'Miniature glowing laptop for work mode',
    behaviorNoteFa: 'هنگام ایستادن یا مطالعه روی لپ‌تاپ کار می‌کند',
    behaviorNoteEn: 'Types lightly on the mini laptop',
    emoji: '💻',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 350,
  },
  {
    id: 'desk_lantern',
    nameFa: 'چراغ دستی',
    nameEn: 'Crystal Lantern',
    descFa: 'فانوس بلوری کوچک با نور آرامش‌بخش',
    descEn: 'Warm glowing crystal handheld lantern',
    behaviorNoteFa: 'درخشش گرم و تاب‌خوردن ملایم در دست',
    behaviorNoteEn: 'Soft warm glow with gentle sway',
    emoji: '🏮',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 280,
  },
  {
    id: 'mini_camera',
    nameFa: 'دوربین کوچک',
    nameEn: 'Mini Camera',
    descFa: 'دوربین جمع‌وجور با لنز شیشه‌ای و فلاش',
    descEn: 'Compact camera with lens & tiny flash',
    behaviorNoteFa: 'گاهی دوربین را بالا می‌آورد و عکس می‌گیرد',
    behaviorNoteEn: 'Lifts camera to snap a photo with flash',
    emoji: '📷',
    category: 'handheld',
    slot: 'hand',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 300,
  },

  // ---- ۴. تزئینات روی بدن و شنل (Decor) ----
  {
    id: 'star_pin',
    nameFa: 'نشان ستاره',
    nameEn: 'Star Pin Badge',
    descFa: 'بج ستاره آبی-طلایی روی سینه وینو',
    descEn: 'Glowing blue-gold star badge on chest',
    emoji: '🌟',
    category: 'decor',
    slot: 'chest',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 100,
  },
  {
    id: 'leaf_brooch',
    nameFa: 'سنجاق برگ',
    nameEn: 'Leaf Brooch',
    descFa: 'سنجاق سینه ظریف به شکل برگ طلایی-زمردی',
    descEn: 'Minimal emerald & gold leaf lapel brooch',
    emoji: '🌿',
    category: 'decor',
    slot: 'chest',
    ageGroup: 'all',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 120,
  },
  {
    id: 'wino_pin',
    nameFa: 'پین اختصاصی WINO',
    nameEn: 'WINO Signature Pin',
    descFa: 'نشان رسمی برند وینو روی شنل',
    descEn: 'Official WINO emblem pin on cloak',
    emoji: '🩵',
    category: 'decor',
    slot: 'chest',
    ageGroup: 'all',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 140,
  },
  {
    id: 'shoulder_crest',
    nameFa: 'نشان فلزی شانه',
    nameEn: 'Shoulder Crest',
    descFa: 'اپولت فلزی درخشان روی شانه چپ وینو',
    descEn: 'Metallic glowing crest on left shoulder',
    emoji: '🛡️',
    category: 'decor',
    slot: 'shoulder',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 250,
  },
  {
    id: 'mini_backpack',
    nameFa: 'کوله‌پشتی کوچک',
    nameEn: 'Mini Backpack',
    descFa: 'کوله‌پشتی دانشجویی دو‌رنگ پشت وینو',
    descEn: 'Compact two-tone backpack on Wino’s back',
    emoji: '🎒',
    category: 'decor',
    slot: 'back',
    ageGroup: 'student',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 300,
  },

  // ---- ۵. وسایل تکنولوژی (Tech) ----
  {
    id: 'glasses',
    nameFa: 'عینک مطالعه',
    nameEn: 'Study Glasses',
    descFa: 'عینک فریم‌ظریف طلایی با حرکت دست واقعی',
    descEn: 'Sleek glasses with hand-adjust animation',
    behaviorNoteFa: 'هر چند ثانیه یک‌بار عینکش را با دست صاف می‌کند',
    behaviorNoteEn: 'Nudges glasses up neatly every few seconds',
    emoji: '👓',
    category: 'tech',
    slot: 'face',
    ageGroup: 'adult',
    needStreak: 14,
    needPomodoros: 40,
    priceWinar: 170,
  },
  {
    id: 'cat_headphones',
    nameFa: 'هدفون گربه‌ای',
    nameEn: 'Cat-Ear Headphones',
    descFa: 'هدفون نئونی با گوش‌های گربه‌ای روی سر',
    descEn: 'Glowing cat-ear headset over earcups',
    behaviorNoteFa: 'با ریتم آرام سرش را تکان می‌دهد',
    behaviorNoteEn: 'Subtle happy head-bob to music',
    emoji: '🐱',
    category: 'tech',
    slot: 'ears',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 240,
  },
  {
    id: 'headphones_gold',
    nameFa: 'هدفون ویژه',
    nameEn: 'Gold Headphones',
    descFa: 'حلقه‌های طلایی لوکس برای تمرکز عمیق',
    descEn: 'Golden ear-cup rings for deep study focus',
    behaviorNoteFa: 'تکان سر ملایم در حالت عادی',
    behaviorNoteEn: 'Calm rhythmic head sway while focusing',
    emoji: '🎧',
    category: 'tech',
    slot: 'ears',
    ageGroup: 'student',
    needStreak: 21,
    needPomodoros: 60,
    priceWinar: 300,
  },
  {
    id: 'mini_tablet',
    nameFa: 'تبلت کوچک',
    nameEn: 'Mini Tablet',
    descFa: 'تبلت سای‌فای با صفحه روشن در دست وینو',
    descEn: 'Glowing sci-fi mini tablet in hand',
    behaviorNoteFa: 'گزارش و برنامه را روی تبلت چک می‌کند',
    behaviorNoteEn: 'Checks schedule on the glowing tablet',
    emoji: '📱',
    category: 'tech',
    slot: 'hand',
    ageGroup: 'student',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 300,
  },
  {
    id: 'music_player',
    nameFa: 'موزیک پلیر',
    nameEn: 'Music Player',
    descFa: 'پلیر موسیقی جیبی با صفحه اکولایزر',
    descEn: 'Pocket MP3 player with glowing display',
    behaviorNoteFa: 'سرش را با ریتم موسیقی تکان می‌دهد',
    behaviorNoteEn: 'Bobs head rhythmically to the beat',
    emoji: '🎵',
    category: 'tech',
    slot: 'hand',
    ageGroup: 'student',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 280,
  },
  {
    id: 'vr_visor',
    nameFa: 'عینک واقعیت مجازی',
    nameEn: 'VR Visor',
    descFa: 'ویزور آینده‌نگر با نوار نور آبی روی چشم‌ها',
    descEn: 'Futuristic VR visor with cyan light bar',
    emoji: '🥽',
    category: 'tech',
    slot: 'face',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 340,
  },

  // ---- ۶. وسایل استراحت و سرگرمی (Rest) ----
  {
    id: 'mini_pillow',
    nameFa: 'بالش شخصی',
    nameEn: 'Cozy Pillow',
    descFa: 'بالش سرمه‌ای نرم برای استراحت‌های کوتاه',
    descEn: 'Soft navy cushion tucked under arm',
    emoji: '🛋️',
    category: 'rest',
    slot: 'hand',
    ageGroup: 'teen',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 200,
  },
  {
    id: 'gamepad',
    nameFa: 'دسته بازی',
    nameEn: 'Mini Gamepad',
    descFa: 'کنترلر مینیاتوری برای زنگ تفریح بعد از کار',
    descEn: 'Compact wireless controller for break time',
    behaviorNoteFa: 'در تایم بیکاری دکمه‌ها را تندتند می‌زند',
    behaviorNoteEn: 'Plays excitedly with controller during breaks',
    emoji: '🎮',
    category: 'rest',
    slot: 'hand',
    ageGroup: 'student',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 250,
  },

  // ---- ۷. آیتم‌های ویژه و کمیاب (Special) ----
  {
    id: 'mech_wings',
    nameFa: 'بال‌های مکانیکی کوچک',
    nameEn: 'Mini Mecha Wings',
    descFa: 'بال‌های رباتیک سبک با تیغه‌های آبی درخشان',
    descEn: 'Articulated mini cyber wings behind cloak',
    behaviorNoteFa: 'بال‌ها هنگام پرش و حرکت به‌آرامی باز و بسته می‌شوند',
    behaviorNoteEn: 'Gently flaps slightly on idle & cheer',
    emoji: '🪽',
    category: 'special',
    slot: 'back',
    ageGroup: 'adult',
    needStreak: 0,
    needPomodoros: 0,
    priceWinar: 380,
  },
];

export function earnedAccessoryIds(streak: number, totalPomodoros: number): AccessoryId[] {
  return ACCESSORIES.filter(
    (a) =>
      (a.needStreak > 0 && streak >= a.needStreak) ||
      (a.needPomodoros > 0 && totalPomodoros >= a.needPomodoros)
  ).map((a) => a.id);
}

export function getAccessoryById(id: string): AccessoryInfo | undefined {
  return ACCESSORIES.find((x) => x.id === id);
}

export function accessoryName(id: string): string {
  const a = getAccessoryById(id);
  if (!a) return id;
  return getLang() === 'en' ? a.nameEn : a.nameFa;
}

/** نسخه‌ی رایگان: هر بار فقط یک لوازم. پرو / سازنده: از هر محل نصب یکی (بدون تداخل). */
export function limitEquipped(equipped: string[], isPro: boolean): string[] {
  if (!isPro) return equipped.slice(0, 1);
  // Deduplicate by slot keeping the most recently added item per slot
  const seenSlots = new Set<AccessorySlot>();
  const reversed: string[] = [];
  for (let i = equipped.length - 1; i >= 0; i--) {
    const id = equipped[i];
    const info = getAccessoryById(id);
    if (!info) continue;
    if (seenSlots.has(info.slot)) continue;
    seenSlots.add(info.slot);
    reversed.push(id);
  }
  return reversed.reverse();
}

/** تعویض خودکار آیتم هم‌اسلات هنگام پوشیدن */
export function toggleEquipWithSlot(
  equipped: string[],
  itemId: string,
  allowMultiSlots: boolean
): string[] {
  if (equipped.includes(itemId)) {
    return equipped.filter((x) => x !== itemId);
  }
  if (!allowMultiSlots) {
    return [itemId];
  }
  const target = getAccessoryById(itemId);
  if (!target) return [...equipped, itemId];
  const filtered = equipped.filter((existingId) => {
    const info = getAccessoryById(existingId);
    return !info || info.slot !== target.slot;
  });
  return [...filtered, itemId];
}
