// src/components/CouponsSection.tsx
// Rich UI section displaying AI-curated Daily Banko, İdeal, and Sürpriz coupons.
// Features daily date selector, odds, stake calculator, and crystal clear TUTTU / YATTI badges
// with the match score positioned strictly underneath the status badge.

import React, { useState, useMemo } from 'react';
import { Match, MatchAnalysis } from '../types';
import {
  CuratedCoupon,
  CouponMatchItem,
  CouponDayFilter,
  LiveTendency,
  generateCuratedCoupons,
  rehydrateSnapshotCoupons,
  getIstanbulDateKeyFrontend
} from '../utils/couponEngine';
import {
  Flame,
  ShieldCheck,
  Shield,
  Zap,
  Sparkles,
  Copy,
  Check,
  Calculator,
  Clock,
  ArrowLeft,
  Home,
  CheckCircle2,
  XCircle,
  Radio,
  Star,
  Info,
  Calendar,
  Share2,
  Lock,
  Unlock,
  Crown,
  MessageCircle,
  Send,
  X,
  ChevronRight
} from 'lucide-react';
import {
  User,
  EditorCoupon,
  EditorMatch,
  fetchEditorCouponsApi,
  fetchDailyAiCouponsSnapshotApi,
  saveDailyAiCouponsSnapshotApi
} from '../utils/authHelper';
import { getMatchLiveState } from '../utils/liveMatchHelper';
import { getEditorMatchEvaluation, EditorMatchEvaluation } from '../utils/editorCouponHelper';

interface CouponsSectionProps {
  coupons?: CuratedCoupon[];
  allMatches?: Match[];
  analysesMap?: Map<string, MatchAnalysis>;
  currentTime?: Date;
  user?: User | null;
  refreshSignal?: number;
  onOpenVIP?: () => void;
  onSelectMatch: (match: Match) => void;
  onViewAllMatches?: () => void;
  onAddCouponToBetslip?: (coupon: CuratedCoupon) => void;
  onShareCoupon?: (coupon: any) => void;
}

function getMatchVisualFlags(pickStatus: string, liveTendency?: LiveTendency) {
  const isWon = pickStatus === 'won';
  const isLost = pickStatus === 'lost';
  const isLive = pickStatus === 'live';
  const isGreen = isWon || (isLive && liveTendency === 'winning');
  const isRed = isLost || (isLive && liveTendency === 'losing');
  return { isWon, isLost, isLive, isGreen, isRed };
}

interface MatchStatusBadgeProps {
  matchStatus: 'upcoming' | 'live' | 'finished';
  pickStatus: string;
  liveTendency?: LiveTendency;
  homeScore: number;
  awayScore: number;
  liveMinute?: string;
}

const CouponMatchStatusBadge: React.FC<MatchStatusBadgeProps> = ({
  matchStatus,
  pickStatus,
  liveTendency,
  homeScore,
  awayScore,
  liveMinute
}) => {
  const isWon = pickStatus === 'won';
  const isLost = pickStatus === 'lost';
  const isLive = pickStatus === 'live';

  return (
    <div className="flex flex-col items-end text-right shrink-0">
      {isWon && (
        <>
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/60 text-emerald-300 font-black text-[11px] tracking-wide whitespace-nowrap shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>TUTTU</span>
          </span>
          <span className="text-[11px] font-mono font-black text-emerald-400 mt-1 whitespace-nowrap bg-emerald-950/80 border border-emerald-500/30 px-2 py-0.5 rounded-md shadow-inner">
            {matchStatus === 'live' ? 'Skor' : 'MS'}: {homeScore} - {awayScore}
          </span>
        </>
      )}

      {isLost && (
        <>
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-rose-500/25 border border-rose-400/60 text-rose-300 font-black text-[11px] tracking-wide whitespace-nowrap shadow-sm">
            <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>YATTI</span>
          </span>
          <span className="text-[11px] font-mono font-black text-rose-400 mt-1 whitespace-nowrap bg-rose-950/80 border border-rose-500/30 px-2 py-0.5 rounded-md shadow-inner">
            {matchStatus === 'live' ? 'Skor' : 'MS'}: {homeScore} - {awayScore}
          </span>
        </>
      )}

      {isLive && liveTendency === 'winning' && (
        <>
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/60 text-emerald-300 font-black text-[11px] tracking-wide whitespace-nowrap shadow-sm">
            <Radio className="w-3 h-3 text-emerald-400 shrink-0 animate-pulse" />
            <span>TUTUYOR</span>
          </span>
          <span className="text-[11px] font-mono font-black text-emerald-400 mt-1 whitespace-nowrap bg-emerald-950/80 border border-emerald-500/30 px-2 py-0.5 rounded-md shadow-inner">
            {liveMinute ? `${liveMinute} • ` : 'CANLI • '}Skor: {homeScore} - {awayScore}
          </span>
        </>
      )}

      {isLive && liveTendency === 'losing' && (
        <>
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-rose-500/25 border border-rose-400/60 text-rose-300 font-black text-[11px] tracking-wide whitespace-nowrap shadow-sm">
            <Radio className="w-3 h-3 text-rose-400 shrink-0 animate-pulse" />
            <span>ŞUAN TUTMUYOR</span>
          </span>
          <span className="text-[11px] font-mono font-black text-rose-400 mt-1 whitespace-nowrap bg-rose-950/80 border border-rose-500/30 px-2 py-0.5 rounded-md shadow-inner">
            {liveMinute ? `${liveMinute} • ` : 'CANLI • '}Skor: {homeScore} - {awayScore}
          </span>
        </>
      )}

      {isLive && !liveTendency && (
        <>
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-300 font-extrabold text-[10px] whitespace-nowrap animate-pulse">
            <Radio className="w-3 h-3 text-rose-400 shrink-0" />
            <span>CANLI {liveMinute ? `• ${liveMinute}` : ''}</span>
          </span>
          <span className="text-[11px] font-mono font-black text-rose-400 mt-1 whitespace-nowrap bg-slate-900 border border-rose-500/30 px-2 py-0.5 rounded-md">
            Skor: {homeScore} - {awayScore}
          </span>
        </>
      )}

      {!isWon && !isLost && !isLive && (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700 text-slate-300 font-bold text-[10px] whitespace-nowrap">
          <span>Başlamadı</span>
        </span>
      )}
    </div>
  );
};

