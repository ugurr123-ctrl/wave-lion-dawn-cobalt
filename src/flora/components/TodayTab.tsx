import { getLocale } from '../i18n';
import { translateDisplay } from '../i18n';
import React, { useState, useRef, useEffect } from 'react';
import {
  Droplet,
  Plus,
  RotateCcw,
  Sparkles,
  Zap,
  Clock,
  CheckCircle2,
  Heart,
  ChevronRight,
  ChevronLeft,
  Check,
  CalendarDays,
  Bell,
  Trash2,
  X,
  Volume2,
  Wind,
  ShieldAlert,
  Smile,
  Leaf,
  Coffee,
  Play,
  Square
} from 'lucide-react';
import { DayInfo, SupplementItem } from '../types';
import { soundEngine } from '../utils/audio';
import { triggerRosePollenBurst } from '../utils/confetti';
import { calculateConceptionProbability, getMoodComfortAdvice, toLocalISO } from '../utils/cycleIntelligence';
import { dailySuggestion } from '../dailyTips';

interface TodayTabProps {
  currentDayInfo: DayInfo;
  waterCurrentMl: number;
  waterGoalMl: number;
  onAddWater: (amount: number) => void;
  onResetWater: () => void;
  autoResetAtMidnight: boolean;
  onOpenWaterSettings: () => void;
  onOpenSymptomModal: () => void;
  onSelectDay: (day: number) => void;
  showToast: (title: string, message: string, type?: 'success' | 'info' | 'water') => void;
  cycleLength?: number;
  onUpdateMood?: (mood: string) => void;
  supplements: SupplementItem[];
  onToggleSupplement: (id: string) => void;
  userName?: string;
  lastPeriodDate?: string;
  onPeriodStarted?: (start?: string) => boolean;
}

