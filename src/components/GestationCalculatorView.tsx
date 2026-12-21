import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  HeartPulse,
  MessageCircle,
  Copy,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { PageView } from '../lib/router';
import { InnerPageBanner } from './InnerPageBanner';
import { MedallionLivestockIcon } from './HomeCategoriesSection';

interface GestationCalculatorViewProps {
  onNavigate: (page: PageView) => void;
}

type GestationAnimalId = 'sheep' | 'cattle' | 'goat' | 'camel';

interface GestationMilestone {
  dayPercent: number;
  titleAr: string;
  titleEn: string;
  category: 'vet' | 'nutrition' | 'care';
  descAr: string;
  descEn: string;
}

interface GestationSpeciesSpec {
  id: GestationAnimalId;
  nameAr: string;
  nameEn: string;
  shortLabelAr: string;
  shortLabelEn: string;
  subNameAr: string;
  subNameEn: string;
  descAr: string;
  descEn: string;
  rangeLabelAr: string;
  rangeLabelEn: string;
  heroTipAr: string;
  heroTipEn: string;
  gestationDays: number;
  minDays: number;
  maxDays: number;
  milestones: GestationMilestone[];
  advice: {
    ruleAr: string;
    ruleEn: string;
    warningSignAr: string;
    warningSignEn: string;
    colostrumTipAr: string;
    colostrumTipEn: string;
  };
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ARABIC_SHORT_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_CALENDAR_DAYS = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const ENGLISH_CALENDAR_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SAUDI_GESTATION_SPECS: Record<GestationAnimalId, GestationSpeciesSpec> = {
  sheep: {
    id: 'sheep',
    nameAr: 'النعاج والأغنام',
    nameEn: 'Ewes & Sheep',
    shortLabelAr: 'النعاج / الأغنام',
    shortLabelEn: 'Ewes / Sheep',
    subNameAr: 'متوسط 148 يوماً (~5 أشهر)',
    subNameEn: 'Avg 148 days (~5 months)',
    descAr: 'النعيمي، النجدي، الحري، والسواكني',
    descEn: 'Naimi, Najdi, Harri & Sawakni',
    rangeLabelAr: '144 - 153 يوم',
    rangeLabelEn: '144 - 153 days',
    heroTipAr: 'تلقيح الأمهات قبل 4 أسابيع',
    heroTipEn: 'Vaccinate ewes 4 weeks pre-birth',
    gestationDays: 148,
    minDays: 144,
    maxDays: 153,
    milestones: [
      {
        dayPercent: 30,
        titleAr: 'تأكيد الحمل وفحص السونار',
        titleEn: 'Pregnancy Ultrasound Scan',
        category: 'vet',
        descAr: 'إمكانية كشف الأجنة بالموجات فوق الصوتية وتحديد التوائم لعزل الأمهات الحوامل.',
        descEn: 'Ultrasound scan to confirm pregnancy, detect twins, and group pregnant ewes.',
      },
      {
        dayPercent: 65,
        titleAr: 'تعديل التغذية والفيتامينات',
        titleEn: 'Nutrition & Vitamin Boost',
        category: 'nutrition',
        descAr: 'دعم النعجة بالأملاح المعدنية والفيتامينات ورفع طاقة العليقة تدريجياً.',
        descEn: 'Supplement ewes with trace minerals and gradually raise ration energy.',
      },
      {
        dayPercent: 80,
        titleAr: 'تلقيح التسمم المعوي (دموي ومعوي)',
        titleEn: 'Enterotoxemia Booster Shot',
        category: 'vet',
        descAr: 'تلقيح الأم قبل 4 إلى 6 أسابيع من الولادة لنقل المناعة للحملان في حليب اللبأ.',
        descEn: 'Vaccinate 4–6 weeks before lambing to pass immunity through colostrum.',
      },
      {
        dayPercent: 95,
        titleAr: 'عزل النعجة في شبك الولادة',
        titleEn: 'Move to Clean Lambing Pen',
        category: 'care',
        descAr: 'توفير فرشة نظيفة وجافة، مياه شرب معتدلة، ومراقبة دورية لعلامات المخاض.',
        descEn: 'Prepare dry bedding, clean water, and close monitoring for labor signs.',
      },
    ],
    advice: {
      ruleAr:
        'احرص على إعطاء جرعة تطعيم التسمم المعوي للأم قبل شهر من الوضع، وقدّم اللبأ الدافئ للحمل في أول ساعتين.',
      ruleEn:
        'Administer the clostridial booster 4 weeks prior to lambing and ensure warm colostrum within 2 hours.',
      warningSignAr: 'نزول السائل المخاطي، امتلاء الضرع بالحليب، وانفصال النعجة عن القطيع.',
      warningSignEn: 'Mucus discharge, full udder, restlessness, and isolating from the flock.',
      colostrumTipAr:
        'يحتاج الحمل إلى ما لا يقل عن 150-200 مل من اللبأ خلال أول ساعتين لحمايته من النفوق.',
      colostrumTipEn: 'Newborn lambs need 150–200 ml of colostrum within the first 2 hours.',
    },
  },
  cattle: {
    id: 'cattle',
    nameAr: 'الأبقار والحلوب',
    nameEn: 'Cows & Dairy Cattle',
    shortLabelAr: 'الأبقار / الحلوب',
    shortLabelEn: 'Cows / Dairy',
    subNameAr: 'متوسط 283 يوماً (~9 أشهر و10 أيام)',
    subNameEn: 'Avg 283 days (~9 mos 10 days)',
    descAr: 'هولشتاين، البلدي، جيرسي، واللحم',
    descEn: 'Holstein, Local, Jersey & Beef',
    rangeLabelAr: '279 - 290 يوم',
    rangeLabelEn: '279 - 290 days',
    heroTipAr: 'فترة تجفيف 60 يوماً',
    heroTipEn: '60-day dry-off period',
    gestationDays: 283,
    minDays: 279,
    maxDays: 290,
    milestones: [
      {
        dayPercent: 25,
        titleAr: 'تأكيد العشار بالجس أو السونار',
        titleEn: 'Pregnancy Check (Palpation / Scan)',
        category: 'vet',
        descAr: 'الفحص البيطري لتأكيد نجاح التلقيح الصناعي أو الطبيعي وضمان ثبات العشار.',
        descEn: 'Veterinary check to confirm successful breeding and early gestation.',
      },
      {
        dayPercent: 65,
        titleAr: 'بدء فترة التجفيف (إراحة الضرع)',
        titleEn: 'Start Dry-Off Period',
        category: 'care',
        descAr: 'إيقاف الحلب قبل شهرين من الولادة لإراحة الضرع وتجديد أنسجته للموسم القادم.',
        descEn: 'Stop milking 60 days prior to calving for udder tissue regeneration.',
      },
      {
        dayPercent: 85,
        titleAr: 'عليقة التحضير للولادة',
        titleEn: 'Close-Up Transition Ration',
        category: 'nutrition',
        descAr: 'ضبط توازن الكالسيوم والفوسفور في العلف لتفادي حمى الحليب بعد الوضع.',
        descEn: 'Balance calcium & phosphorus intake to prevent milk fever post-calving.',
      },
      {
        dayPercent: 96,
        titleAr: 'مراقبة علامات قرب الولادة',
        titleEn: 'Watch Calving Readiness Signs',
        category: 'care',
        descAr: 'ارتخاء أربطة الحوض، انتفاخ الضرع، وبدء خروج الإفرازات الشفافة.',
        descEn: 'Monitor pelvic ligament relaxation, udder fill, and clear discharge.',
      },
    ],
    advice: {
      ruleAr:
        'فترة تجفيف البقرة (60 يوماً قبل الولادة) أساسية لمنح العجل وزناً قوياً عند الولادة وتفادي حمى النفاس.',
      ruleEn:
        'A proper 60-day dry period is critical for strong calf birth weight and preventing milk fever.',
      warningSignAr:
        'ارتخاء جانبي قاعدة الذيل (أربطة الحوض) ونزول البطن للأسفل مع امتلاء الحلمات.',
      warningSignEn: 'Tailhead ligament relaxation, dropped belly, and full teats.',
      colostrumTipAr:
        'العجل المولود يجب أن يشرب 3 إلى 4 لترات من اللبأ عالي الجودة في الساعات الأربع الأولى.',
      colostrumTipEn: 'Newborn calves require 3–4 liters of quality colostrum in the first 4 hours.',
    },
  },
  goat: {
    id: 'goat',
    nameAr: 'الماعز والماعز الحلوب',
    nameEn: 'Does & Dairy Goats',
    shortLabelAr: 'الماعز / الجديان',
    shortLabelEn: 'Goats / Does',
    subNameAr: 'متوسط 150 يوماً (5 أشهر)',
    subNameEn: 'Avg 150 days (5 months)',
    descAr: 'العارضي، الشامي، الحجازي، والجبلي',
    descEn: 'Ardhi, Shami, Hijazi & Mountain',
    rangeLabelAr: '146 - 155 يوم',
    rangeLabelEn: '146 - 155 days',
    heroTipAr: 'تجهيز مكان جاف ودافئ',
    heroTipEn: 'Warm, draft-free kidding pen',
    gestationDays: 150,
    minDays: 146,
    maxDays: 155,
    milestones: [
      {
        dayPercent: 35,
        titleAr: 'تثبيت الأجنة وتجنب النطاح',
        titleEn: 'Prevent Crowding & Butting',
        category: 'care',
        descAr: 'حماية العنز الحامل من التدافع والنطاح وضيق الممرات في الحظيرة.',
        descEn: 'Protect pregnant does from crowding, narrow gates, and dominant goats.',
      },
      {
        dayPercent: 70,
        titleAr: 'زيادة تركيز الطاقة بالعلف',
        titleEn: 'Increase Ration Energy',
        category: 'nutrition',
        descAr: 'نمو الجديان السريع في الثلث الأخير يتطلب حبوباً مجروشة وأملاحاً كافية.',
        descEn: 'Support rapid fetal growth with balanced grains and trace minerals.',
      },
      {
        dayPercent: 85,
        titleAr: 'جرعة مضاد الطفيليات والتحصينات',
        titleEn: 'Deworming & Pre-Birth Shots',
        category: 'vet',
        descAr: 'تطهير الأم من الطفيليات والتحصين قبل الولادة لضمان حليب غني بالمناعة.',
        descEn: 'Ensure parasite control and booster vaccines for antibody-rich colostrum.',
      },
      {
        dayPercent: 96,
        titleAr: 'تجهيز مكان الولادة المعقم',
        titleEn: 'Sanitize Kidding Pen',
        category: 'care',
        descAr: 'تطهير الشبك بفرشة جافة ونظيفة وتجهيز مطهر اليود للسرة.',
        descEn: 'Prepare sanitized dry bedding and navel iodine dip ahead of kidding.',
      },
    ],
    advice: {
      ruleAr:
        'الماعز حساس للبرد والرطوبة؛ جهز مكاناً دافئاً وجافاً لوضع الجديان حديثة الولادة لتجنب الالتهاب الرئوي.',
      ruleEn:
        'Kids are sensitive to cold and moisture; ensure a warm, dry kidding pen to prevent chills.',
      warningSignAr: 'قلق العنز والحفر بالقوائم الأمامية، امتلاء الحلمات، وبدء الصوت الخافت.',
      warningSignEn: 'Pawing bedding, udder distension, and soft vocalizations.',
      colostrumTipAr:
        'تأكد من فتح حلمتي الضرع يدوياً من الشمع قبل السماح للجدي بالرضاعة الأولى.',
      colostrumTipEn: 'Clear the waxy teat plug by hand before the kid latches for colostrum.',
    },
  },
  camel: {
    id: 'camel',
    nameAr: 'النوق والإبل الأصيلة',
    nameEn: 'Saudi She-Camels',
    shortLabelAr: 'الإبل / النوق',
    shortLabelEn: 'Camels / Naqa',
    subNameAr: 'متوسط 385 يوماً (~12 شهراً ونصف)',
    subNameEn: 'Avg 385 days (~12.5 months)',
    descAr: 'المجاهيم، المغاتير، الشعل، والصفر',
    descEn: 'Majaheem, Maghateer, Shual & Sufr',
    rangeLabelAr: '370 - 400 يوم',
    rangeLabelEn: '370 - 400 days',
    heroTipAr: 'عزل الملقّحة ودعم السيلينيوم',
    heroTipEn: 'Isolate & supplement selenium',
    gestationDays: 385,
    minDays: 370,
    maxDays: 400,
    milestones: [
      {
        dayPercent: 18,
        titleAr: 'تأكيد اللقاح والعشار (الشايل / السونار)',
        titleEn: 'Confirm Pregnancy & Isolate from Bulls',
        category: 'vet',
        descAr: 'التأكد من ثبات اللقاح وعزل الناقة المعشّر عن الفحول لتجنب الإجهاض أو المطاردة.',
        descEn: 'Confirm pregnancy and separate pregnant camels from bulls to avoid stress.',
      },
      {
        dayPercent: 55,
        titleAr: 'دعم الأملاح وفيتامين E والسيلينيوم',
        titleEn: 'Minerals & Vitamin E / Selenium',
        category: 'nutrition',
        descAr: 'تزويد الناقة بالأملاح المعدنية ومضادات الأكسدة لحماية الحوار من مرض الوهن.',
        descEn: 'Provide trace minerals and selenium to prevent white muscle disease in calves.',
      },
      {
        dayPercent: 85,
        titleAr: 'رفع طاقة العليقة وتقليل المسافات',
        titleEn: 'Boost Late-Stage Diet & Rest',
        category: 'nutrition',
        descAr: 'دعم الناقة بالبرسيم والشعير والتمر وتقليل التنقلات الطويلة في الأشهر الأخيرة.',
        descEn: 'Increase alfalfa, barley, and rest while avoiding long-distance herding.',
      },
      {
        dayPercent: 96,
        titleAr: 'التجهيز لموعد الولادة ومراقبة الحوار',
        titleEn: 'Birth Prep & Calf Area Check',
        category: 'care',
        descAr: 'مراقبة ارتخاء عضلات الورك وانفصال الناقة عن الذود، وتجهيز رمل نظيف ودافئ.',
        descEn: 'Watch pelvic softening and herd separation; prepare clean dry sand bedding.',
      },
    ],
    advice: {
      ruleAr:
        'الناقة تلد غالباً في مكان هادئ بعيداً عن الذود؛ مراقبتها في الأسبوع الأخير تضمن سلامة الحوار وتسهيل رضاعته للباء.',
      ruleEn:
        'She-camels seek quiet spots away from the herd to calve; close observation ensures timely colostrum intake.',
      warningSignAr:
        'تغيّر طباع الناقة، انفصالها عن الذود، ارتخاء جانبي الذيل، وامتلاء الضرع باللبأ.',
      warningSignEn: 'Separating from the herd, relaxed tailhead ligaments, and swollen udder.',
      colostrumTipAr:
        'رضاعة الحوار للباء خلال أول 3 ساعات ضرورية جداً لمنحه المناعة وحمايته من إسهال الحيران.',
      colostrumTipEn: 'Newborn camel calves need colostrum within 3 hours for passive immunity.',
    },
  },
};

const SPECIES_ORDER: GestationAnimalId[] = ['sheep', 'cattle', 'goat', 'camel'];

function formatDateFull(date: Date, isEn: boolean): string {
  if (isEn) {
    return `${ENGLISH_MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  }
  return `${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function formatDateShort(date: Date, isEn: boolean): string {
  if (isEn) {
    return `${ENGLISH_MONTHS[date.getMonth()].slice(0, 3)} ${date.getDate()}`;
  }
  return `${date.getDate()} ${ARABIC_SHORT_MONTHS[date.getMonth()]}`;
}

function formatWeekday(date: Date, isEn: boolean): string {
  if (isEn) {
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  }
  return ARABIC_WEEKDAYS[date.getDay()];
}

function toIsoDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function GestationAnimalIcon({
  kind,
  className = 'w-8 h-8 sm:w-10 sm:h-10',
}: {
  kind: GestationAnimalId;
  className?: string;
}) {
  return <MedallionLivestockIcon kind={kind} className={className} />;
}

function StepHeading({
  step,
  title,
  subtitle,
}: {
  step: number;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-start gap-3 min-w-0">
      <div
        aria-hidden="true"
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--color-green)] text-white font-extrabold text-sm sm:text-base flex items-center justify-center shrink-0 shadow-xs"
      >
        {step}
      </div>
      <div className="min-w-0">
        <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--color-ink)] leading-snug">
          {title}
        </h2>
        {subtitle && (
          <p className="text-[11.5px] sm:text-xs text-[var(--color-muted)] mt-0.5 leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

export function GestationCalculatorView({ onNavigate }: GestationCalculatorViewProps) {
  const { lang, dir } = useI18n();
  const isEn = lang === 'en';
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const [animalId, setAnimalId] = useState<GestationAnimalId>('sheep');
  const [gestationDays, setGestationDays] = useState<number>(148);
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);
  const [signsModalOpen, setSignsModalOpen] = useState<boolean>(false);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  const [breedingDateStr, setBreedingDateStr] = useState<string>(() => toIsoDateString(new Date()));
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());

  const spec = SAUDI_GESTATION_SPECS[animalId];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSignsModalOpen(false);
        setCalendarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const parsedParts = useMemo(() => {
    if (!breedingDateStr) return { year: viewYear, month: viewMonth, day: 1 };
    const [y, m, d] = breedingDateStr.split('-').map(Number);
    return { year: y || viewYear, month: (m || 1) - 1, day: d || 1 };
  }, [breedingDateStr, viewYear, viewMonth]);

  const formattedBreedingDate = useMemo(() => {
    if (!breedingDateStr) return '';
    const parts = breedingDateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return breedingDateStr;
    const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    if (isNaN(d.getTime())) return breedingDateStr;
    return `${formatWeekday(d, isEn)}، ${formatDateFull(d, isEn)}`;
  }, [breedingDateStr, isEn]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();
    const today = new Date();
    const isTodayMonth = today.getFullYear() === viewYear && today.getMonth() === viewMonth;

    const cells: Array<{
      day: number;
      isCurrentMonth: boolean;
      isSelected: boolean;
      isToday: boolean;
      prev?: boolean;
      next?: boolean;
    }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthLastDay - i,
        isCurrentMonth: false,
        isSelected: false,
        isToday: false,
        prev: true,
      });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const isSelected =
        parsedParts.year === viewYear && parsedParts.month === viewMonth && parsedParts.day === day;
      const isToday = isTodayMonth && today.getDate() === day;
      cells.push({
        day,
        isCurrentMonth: true,
        isSelected,
        isToday,
      });
    }
    const rem = 7 - (cells.length % 7);
    if (rem < 7) {
      for (let day = 1; day <= rem; day++) {
        cells.push({
          day,
          isCurrentMonth: false,
          isSelected: false,
          isToday: false,
          next: true,
        });
      }
    }
    return cells;
  }, [viewYear, viewMonth, parsedParts]);

  const applyDaysAgo = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    setBreedingDateStr(toIsoDateString(d));
    setViewMonth(d.getMonth());
    setViewYear(d.getFullYear());
  };

  const handleSelectCell = (cell: { day: number; prev?: boolean; next?: boolean }) => {
    let targetYear = viewYear;
    let targetMonth = viewMonth;
    if (cell.prev) {
      if (viewMonth === 0) {
        targetMonth = 11;
        targetYear -= 1;
      } else {
        targetMonth -= 1;
      }
    } else if (cell.next) {
      if (viewMonth === 11) {
        targetMonth = 0;
        targetYear += 1;
      } else {
        targetMonth += 1;
      }
    }
    const mm = String(targetMonth + 1).padStart(2, '0');
    const dd = String(cell.day).padStart(2, '0');
    setBreedingDateStr(`${targetYear}-${mm}-${dd}`);
    setViewMonth(targetMonth);
    setViewYear(targetYear);
    setCalendarOpen(false);
  };

  const handleReset = () => {
    applyDaysAgo(0);
    setGestationDays(spec.gestationDays);
    setCalendarOpen(false);
  };

  const stepGestation = (delta: number) => {
    setGestationDays((prev) =>
      Math.min(spec.maxDays + 10, Math.max(spec.minDays - 10, prev + delta))
    );
  };

  const sliderPct = Math.min(
    100,
    Math.max(0, ((gestationDays - spec.minDays) / (spec.maxDays - spec.minDays || 1)) * 100)
  );

  const calc = useMemo(() => {
    if (!breedingDateStr) return null;
    const parts = breedingDateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    const breedDate = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    if (isNaN(breedDate.getTime())) return null;

    const currentGestation = gestationDays || spec.gestationDays;

    const dueDate = new Date(breedDate);
    dueDate.setDate(dueDate.getDate() + currentGestation);

    const minDate = new Date(breedDate);
    minDate.setDate(minDate.getDate() + spec.minDays);

    const maxDate = new Date(breedDate);
    maxDate.setDate(maxDate.getDate() + spec.maxDays);

    const prepDate = new Date(dueDate);
    prepDate.setDate(prepDate.getDate() - 7);

    const now = new Date();
    const todayNoon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    const daysPassed = Math.max(
      0,
      Math.round((todayNoon.getTime() - breedDate.getTime()) / 86400000)
    );
    const rawRemaining = currentGestation - daysPassed;
    const daysRemaining = Math.max(0, rawRemaining);
    const progressPercent = Math.min(100, Math.max(0, Math.round((daysPassed / currentGestation) * 100)));

    let trimesterName = isEn
      ? 'First Trimester (Embryo Implantation)'
      : 'الثلث الأول (تثبيت الأجنة)';
    let trimesterDesc = isEn
      ? 'Sensitive stage to prevent crowding, physical stress, and ensure healthy attachment.'
      : 'مرحلة حساسة لتفادي الإجهاد والتدافع والتأكد من استقرار الحمل.';

    if (progressPercent > 66) {
      trimesterName = isEn
        ? 'Third Trimester (Rapid Growth & Prep)'
        : 'الثلث الأخير (النمو السريع والتحضير)';
      trimesterDesc = isEn
        ? 'Over 70% of fetal weight forms now; concentrated nutrition and vaccinations are critical.'
        : 'أكثر من 70% من وزن الجنين يتكون الآن؛ التغذية المركزة والتحصين ضروريان.';
    } else if (progressPercent > 33) {
      trimesterName = isEn
        ? 'Second Trimester (Organ Development)'
        : 'الثلث الثاني (تطور الأعضاء والحركة)';
      trimesterDesc = isEn
        ? 'Steady growth phase; maintain balanced rations and calm daily movement.'
        : 'مرحلة نمو هادئة ومستقرة؛ التغذية المتوازنة والمشي الخفيف.';
    }

    let foundNext = false;
    const milestones = spec.milestones.map((m) => {
      const mDate = new Date(breedDate);
      const dayNumber = Math.round((m.dayPercent / 100) * currentGestation);
      mDate.setDate(mDate.getDate() + dayNumber);
      const isPast = daysPassed >= dayNumber;
      const isNext = !isPast && !foundNext;
      if (isNext) foundNext = true;

      return {
        ...m,
        dateFormatted: formatDateFull(mDate, isEn),
        dayNumber,
        isPast,
        isNext,
        daysUntil: dayNumber - daysPassed,
      };
    });

    return {
      dueDateFormatted: formatDateFull(dueDate, isEn),
      dueDateDayOfWeek: formatWeekday(dueDate, isEn),
      minDateFormatted: formatDateShort(minDate, isEn),
      maxDateFormatted: formatDateFull(maxDate, isEn),
      prepDateFormatted: formatDateShort(prepDate, isEn),
      daysPassed,
      daysRemaining,
      isOverdue: rawRemaining < 0,
      overdueDays: Math.abs(rawRemaining),
      progressPercent,
      trimesterName,
      trimesterDesc,
      milestones,
      currentGestation,
    };
  }, [breedingDateStr, gestationDays, spec, isEn]);

  const reportText = useMemo(() => {
    if (!calc) return '';
    if (isEn) {
      return [
        `RIFAD — Livestock Gestation Report`,
        `Species: ${spec.nameEn}`,
        `Breeding Date: ${formattedBreedingDate}`,
        `Standard Gestation: ${calc.currentGestation} days (${spec.subNameEn})`,
        `----------------------------------`,
        `Expected Due Date: ${calc.dueDateDayOfWeek}, ${calc.dueDateFormatted}`,
        `Delivery Window: ${calc.minDateFormatted} – ${calc.maxDateFormatted}`,
        `Countdown: ${calc.daysRemaining} days remaining (${calc.progressPercent}% elapsed)`,
        `Isolation & Birth Prep: From ${calc.prepDateFormatted}`,
        `Vet Advice: ${spec.advice.ruleEn}`,
      ].join('\n');
    }
    return [
      `تقرير متابعة الحمل وموعد الولادة — منصة رِفاد:`,
      `• الصنف: ${spec.nameAr}`,
      `• تاريخ التلقيح / وثوب الفحل: ${formattedBreedingDate}`,
      `• مدة الحمل القياسية: ${calc.currentGestation} يوماً (${spec.subNameAr})`,
      `----------------------------------`,
      `• تاريخ الولادة الأرجح: ${calc.dueDateDayOfWeek}، ${calc.dueDateFormatted}`,
      `• نافذة الولادة المحتملة: بين ${calc.minDateFormatted} و ${calc.maxDateFormatted}`,
      `• المتبقي على الولادة: ${calc.daysRemaining} يوماً (مضى: ${calc.daysPassed} يوماً • ${calc.progressPercent}%)`,
      `• مرحلة الحمل: ${calc.trimesterName}`,
      `• موعد عزل الأم وتجهيز مكان الولادة: ابتداءً من ${calc.prepDateFormatted}`,
      `• توصية بيطرية: ${spec.advice.ruleAr}`,
    ].join('\n');
  }, [calc, spec, formattedBreedingDate, isEn]);

  const whatsappHref = useMemo(
    () => `https://api.whatsapp.com/send?text=${encodeURIComponent(reportText)}`,
    [reportText]
  );

  const handleCopyReport = async () => {
    if (!reportText) return;
    try {
      await navigator.clipboard.writeText(reportText);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  const trackDir = isEn ? 'to right' : 'to left';

  return (
    <div
      dir={dir}
      className="min-h-screen flex flex-col bg-[var(--color-canvas)] text-[var(--color-ink)] pb-24 lg:pb-16 transition-colors"
    >
      {/* Unified Inner Page Banner */}
      <InnerPageBanner
        pageKey="gestation"
        headingId="gestation-calculator-heading"
        eyebrow={isEn ? 'Veterinary Reproduction Tracker' : 'أداة المتابعة البيطرية والولادة'}
        title={
          isEn
            ? 'Livestock Gestation & Due Date Calculator'
            : 'حاسبة مدة الحمل وموعد الولادة للمواشي'
        }
        description={
          isEn
            ? 'Accurate veterinary tracking for ewes, cattle, goats, and she-camels with immunization schedules, ultrasound milestones, and birth prep dates.'
            : 'تحديد بيطري دقيق لموعد ولادة النعاج، الأبقار، الماعز والإبل مع جدول زمني للتحصينات والفحوصات وتجهيز الأم والمولود الجديد.'
        }
      />

      {/* Utility Action & Quick Stats Strip */}
      <div className="w-full border-b border-[var(--color-border)] bg-[var(--color-canvas)]">
        <div className="mx-auto flex max-w-[1104px] w-full flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="hidden min-[980px]:flex items-center gap-3 text-[12.5px] text-[var(--color-muted)]">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-[var(--color-green-ink)] tabular-nums" dir="ltr">
                4
              </span>
              <span>{isEn ? 'Certified Saudi livestock species' : 'أصناف ولادة معتمدة'}</span>
            </div>
            <span className="h-3.5 w-px bg-[var(--color-border)]" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[var(--color-ink)]">
                {isEn ? 'Advanced veterinary standards' : 'معايير بيطرية متقدمة'}
              </span>
              <span>{isEn ? 'Stage-by-stage care' : 'متابعة مراحل الحمل'}</span>
            </div>
            <span className="h-3.5 w-px bg-[var(--color-border)]" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span>{isEn ? 'Field estimation accuracy' : 'دقة التقدير الميداني'}</span>
              <span className="font-extrabold text-[var(--color-green-ink)] tabular-nums" dir="ltr">
                98%
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSignsModalOpen((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-warm)] border border-[var(--color-border)]/60 text-xs font-bold text-[var(--color-ink)] hover:text-[var(--color-green-ink)] transition-colors shadow-xs cursor-pointer"
          >
            <HeartPulse
              size={14}
              className="text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] shrink-0"
              aria-hidden="true"
            />
            <span>
              {isEn ? 'Birth Readiness Guide' : 'دليل علامات اقتراب الولادة'}
            </span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Interactive Layout */}
      <div className="max-w-[1104px] mx-auto w-full px-4 mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start justify-center">
          {/* Main Left/Right Flow Column (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Step 1: Species Selection */}
            <div className="bg-[var(--color-surface)] rounded-3xl p-4 sm:p-6 border border-[var(--color-border)] shadow-sm">
              <div className="mb-5">
                <StepHeading
                  step={1}
                  title={isEn ? 'Pregnant Species' : 'الحيوان الحامل'}
                  subtitle={
                    isEn
                      ? 'Gestation length & veterinary schedule per species'
                      : 'مدة الحمل وجدول الرعاية لكل صنف'
                  }
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-3.5 justify-items-stretch">
                {SPECIES_ORDER.map((key) => {
                  const item = SAUDI_GESTATION_SPECS[key];
                  const selected = animalId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAnimalId(item.id);
                        setGestationDays(item.gestationDays);
                      }}
                      className={`group relative flex flex-col items-center justify-center gap-2 sm:gap-0 w-full py-3 px-2 sm:pt-4 sm:pb-3.5 sm:px-3 rounded-2xl border text-center transition-all duration-200 cursor-pointer select-none ${
                        selected
                          ? 'bg-[var(--color-cream)] border-2 border-[var(--color-border)] shadow-sm ring-2 ring-[var(--color-gold)]/15'
                          : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-ink)] hover:border-[var(--color-border)]/60 hover:bg-[var(--color-canvas)] shadow-xs hover:shadow-sm'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all duration-200 group-hover:scale-105 shrink-0 ${
                          selected
                            ? 'bg-[var(--color-green)] text-white shadow-md ring-4 ring-[var(--color-gold)]/25'
                            : 'bg-[var(--color-cream)] text-[#1A140D] dark:text-[#E6D9C4] group-hover:bg-[var(--color-gold-soft)] group-hover:text-[var(--color-green)]'
                        }`}
                      >
                        <GestationAnimalIcon kind={item.id} />
                      </div>
                      <span
                        className={`mt-0 sm:mt-3.5 text-center text-[13px] font-bold leading-normal sm:leading-none whitespace-nowrap ${
                          selected
                            ? 'text-[var(--color-green-ink)] font-extrabold'
                            : 'text-[var(--color-ink)]'
                        }`}
                      >
                        {isEn ? item.shortLabelEn : item.shortLabelAr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Breeding Date & Gestation Days */}
            <div className="bg-[var(--color-surface)] rounded-3xl p-4 sm:p-6 border border-[var(--color-border)] shadow-sm">
              <div className="flex items-start justify-between gap-3 mb-4 sm:mb-5">
                <StepHeading
                  step={2}
                  title={isEn ? 'Breeding Date & Duration' : 'تاريخ التلقيح ومدة الحمل'}
                  subtitle={
                    isEn
                      ? 'Natural mating or artificial insemination date'
                      : 'تاريخ وثوب الفحل أو التلقيح الاصطناعي'
                  }
                />
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label={isEn ? 'Reset' : 'إعادة ضبط'}
                  title={isEn ? 'Reset' : 'إعادة ضبط'}
                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--color-muted)] hover:text-[var(--color-green-ink)] hover:border-[var(--color-border)] font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? 'Reset' : 'إعادة ضبط'}</span>
                </button>
              </div>

              <div className="space-y-4">
                {/* ① Interactive Date Picker + Quick Shortcuts */}
                <div className="rounded-2xl border-[1.5px] border-[var(--color-border)] bg-[var(--color-canvas)]/55 p-4 sm:p-5 shadow-xs hover:border-[var(--color-border)]/55 transition-all">
                  <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[var(--color-ink)] mb-2.5">
                    <span className="w-5 h-5 rounded-full bg-[var(--color-gold-soft)] text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] text-xs font-extrabold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      {isEn
                        ? 'Breeding / Insemination Date'
                        : 'تاريخ وثوب الفحل أو التلقيح الاصطناعي'}
                    </span>
                    <span className="text-[var(--color-gold)] text-xs">*</span>
                  </label>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setCalendarOpen((prev) => !prev)}
                      className={`w-full min-h-[52px] rounded-xl border-[1.5px] px-4 py-3 flex items-center justify-between text-start transition-all cursor-pointer select-none ${
                        calendarOpen
                          ? 'border-[var(--color-border)] bg-[var(--color-cream)] ring-[3px] ring-[var(--color-gold)]/15'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                            calendarOpen
                              ? 'bg-[var(--color-green)] text-white'
                              : 'bg-[var(--color-gold-soft)] text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]'
                          }`}
                        >
                          <Calendar size={18} strokeWidth={2.2} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] font-bold text-[var(--color-muted)] block leading-none mb-1">
                            {isEn ? 'Recorded Breeding Date' : 'تاريخ التلقيح المسجل'}
                          </span>
                          <span className="text-sm sm:text-base font-extrabold text-[var(--color-ink)] tracking-tight block truncate">
                            {formattedBreedingDate || (isEn ? 'Choose date' : 'اختر التاريخ')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          dir="ltr"
                          className="hidden sm:inline-flex text-xs font-semibold px-2.5 py-1 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-border)] text-[var(--color-ink)] tabular-nums"
                        >
                          {breedingDateStr.replace(/-/g, '/')}
                        </span>
                        {calendarOpen ? (
                          <ChevronUp size={18} className="text-[var(--color-gold)] shrink-0" />
                        ) : (
                          <ChevronDown size={18} className="text-[var(--color-muted)] shrink-0" />
                        )}
                      </div>
                    </button>

                    {calendarOpen && (
                      <div className="mt-3 p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border-[1.5px] border-[var(--color-border)]/45 shadow-lg">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--color-border)]">
                          <button
                            type="button"
                            onClick={() => {
                              if (viewMonth === 0) {
                                setViewMonth(11);
                                setViewYear((y) => y - 1);
                              } else {
                                setViewMonth((m) => m - 1);
                              }
                            }}
                            title={isEn ? 'Previous Month' : 'الشهر السابق'}
                            aria-label={isEn ? 'Previous Month' : 'الشهر السابق'}
                            className="w-8 h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-cream)] hover:border-[var(--color-border)] text-[var(--color-ink)] flex items-center justify-center transition-all cursor-pointer"
                          >
                            {isEn ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
                          </button>
                          <div className="text-center">
                            <span className="text-sm sm:text-base font-extrabold text-[var(--color-ink)]">
                              {isEn ? ENGLISH_MONTHS[viewMonth] : ARABIC_MONTHS[viewMonth]}{' '}
                              {viewYear}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (viewMonth === 11) {
                                setViewMonth(0);
                                setViewYear((y) => y + 1);
                              } else {
                                setViewMonth((m) => m + 1);
                              }
                            }}
                            title={isEn ? 'Next Month' : 'الشهر القادم'}
                            aria-label={isEn ? 'Next Month' : 'الشهر القادم'}
                            className="w-8 h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-cream)] hover:border-[var(--color-border)] text-[var(--color-ink)] flex items-center justify-center transition-all cursor-pointer"
                          >
                            {isEn ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                          </button>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center mb-2">
                          {(isEn ? ENGLISH_CALENDAR_DAYS : ARABIC_CALENDAR_DAYS).map((d) => (
                            <span
                              key={d}
                              className="text-[11px] font-semibold text-[var(--color-muted)] py-1"
                            >
                              {d}
                            </span>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                          {calendarCells.map((cell, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleSelectCell(cell)}
                              className={`h-9 sm:h-10 rounded-xl text-xs sm:text-sm font-semibold tabular-nums transition-all flex items-center justify-center cursor-pointer select-none ${
                                cell.isSelected
                                  ? 'bg-[var(--color-green)] text-white shadow-sm ring-2 ring-[var(--color-gold)]/45 font-extrabold scale-105'
                                  : cell.isCurrentMonth
                                  ? cell.isToday
                                    ? 'bg-[var(--color-gold-soft)] text-[var(--color-green-ink)] font-bold border border-[var(--color-border)]/45 hover:bg-[var(--color-green)] hover:text-white'
                                    : 'text-[var(--color-ink)] hover:bg-[var(--color-cream)]'
                                  : 'text-[var(--color-muted)]/40 hover:text-[var(--color-muted)]'
                              }`}
                            >
                              {cell.day}
                            </button>
                          ))}
                        </div>

                        <div className="mt-4 pt-3 border-t border-[var(--color-border)] flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              applyDaysAgo(0);
                              setCalendarOpen(false);
                            }}
                            className="font-bold text-[var(--color-green-ink)] hover:underline cursor-pointer"
                          >
                            {isEn
                              ? `Today (${new Date().getDate()} ${ENGLISH_MONTHS[new Date().getMonth()].slice(0, 3)})`
                              : `اليوم (${new Date().getDate()} ${ARABIC_MONTHS[new Date().getMonth()]})`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCalendarOpen(false)}
                            className="px-3 py-1 rounded-lg bg-[var(--color-cream)] hover:bg-[var(--color-cream-hover)] text-[var(--color-ink)] font-bold cursor-pointer transition-colors"
                          >
                            {isEn ? 'Close' : 'إغلاق'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quick Shortcuts */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--color-border)]">
                    <div className="flex items-center justify-between mb-2 px-0.5">
                      <span className="text-[11.5px] font-bold text-[var(--color-ink)] flex items-center gap-1.5">
                        <Sparkles size={13} className="text-[var(--color-gold)]" aria-hidden="true" />
                        <span>
                          {isEn ? 'Quick Breeding Date Shortcuts' : 'اختصارات سريعة لتاريخ التلقيح'}
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { labelAr: 'اليوم', labelEn: 'Today', days: 0 },
                        { labelAr: 'قبل أسبوع', labelEn: '1 Week Ago', days: 7 },
                        { labelAr: 'قبل شهر', labelEn: '1 Month Ago', days: 30 },
                      ].map((s) => (
                        <button
                          key={s.days}
                          type="button"
                          onClick={() => applyDaysAgo(s.days)}
                          className="w-full py-2 px-1 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-cream)] border border-[var(--color-border)] hover:border-[var(--color-border)] text-xs font-bold text-[var(--color-ink)] hover:text-[var(--color-green-ink)] text-center transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap"
                        >
                          {isEn ? s.labelEn : s.labelAr}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* ② Gestation Duration Advanced Adjustment */}
                <div className="rounded-2xl border-[1.5px] border-[var(--color-border)] bg-[var(--color-canvas)]/55 p-3.5 sm:p-5 shadow-xs transition-all">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[var(--color-gold-soft)] text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] text-xs font-extrabold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-[var(--color-ink)] block truncate">
                          {isEn ? 'Gestation Duration: ' : 'مدة الحمل: '}
                          <strong className="text-[var(--color-green-ink)] dark:text-[#C79A54] font-extrabold tabular-nums">
                            {gestationDays} {isEn ? 'days' : 'يوماً'}
                          </strong>
                        </span>
                        <span className="text-[11px] text-[var(--color-muted)] font-medium block leading-snug mt-0.5">
                          {isEn ? spec.subNameEn : spec.subNameAr}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setAdvancedOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-ink)] text-xs font-bold transition-all cursor-pointer shrink-0"
                    >
                      <span>
                        {isEn ? 'Adjust' : 'تعديل'}
                        <span className="hidden sm:inline">
                          {isEn ? ' Advanced' : ' متقدم'}
                        </span>
                      </span>
                      {advancedOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>

                  {advancedOpen && (
                    <div className="mt-4 pt-3.5 border-t border-[var(--color-border)]">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-semibold text-[var(--color-muted)]">
                          {isEn
                            ? 'Manually customize gestation days'
                            : 'تخصيص عدد أيام الحمل يدوياً'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => stepGestation(-1)}
                            title={isEn ? 'Decrease 1 day' : 'إنقاص يوم'}
                            aria-label={isEn ? 'Decrease 1 day' : 'إنقاص يوم'}
                            className="w-8 h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] hover:border-[var(--color-border)] text-[var(--color-ink)] font-bold flex items-center justify-center transition-all cursor-pointer active:scale-95"
                          >
                            <Minus size={13} strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => stepGestation(1)}
                            title={isEn ? 'Increase 1 day' : 'زيادة يوم'}
                            aria-label={isEn ? 'Increase 1 day' : 'زيادة يوم'}
                            className="w-8 h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] hover:border-[var(--color-border)] text-[var(--color-ink)] font-bold flex items-center justify-center transition-all cursor-pointer active:scale-95"
                          >
                            <Plus size={13} strokeWidth={2.5} />
                          </button>
                        </div>
                      </div>

                      <div className="relative mb-3">
                        <input
                          id="input-gestation-days"
                          type="number"
                          inputMode="decimal"
                          min={spec.minDays - 10}
                          max={spec.maxDays + 10}
                          value={gestationDays}
                          onChange={(e) =>
                            setGestationDays(parseInt(e.target.value, 10) || spec.gestationDays)
                          }
                          className="min-h-[46px] w-full rounded-xl border-[1.5px] border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-base font-bold tabular-nums text-[var(--color-ink)] transition-colors focus:border-[var(--color-border)] focus:ring-[3px] focus:ring-[var(--color-gold)]/15 focus:outline-none pe-20 shadow-xs"
                        />
                        <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-sm font-bold text-[var(--color-muted)] select-none">
                          {isEn ? 'days' : 'يوم'}
                        </span>
                      </div>

                      <input
                        type="range"
                        min={spec.minDays}
                        max={spec.maxDays}
                        step={1}
                        value={Math.min(spec.maxDays, Math.max(spec.minDays, gestationDays))}
                        onChange={(e) => setGestationDays(Number(e.target.value))}
                        style={
                          {
                            background: `linear-gradient(${trackDir}, var(--color-gold) 0%, var(--color-gold) ${sliderPct}%, var(--color-border) ${sliderPct}%, var(--color-border) 100%)`,
                            '--slider-accent': 'var(--color-gold)',
                          } as CSSProperties
                        }
                        className="souq-range-slider w-full"
                        aria-label={isEn ? 'Gestation days slider' : 'شريط تحديد أيام الحمل'}
                      />

                      <div className="flex justify-between items-center text-[11px] font-semibold text-[var(--color-muted)] mt-2 px-1 select-none">
                        <span className="tabular-nums">
                          {isEn ? `Min: ${spec.minDays} d` : `الأدنى: ${spec.minDays} يوم`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setGestationDays(spec.gestationDays)}
                          className="text-[var(--color-green-ink)] hover:underline font-bold cursor-pointer"
                        >
                          {isEn
                            ? `Reset default (${spec.gestationDays} d)`
                            : `استعادة الافتراضي (${spec.gestationDays} يوم)`}
                        </button>
                        <span className="tabular-nums">
                          {isEn ? `Max: ${spec.maxDays} d` : `الأقصى: ${spec.maxDays} يوم`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Step 3: Trimester Progress & Veterinary Milestone Timeline */}
            {calc && (
              <div className="bg-[var(--color-surface)] rounded-3xl p-4 sm:p-6 border border-[var(--color-border)] shadow-sm">
                <div className="flex items-start justify-between gap-3 mb-4 sm:mb-5">
                  <StepHeading
                    step={3}
                    title={
                      isEn
                        ? 'Gestation Stages & Veterinary Timeline'
                        : 'مراحل الحمل والجدول البيطري'
                    }
                  />
                  <span className="text-xs font-extrabold text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums shrink-0 whitespace-nowrap pt-1">
                    {calc.progressPercent}% {isEn ? 'elapsed' : 'منقضي'}
                  </span>
                </div>

                {/* Progress Bar Box */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-border)] mb-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs font-bold mb-2">
                    <span className="text-[var(--color-ink)] flex items-center gap-1.5 min-w-0">
                      <Activity
                        size={14}
                        className="text-[var(--color-gold)] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{calc.trimesterName}</span>
                    </span>
                    <span className="text-[var(--color-muted)] font-bold text-[11px] sm:text-xs whitespace-nowrap tabular-nums self-start sm:self-auto">
                      {isEn
                        ? `${calc.daysPassed}d elapsed · ${calc.daysRemaining}d left`
                        : `${calc.daysPassed} يوم مضى · ${calc.daysRemaining} يوم متبقي`}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[var(--color-border)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[var(--color-green)] via-[#3D2E20] to-[var(--color-gold)] rounded-full transition-all duration-500"
                      style={{ width: `${calc.progressPercent}%` }}
                    />
                  </div>
                  <p className="text-[11px] sm:text-[11.5px] text-[var(--color-muted)] font-medium mt-2 leading-relaxed">
                    {calc.trimesterDesc}
                  </p>
                </div>

                {/* Veterinary Milestones */}
                <div className="space-y-3">
                  {calc.milestones.map((m, i) => {
                    if (m.isNext) {
                      return (
                        <div
                          key={i}
                          className="p-3.5 sm:p-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-cream)] shadow-xs ring-2 ring-[var(--color-gold)]/15 relative overflow-hidden transition-all"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                            <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--color-green)] text-white text-[11px] font-extrabold shadow-xs">
                              <Bell size={13} strokeWidth={2.5} aria-hidden="true" />
                              <span>
                                {isEn ? 'Next Required Action ' : 'الإجراء القادم المطلوب '}
                                {m.daysUntil === 0
                                  ? isEn
                                    ? '(Today!)'
                                    : '(اليوم!)'
                                  : isEn
                                  ? `(in ${m.daysUntil} days)`
                                  : `(خلال ${m.daysUntil} يوم)`}
                              </span>
                            </span>
                            <span className="text-xs font-extrabold text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums whitespace-nowrap self-start sm:self-auto">
                              {m.dateFormatted} ({isEn ? `Day ${m.dayNumber}` : `اليوم ${m.dayNumber}`})
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-ink)]">
                            {isEn ? m.titleEn : m.titleAr}
                          </h3>
                          <p className="text-xs sm:text-[13px] text-[var(--color-muted)] font-semibold leading-relaxed mt-1.5">
                            {isEn ? m.descEn : m.descAr}
                          </p>
                        </div>
                      );
                    }

                    if (m.isPast) {
                      return (
                        <div
                          key={i}
                          className="p-3.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-canvas)]/70 text-xs transition-all"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-1.5">
                            <span className="text-[var(--color-ink)] font-bold flex items-center gap-1.5 min-w-0">
                              <CheckCircle2
                                size={16}
                                className="text-[#1A140D] dark:text-[#C79A54] shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">{isEn ? m.titleEn : m.titleAr}</span>
                            </span>
                            <span className="self-start sm:self-auto text-[11px] font-bold text-[var(--color-green-ink)] tabular-nums whitespace-nowrap shrink-0">
                              {isEn ? `Done ${m.dateFormatted}` : `تم في ${m.dateFormatted}`}
                            </span>
                          </div>
                          <p className="text-[var(--color-muted)] text-xs font-medium leading-relaxed sm:ps-5">
                            {isEn ? m.descEn : m.descAr}
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={i}
                        className="p-3.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xs hover:border-[var(--color-border)]/55 transition-all text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 mb-1.5">
                          <span className="text-[var(--color-ink)] font-bold flex items-center gap-1.5 min-w-0">
                            <Circle
                              size={15}
                              className="text-[var(--color-muted)]/60 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">{isEn ? m.titleEn : m.titleAr}</span>
                          </span>
                          <span className="self-start sm:self-auto text-[11px] font-bold text-[var(--color-muted)] tabular-nums whitespace-nowrap shrink-0">
                            {m.dateFormatted} ({isEn ? `Day ${m.dayNumber}` : `اليوم ${m.dayNumber}`})
                          </span>
                        </div>
                        <p className="text-[var(--color-muted)] text-xs sm:text-[12.5px] font-medium leading-relaxed sm:ps-5">
                          {isEn ? m.descEn : m.descAr}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Sticky Results Board + Guidance + Recommended Tool (5 cols) */}
          <div id="live-results" className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-6 scroll-mt-24">
            <div className="bg-gradient-to-b from-[#3D2E20] via-[#3D2E20] to-[#3D2E20] text-white rounded-3xl p-5 sm:p-6 shadow-2xl relative overflow-hidden border border-[#E7E2DB]/35">
              <div className="pointer-events-none absolute -top-16 -end-16 w-52 h-52 rounded-full bg-[#3D2E20]/18 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-16 -start-16 w-52 h-52 rounded-full bg-[#3D2E20]/12 blur-3xl" />

              {/* Header */}
              <div className="relative flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <span className="text-xs font-bold text-[#E4D1AB]">
                  {isEn ? 'Instant Field Result' : 'النتيجة الميدانية الفورية'}
                </span>
                <span className="text-xs font-bold text-[#E4D1AB] truncate max-w-[52%]">
                  {isEn ? spec.nameEn : spec.nameAr}
                </span>
              </div>

              {calc ? (
                <div className="space-y-3.5 mt-4 relative">
                  {/* Main Due Date Card */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.06] border border-white/10 text-center">
                    <span className="text-xs sm:text-[13px] font-semibold text-[#E4D1AB]/90 block mb-1">
                      {isEn ? 'Most Likely Delivery Date' : 'التاريخ الأرجح للولادة'}
                    </span>
                    <div className="my-1.5">
                      <div className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                        {calc.dueDateDayOfWeek}
                      </div>
                      <div className="text-3xl sm:text-4xl font-black text-[#E4D1AB] tracking-tight tabular-nums mt-0.5">
                        {calc.dueDateFormatted}
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-2 mt-2 px-3 py-1 rounded-xl bg-black/35 border border-white/10 text-xs font-semibold text-white">
                      <span>{isEn ? 'Countdown:' : 'العد التنازلي:'}</span>
                      <span className="font-bold text-white tabular-nums">
                        {calc.isOverdue
                          ? isEn
                            ? `${calc.overdueDays}d past expected date`
                            : `متأخر ${calc.overdueDays} يوماً عن الموعد`
                          : calc.daysRemaining > 0
                          ? isEn
                            ? `${calc.daysRemaining} days left`
                            : `باقي ${calc.daysRemaining} يوماً`
                          : isEn
                          ? 'Due today!'
                          : 'حان موعد الولادة!'}
                      </span>
                      <span className="text-[#E4D1AB] font-extrabold tabular-nums">
                        {calc.progressPercent}%
                      </span>
                    </div>
                  </div>

                  {/* Window & Standard Duration */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.06] border border-white/10 text-center flex flex-col justify-between">
                      <span className="text-xs font-semibold text-[#E4D1AB]/90 block mb-1">
                        {isEn ? 'Expected Delivery Window' : 'نافذة الولادة المحتملة'}
                      </span>
                      <div className="text-sm sm:text-base font-extrabold my-1 tabular-nums text-white leading-snug">
                        {calc.minDateFormatted} - {calc.maxDateFormatted}
                      </div>
                      <span className="text-[10.5px] text-[#E4D1AB]/75 block">
                        {isEn ? 'Veterinary safety range' : 'مجال الأمان البيطري'}
                      </span>
                    </div>

                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.06] border border-white/10 text-center flex flex-col justify-between">
                      <span className="text-xs font-semibold text-[#E4D1AB]/90 block mb-1">
                        {isEn ? 'Standard Gestation' : 'مدة الحمل القياسية'}
                      </span>
                      <div className="text-2xl sm:text-[26px] font-black my-1 tabular-nums text-[#E4D1AB]">
                        {calc.currentGestation}{' '}
                        <span className="text-xs font-normal text-[#E4D1AB]">
                          {isEn ? 'days' : 'يوم'}
                        </span>
                      </div>
                      <span className="text-[10.5px] text-[#E4D1AB]/75 block truncate">
                        {isEn ? spec.subNameEn : spec.subNameAr}
                      </span>
                    </div>
                  </div>

                  {/* Intensive Monitoring & Prep Box */}
                  <div className="p-4 rounded-2xl bg-white/[0.05] border border-[#E7E2DB]/45 relative overflow-hidden">
                    <div className="flex items-center justify-between text-xs font-semibold mb-1 gap-2">
                      <span className="flex items-center gap-1.5 text-[#E4D1AB]">
                        <Bell size={14} aria-hidden="true" />
                        <span>
                          {isEn
                            ? 'Start Close Monitoring & Isolation'
                            : 'موعد بدء المراقبة المكثفة والعزل'}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#E4D1AB] shrink-0">
                        {isEn ? '7 days prior' : 'قبل 7 أيام'}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between mt-1.5 gap-2">
                      <div className="text-xl sm:text-2xl font-black text-white tabular-nums">
                        {isEn ? `From ${calc.prepDateFormatted}` : `ابتداءً من ${calc.prepDateFormatted}`}
                      </div>
                      <span className="text-[11px] text-[#E4D1AB] font-semibold shrink-0">
                        {isEn ? 'Prep Birth Pen' : 'تجهيز شبك الولادة'}
                      </span>
                    </div>

                    <p className="mt-2 pt-2 border-t border-white/10 text-[10.5px] text-[#E4D1AB]/80 leading-normal">
                      {isEn
                        ? 'Prepare a warm sheltered pen with dry bedding, iodine navel antiseptic, and monitor labor signs.'
                        : 'تجهيز مكان دافئ ونظيف، فرشة جافة، مطهر اليود للسرة، ومراقبة علامات المخاض.'}
                    </p>
                  </div>

                  {/* Share via WhatsApp & Copy Report */}
                  <div className="pt-1.5 flex items-center gap-2">
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[48px] py-3 px-4 rounded-2xl bg-[#C79A54] hover:bg-[#D4AA68] text-[#1A140D] text-xs sm:text-sm font-extrabold transition-all shadow-md flex items-center justify-center gap-2 active:scale-[0.98] select-none"
                    >
                      <MessageCircle size={17} strokeWidth={2.3} aria-hidden="true" />
                      <span>{isEn ? 'Share via WhatsApp' : 'مشاركة التقرير عبر واتساب'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyReport}
                      title={
                        copiedReport
                          ? isEn
                            ? 'Report copied!'
                            : 'تم نسخ التقرير!'
                          : isEn
                          ? 'Copy full report'
                          : 'نسخ نص التقرير للحافظة'
                      }
                      aria-label={isEn ? 'Copy report' : 'نسخ التقرير'}
                      className={`w-12 h-12 min-w-[48px] rounded-2xl flex items-center justify-center transition-all cursor-pointer active:scale-95 border shrink-0 ${
                        copiedReport
                          ? 'bg-[#C79A54] border-[#E4D1AB] text-[#1A140D]'
                          : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                      }`}
                    >
                      {copiedReport ? <Check size={18} strokeWidth={3} /> : <Copy size={18} strokeWidth={2.2} />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-[#C79A54]/70 text-xs sm:text-sm">
                  {isEn
                    ? 'Select a breeding date to calculate due dates and care plan.'
                    : 'حدد تاريخ التلقيح لعرض موعد الولادة وجدول الرعاية الفوري'}
                </div>
              )}
            </div>

            {/* Vet Secret & Colostrum Advice Card */}
            <div className="bg-[var(--color-surface)] rounded-2xl p-4 sm:p-5 border border-[var(--color-border)] shadow-2xs text-xs leading-relaxed">
              <div className="flex items-center gap-2 font-bold text-[var(--color-ink)] mb-1.5">
                <ShieldCheck
                  size={16}
                  className="text-[var(--color-green-ink)] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {isEn
                    ? 'Accuracy Key & Newborn Safety'
                    : 'سر دقة الحساب وسلامة المولود'}
                </span>
              </div>
              <p className="text-[12px] text-[var(--color-muted)] leading-relaxed">
                {isEn ? spec.advice.ruleEn : spec.advice.ruleAr}
              </p>
              <div className="mt-2.5 pt-2.5 border-t border-[var(--color-border)] grid grid-cols-1 gap-1.5 text-[11px] text-[var(--color-muted)]">
                <div>
                  <strong className="text-[var(--color-ink)]">
                    {isEn ? 'Labor Signs: ' : 'علامات الوضع: '}
                  </strong>
                  <span>{isEn ? spec.advice.warningSignEn : spec.advice.warningSignAr}</span>
                </div>
                <div>
                  <strong className="text-[var(--color-green-ink)]">
                    {isEn ? 'Colostrum Rule: ' : 'قاعدة اللبأ: '}
                  </strong>
                  <span>{isEn ? spec.advice.colostrumTipEn : spec.advice.colostrumTipAr}</span>
                </div>
              </div>
            </div>

            {/* Recommended Next Tool: Livestock Weight Calculator */}
            <button
              type="button"
              onClick={() => onNavigate('weights')}
              className="w-full text-start bg-gradient-to-l from-[var(--color-cream)] to-[var(--color-surface)] hover:border-[var(--color-border)] border border-[var(--color-border)] rounded-2xl p-4 text-[var(--color-ink)] flex items-center justify-between gap-3 transition-all group shadow-2xs cursor-pointer"
            >
              <div>
                <span className="text-[10.5px] font-bold block text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]">
                  {isEn ? 'Recommended Tool' : 'الأداة الموصى بها'}
                </span>
                <span className="text-xs sm:text-sm font-extrabold block text-[var(--color-ink)] group-hover:text-[var(--color-green-ink)]">
                  {isEn
                    ? 'Smart Livestock Weight & Yield Calculator'
                    : 'حاسبة وزن المواشي والتصافي الذكية'}
                </span>
              </div>
              <div className="w-8 h-8 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-green-ink)] group-hover:bg-[var(--color-green)] group-hover:text-[#FFFFFF] flex items-center justify-center shrink-0 transition-colors">
                <ArrowIcon size={14} aria-hidden="true" />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Slim Mobile Bottom Sticky Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#3D2E20]/95 backdrop-blur border-t border-[#E7E2DB]/40 px-4 py-2.5 text-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[10px] text-[#E4D1AB]/80 leading-none">
            {isEn ? 'Expected Due Date' : 'موعد الولادة المتوقع'}
          </div>
          <div className="font-display text-sm sm:text-base font-extrabold text-[#E4D1AB] tabular-nums truncate mt-0.5">
            {calc ? calc.dueDateFormatted : '—'}
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {calc && (
            <span className="text-[11px] text-[#E4D1AB]/90 tabular-nums">
              {calc.isOverdue
                ? isEn
                  ? 'Overdue'
                  : 'تجاوز الموعد'
                : isEn
                ? `In ${calc.daysRemaining}d`
                : `بعد ${calc.daysRemaining} يوماً`}
            </span>
          )}
          <a
            href="#live-results"
            className="px-3.5 py-1.5 rounded-xl bg-[#C79A54] hover:bg-[#D4AA68] text-[#1A140D] text-xs font-extrabold"
          >
            {isEn ? 'Details' : 'عرض النتيجة'}
          </a>
        </div>
      </div>

      {/* Birth Signs & Reception Protocol Modal */}
      {signsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="birth-signs-modal-title"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSignsModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6 space-y-4 shadow-2xl text-[var(--color-ink)] max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center">
                  <Stethoscope size={18} aria-hidden="true" />
                </div>
                <div>
                  <h3 id="birth-signs-modal-title" className="font-display text-base sm:text-lg font-extrabold">
                    {isEn ? 'Birth Readiness & Reception Protocol' : 'دليل علامات الولادة والاستقبال'}
                  </h3>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    {isEn
                      ? 'Veterinary protocol for safe delivery & newborn protection'
                      : 'بروتوكول بيطري للتعامل الآمن وحماية المواليد'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close' : 'إغلاق'}
                onClick={() => setSignsModalOpen(false)}
                className="w-9 h-9 rounded-xl hover:bg-[var(--color-cream)] flex items-center justify-center cursor-pointer"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            {/* 4 Saudi Livestock Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              {SPECIES_ORDER.map((key) => {
                const item = SAUDI_GESTATION_SPECS[key];
                return (
                  <div
                    key={item.id}
                    className="bg-[var(--color-canvas)] rounded-xl p-3 border border-[var(--color-border)] text-center flex flex-col justify-between"
                  >
                    <div>
                      <span className="text-xs font-bold text-[var(--color-ink)] block">
                        {isEn ? item.nameEn : item.nameAr}
                      </span>
                      <span className="text-[10px] text-[var(--color-muted)] block mt-0.5">
                        {isEn ? item.heroTipEn : item.heroTipAr}
                      </span>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-[var(--color-border)]">
                      <span className="text-xs font-extrabold text-[var(--color-green-ink)] dark:text-[#C79A54] block tabular-nums">
                        {isEn ? `${item.gestationDays} days` : `${item.gestationDays} يوماً`}
                      </span>
                      <span className="text-[10px] text-[var(--color-muted)] block font-medium mt-0.5 tabular-nums">
                        {isEn ? item.rangeLabelEn : item.rangeLabelAr}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 4 Golden Rules Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-[var(--color-cream)] border border-[var(--color-border)]/45">
                <span className="text-xs font-extrabold text-[var(--color-green-ink)] block mb-1">
                  {isEn ? '1. Sanitized Delivery Pen' : '1. شبك الولادة المعقم'}
                </span>
                <p className="text-[11.5px] text-[var(--color-muted)] leading-relaxed">
                  {isEn
                    ? 'Isolate the dam 1 week early in a wide, clean pen with dry bedding protected from cold drafts.'
                    : 'عزل الأنثى قبل أسبوع في مكان واسع ونظيف ومفروش بفرشة جافة ومحمي تماماً من التيارات الهوائية الباردة.'}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-border)]">
                <span className="text-xs font-extrabold text-[var(--color-ink)] block mb-1">
                  {isEn ? '2. First Colostrum (Liquid Gold)' : '2. الذهب الأبيض (اللبأ)'}
                </span>
                <p className="text-[11.5px] text-[var(--color-muted)] leading-relaxed">
                  {isEn
                    ? 'Colostrum within the first 2 hours is essential to pass natural maternal immunity to the newborn.'
                    : 'رضاعة اللبأ خلال أول ساعتين هي صمام الأمان الأول لتزويد المولود بالمناعة الطبيعية ضد الأمراض.'}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-border)]">
                <span className="text-xs font-extrabold text-[var(--color-ink)] block mb-1">
                  {isEn ? '3. Umbilical Cord Disinfection' : '3. تطهير الحبل السري'}
                </span>
                <p className="text-[11.5px] text-[var(--color-muted)] leading-relaxed">
                  {isEn
                    ? 'Dip the umbilical cord immediately in diluted iodine antiseptic to block bacterial infection.'
                    : 'غمس الحبل السري فور الولادة في محلول اليود المخفف يمنع انتقال الجراثيم للدم والتهاب المفاصل.'}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#3D2E20]/10 border border-[#E7E2DB]/35">
                <span className="text-xs font-extrabold text-[#1A140D] dark:text-[#C79A54] block mb-1">
                  {isEn ? '4. Placenta Expulsion Check' : '4. نزول الخلاص (المشيمة)'}
                </span>
                <p className="text-[11.5px] text-[var(--color-muted)] leading-relaxed">
                  {isEn
                    ? 'Verify placenta expulsion within 6–12 hours after birth; call a vet promptly if retained.'
                    : 'مراقبة خروج المشيمة خلال 6 إلى 12 ساعة بعد الولادة؛ في حال احتباسها يجب استدعاء الطبيب البيطري فوراً.'}
                </p>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => setSignsModalOpen(false)}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarClock size={14} aria-hidden="true" />
                <span>{isEn ? 'Got It' : 'فهمت البروتوكول'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