export const CouponsSection: React.FC<CouponsSectionProps> = ({
  coupons: initialCoupons,
  allMatches = [],
  analysesMap = new Map(),
  currentTime = new Date(),
  user,
  refreshSignal = 0,
  onOpenVIP,
  onSelectMatch,
  onViewAllMatches,
  onAddCouponToBetslip,
  onShareCoupon
}) => {
  const todayKey = useMemo(() => getIstanbulDateKeyFrontend(currentTime), [currentTime.toDateString()]);
  const yesterdayKey = useMemo(() => {
    const d = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000);
    return getIstanbulDateKeyFrontend(d);
  }, [todayKey]);

  const [stake, setStake] = useState<number>(100);
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<CouponDayFilter>('today');
  const [openedCouponRef, setOpenedCouponRef] = useState<{ kind: 'editor' | 'ai'; id: string } | null>(null);

  const [editorCoupons, setEditorCoupons] = useState<EditorCoupon[]>(() => {
    try {
      const cached = localStorage.getItem('proanaliz_editor_coupons_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [todaySnapshot, setTodaySnapshot] = useState<CuratedCoupon[] | null>(() => {
    try {
      const cached = localStorage.getItem(`proanaliz_ai_snapshot_${todayKey}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length >= 3) return parsed;
      }
    } catch {}
    return null;
  });
  const [todaySnapshotFetchedFromServer, setTodaySnapshotFetchedFromServer] = useState(false);
  const [todaySnapshotChecked, setTodaySnapshotChecked] = useState(false);
  const [yesterdaySnapshot, setYesterdaySnapshot] = useState<CuratedCoupon[] | null>(null);
  const [yesterdaySnapshotLoaded, setYesterdaySnapshotLoaded] = useState(false);

  React.useEffect(() => {
    if (!openedCouponRef) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenedCouponRef(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openedCouponRef]);

  React.useEffect(() => {
    let active = true;
    const loadCouponsData = () => {
      fetchEditorCouponsApi().then((res) => {
        if (active && res.success && Array.isArray(res.coupons)) {
          setEditorCoupons(res.coupons);
          try {
            localStorage.setItem('proanaliz_editor_coupons_v1', JSON.stringify(res.coupons));
          } catch {}
        }
      });
      fetchDailyAiCouponsSnapshotApi(todayKey).then((res) => {
        if (!active) return;
        if (res.success) {
          setTodaySnapshotChecked(true);
        }
        if (res.success && res.locked && Array.isArray(res.coupons) && res.coupons.length > 0) {
          setTodaySnapshot(res.coupons);
          setTodaySnapshotFetchedFromServer(true);
          try {
            localStorage.setItem(`proanaliz_ai_snapshot_${todayKey}`, JSON.stringify(res.coupons));
          } catch {}
        }
      });
      fetchDailyAiCouponsSnapshotApi(yesterdayKey).then((res) => {
        if (active) {
          setYesterdaySnapshotLoaded(true);
          if (res.success && res.locked && Array.isArray(res.coupons) && res.coupons.length > 0) {
            setYesterdaySnapshot(res.coupons);
          } else {
            setYesterdaySnapshot(null);
          }
        }
      });
    };
    loadCouponsData();

    // Mobil / zayıf ağlarda sayfa yenileme sırasında sunucu uyanırken boş kalmaması için otomatik yeniden dene
    const retryTimer = setInterval(() => {
      if (!todaySnapshotFetchedFromServer || editorCoupons.length === 0) {
        loadCouponsData();
      }
    }, 6000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') loadCouponsData();
    };
    window.addEventListener('focus', loadCouponsData);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearInterval(retryTimer);
      window.removeEventListener('focus', loadCouponsData);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshSignal, allMatches.length, todayKey, yesterdayKey, todaySnapshotFetchedFromServer, editorCoupons.length]);

  const quickStakes = [50, 100, 250, 500, 1000];

  const filteredEditorCoupons = useMemo(() => {
    return editorCoupons.filter((c) => {
      if (c.id === 'ed_cp_today') return false;
      const isMatchPast = (m: EditorMatch) => {
        const md = (m.matchDate || '').toLowerCase();
        return md === 'dün' || (/^\d{1,2}\s+/.test(md) && md !== 'bugün' && md !== 'yarın');
      };
      const inferredBucket = c.dayBucket
        ? c.dayBucket
        : c.matches.some(isMatchPast)
        ? 'yesterday'
        : 'today';

      if (selectedDay === 'today') {
        if (c.status === 'archived') return false;
        return inferredBucket === 'today' && !c.matches.some((m) => (m.matchDate || '').toLowerCase() === 'dün');
      }
      if (selectedDay === 'yesterday') {
        return inferredBucket === 'yesterday';
      }
      return inferredBucket === 'today' || inferredBucket === 'yesterday';
    });
  }, [editorCoupons, selectedDay]);

  // Lock today's valid AI coupons once on the server so tomorrow's "Dün" tab stays 100% genuine
  const generatedTodayCoupons = useMemo(() => {
    if (allMatches.length > 0) {
      return generateCuratedCoupons(allMatches, analysesMap, currentTime, 'today');
    }
    return initialCoupons || [];
  }, [allMatches, analysesMap, currentTime, initialCoupons]);

  React.useEffect(() => {
    if (
      todaySnapshotChecked &&
      !todaySnapshot &&
      generatedTodayCoupons.length >= 3 &&
      generatedTodayCoupons.every((c) => c.items.length >= 2)
    ) {
      saveDailyAiCouponsSnapshotApi(todayKey, generatedTodayCoupons).then((res) => {
        if (res.success && Array.isArray(res.coupons) && res.coupons.length > 0) {
          setTodaySnapshot(res.coupons);
          setTodaySnapshotFetchedFromServer(true);
          try {
            localStorage.setItem(`proanaliz_ai_snapshot_${todayKey}`, JSON.stringify(res.coupons));
          } catch {}
        }
      });
    }
  }, [todaySnapshotChecked, todaySnapshot, generatedTodayCoupons, todayKey]);

  // Dynamic daily coupons based on selected day tab (strictly server-first so today's coupons never change mid-day)
  const activeCoupons = useMemo(() => {
    if (selectedDay === 'today') {
      if (todaySnapshot && todaySnapshot.length > 0) {
        return rehydrateSnapshotCoupons(todaySnapshot, allMatches, currentTime);
      }
      if (!todaySnapshotChecked) {
        return [];
      }
      return generatedTodayCoupons;
    }
    if (selectedDay === 'yesterday') {
      if (yesterdaySnapshot && yesterdaySnapshot.length > 0) {
        return rehydrateSnapshotCoupons(yesterdaySnapshot, allMatches, currentTime);
      }
      if (!yesterdaySnapshotLoaded) {
        return [];
      }
      // Fallback: Dinamik olarak dünün maçlarından kupon üret (sunucu snapshot'ı yoksa bile dünün kuponları boş görünmesin)
      if (allMatches.length > 0) {
        return generateCuratedCoupons(allMatches, analysesMap, currentTime, 'yesterday');
      }
      return [];
    }
    if (allMatches.length > 0) {
      return generateCuratedCoupons(allMatches, analysesMap, currentTime, selectedDay);
    }
    return initialCoupons || [];
  }, [selectedDay, todaySnapshot, todaySnapshotChecked, yesterdaySnapshot, yesterdaySnapshotLoaded, generatedTodayCoupons, allMatches, analysesMap, currentTime, initialCoupons]);

  const handleCopyCoupon = (coupon: CuratedCoupon) => {
    const potentialWin = Math.round(stake * coupon.totalOdds);
    let text = `🎯 ProAnaliz AI • ${coupon.title}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━━\n`;
    coupon.items.forEach((item, idx) => {
      const outcomeText =
        item.pickStatus === 'won'
          ? ` [✅ TUTTU - Skor: ${item.currentScore.home}-${item.currentScore.away}]`
          : item.pickStatus === 'lost'
          ? ` [❌ YATTI - Skor: ${item.currentScore.home}-${item.currentScore.away}]`
          : item.pickStatus === 'live'
          ? ` [${item.liveTendency === 'winning' ? '🟢 TUTUYOR' : item.liveTendency === 'losing' ? '🔴 ŞUAN TUTMUYOR' : '🔴 CANLI'} ${item.liveMinute || ''} - Skor: ${item.currentScore.home}-${item.currentScore.away}]`
          : ` [📅 ${item.matchTimeText}]`;

      text += `${idx + 1}. ⚽ ${item.homeTeamName} vs ${item.awayTeamName} (KOD: ${item.iddaaCode})${outcomeText}\n`;
      text += `   🏆 ${item.league}\n`;
      text += `   👉 Tercih: ${item.pickLabel} | Oran: ${item.odd.toFixed(2)} | Güven: %${item.confidence}\n`;
      text += `   💡 Not: ${item.reasoning}\n\n`;
    });
    text += `━━━━━━━━━━━━━━━━━━━━━━\n`;
    text += `🔥 Toplam Oran: ${coupon.totalOdds.toFixed(2)} | Ortalama Güven: %${coupon.avgConfidence}\n`;
    text += `💰 ${stake} ₺ Bahis ➔ ${potentialWin.toLocaleString('tr-TR')} ₺ Potansiyel Kazanç\n`;
    if (coupon.status === 'won') {
      text += `🏆 TEBRİKLER! BU KUPON TUTMUŞTUR! ⭐⭐⭐\n`;
    }

    navigator.clipboard.writeText(text).then(() => {
      setCopiedCouponId(coupon.id);
      setTimeout(() => setCopiedCouponId(null), 2500);
    });
  };

  const getCouponIcon = (id: string) => {
    switch (id) {
      case 'banko':
        return <ShieldCheck className="w-5 h-5 text-emerald-400" />;
      case 'ideal':
        return <Zap className="w-5 h-5 text-amber-400" />;
      case 'surpriz':
        return <Flame className="w-5 h-5 text-purple-400" />;
      default:
        return <Sparkles className="w-5 h-5 text-emerald-400" />;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Navigation & Return to Matches Bar */}
      {onViewAllMatches && (
        <div className="flex items-center justify-between p-3 sm:p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/30 border border-slate-800 shadow-lg">
          <button
            onClick={onViewAllMatches}
            className="flex items-center space-x-2 px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-md shadow-emerald-500/20 transition-all active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 stroke-[3]" />
            <span>← Ana Sayfaya & Maç Bültenine Dön</span>
          </button>

          <button
            onClick={onViewAllMatches}
            className="text-xs text-slate-400 hover:text-white font-bold flex items-center space-x-1.5 cursor-pointer bg-slate-800/80 hover:bg-slate-800 px-3 py-2 rounded-xl border border-slate-700/80 transition-colors"
          >
            <Home className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Tüm Karşılaşmalar</span>
          </button>
        </div>
      )}

      {/* Hero Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-slate-950 border border-slate-800 p-5 sm:p-7 shadow-xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-60 h-60 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Günlük Yapay Zeka Kupon Kombinasyonları</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Günlük Kuponlar: <span className="text-emerald-400">Banko</span> •{' '}
              <span className="text-amber-400">İdeal</span> •{' '}
              <span className="text-purple-400">Sürpriz</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Her gün bülten otomatik taranarak günün en güvenilir maçları 3 farklı seviyede kuponlaştırılır. Karşılaşmalar bittikçe tutan maçlar yeşil, yatanlar kırmızı olarak anlık sonuçlanır.
            </p>
          </div>

          {/* Stake / Bahis Miktarı Hesaplayıcı */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 shrink-0 shadow-lg min-w-[260px]">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="flex items-center space-x-1.5 font-semibold">
                <Calculator className="w-3.5 h-3.5 text-emerald-400" />
                <span>Kupon Bedeli (Stake):</span>
              </span>
              <span className="font-bold text-white font-mono">{stake} ₺</span>
            </div>
            
            <div className="flex items-center gap-1.5 mb-2.5">
              {quickStakes.map((val) => (
                <button
                  key={val}
                  onClick={() => setStake(val)}
                  className={`flex-1 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    stake === val
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  {val}₺
                </button>
              ))}
            </div>

            <div className="text-[10px] text-slate-500 flex items-center justify-between">
              <span>Potansiyel kazançlar otomatik hesaplanır.</span>
            </div>
          </div>
        </div>
      </div>

      {/* GÜNLÜK KUPON TARİH SEÇİCİ (Bugün, Dün, Tüm Hafta) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-inner">
        <div className="flex items-center flex-wrap gap-2 text-xs font-bold text-slate-300">
          <Calendar className="w-4 h-4 text-emerald-400" />
          <span>Kupon Günü:</span>
          {selectedDay === 'today' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] text-emerald-300 font-bold">
              <Lock className="w-2.5 h-2.5" />
              <span>Gün Sonuna Kadar Kilitli (23:59)</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedDay('today')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap flex items-center space-x-1.5 ${
              selectedDay === 'today'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-800 border border-slate-700/60'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-ping" />
            <span>Bugünün Kuponları</span>
          </button>

          <button
            onClick={() => setSelectedDay('yesterday')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              selectedDay === 'yesterday'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-800 border border-slate-700/60'
            }`}
          >
            <span>Dünün Kuponları (Arşiv)</span>
          </button>

          <button
            onClick={() => setSelectedDay('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              selectedDay === 'all'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-800 border border-slate-700/60'
            }`}
          >
            <span>Tüm Hafta Sonu</span>
          </button>
        </div>
      </div>

      {/* GÜNLÜK KUPON LİSTESİ (Tıklanınca Ayrı Pencerede Açılır) */}
      {(() => {
        const visibleAiCoupons = activeCoupons.filter((c) => Array.isArray(c.items) && c.items.length > 0);
        const handleCopyEditorCoupon = (edCoupon: EditorCoupon, evaluatedMatches: Array<{ match: EditorMatch; evaluation: EditorMatchEvaluation }>) => {
          const potWin = Math.round(stake * edCoupon.totalOdds);
          let text = `👑 ProAnaliz AI • ${edCoupon.title}\n`;
          text += `━━━━━━━━━━━━━━━━━━━━━━\n`;
          evaluatedMatches.forEach(({ match: m, evaluation: ev }, idx) => {
            const st =
              ev.pickStatus === 'won'
                ? ` [✅ TUTTU ${ev.homeScore}-${ev.awayScore}]`
                : ev.pickStatus === 'lost'
                ? ` [❌ YATTI ${ev.homeScore}-${ev.awayScore}]`
                : ev.pickStatus === 'live'
                ? ` [🔴 CANLI ${ev.homeScore}-${ev.awayScore}]`
                : ` [📅 ${m.matchTime}]`;
            text += `${idx + 1}. ⚽ ${m.homeTeam} vs ${m.awayTeam}${st}\n`;
            text += `   🏆 ${m.league} 👉 ${m.prediction} (${Number(m.odds).toFixed(2)})\n\n`;
          });
          text += `━━━━━━━━━━━━━━━━━━━━━━\n`;
          text += `🔥 Toplam Oran: ${edCoupon.totalOdds.toFixed(2)} | Güven: %${edCoupon.confidence}\n`;
          text += `💰 ${stake} ₺ ➔ ${potWin.toLocaleString('tr-TR')} ₺ Tahmini Kazanç\n`;
          navigator.clipboard?.writeText(text).then(() => {
            setCopiedCouponId(edCoupon.id);
            setTimeout(() => setCopiedCouponId(null), 2500);
          });
        };

        const openedEditorCoupon =
          openedCouponRef?.kind === 'editor'
            ? filteredEditorCoupons.find((c) => c.id === openedCouponRef.id) || null
            : null;
        const openedAiCoupon =
          openedCouponRef?.kind === 'ai'
            ? visibleAiCoupons.find((c) => c.id === openedCouponRef.id) || null
            : null;

        return (
          <>
            {selectedDay === 'today' &&
              filteredEditorCoupons.length === 0 &&
              visibleAiCoupons.length === 0 && (
                <div className="p-6 rounded-3xl bg-slate-900/90 border border-emerald-500/30 text-center space-y-2">
                  <div className="inline-flex items-center gap-2 text-emerald-300 font-black text-sm">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>Canlı Günün Bülteni ve Kuponları Yükleniyor...</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Güncel maç listesi sunucudan çekiliyor, birkaç saniye içinde bugünün kuponları görünecektir.
                  </p>
                </div>
              )}

            {selectedDay === 'yesterday' &&
              yesterdaySnapshotLoaded &&
              filteredEditorCoupons.length === 0 &&
              visibleAiCoupons.length === 0 && (
                <div className="p-6 rounded-3xl bg-slate-900/85 border border-slate-800 text-center space-y-2">
                  <div className="inline-flex items-center gap-2 text-amber-300 font-black text-sm">
                    <Info className="w-4 h-4 text-amber-400" />
                    <span>Dün ({yesterdayKey}) İçin Kilitlenmiş Kupon Kaydı Bulunmuyor</span>
                  </div>
                  <p className="text-xs text-slate-400 max-w-xl mx-auto leading-relaxed">
                    Şeffaflık ve gerçekçilik ilkesi gereği maçlar bittikten sonra sonradan uydurma veya tutmuş gibi gösterilen geçmiş kupon üretilmez. Bugün yayınlanan tüm AI &amp; Yönetici kuponları kilitlendi; yarından itibaren <strong>Dün</strong> sekmesinde kazanan ve yatan gerçek sonuçlarıyla görüntülenecektir.
                  </p>
                </div>
              )}

            {/* LİSTE GÖRÜNÜMÜ */}
            <div className="space-y-5">
              {/* 1) Yönetici & Çelik Kasa Kuponları Listesi */}
              {filteredEditorCoupons.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                      <Crown className="w-4 h-4 text-amber-400" />
                      <span>Yönetici &amp; Çelik Kasa Kuponları</span>
                    </div>
                    <span className="text-[11px] text-slate-400">Detay için kupona tıklayın</span>
                  </div>

                  <div className="space-y-2.5">
                    {filteredEditorCoupons.map((edCoupon) => {
                      const isEdLocked = edCoupon.isVipOnly && !user?.isVip;
                      const visibleMatches = isEdLocked ? edCoupon.matches.slice(0, 1) : edCoupon.matches;
                      const edPotentialWin = Math.round(stake * edCoupon.totalOdds);
                      const evaluatedMatches = visibleMatches.map((m) => ({
                        match: m,
                        evaluation: getEditorMatchEvaluation(m, allMatches, currentTime)
                      }));
                      const hasLost = evaluatedMatches.some((x) => x.evaluation.pickStatus === 'lost');
                      const hasLive = evaluatedMatches.some((x) => x.evaluation.pickStatus === 'live');
                      const allWon =
                        !isEdLocked &&
                        evaluatedMatches.length > 0 &&
                        evaluatedMatches.every((x) => x.evaluation.pickStatus === 'won');
                      const wonCount = evaluatedMatches.filter((x) => x.evaluation.pickStatus === 'won').length;
                      const isKasa = edCoupon.id.includes('kasa');

                      return (
                        <button
                          key={edCoupon.id}
                          type="button"
                          onClick={() => setOpenedCouponRef({ kind: 'editor', id: edCoupon.id })}
                          className={`w-full text-left rounded-2xl p-4 sm:p-5 transition-all cursor-pointer group border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-lg hover:scale-[1.005] active:scale-[0.995] ${
                            allWon
                              ? 'bg-emerald-950/50 border-emerald-400/70 hover:border-emerald-300'
                              : hasLost
                              ? 'bg-rose-950/30 border-rose-500/50 hover:border-rose-400'
                              : 'bg-gradient-to-r from-amber-500/15 via-slate-900/95 to-slate-950 border-amber-400/50 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                            <div className="p-2.5 rounded-xl bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20 shrink-0">
                              {isKasa ? <Shield className="w-5 h-5 fill-slate-950" /> : <Crown className="w-5 h-5 fill-slate-950" />}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-black text-sm sm:text-base text-white group-hover:text-amber-300 transition-colors">
                                  {edCoupon.title}
                                </span>
                                {allWon ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black text-[10px]">
                                    🏆 TUTTU
                                  </span>
                                ) : hasLost ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/50 text-rose-300 font-black text-[10px]">
                                    YATTI
                                  </span>
                                ) : hasLive ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/50 text-rose-300 font-black text-[10px] animate-pulse">
                                    🔴 CANLI
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 font-black text-[10px]">
                                    {edCoupon.matches.length} Maç • %{edCoupon.confidence} Güven
                                  </span>
                                )}
                                {isEdLocked && (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 font-black text-[10px] inline-flex items-center gap-1">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>VIP</span>
                                  </span>
                                )}
                              </div>

                              <div className="text-xs text-slate-400 truncate">
                                {visibleMatches.map((m) => `${m.homeTeam} - ${m.awayTeam}`).join(' • ')}
                                {isEdLocked && edCoupon.matches.length > 1 ? ` (+${edCoupon.matches.length - 1} VIP Maç)` : ''}
                                {!isEdLocked && wonCount > 0 ? ` • ${wonCount}/${edCoupon.matches.length} Tamamlandı` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/70">
                            <div className="text-left sm:text-right">
                              <div className="text-[10px] text-slate-400 font-semibold uppercase">Toplam Oran</div>
                              <div className="text-lg sm:text-xl font-black font-mono text-amber-300">
                                {edCoupon.totalOdds.toFixed(2)}
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="text-[10px] text-slate-400 font-semibold">{stake} ₺ ➔ Getiri</div>
                              <div className="text-sm sm:text-base font-black font-mono text-emerald-300">
                                {edPotentialWin.toLocaleString('tr-TR')} ₺
                              </div>
                            </div>

                            <span className="px-3 py-1.5 rounded-xl bg-amber-400/15 group-hover:bg-amber-400 text-amber-300 group-hover:text-slate-950 border border-amber-400/40 font-black text-xs transition-all inline-flex items-center gap-1 shrink-0">
                              <span>Aç</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2) Yapay Zeka Kuponları Listesi (Banko, İdeal, Sürpriz) */}
              {visibleAiCoupons.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      <span>Yapay Zeka Kuponları (Banko • İdeal • Sürpriz)</span>
                    </div>
                    <span className="text-[11px] text-slate-400">Tıklayıp ayrı pencerede açın</span>
                  </div>

                  <div className="space-y-2.5">
                    {visibleAiCoupons.map((coupon) => {
                      const potentialWin = Math.round(stake * coupon.totalOdds);
                      const isCouponWon = coupon.status === 'won';
                      const isCouponLost = coupon.status === 'lost';
                      const hasLive = coupon.liveCount > 0;
                      const isVipRequired = coupon.id === 'banko' || coupon.id === 'surpriz';
                      const isLocked = isVipRequired && !user?.isVip;
                      const previewItems = isLocked ? coupon.items.slice(0, 1) : coupon.items;

                      return (
                        <button
                          key={coupon.id}
                          type="button"
                          onClick={() => setOpenedCouponRef({ kind: 'ai', id: coupon.id })}
                          className={`w-full text-left rounded-2xl p-4 sm:p-5 transition-all cursor-pointer group border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-lg hover:scale-[1.005] active:scale-[0.995] ${
                            isCouponWon
                              ? 'bg-emerald-950/55 border-emerald-400/80 hover:border-emerald-300'
                              : isCouponLost
                              ? 'bg-rose-950/30 border-rose-500/50 hover:border-rose-400'
                              : `bg-slate-900/90 ${coupon.borderColor}`
                          }`}
                        >
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                            <div className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 shrink-0">
                              {isCouponWon ? (
                                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                              ) : isCouponLost ? (
                                <XCircle className="w-5 h-5 text-rose-400" />
                              ) : (
                                getCouponIcon(coupon.id)
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-black text-sm sm:text-base text-white group-hover:text-emerald-300 transition-colors">
                                  {coupon.shortTitle}
                                </span>
                                {isCouponWon ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black text-[10px]">
                                    🏆 KAZANDI
                                  </span>
                                ) : isCouponLost ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/50 text-rose-300 font-black text-[10px]">
                                    YATTI ({coupon.lostCount})
                                  </span>
                                ) : hasLive ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/50 text-rose-300 font-black text-[10px] animate-pulse">
                                    🔴 {coupon.liveCount} CANLI
                                  </span>
                                ) : (
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${coupon.badgeBg} ${coupon.badgeText}`}>
                                    {coupon.badge}
                                  </span>
                                )}
                                {isLocked && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] inline-flex items-center gap-1">
                                    <Lock className="w-2.5 h-2.5 stroke-[3]" />
                                    <span>VIP</span>
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-bold text-[10px]">
                                  {coupon.items.length} Maç • %{coupon.avgConfidence} Güven
                                </span>
                              </div>

                              <div className="text-xs text-slate-400 truncate">
                                {previewItems.map((it) => `${it.homeTeamName} - ${it.awayTeamName}`).join(' • ')}
                                {isLocked && coupon.items.length > 1 ? ` (+${coupon.items.length - 1} VIP Maç)` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/70">
                            <div className="text-left sm:text-right">
                              <div className="text-[10px] text-slate-400 font-semibold uppercase">Toplam Oran</div>
                              <div className={`text-lg sm:text-xl font-black font-mono ${isCouponLost ? 'text-slate-400 line-through' : coupon.accentColor}`}>
                                {coupon.totalOdds.toFixed(2)}
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="text-[10px] text-slate-400 font-semibold">
                                {isCouponWon ? 'Kazanılan' : `${stake} ₺ ➔ Getiri`}
                              </div>
                              <div className="text-sm sm:text-base font-black font-mono text-white">
                                {potentialWin.toLocaleString('tr-TR')} ₺
                              </div>
                            </div>

                            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 group-hover:bg-emerald-500 text-emerald-300 group-hover:text-slate-950 border border-emerald-500/40 font-black text-xs transition-all inline-flex items-center gap-1 shrink-0">
                              <span>Aç</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* AYRI PENCERE / KUPON DETAY MODALI */}
            {openedEditorCoupon && (() => {
              const edCoupon = openedEditorCoupon;
              const isEdLocked = edCoupon.isVipOnly && !user?.isVip;
              const visibleMatches = isEdLocked ? edCoupon.matches.slice(0, 1) : edCoupon.matches;
              const edPotentialWin = Math.round(stake * edCoupon.totalOdds);
              const evaluatedMatches = visibleMatches.map((m) => ({
                match: m,
                evaluation: getEditorMatchEvaluation(m, allMatches, currentTime)
              }));
              const hasLost = evaluatedMatches.some((x) => x.evaluation.pickStatus === 'lost');
              const hasLive = evaluatedMatches.some((x) => x.evaluation.pickStatus === 'live');
              const allWon =
                !isEdLocked &&
                evaluatedMatches.length > 0 &&
                evaluatedMatches.every((x) => x.evaluation.pickStatus === 'won');
              const isCopied = copiedCouponId === edCoupon.id;

              return (
                <div
                  className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
                  onClick={() => setOpenedCouponRef(null)}
                >
                  <div
                    className="relative w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border-2 border-amber-400/60 shadow-2xl overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Modal Header with Close (Kapat) */}
                    <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-amber-500/20 via-slate-900 to-slate-950 border-b border-amber-400/30 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 rounded-xl bg-amber-400 text-slate-950 shrink-0 shadow-md">
                          {edCoupon.id.includes('kasa') ? <Shield className="w-5 h-5 fill-slate-950" /> : <Crown className="w-5 h-5 fill-slate-950" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base sm:text-lg font-black text-white truncate">{edCoupon.title}</h3>
                            {allWon ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">🏆 TUTTU</span>
                            ) : hasLost ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-400/40 text-[10px] font-black">YATTI</span>
                            ) : hasLive ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-400/40 text-[10px] font-black animate-pulse">CANLI</span>
                            ) : null}
                          </div>
                          <p className="text-xs text-amber-200/80 truncate">{edCoupon.subtitle}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpenedCouponRef(null)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-200 hover:text-rose-300 border border-slate-700 hover:border-rose-500/40 font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
                      >
                        <X className="w-4 h-4" />
                        <span>Kapat</span>
                      </button>
                    </div>

                    {/* Scrollable Body */}
                    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
                      {/* Odds, Confidence & Stake Bar */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">Toplam Oran</div>
                          <div className="text-2xl font-black font-mono text-amber-400">{edCoupon.totalOdds.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">Yönetici Güven Skoru</div>
                          <div className="text-xl font-black text-emerald-400 font-mono">%{edCoupon.confidence}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">{stake} ₺ Tahmini Getiri</div>
                          <div className="text-xl font-black font-mono text-white">{edPotentialWin.toLocaleString('tr-TR')} ₺</div>
                        </div>
                      </div>

                      {/* Matches Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {evaluatedMatches.map(({ match: m, evaluation: matchEval }, mIdx) => {
                          const { isLive: isMatchLive, isGreen, isRed } = getMatchVisualFlags(
                            matchEval.pickStatus,
                            matchEval.liveTendency
                          );
                          return (
                            <div
                              key={m.id || mIdx}
                              onClick={() => {
                                if (matchEval.matchedMatch) {
                                  setOpenedCouponRef(null);
                                  onSelectMatch(matchEval.matchedMatch);
                                }
                              }}
                              className={`p-3.5 rounded-2xl transition-all space-y-2 relative overflow-hidden ${
                                isGreen
                                  ? 'border-2 border-emerald-500/80 bg-emerald-950/40'
                                  : isRed
                                  ? 'border-2 border-rose-500/80 bg-rose-950/35'
                                  : isMatchLive
                                  ? 'border border-rose-500/50 bg-slate-950/90'
                                  : 'bg-slate-950/80 border border-amber-500/30 hover:border-amber-400/60'
                              } ${matchEval.matchedMatch ? 'cursor-pointer hover:scale-[1.01]' : ''}`}
                            >
                              <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-800/40">
                                <div className="flex flex-col space-y-0.5 min-w-0">
                                  <span className="font-bold text-amber-300 text-[11px] truncate">{m.league}</span>
                                  <div className="flex items-center space-x-1 text-slate-400 text-[10px]">
                                    <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                                    <span>{m.matchTime} • {m.matchDate}</span>
                                  </div>
                                </div>
                                <CouponMatchStatusBadge
                                  matchStatus={matchEval.matchStatus}
                                  pickStatus={matchEval.pickStatus}
                                  liveTendency={matchEval.liveTendency}
                                  homeScore={matchEval.homeScore}
                                  awayScore={matchEval.awayScore}
                                  liveMinute={matchEval.liveMinute}
                                />
                              </div>

                              <div className={`font-bold text-xs sm:text-sm truncate ${isGreen ? 'text-emerald-200' : isRed ? 'text-rose-200' : 'text-white'}`}>
                                {m.homeTeam} vs {m.awayTeam}
                              </div>

                              <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                                <span className={`px-2 py-0.5 rounded-lg border font-black text-xs ${
                                  isGreen ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300' : isRed ? 'bg-rose-950/40 border-rose-500/40 text-rose-300' : 'bg-amber-400/20 border-amber-400/40 text-amber-300'
                                }`}>
                                  {m.prediction}
                                </span>
                                <span className={`font-mono font-black text-xs ${isRed ? 'text-rose-300' : 'text-emerald-400'}`}>
                                  {Number(m.odds).toFixed(2)}
                                </span>
                              </div>

                              {m.reason && (
                                <p className="text-[10px] text-slate-400 italic pt-0.5">💡 {m.reason}</p>
                              )}
                            </div>
                          );
                        })}

                        {isEdLocked && edCoupon.matches.length > 1 && (
                          <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-500/40 flex flex-col items-center justify-center text-center space-y-2 md:col-span-2">
                            <Lock className="w-5 h-5 text-amber-400" />
                            <div className="font-black text-white text-xs sm:text-sm">
                              Kalan {edCoupon.matches.length - 1} Özel Maç VIP Üyelere Özeldir
                            </div>
                            {onOpenVIP && (
                              <button
                                onClick={() => { setOpenedCouponRef(null); onOpenVIP(); }}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-xs cursor-pointer flex items-center gap-1.5"
                              >
                                <Crown className="w-4 h-4 fill-slate-950" />
                                <span>👑 VIP Kulübüne Katıl &amp; Kuponu Aç</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Modal Bottom Action Bar */}
                    <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isEdLocked && onAddCouponToBetslip && (
                          <button
                            type="button"
                            onClick={() => {
                              const slipPayload: any = {
                                id: edCoupon.id,
                                shortTitle: edCoupon.title,
                                title: edCoupon.title,
                                totalOdds: edCoupon.totalOdds,
                                items: evaluatedMatches.map(({ match: m, evaluation: ev }) => ({
                                  matchId: ev.matchedMatch?.id || m.id || `${m.homeTeam}-${m.awayTeam}`,
                                  match: ev.matchedMatch,
                                  homeTeamName: m.homeTeam,
                                  awayTeamName: m.awayTeam,
                                  league: m.league,
                                  matchTime: m.matchTime,
                                  matchIsoDate: m.matchIsoDate,
                                  pickType: m.prediction,
                                  pickLabel: m.prediction,
                                  odd: Number(m.odds),
                                  confidence: Number(m.confidence ?? edCoupon.confidence) || 88
                                }))
                              };
                              onAddCouponToBetslip(slipPayload);
                              setOpenedCouponRef(null);
                            }}
                            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
                          >
                            <Zap className="w-4 h-4 fill-slate-950" />
                            <span>⚡ Kuponuma Ekle ({edCoupon.matches.length} Maç)</span>
                          </button>
                        )}

                        {!isEdLocked && (
                          <button
                            type="button"
                            onClick={() => handleCopyEditorCoupon(edCoupon, evaluatedMatches)}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                          >
                            {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                            <span>{isCopied ? 'Kopyalandı!' : 'Kopyala'}</span>
                          </button>
                        )}

                        {!isEdLocked && onShareCoupon && (
                          <button
                            type="button"
                            onClick={() => {
                              const convertedCoupon: any = {
                                id: edCoupon.id,
                                title: edCoupon.title,
                                subtitle: edCoupon.subtitle,
                                totalOdds: edCoupon.totalOdds,
                                status: allWon ? 'won' : hasLost ? 'lost' : 'pending',
                                confidence: edCoupon.confidence,
                                items: edCoupon.matches.map((m) => ({
                                  matchId: m.id || `${m.homeTeam}-${m.awayTeam}`,
                                  homeTeamName: m.homeTeam,
                                  awayTeamName: m.awayTeam,
                                  league: m.league,
                                  pickLabel: m.prediction,
                                  odd: Number(m.odds),
                                  probability: edCoupon.confidence,
                                  pickStatus: 'pending'
                                }))
                              };
                              setOpenedCouponRef(null);
                              onShareCoupon(convertedCoupon);
                            }}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/40 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                          >
                            <Share2 className="w-4 h-4 text-amber-400" />
                            <span>📸 Paylaş</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpenedCouponRef(null)}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-black text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Kapat (Listeye Dön)</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {openedAiCoupon && (() => {
              const coupon = openedAiCoupon;
              const potentialWin = Math.round(stake * coupon.totalOdds);
              const isCopied = copiedCouponId === coupon.id;
              const isCouponWon = coupon.status === 'won';
              const isCouponLost = coupon.status === 'lost';
              const isVipRequired = coupon.id === 'banko' || coupon.id === 'surpriz';
              const isLocked = isVipRequired && !user?.isVip;

              return (
                <div
                  className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
                  onClick={() => setOpenedCouponRef(null)}
                >
                  <div
                    className={`relative w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 shadow-2xl overflow-hidden border-2 ${
                      isCouponWon ? 'border-emerald-400' : isCouponLost ? 'border-rose-500/70' : coupon.borderColor
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Modal Header */}
                    <div className="px-4 sm:px-6 py-4 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
                          {isCouponWon ? <Star className="w-5 h-5 fill-amber-400 text-amber-400" /> : isCouponLost ? <XCircle className="w-5 h-5 text-rose-400" /> : getCouponIcon(coupon.id)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base sm:text-lg font-black text-white truncate">{coupon.title}</h3>
                            {isCouponWon ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black">🏆 KAZANDI</span>
                            ) : isCouponLost ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-400/40 text-[10px] font-black">YATTI ({coupon.lostCount})</span>
                            ) : (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${coupon.badgeBg} ${coupon.badgeText}`}>{coupon.badge}</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate">{coupon.description}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpenedCouponRef(null)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-200 hover:text-rose-300 border border-slate-700 hover:border-rose-500/40 font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
                      >
                        <X className="w-4 h-4" />
                        <span>Kapat</span>
                      </button>
                    </div>

                    {/* Scrollable Body */}
                    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
                      {coupon.id === 'surpriz' && coupon.items.length >= 3 && (
                        <div className="px-3 py-1.5 rounded-xl bg-purple-500/15 border border-purple-400/40 text-purple-200 text-xs font-black flex items-center justify-between flex-wrap gap-2">
                          <span>{coupon.items.length >= 4 ? '🛡️ Sürpriz Kombine Tavsiyesi: Sistem 3-4' : '🛡️ Sürpriz Kombine Tavsiyesi: Sistem 2-3'}</span>
                          <span className="text-[11px] text-purple-300 font-semibold">1 Maç Yatsa Bile Kazandırır</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">Toplam Oran</div>
                          <div className={`text-2xl font-black font-mono ${isCouponLost ? 'text-slate-400 line-through' : coupon.accentColor}`}>
                            {coupon.totalOdds.toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">Ortalama Güven</div>
                          <div className="text-xl font-black text-white font-mono">%{coupon.avgConfidence}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">
                            {isCouponWon ? '🎉 KAZANILAN TUTAR' : `${stake} ₺ Tahmini Getiri`}
                          </div>
                          <div className={`text-xl font-black font-mono ${isCouponWon ? 'text-emerald-400' : 'text-white'}`}>
                            {potentialWin.toLocaleString('tr-TR')} ₺
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {(isLocked ? coupon.items.slice(0, 1) : coupon.items).map((item) => {
                          const { isLive: isMatchLive, isGreen, isRed } = getMatchVisualFlags(
                            item.pickStatus,
                            item.liveTendency
                          );
                          let matchCardClasses = 'border-slate-800 bg-slate-950/70 hover:border-slate-700';
                          if (isGreen) matchCardClasses = 'border-2 border-emerald-500/80 bg-emerald-950/40';
                          else if (isRed) matchCardClasses = 'border-2 border-rose-500/80 bg-rose-950/35';
                          else if (isMatchLive) matchCardClasses = 'border border-rose-500/50 bg-slate-950/90';

                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                setOpenedCouponRef(null);
                                onSelectMatch(item.match);
                              }}
                              className={`p-3.5 rounded-2xl transition-all cursor-pointer ${matchCardClasses}`}
                              title="Detaylı Analiz & Simülasyonu Gör"
                            >
                              <div className="flex items-start justify-between gap-2 mb-2 pb-1.5 border-b border-slate-800/40">
                                <div className="flex flex-col space-y-1 min-w-0">
                                  <div className="flex items-center space-x-1.5">
                                    <span className="font-mono font-bold text-amber-300 bg-amber-400/15 border border-amber-400/30 px-1.5 py-0.2 rounded text-[10px]">
                                      KOD: {item.iddaaCode}
                                    </span>
                                    <span className="text-slate-300 font-semibold text-[11px] truncate">{item.league}</span>
                                  </div>
                                  <div className="flex items-center space-x-1 text-slate-400 text-[10px]">
                                    <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                                    <span>{item.matchTimeText}</span>
                                  </div>
                                </div>
                                <CouponMatchStatusBadge
                                  matchStatus={item.matchStatus}
                                  pickStatus={item.pickStatus}
                                  liveTendency={item.liveTendency}
                                  homeScore={item.currentScore.home}
                                  awayScore={item.currentScore.away}
                                  liveMinute={item.liveMinute}
                                />
                              </div>

                              <div className="text-xs sm:text-sm font-black text-white mb-2 flex items-center justify-between">
                                <span className={`truncate ${isGreen ? 'text-emerald-200' : isRed ? 'text-rose-200' : ''}`}>{item.homeTeamName}</span>
                                <span className="text-slate-500 text-[10px] font-normal px-1.5">vs</span>
                                <span className={`truncate ${isGreen ? 'text-emerald-200' : isRed ? 'text-rose-200' : ''}`}>{item.awayTeamName}</span>
                              </div>

                              <div className={`flex items-center justify-between p-2 rounded-xl border mb-1.5 ${
                                isGreen ? 'bg-emerald-950/50 border-emerald-500/40' : isRed ? 'bg-rose-950/40 border-rose-500/40' : 'bg-slate-900 border-slate-800'
                              }`}>
                                <span className={`text-xs font-black ${isGreen ? 'text-emerald-300' : isRed ? 'text-rose-300' : 'text-emerald-400'}`}>
                                  {item.pickLabel}
                                </span>
                                <div className="flex items-center space-x-2">
                                  <span className="text-[10px] text-slate-400 font-semibold">%{item.confidence} Güven</span>
                                  <span className="text-xs font-black font-mono px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 border border-amber-400/30">
                                    {item.odd.toFixed(2)}
                                  </span>
                                </div>
                              </div>

                              <div className="text-[10px] text-slate-400 italic">"{item.reasoning}"</div>
                            </div>
                          );
                        })}

                        {isLocked && (
                          <div className="p-4 rounded-2xl bg-gradient-to-b from-amber-500/10 via-slate-950 to-slate-950 border border-amber-400/30 text-center space-y-2 mt-2">
                            <div className="flex items-center justify-center gap-1.5 text-amber-300 font-black text-xs uppercase tracking-wider">
                              <Lock className="w-4 h-4 text-amber-400" />
                              <span>Kalan {coupon.items.length - 1} Karşılaşma VIP Üyelere Özeldir</span>
                            </div>
                            {onOpenVIP && (
                              <button
                                onClick={() => { setOpenedCouponRef(null); onOpenVIP(); }}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-xs cursor-pointer inline-flex items-center gap-1.5"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                <span>Hemen Aç &amp; VIP Ol (7 Gün Hediye)</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Modal Bottom Action Bar */}
                    <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {isLocked ? (
                          onOpenVIP && (
                            <button
                              type="button"
                              onClick={() => { setOpenedCouponRef(null); onOpenVIP(); }}
                              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-xs cursor-pointer flex items-center gap-1.5"
                            >
                              <Crown className="w-4 h-4 fill-slate-950" />
                              <span>👑 VIP KULÜBÜNE KATIL &amp; AÇ</span>
                            </button>
                          )
                        ) : (
                          onAddCouponToBetslip && (
                            <button
                              type="button"
                              onClick={() => { onAddCouponToBetslip(coupon); setOpenedCouponRef(null); }}
                              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs cursor-pointer flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
                            >
                              <Zap className="w-4 h-4 fill-slate-950" />
                              <span>⚡ Kuponuma Ekle ({coupon.items.length} Maç)</span>
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          onClick={() => handleCopyCoupon(coupon)}
                          className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                        >
                          {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                          <span>{isCopied ? 'Kopyalandı!' : 'Kopyala'}</span>
                        </button>

                        {onShareCoupon && (
                          <button
                            type="button"
                            onClick={() => { setOpenedCouponRef(null); onShareCoupon(coupon); }}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/40 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                          >
                            <Share2 className="w-4 h-4 text-amber-400" />
                            <span>📸 Paylaş</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpenedCouponRef(null)}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-black text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Kapat (Listeye Dön)</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </>
        );
      })()}

      {/* 🚀 VIP TELEGRAM & WHATSAPP ANLIK BİLDİRİM KANALI */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-blue-900/40 via-emerald-950/40 to-slate-900/90 border border-emerald-500/30 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <Send className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-white text-sm sm:text-base">ProAnaliz AI VIP Bildirim Kanalları</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black animate-pulse">CANLI</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Günün Banko kuponları ve son dakika sakatlık/oran düşüş uyarıları anında cebinize gelsin.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <a
            href="https://t.me/proanaliz_vip"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-black text-xs transition-colors flex items-center justify-center gap-1.5 shadow-lg shadow-blue-500/20 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Telegram VIP Kanalı</span>
          </a>
          <a
            href="https://wa.me/905068910050?text=Merhaba%2C%20ProAnaliz%20AI%20VIP%20WhatsApp%20grubuna%20kat%C4%B1lmak%20istiyorum."
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-colors flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp Grubu</span>
          </a>
        </div>
      </div>

      {/* Info Banner at Bottom */}
      <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 text-xs text-slate-400 flex items-start space-x-3">
        <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Kuponlardaki maçlar ve oranlar her gün açık spor veri uç noktalarından canlı analiz edilerek yapay zeka tarafından derlenmiştir. Karşılaşmalar bittikçe kazanan tahminler <strong>yeşil</strong>, kaybedenler <strong>kırmızı</strong> olarak sonuçlanır. Tüm maçları isabetli olan kuponlar <strong>yeşil yanıp sönerek ve yıldızlarla</strong> kutlanır.
        </p>
      </div>

      {/* 🔞 Yasal Uyarı, +18 & Sorumlu Oyun / Sorumluluk Reddi */}
      <div className="max-w-2xl mx-auto p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-center space-y-2">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] font-black">
            🔞 18+ Yaş Sınırı
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
            🛡️ Sorumlu Oyun (Bilinçli Bahis)
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-bold">
            ⚠️ YTD
          </span>
        </div>
        <p className="text-[10px] sm:text-[11px] text-slate-400 leading-relaxed">
          18 yaşından küçüklerin bahis ve şans oyunları oynaması kanunen yasaktır. Kuponlar ve maç olasılıkları saf istatistiki algoritmalar tarafından simüle edilir; kesin kazanç vaat etmez ve yatırım/bahis tavsiyesi niteliğinde değildir. Lütfen bütçenizi aşmayacak şekilde sorumlu oynayınız.
        </p>
      </div>

      {/* Bottom Back Button */}
      {onViewAllMatches && (
        <div className="flex justify-center pt-2 pb-6">
          <button
            onClick={onViewAllMatches}
            className="inline-flex items-center space-x-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-xl shadow-emerald-500/25 transition-transform active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 stroke-[3]" />
            <span>Tüm Maç Bültenine & Ana Sayfaya Dön</span>
          </button>
        </div>
      )}

    </div>
  );
};