export const TodayTab: React.FC<TodayTabProps> = ({
  currentDayInfo,
  waterCurrentMl,
  waterGoalMl,
  onAddWater,
  onResetWater,
  autoResetAtMidnight,
  onOpenWaterSettings,
  onOpenSymptomModal,
  onSelectDay,
  showToast,
  cycleLength = 28,
  onUpdateMood,
  supplements,
  onToggleSupplement,
  userName = '',
  lastPeriodDate = '',
  onPeriodStarted,
}) => {
  const [showPeriodDate, setShowPeriodDate] = useState(false);
  const [periodStart, setPeriodStart] = useState(() => toLocalISO(new Date()));
  const [periodDateError, setPeriodDateError] = useState(false);

  // Favorite state
  const [isBreathingActive, setIsBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Nefes Al (4s)' | 'Tut (7s)' | 'Yavaşça Ver (8s)'>('Nefes Al (4s)');
  const [breathTimer, setBreathTimer] = useState(4);

  // Long press reset state
  const [pressProgress, setPressProgress] = useState(0);
  const [isPressing, setIsPressing] = useState(false);
  const [isPoofing, setIsPoofing] = useState(false);
  const pressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Dynamic Date calculation
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      const midnight = new Date(current);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, midnight.getTime() - current.getTime() + 100);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const todayFormatted = now.toLocaleDateString(getLocale(), {
    day: 'numeric',
    month: 'long',
  });
  const todayWeekday = now.toLocaleDateString(getLocale(), {
    weekday: 'long',
  });
  const currentMonthYear = now.toLocaleDateString(getLocale(), {
    month: 'long',
    year: 'numeric',
  });

  // Dynamic conception probability calculation
  const conceptionInfo = calculateConceptionProbability(currentDayInfo.cycleDay, cycleLength);
  const activeMood = currentDayInfo.mood || 'Canlı & Pozitif';
  const phaseNames: Record<string, string> = {
    regl: 'Kanama',
    folikuler: 'Foliküler faz',
    ovulasyon: 'Doğurgan pencere',
    luteal: 'Luteal faz',
    pms: 'Adet öncesi',
  };
  const phaseName = translateDisplay(phaseNames[currentDayInfo.phase] || 'Döngü');
  const cycleProgress = Math.max(0, Math.min(1, currentDayInfo.cycleDay / cycleLength));

  // Dynamic Mood & PMS Pre-anger comfort advice
  const moodAdvice = getMoodComfortAdvice(activeMood, currentDayInfo.cycleDay, cycleLength);
  const todayTip = dailySuggestion(now);

  // Breathing cycle timer
  useEffect(() => {
    if (!isBreathingActive) {
      setBreathPhase('Nefes Al (4s)');
      setBreathTimer(4);
      return;
    }
    const interval = setInterval(() => {
      setBreathTimer((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isBreathingActive, breathPhase]);

  useEffect(() => {
    if (!isBreathingActive || breathTimer !== 0) return;
    if (breathPhase.startsWith('Nefes Al')) {
      setBreathPhase('Tut (7s)');
      setBreathTimer(7);
    } else if (breathPhase.startsWith('Tut')) {
      setBreathPhase('Yavaşça Ver (8s)');
      setBreathTimer(8);
    } else {
      setBreathPhase('Nefes Al (4s)');
      setBreathTimer(4);
      soundEngine.playCrystalChime();
    }
  }, [isBreathingActive, breathTimer, breathPhase]);

  const handleToggleDailySupplement = (id: string) => {
    soundEngine.playDropletSound();
    triggerRosePollenBurst();
    onToggleSupplement(id);
  };

  const handleSelectQuickMood = (newMood: string) => {
    soundEngine.playDropletSound();
    if (onUpdateMood) {
      onUpdateMood(newMood);
    }
    showToast('Ruh halin duruyor', `${newMood}. Bunu not aldım.`, 'success');
  };

  // Mini calendar is the five days around today.

  // Long press handlers for 1.2s tactile water reset
  const startLongPress = () => {
    setIsPressing(true);
    setPressProgress(0);
    const startTime = Date.now();
    const duration = 1200;

    pressIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(100, (elapsed / duration) * 100);
      setPressProgress(progress);

      if (progress >= 100) {
        clearInterval(pressIntervalRef.current!);
        setIsPressing(false);
        setIsPoofing(true);
        triggerRosePollenBurst();
        soundEngine.playResetPoofSound();
        onResetWater();
        showToast('Su baştan', 'Sayaç sıfırlandı. İstersen yeniden doldurursun.', 'water');
        setTimeout(() => {
          setIsPoofing(false);
          setPressProgress(0);
        }, 600);
      }
    }, 20);
  };

  const cancelLongPress = () => {
    if (pressIntervalRef.current) clearInterval(pressIntervalRef.current);
    setIsPressing(false);
    setPressProgress(0);
  };

  const handleQuickAddWater = () => {
    soundEngine.playDropletSound();
    onAddWater(250);
    const newTotal = (Math.min(waterCurrentMl + 250, 4500) / 1000).toFixed(2);
    showToast('Bir yudum daha', `Bugünkü toplam ${newTotal} L. Afiyet olsun.`, 'water');
  };

  const waterPercent = Math.min(100, Math.round((waterCurrentMl / waterGoalMl) * 100));
  const miniDays = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - 2 + index);
    const name = date.toLocaleDateString(getLocale(), { weekday: 'short' }).replace('.', '');
    return { dayNumber: date.getDate(), name, isCurrent: index === 2 };
  });

  return (
    <div className="floria-today-grid floria-tab-grid space-y-4 pb-40 pt-2 select-none text-[#1f1a1c]">
      {/* Cycle day stays first so it is visible immediately on opening Today. */}
      <section className="relative w-full rounded-3xl bg-white p-6 shadow-[0_16px_36px_rgba(216,27,96,0.1)] border border-pink-100/70 flex flex-col items-center text-center overflow-hidden">
        <div className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-[#ffd9de] text-[#b0004a] text-xs font-bold mb-3 shadow-xs">
          <Sparkles className="w-3.5 h-3.5 text-[#d81b60]" />
          <span>{translateDisplay(lastPeriodDate ? `${phaseName} · ${currentDayInfo.cycleDay}. gün` : 'Son adet tarihi kaydedilmedi')}</span>
        </div>

        {translateDisplay(lastPeriodDate && <>
        {/* Meditative Breathing Cycle Ring with Orbiting Particles */}
        <div
          onClick={onOpenSymptomModal}
          className="relative w-48 h-48 flex items-center justify-center my-1 cursor-pointer active:scale-95 transition-transform select-none group"
        >
          {/* Luminous Pulsing Outer Aura */}
          <div className="absolute -inset-3 rounded-full bg-gradient-to-tr from-rose-500/25 via-fuchsia-400/25 to-amber-300/20 blur-2xl animate-pulse pointer-events-none opacity-90" />
          <div className="absolute -inset-1 rounded-full border border-pink-200/60 pointer-events-none" />

          {/* Clockwise Orbit Ring with Glowing Particles */}
          <div className="absolute inset-0 pointer-events-none z-20 overflow-visible animate-spin-slow">
            <span className="absolute -top-3 left-6 text-amber-400 text-sm filter drop-shadow-[0_0_8px_#facc15]">🌸</span>
            <span className="absolute top-3 right-0 text-emerald-400 text-xs filter drop-shadow-[0_0_8px_#10b981]">🌿</span>
            <span className="absolute top-12 -right-3 text-pink-500 text-xs filter drop-shadow-[0_0_8px_#ec4899]">✨</span>
            <span className="absolute bottom-3 right-1 text-cyan-400 text-xs filter drop-shadow-[0_0_8px_#22d3ee]">🌼</span>
            <span className="absolute -bottom-3 right-10 text-purple-400 text-xs filter drop-shadow-[0_0_8px_#c084fc]">🌺</span>
            <span className="absolute -bottom-3 left-9 text-rose-400 text-xs filter drop-shadow-[0_0_8px_#fb7185]">🍃</span>
            <span className="absolute bottom-5 -left-2 text-amber-400 text-xs filter drop-shadow-[0_0_8px_#facc15]">✨</span>
            <span className="absolute top-5 left-0 text-emerald-400 text-xs filter drop-shadow-[0_0_8px_#10b981]">🌿</span>
          </div>

          {/* Circular Frame with SVG Progress */}
          <div className="relative w-44 h-44 rounded-full bg-gradient-to-br from-pink-50 via-white to-pink-100 flex items-center justify-center p-3 shadow-[0_12px_32px_rgba(216,27,96,0.18),inset_0_2px_4px_rgba(255,255,255,0.9)]">
            <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 120 120">
              <circle cx="60" cy="60" fill="none" opacity="0.55" r="50" stroke="#ffd9de" strokeLinecap="round" strokeWidth="7" />
              <circle
                className="drop-shadow-[0_2px_8px_rgba(216,27,96,0.45)]"
                cx="60"
                cy="60"
                fill="none"
                r="50"
                stroke="url(#progressGlowGradient)"
                strokeDasharray="314"
                strokeDashoffset={314 * (1 - cycleProgress)}
                strokeLinecap="round"
                strokeWidth="8"
              />
              <defs>
                <linearGradient id="progressGlowGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ec4899" />
                  <stop offset="50%" stopColor="#d81b60" />
                  <stop offset="100%" stopColor="#b0004a" />
                </linearGradient>
              </defs>
              <circle cx="60" cy="10" fill="#ffffff" r="4.5" stroke="#b0004a" strokeWidth="2.5" style={{ filter: 'drop-shadow(0 0 6px #d81b60)' }} />
            </svg>

            {/* Inner Hub */}
            <div className="w-32 h-32 rounded-full bg-white flex flex-col items-center justify-center shadow-[inset_0_3px_8px_rgba(176,0,74,0.06),0_4px_14px_rgba(128,80,98,0.08)] border border-pink-100 relative overflow-hidden select-none">
              <span className="text-[11px] font-black text-[#805062] leading-none tracking-normal text-center">{translateDisplay("Döngünün")}</span>
              <div className="flex items-baseline justify-center gap-0.5 leading-none my-0.5">
                <span className="text-4xl font-black text-[#b0004a] tracking-tight">{translateDisplay(currentDayInfo.cycleDay)}</span>
                <span className="text-lg font-black text-[#d81b60]">.</span>
              </div>
              <span className="text-[11px] font-bold text-[#1f1a1c] leading-tight">{translateDisplay("Gün")}</span>
              <div className="mt-1 px-2.5 py-0.5 rounded-full bg-pink-100/70 text-[#b0004a] border border-pink-200 shadow-xs flex items-center gap-1">
                <span className="text-[10px]">🌸</span>
                <span className="text-[9.5px] font-black tracking-tight">{translateDisplay(conceptionInfo.status)}{translateDisplay(" Doğurganlık")}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Scientific Conception Rate & Next Period Strip */}
        <div className="grid grid-cols-2 gap-2.5 w-full mt-4">
          <div className="p-3 rounded-2xl bg-pink-50/60 border border-pink-100 flex flex-col items-center text-center">
            <span className="text-[11px] font-semibold text-[#805062]">{translateDisplay("Gelecek Adet")}</span>
            <span className="text-base font-black text-[#1f1a1c] mt-0.5">
              {translateDisplay(`${Math.max(1, cycleLength - currentDayInfo.cycleDay)} Gün`)}</span>
          </div>
          <div className="p-3 rounded-2xl bg-[#ffd9e4]/70 border border-pink-200/70 flex flex-col items-center text-center">
            <span className="text-[11px] font-semibold text-[#805062]">{translateDisplay("Tahmini doğurganlık")}</span>
            <span className="text-base font-black text-[#b0004a] mt-0.5">
              {translateDisplay(conceptionInfo.label)}
            </span>
          </div>
        </div>

        <p className="text-[11px] text-[#805062] mt-3 leading-relaxed text-center px-2">
          {translateDisplay(conceptionInfo.explanation)} {translateDisplay("Takvim tahminini gebelikten korunmak için kullanmayın.")}</p>

        </>)}

        {/* Button to Record Symptoms */}
        <button
          onClick={onOpenSymptomModal}
          className="w-full mt-4 py-3.5 px-4 rounded-full bg-gradient-to-r from-[#b0004a] to-[#d81b60] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_8px_20px_rgba(216,27,96,0.3)] active:scale-98 transition-transform cursor-pointer"
        >
          <span>{translateDisplay("Belirti kaydet")}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!onPeriodStarted) return;
            soundEngine.playDropletSound();
            onPeriodStarted();
          }}
          disabled={lastPeriodDate === toLocalISO(new Date())}
          className="w-full mt-2 py-3 px-4 rounded-full border border-pink-200 bg-white text-[#b0004a] text-xs font-bold cursor-pointer disabled:opacity-60 disabled:cursor-default"
        >
          {translateDisplay(lastPeriodDate === toLocalISO(new Date()) ? 'Bugün periyodumun birinci günü' : 'Periyodumun birinci günü')}
        </button>
        <button type="button" onClick={() => { setShowPeriodDate(value => !value); setPeriodDateError(false); }} aria-expanded={showPeriodDate} className="mt-3 min-h-11 px-3 text-xs font-bold text-[#b0004a] underline underline-offset-4">
          {translateDisplay('Geçmiş bir tarihe başlangıç ekle')}
        </button>
        {showPeriodDate && (
          <form className="mt-2 w-full rounded-2xl border border-pink-100 bg-pink-50/50 p-4 text-left space-y-3" onSubmit={event => {
            event.preventDefault();
            if (onPeriodStarted?.(periodStart)) { setShowPeriodDate(false); setPeriodDateError(false); }
            else setPeriodDateError(true);
          }}>
            <label className="block text-xs font-bold text-[#805062]">
              {translateDisplay('Periyot başlangıç tarihi')}
              <input type="date" required min="1900-01-01" max={toLocalISO(new Date())} value={periodStart} onChange={event => { setPeriodStart(event.target.value); setPeriodDateError(false); }} className="mt-2 block min-h-11 w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-[#1f1a1c]" />
            </label>
            <p className="text-xs text-[#805062]">{translateDisplay('Daha eski başlangıçlar geçmişe eklenir; son döngünün başlangıcı değişmez.')}</p>
            {periodDateError && <p role="alert" className="text-xs text-rose-800">{translateDisplay('Bugün veya geçmişte geçerli bir tarih seç.')}</p>}
            <div className="flex gap-2">
              <button type="submit" className="min-h-11 flex-1 rounded-full bg-[#b0004a] px-4 py-2 text-xs font-bold text-white">{translateDisplay('Başlangıcı kaydet')}</button>
              <button type="button" onClick={() => setShowPeriodDate(false)} className="min-h-11 rounded-full border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-[#805062]">{translateDisplay('Vazgeç')}</button>
            </div>
          </form>
        )}
      </section>

      <section className="floria-tab-heading pt-1">
        <span className="text-xs font-semibold text-[#805062] block">
          {todayFormatted}, {todayWeekday}
        </span>
      </section>

      {/* RUH HALİ & ÖFKE ÖNCESİ ŞEFKATLİ RAHATLAMA ALANI */}
      <div className={`floria-mood-card p-5 rounded-3xl bg-gradient-to-br ${moodAdvice.colorTheme} border shadow-[0_8px_24px_rgba(216,27,96,0.08)] space-y-3.5 transition-all`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center text-lg shadow-xs ${
              moodAdvice.isHighAlert ? 'bg-rose-500 text-white animate-pulse' : 'bg-white text-[#b0004a]'
            }`}>
              {translateDisplay(moodAdvice.isHighAlert ? '🕊️' : '🌸')}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="font-extrabold text-sm text-[#1f1a1c]">{translateDisplay(lastPeriodDate ? moodAdvice.title : 'Günlük ruh hali')}</h4>
                <span className={`text-[9.5px] font-black px-2 py-0.2 rounded-full ${
                  moodAdvice.isHighAlert ? 'bg-rose-100 text-rose-800' : 'bg-pink-100 text-[#b0004a]'
                }`}>
                  {translateDisplay(lastPeriodDate && moodAdvice.tag)}
                </span>
              </div>
              <p className="text-[11px] text-[#805062] font-medium leading-snug mt-0.5">
                {translateDisplay(lastPeriodDate && moodAdvice.subtitle)}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Mood Switcher Buttons */}
        <div className="space-y-1.5 pt-1">
          <span className="text-[10.5px] font-bold text-[#805062] block">{translateDisplay("Bugün nasıl hissediyorsun?")}</span>
          <div className="grid grid-cols-5 gap-1.5">
            {translateDisplay([
              { id: 'Canlı & Pozitif', icon: '🥰', label: 'Canlı' },
              { id: 'Sakin', icon: '🕊️', label: 'Sakin' },
              { id: 'Hassas', icon: '🥺', label: 'Hassas' },
              { id: 'Yorgun', icon: '😴', label: 'Yorgun' },
              { id: 'Sinirli', icon: '🌩️', label: 'Öfkeli/Sinirli' },
            ].map((m) => {
              const isCurrent = activeMood.includes(m.label) || activeMood === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => handleSelectQuickMood(m.id)}
                  className={`py-2 px-1 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                    isCurrent
                      ? 'bg-gradient-to-b from-[#b0004a] to-[#d81b60] text-white border-transparent shadow-sm scale-105 font-black'
                      : 'bg-white text-[#5a4044] border-pink-100 hover:bg-pink-50 text-[11px]'
                  }`}
                >
                  <span className="text-base">{translateDisplay(m.icon)}</span>
                  <span className="text-[10px] font-bold truncate w-full">{translateDisplay(m.label)}</span>
                </button>
              );
            }))}
          </div>
        </div>

        {/* 4-7-8 Breathing Calming Mechanism */}
        <div className="p-3.5 rounded-2xl bg-white/90 border border-pink-100/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Wind className="w-4 h-4 text-[#d81b60]" />
              <span className="text-xs font-bold text-[#1f1a1c]">{translateDisplay("4-7-8 Öfke & Gerginlik Yatıştırıcı Nefes")}</span>
            </div>

            <button
              onClick={() => {
                soundEngine.playDropletSound();
                setIsBreathingActive(!isBreathingActive);
              }}
              className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow-xs ${
                isBreathingActive
                  ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                  : 'bg-gradient-to-r from-[#b0004a] to-[#d81b60] text-white hover:brightness-105'
              }`}
            >
              {translateDisplay(isBreathingActive ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>{translateDisplay("Durdur")}</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>{translateDisplay("Nefes Başlat")}</span>
                </>
              ))}
            </button>
          </div>

          {translateDisplay(isBreathingActive ? (
            <div className="py-3 flex flex-col items-center justify-center text-center space-y-2 animate-in fade-in">
              <div className="relative w-20 h-20 flex items-center justify-center">
                <div className={`absolute inset-0 rounded-full bg-pink-300/40 blur-md transition-all duration-1000 ${
                  breathPhase.startsWith('Nefes Al') ? 'scale-125 bg-rose-400/50' : breathPhase.startsWith('Tut') ? 'scale-110 bg-amber-400/50' : 'scale-90 bg-indigo-300/40'
                }`} />
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#b0004a] to-rose-400 text-white flex flex-col items-center justify-center shadow-md relative z-10">
                  <span className="text-xl font-black">{translateDisplay(breathTimer)}</span>
                  <span className="text-[9px] font-bold uppercase">{translateDisplay("sn")}</span>
                </div>
              </div>
              <div>
                <p className="text-xs font-black text-[#b0004a]">{translateDisplay(breathPhase)}</p>
                <p className="text-[10px] text-[#805062] mt-0.5">{translateDisplay("Burundan al, göğüste tut, dudaklarını büzerek yavaşça üfle")}</p>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[#5a4044] leading-relaxed">
              {translateDisplay(todayTip.move)} {translateDisplay(todayTip.line)}
            </p>
          ))}
        </div>

        {/* Botanik Çay & Magnezyum Tavsiyesi */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-3 rounded-2xl bg-white/90 border border-pink-100/80 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#b0004a] flex items-center gap-1 mb-0.5">
                <Coffee className="w-3 h-3" />{translateDisplay("Botanik Çay Molası")}</span>
              <p className="text-[11px] font-semibold text-[#1f1a1c] leading-tight">
                {translateDisplay(todayTip.tea)}
              </p>
            </div>
            <span className="text-[9.5px] text-[#805062] mt-1.5 block">{translateDisplay(todayTip.month)} · {translateDisplay(todayTip.day)}</span>
          </div>

          <div className="p-3 rounded-2xl bg-white/90 border border-pink-100/80 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold text-amber-700 flex items-center gap-1 mb-0.5">
                <Zap className="w-3 h-3" />{translateDisplay("Biyolojik Denge")}</span>
              <p className="text-[11px] font-semibold text-[#1f1a1c] leading-tight">
                {translateDisplay(todayTip.food)}
              </p>
            </div>
            <span className="text-[9.5px] text-[#805062] mt-1.5 block">{translateDisplay(todayTip.focus)}</span>
          </div>
        </div>

        {/* Günlük Şefkat Olumlaması */}
        <div className="p-2.5 rounded-2xl bg-white/80 border border-pink-100 flex items-center gap-2">
          <span className="text-sm">🕊️</span>
          <p className="text-[11px] italic font-semibold text-[#805062] leading-snug">
            {translateDisplay(todayTip.line)}
          </p>
        </div>
      </div>

      {/* FOLİKÜLER FAZ HATIRLATMASI & REHBERİ (Östrojen yükselişi) */}
      <div className="p-4 rounded-3xl bg-gradient-to-r from-emerald-50/60 via-teal-50/40 to-pink-50/50 border border-emerald-200/70 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-base shadow-xs">
              🌱
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-black text-emerald-950">{translateDisplay(todayTip.month)}{translateDisplay(" önerisi")}</h4>
                <span className="text-[9px] font-extrabold bg-emerald-200/70 text-emerald-900 px-2 py-0.2 rounded-full">
                  {translateDisplay(todayTip.day)}{translateDisplay(". gün")}</span>
              </div>
              <p className="text-[10px] text-emerald-800 font-medium">
                {translateDisplay(todayTip.seasonLead)}
              </p>
            </div>
          </div>

          <div className="px-3 py-1 rounded-full bg-emerald-100/90 text-emerald-800 text-[10px] font-bold border border-emerald-200 flex items-center gap-1 shadow-xs">
            <span>🌱</span>
            <span>{translateDisplay("Bugün")}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          {translateDisplay([
            { icon: '🕯️', title: 'Akşam', desc: todayTip.seasonA },
            { icon: '🍂', title: 'Bu ay', desc: todayTip.seasonB },
          ].map((item) => (
            <div key={item.title} className="p-2.5 rounded-2xl bg-white/90 border border-emerald-100 shadow-xs space-y-0.5">
              <span className="text-[10.5px] font-extrabold text-emerald-900 flex items-center gap-1">
                <span>{translateDisplay(item.icon)}</span> {translateDisplay(item.title)}
              </span>
              <p className="text-[10px] text-[#5a4044] leading-relaxed">
                {translateDisplay(item.desc)}
              </p>
            </div>
          )))}
        </div>
      </div>

      {/* 5-DAY MINI CALENDAR STRIP */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-pink-100 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#1f1a1c] flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-[#d81b60]" />
            {translateDisplay(currentMonthYear)}
          </span>
          <button
            onClick={() => onSelectDay(new Date().getDate())}
            className="text-xs font-bold text-[#b0004a] hover:underline flex items-center gap-0.5 cursor-pointer"
          >{translateDisplay("Tüm Takvim")}<ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          {translateDisplay(miniDays.map((d) => (
            <button
              key={d.dayNumber}
              onClick={() => onSelectDay(d.dayNumber)}
              className={`flex-1 py-3 px-1 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                d.isCurrent
                  ? 'bg-gradient-to-b from-[#b0004a] to-[#d81b60] text-white shadow-md scale-105 font-bold ring-2 ring-white'
                  : 'bg-pink-50/50 hover:bg-pink-100 text-[#805062] border border-pink-100'
              }`}
            >
              <span className="text-[10px] uppercase font-bold opacity-80">{translateDisplay(d.name)}</span>
              <span className="text-base font-black mt-0.5">{translateDisplay(d.dayNumber)}</span>
              <div className="flex items-center gap-1 mt-1">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    d.isCurrent ? 'bg-white animate-ping' : 'bg-[#d81b60]'
                  }`}
                />
              </div>
            </button>
          )))}
        </div>
      </div>

      {/* SU TÜKETİMİ */}
      <div
        className={`bg-white rounded-3xl p-5 shadow-sm border border-pink-100 space-y-4 transition-all duration-150 ${
          isPressing ? 'scale-[0.98]' : ''
        } ${isPoofing ? 'scale-105' : ''}`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-cyan-100 text-cyan-600 flex items-center justify-center shrink-0 shadow-xs">
              <Droplet className="w-5 h-5 fill-cyan-500 text-cyan-500" />
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-[#1f1a1c]">{translateDisplay("Su Tüketimi")}</h4>
              <p className="text-[11px] text-[#805062]">{translateDisplay("Hedef:")}{translateDisplay((waterGoalMl / 1000).toFixed(2))}{translateDisplay(" L • Kalan: ")}{translateDisplay(Math.max(0, (waterGoalMl - waterCurrentMl) / 1000).toFixed(2))}{translateDisplay("L")}</p>
            </div>
          </div>

          <button
            onClick={onOpenWaterSettings}
            className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border transition-all cursor-pointer shadow-xs ${
              autoResetAtMidnight
                ? 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100'
                : 'bg-gray-100 text-gray-500 border-gray-200'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>00:00 {translateDisplay(autoResetAtMidnight ? 'Otomatik' : 'Pasif')}</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-[#1f1a1c]">
              {translateDisplay((waterCurrentMl / 1000).toFixed(2))}{translateDisplay(' ')}
              <span className="text-xs font-semibold text-[#805062]">
                / {translateDisplay((waterGoalMl / 1000).toFixed(2))}{translateDisplay("L")}</span>
            </span>
            <span className="text-xs font-black text-cyan-700 bg-cyan-50 px-2.5 py-0.5 rounded-full border border-cyan-200">
              %{translateDisplay(waterPercent)}
            </span>
          </div>

          <div className="w-full h-3.5 bg-pink-50 rounded-full overflow-hidden p-0.5 border border-pink-100 shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-sky-500 to-[#d81b60] rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, waterPercent)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            onClick={handleQuickAddWater}
            className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-sky-600 hover:brightness-105 active:scale-98 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{translateDisplay("+250 ml Ekle")}</span>
          </button>

          <div className="relative">
            <button
              onMouseDown={startLongPress}
              onMouseUp={cancelLongPress}
              onMouseLeave={cancelLongPress}
              onTouchStart={startLongPress}
              onTouchEnd={cancelLongPress}
              title={translateDisplay("Sıfırlamak için 1.2 saniye basılı tutun")}
              className="relative w-12 h-12 rounded-2xl bg-pink-50 hover:bg-pink-100 active:scale-95 text-[#805062] flex items-center justify-center transition-all cursor-pointer select-none border border-pink-200 shadow-xs"
            >
              {translateDisplay(isPressing && (
                <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none p-1">
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    stroke="#d81b60"
                    strokeWidth="3.5"
                    fill="transparent"
                    strokeDasharray="100"
                    strokeDashoffset={`${100 - pressProgress}`}
                  />
                </svg>
              ))}
              <RotateCcw className={`w-5 h-5 ${isPressing ? 'text-[#d81b60] scale-110' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* GÜNLÜK TAKVİYELER */}
      <div className="bg-white rounded-3xl p-5 shadow-sm border border-pink-100 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-pink-50 text-[#d81b60] flex items-center justify-center shadow-xs">
              <Heart className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-[#1f1a1c]">{translateDisplay("Bugün Alınacak Günlük Takviyeler")}</h4>
              <p className="text-[11px] text-[#805062]">
                {translateDisplay(supplements.filter((s) => s.taken).length)} / {translateDisplay(supplements.length)}{translateDisplay("alındı")}</p>
            </div>
          </div>

          <span className="text-[10px] font-bold text-[#b0004a] bg-pink-50 px-2.5 py-1 rounded-full border border-pink-100">{translateDisplay("✓ Günlük Takip")}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {translateDisplay(supplements.map((item) => (
            <div
              key={item.id}
              onClick={() => handleToggleDailySupplement(item.id)}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all cursor-pointer select-none active:scale-98 ${
                item.taken
                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900 shadow-xs'
                  : 'bg-white border-pink-100 text-[#1f1a1c] hover:border-pink-200 hover:bg-pink-50/40'
              }`}
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0 text-left">
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 ${
                    item.taken ? 'text-emerald-600 fill-emerald-100' : 'text-gray-300'
                  }`}
                />
                <div className="truncate">
                  <p className={`text-xs font-bold truncate leading-tight ${item.taken ? 'line-through text-emerald-800/80 font-semibold' : ''}`}>
                    {item.name}
                  </p>
                  <p className="text-[10px] text-[#805062] font-medium mt-0.5">
                    {item.dose}{translateDisplay(" • Saat: ")}{translateDisplay(item.time)}
                  </p>
                </div>
              </div>

              {translateDisplay(item.reminderEnabled && (
                <span
                  title={translateDisplay(`Hatırlatıcı: ${item.time}`)}
                  className="p-1 rounded-full bg-pink-50 text-[#b0004a] text-[10px] shrink-0"
                >
                  <Bell className="w-3 h-3" />
                </span>
              ))}
            </div>
          )))}
        </div>
      </div>
    </div>
  );
};
