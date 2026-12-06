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
  Send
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
  const [stake, setStake] = useState<number>(100);
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<CouponDayFilter>('today');
  const [editorCoupons, setEditorCoupons] = useState<EditorCoupon[]>([]);
  const [todaySnapshot, setTodaySnapshot] = useState<CuratedCoupon[] | null>(null);
  const [yesterdaySnapshot, setYesterdaySnapshot] = useState<CuratedCoupon[] | null>(null);
  const [yesterdaySnapshotLoaded, setYesterdaySnapshotLoaded] = useState(false);

  const todayKey = useMemo(() => getIstanbulDateKeyFrontend(currentTime), [currentTime.toDateString()]);
  const yesterdayKey = useMemo(() => {
    const d = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000);
    return getIstanbulDateKeyFrontend(d);
  }, [todayKey]);

  React.useEffect(() => {
    let active = true;
    const loadCouponsData = () => {
      fetchEditorCouponsApi().then((res) => {
        if (active && res.success && res.coupons) {
          setEditorCoupons(res.coupons);
        }
      });
      fetchDailyAiCouponsSnapshotApi(todayKey).then((res) => {
        if (active && res.success && res.locked && Array.isArray(res.coupons) && res.coupons.length > 0) {
          setTodaySnapshot(res.coupons);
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

    const onVisible = () => {
      if (document.visibilityState === 'visible') loadCouponsData();
    };
    window.addEventListener('focus', loadCouponsData);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.removeEventListener('focus', loadCouponsData);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshSignal, allMatches.length, todayKey, yesterdayKey]);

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
      !todaySnapshot &&
      generatedTodayCoupons.length >= 3 &&
      generatedTodayCoupons.every((c) => c.items.length >= 2)
    ) {
      saveDailyAiCouponsSnapshotApi(todayKey, generatedTodayCoupons).then((res) => {
        if (res.success && Array.isArray(res.coupons) && res.coupons.length > 0) {
          setTodaySnapshot(res.coupons);
        }
      });
    }
  }, [todaySnapshot, generatedTodayCoupons, todayKey]);

  // Dynamic daily coupons based on selected day tab (never fabricate yesterday hindsight coupons!)
  const activeCoupons = useMemo(() => {
    if (selectedDay === 'today') {
      if (todaySnapshot && todaySnapshot.length > 0) {
        return rehydrateSnapshotCoupons(todaySnapshot, allMatches, currentTime);
      }
      return generatedTodayCoupons;
    }
    if (selectedDay === 'yesterday') {
      if (yesterdaySnapshot && yesterdaySnapshot.length > 0) {
        return rehydrateSnapshotCoupons(yesterdaySnapshot, allMatches, currentTime);
      }
      return [];
    }
    if (allMatches.length > 0) {
      return generateCuratedCoupons(allMatches, analysesMap, currentTime, selectedDay);
    }
    return initialCoupons || [];
  }, [selectedDay, todaySnapshot, yesterdaySnapshot, generatedTodayCoupons, allMatches, analysesMap, currentTime, initialCoupons]);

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

      {/* 👑 PROANALIZ YÖNETİCİ & EDİTÖR ÖZEL KUPONLARI */}
      {filteredEditorCoupons.length > 0 && (
        <div className="space-y-4">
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
              evaluatedMatches.length > 0 &&
              evaluatedMatches.every((x) => x.evaluation.pickStatus === 'won');

            return (
              <div
                key={edCoupon.id}
                className="rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-amber-500/15 via-slate-900/95 to-slate-950 border-2 border-amber-400/60 shadow-[0_0_40px_rgba(251,191,36,0.15)] relative overflow-hidden backdrop-blur-md space-y-4"
              >
                {/* Royal Ambient Glow */}
                <div className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 bg-amber-400/15 rounded-full blur-3xl animate-pulse" />

                {/* Top Badge */}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20">
                      <Crown className="w-5 h-5 fill-slate-950" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base sm:text-lg font-black text-white">{edCoupon.title}</h3>
                        {allWon ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 border border-emerald-300 text-white font-black text-[11px] uppercase tracking-wider flex items-center gap-1 shadow-md shadow-emerald-500/30">
                            🏆 TUTTU
                          </span>
                        ) : hasLost ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black text-[10px] uppercase tracking-wider">
                            YATTI
                          </span>
                        ) : hasLive ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black text-[10px] uppercase tracking-wider animate-pulse flex items-center gap-1">
                            <Radio className="w-3 h-3 text-rose-400" />
                            CANLI
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider">
                            Yönetici Özel
                          </span>
                        )}
                        {isEdLocked && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-black text-[10px] flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>VIP Kilitli</span>
                          </span>
                        )}
                        {(edCoupon.systemSuggestion || (!edCoupon.id.includes('kasa') && edCoupon.matches.length >= 3)) && (
                          <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-black text-[10px]">
                            {edCoupon.systemSuggestion ||
                              (edCoupon.matches.length === 4
                                ? '🛡️ Sistem 3-4 Önerilir'
                                : '🛡️ Sistem 2-3 Önerilir')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-amber-200/80">{edCoupon.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">Yönetici Güven Skoru</div>
                      <div className="text-base font-black text-emerald-400">%{edCoupon.confidence}</div>
                    </div>
                    <div className="text-right pl-3 border-l border-slate-800">
                      <div className="text-[10px] text-slate-400">Toplam Oran</div>
                      <div className="text-xl font-black text-amber-400 font-mono">{edCoupon.totalOdds.toFixed(2)}</div>
                    </div>
                  </div>
                </div>

                {/* Match Cards List */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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
                            onSelectMatch(matchEval.matchedMatch);
                          }
                        }}
                        className={`p-3.5 rounded-2xl transition-all space-y-2 relative overflow-hidden ${
                          isGreen
                            ? 'border-2 border-emerald-500/80 bg-emerald-950/40 shadow-sm shadow-emerald-500/20 ring-1 ring-emerald-500/30'
                            : isRed
                            ? 'border-2 border-rose-500/80 bg-rose-950/35 shadow-sm shadow-rose-500/20 ring-1 ring-rose-500/30'
                            : isMatchLive
                            ? 'border border-rose-500/50 bg-slate-950/90 shadow-sm'
                            : 'bg-slate-950/80 border border-amber-500/30 hover:border-amber-400/60'
                        } ${matchEval.matchedMatch ? 'cursor-pointer hover:scale-[1.01]' : ''}`}
                        title={matchEval.matchedMatch ? 'Detaylı Maç Simülasyonunu Aç' : undefined}
                      >
                        {/* Top Header with League & Status/Score */}
                        <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-800/40">
                          <div className="flex flex-col space-y-0.5 min-w-0">
                            <span className="font-bold text-amber-300 text-[11px] truncate">{m.league}</span>
                            <div className="flex items-center space-x-1 text-slate-400 text-[10px]">
                              <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                              <span>{m.matchTime} • {m.matchDate}</span>
                            </div>
                          </div>

                          {/* Dynamic Match Status Badge (TUTTU / YATTI / TUTUYOR / ŞUAN TUTMUYOR ÜSTTE, Skor KESİNLİKLE ALTINDA) */}
                          <CouponMatchStatusBadge
                            matchStatus={matchEval.matchStatus}
                            pickStatus={matchEval.pickStatus}
                            liveTendency={matchEval.liveTendency}
                            homeScore={matchEval.homeScore}
                            awayScore={matchEval.awayScore}
                            liveMinute={matchEval.liveMinute}
                          />
                        </div>

                        <div
                          className={`font-bold text-xs sm:text-sm truncate ${
                            isGreen ? 'text-emerald-200' : isRed ? 'text-rose-200' : 'text-white'
                          }`}
                        >
                          {m.homeTeam} vs {m.awayTeam}
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                          <span
                            className={`px-2 py-0.5 rounded-lg border font-black text-xs ${
                              isGreen
                                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                                : isRed
                                ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                                : 'bg-amber-400/20 border-amber-400/40 text-amber-300'
                            }`}
                          >
                            {m.prediction}
                          </span>
                          <span
                            className={`font-mono font-black text-xs ${
                              isRed ? 'text-rose-300' : 'text-emerald-400'
                            }`}
                          >
                            {Number(m.odds).toFixed(2)}
                          </span>
                        </div>

                        {m.reason && (
                          <p className="text-[10px] text-slate-400 line-clamp-2 italic pt-0.5">
                            💡 {m.reason}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {/* Locked preview card for non-VIPs */}
                  {isEdLocked && edCoupon.matches.length > 1 && (
                    <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-500/40 flex flex-col items-center justify-center text-center space-y-2 col-span-1 md:col-span-2">
                      <div className="p-2 rounded-full bg-amber-400/20 text-amber-300">
                        <Lock className="w-5 h-5 text-amber-400" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="font-black text-white text-xs sm:text-sm">
                          Kalan {edCoupon.matches.length - 1} Özel Maç &amp; Yüksek Oranlı Tercihler VIP Özel
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Yönetici analiziyle hazırlanan tam kuponu görüntülemek için VIP Kulübüne katılın.
                        </p>
                      </div>
                      {onOpenVIP && (
                        <button
                          onClick={onOpenVIP}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/25 cursor-pointer flex items-center gap-1.5"
                        >
                          <Crown className="w-4 h-4 fill-slate-950" />
                          <span>👑 VIP Kulübüne Katıl &amp; Kuponu Aç</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Bar: Stake Potential Return + Kuponuma Ekle + Paylaş */}
                <div className="flex items-center justify-between flex-wrap gap-2.5 pt-2.5 border-t border-amber-500/20 text-xs">
                  <div className="text-slate-400">
                    {stake} ₺ Bahis ile Tahmini Getiri:{' '}
                    <span className="font-mono font-black text-amber-300 text-sm">
                      {edPotentialWin.toLocaleString('tr-TR')} ₺
                    </span>
                  </div>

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
                        }}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs transition-all cursor-pointer flex items-center gap-1.5 border border-emerald-300/80 shadow-md shadow-emerald-500/20 active:scale-95"
                        title="Bu kupondaki tüm maçları Kupon Hesaplayıcı'ya aktar"
                      >
                        <Zap className="w-3.5 h-3.5 fill-slate-950 text-slate-950 stroke-[2.5]" />
                        <span>⚡ Kuponuma Ekle ({edCoupon.matches.length} Maç)</span>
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
                          onShareCoupon(convertedCoupon);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 via-slate-800 to-amber-500/10 hover:bg-slate-700 text-amber-300 font-extrabold text-xs transition-all cursor-pointer flex items-center gap-2 border border-amber-400/40 shadow-sm active:scale-95"
                        title="Kuponu Instagram Story veya WhatsApp görseli olarak indir / paylaş"
                      >
                        <Share2 className="w-4 h-4 text-amber-400" />
                        <span>📸 Kupon Kartını Paylaş / İndir</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3 Coupons Grid */}
      {selectedDay === 'today' &&
        filteredEditorCoupons.length === 0 &&
        activeCoupons.every((c) => c.items.length === 0) && (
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
        activeCoupons.length === 0 && (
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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {activeCoupons.map((coupon) => {
          const potentialWin = Math.round(stake * coupon.totalOdds);
          const isCopied = copiedCouponId === coupon.id;

          const isCouponWon = coupon.status === 'won';
          const isCouponLost = coupon.status === 'lost';

          // VIP Gating: 'banko' and 'surpriz' coupons require VIP status; 'ideal' is free for all
          const isVipRequired = coupon.id === 'banko' || coupon.id === 'surpriz';
          const isLocked = isVipRequired && !user?.isVip;

          // Dynamic coupon container styling based on outcome
          let containerClasses = 'border-slate-800 bg-slate-900/85';
          if (isCouponWon) {
            // TUTAN KUPON: Yeşil yanıp söner ve parıldayan gölge
            containerClasses =
              'border-2 border-emerald-400 bg-gradient-to-b from-emerald-950/70 via-slate-900/95 to-emerald-950/50 shadow-[0_0_35px_rgba(16,185,129,0.35)] ring-2 ring-emerald-400/40 animate-pulse';
          } else if (isCouponLost) {
            // TUTMAYAN KUPON: Kırmızı renk
            containerClasses =
              'border-2 border-rose-500/70 bg-gradient-to-b from-rose-950/40 via-slate-900/95 to-slate-950 shadow-[0_0_25px_rgba(244,63,94,0.25)]';
          } else {
            // DEVAM EDEN KUPON: Standart temalı
            containerClasses = `border ${coupon.borderColor} bg-slate-900/85 ${coupon.glowColor}`;
          }

          return (
            <div
              key={coupon.id}
              className={`flex flex-col justify-between rounded-3xl p-5 sm:p-6 transition-all duration-300 hover:shadow-2xl relative overflow-hidden backdrop-blur-sm ${containerClasses}`}
            >
              {/* TUTAN KUPON: Canlı Yıldız Efekti & Arka Plan Parıltısı */}
              {isCouponWon && (
                <>
                  <div className="absolute -top-10 -right-10 w-44 h-44 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
                  <div className="absolute -bottom-10 -left-10 w-44 h-44 bg-teal-400/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
                </>
              )}

              {/* TUTMUŞSA (WON) KUPON BAŞLIĞI - ULTRA OKUNAKLI, NET VE PARLAK ŞAMPİYON BANNERI */}
              {isCouponWon && (
                <div
                  style={{ backgroundColor: '#047857', color: '#ffffff' }}
                  className="relative z-10 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 border-2 border-emerald-300 p-3 text-white shadow-xl shadow-emerald-500/40 flex items-center justify-between mb-4 flex-wrap gap-2"
                >
                  <div className="flex items-center space-x-2 font-black text-xs sm:text-sm tracking-wide text-white">
                    <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300 animate-spin shrink-0" style={{ animationDuration: '5s' }} />
                    <span className="text-white font-black drop-shadow-md">⭐ TEBRİKLER! KUPON TUTTU ⭐</span>
                  </div>
                  <div className="flex items-center space-x-1.5 shrink-0 bg-emerald-950/50 px-2.5 py-1 rounded-xl border border-emerald-300/40">
                    <Star className="w-4 h-4 fill-amber-300 text-amber-300 animate-bounce" />
                    <Star className="w-4 h-4 fill-amber-300 text-amber-300 animate-bounce delay-100" />
                    <Star className="w-4 h-4 fill-amber-300 text-amber-300 animate-bounce delay-200" />
                    <span className="text-[11px] font-black text-amber-300 font-mono uppercase tracking-wider ml-0.5">KAZANDI</span>
                  </div>
                </div>
              )}

              {/* TUTMAMIŞSA (LOST) KUPON BAŞLIĞI - KIRMIZI BİLGİ BANNERI */}
              {isCouponLost && (
                <div className="rounded-2xl bg-rose-950/80 border border-rose-500/60 p-2.5 text-rose-200 flex items-center justify-between mb-4 shadow-inner">
                  <span className="font-extrabold text-xs flex items-center space-x-1.5">
                    <XCircle className="w-4 h-4 text-rose-400" />
                    <span>KUPON TUTMADI (YATTI)</span>
                  </span>
                  <span className="text-[10px] text-rose-300 font-mono font-bold bg-rose-900/60 px-2 py-0.5 rounded-full border border-rose-500/40">
                    {coupon.lostCount} Maç Kaybetti
                  </span>
                </div>
              )}

              {/* Header */}
              <div className="space-y-3.5 relative z-10">
                {coupon.id === 'surpriz' && coupon.items.length >= 3 && (
                  <div className="px-2.5 py-1 rounded-xl bg-purple-500/15 border border-purple-400/40 text-purple-200 text-[11px] font-black flex items-center justify-between">
                    <span>
                      {coupon.items.length >= 4
                        ? '🛡️ Sürpriz Kombine Tavsiyesi: Sistem 3-4'
                        : '🛡️ Sürpriz Kombine Tavsiyesi: Sistem 2-3'}
                    </span>
                    <span className="text-[10px] text-purple-300 font-semibold">1 Maç Yatsa Bile Kazandırır</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-800">
                      {isCouponWon ? (
                        <Star className="w-5 h-5 fill-amber-400 text-amber-400 animate-bounce" />
                      ) : isCouponLost ? (
                        <XCircle className="w-5 h-5 text-rose-400" />
                      ) : (
                        getCouponIcon(coupon.id)
                      )}
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-white flex items-center space-x-1.5">
                        <span>{coupon.shortTitle}</span>
                        {isCouponWon && <span className="text-amber-300 text-sm">✨</span>}
                      </h3>
                      <div className="text-[11px] text-slate-400 font-medium">
                        {coupon.items.length} Karşılaşma •{' '}
                        {isCouponWon ? (
                          <strong className="text-emerald-400 font-bold">%100 İsabet</strong>
                        ) : isCouponLost ? (
                          <strong className="text-rose-400 font-bold">{coupon.wonCount} Tutan / {coupon.lostCount} Yatan</strong>
                        ) : (
                          <span>{coupon.wonCount} Tamamlandı</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {onAddCouponToBetslip && (
                      <button
                        onClick={() => onAddCouponToBetslip(coupon)}
                        className="px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase bg-amber-400 text-slate-950 hover:bg-amber-300 transition-all cursor-pointer shadow-md flex items-center space-x-1"
                        title="Bu 3 maçı kuponuma ekle"
                      >
                        <Zap className="w-3 h-3 fill-slate-950" />
                        <span>Kupona Ekle</span>
                      </button>
                    )}
                    {isLocked ? (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase bg-amber-400 text-slate-950 flex items-center gap-1 shadow-md shadow-amber-500/20">
                        <Lock className="w-3 h-3 text-slate-950 stroke-[3]" />
                        <span>VIP ÖZEL</span>
                      </span>
                    ) : (
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase ${
                          isCouponWon
                            ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-300'
                            : isCouponLost
                            ? 'bg-rose-500/20 border border-rose-500/50 text-rose-300'
                            : `${coupon.badgeBg} ${coupon.badgeText}`
                        }`}
                      >
                        {isCouponWon ? '🏆 KAZANDI' : isCouponLost ? 'YATTI' : coupon.badge}
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-400 leading-snug">
                  {coupon.description}
                </p>

                {/* Total Odds & Payout Highlight Banner */}
                <div
                  className={`p-3.5 rounded-2xl border flex items-center justify-between transition-all ${
                    isCouponWon
                      ? 'bg-emerald-950/70 border-emerald-400/50 shadow-inner'
                      : isCouponLost
                      ? 'bg-rose-950/30 border-rose-500/30'
                      : 'bg-slate-950/90 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">Toplam Oran</div>
                    <div
                      className={`text-2xl font-black font-mono tracking-tight ${
                        isCouponWon ? 'text-emerald-300' : isCouponLost ? 'text-slate-400 line-through' : coupon.accentColor
                      }`}
                    >
                      {coupon.totalOdds.toFixed(2)}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">
                      {isCouponWon ? '🎉 KAZANILAN TUTAR' : `${stake} ₺ Bahis Kazancı`}
                    </div>
                    <div
                      className={`text-base sm:text-xl font-black font-mono ${
                        isCouponWon ? 'text-emerald-400 drop-shadow' : isCouponLost ? 'text-slate-500' : 'text-white'
                      }`}
                    >
                      {potentialWin.toLocaleString('tr-TR')} ₺
                    </div>
                  </div>
                </div>

                {/* Confidence Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Ortalama Güven Endeksi</span>
                    <span className="font-bold text-white font-mono">%{coupon.avgConfidence}</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCouponWon
                          ? 'bg-emerald-400'
                          : isCouponLost
                          ? 'bg-rose-500'
                          : coupon.id === 'banko'
                          ? 'bg-emerald-400'
                          : coupon.id === 'ideal'
                          ? 'bg-amber-400'
                          : 'bg-purple-400'
                      }`}
                      style={{ width: `${coupon.avgConfidence}%` }}
                    />
                  </div>
                </div>

                {/* Match Cards in Coupon */}
                <div className="space-y-2.5 pt-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                    <span>Kupondaki Maçlar & Sonuçlar</span>
                    {isLocked ? (
                      <span className="text-[10px] text-amber-400 font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>VIP Kilitli İçerik</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 font-normal">Tıkla & Simülasyonu Gör</span>
                    )}
                  </div>

                  {(isLocked ? coupon.items.slice(0, 1) : coupon.items).map((item) => {
                    const { isLive: isMatchLive, isGreen, isRed } = getMatchVisualFlags(
                      item.pickStatus,
                      item.liveTendency
                    );

                    // Dynamic match card styling
                    let matchCardClasses = 'border-slate-800 bg-slate-950/60 hover:bg-slate-950 hover:border-slate-700';
                    if (isGreen) {
                      // TUTAN veya ŞU AN TUTAN CANLI MAÇ: Yeşil yanar
                      matchCardClasses =
                        'border-2 border-emerald-500/80 bg-emerald-950/40 shadow-sm shadow-emerald-500/20 ring-1 ring-emerald-500/30';
                    } else if (isRed) {
                      // TUTMAYAN veya ŞU AN TUTMAYAN CANLI MAÇ: Kırmızı yanar
                      matchCardClasses =
                        'border-2 border-rose-500/80 bg-rose-950/35 shadow-sm shadow-rose-500/20 ring-1 ring-rose-500/30';
                    } else if (isMatchLive) {
                      matchCardClasses =
                        'border border-rose-500/50 bg-slate-950/90 shadow-sm';
                    }

                    return (
                      <div
                        key={item.id}
                        onClick={() => onSelectMatch(item.match)}
                        className={`group p-3 rounded-2xl transition-all cursor-pointer relative overflow-hidden ${matchCardClasses}`}
                        title="Detaylı Analiz & Simülasyonu Gör"
                      >
                        {/* Top League & Match Status Header */}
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

                          {/* Dynamic Match Status Badge (TUTTU / YATTI / TUTUYOR / ŞUAN TUTMUYOR ÜSTTE, Skor KESİNLİKLE ALTINDA) */}
                          <CouponMatchStatusBadge
                            matchStatus={item.matchStatus}
                            pickStatus={item.pickStatus}
                            liveTendency={item.liveTendency}
                            homeScore={item.currentScore.home}
                            awayScore={item.currentScore.away}
                            liveMinute={item.liveMinute}
                          />
                        </div>

                        {/* Teams */}
                        <div className="text-xs sm:text-sm font-black text-white mb-2 flex items-center justify-between group-hover:text-emerald-300 transition-colors">
                          <span className={`truncate ${isGreen ? 'text-emerald-200' : isRed ? 'text-rose-200' : ''}`}>
                            {item.homeTeamName}
                          </span>
                          <span className="text-slate-500 text-[10px] font-normal px-1.5">vs</span>
                          <span className={`truncate ${isGreen ? 'text-emerald-200' : isRed ? 'text-rose-200' : ''}`}>
                            {item.awayTeamName}
                          </span>
                        </div>

                        {/* Prediction & Odds Pill */}
                        <div
                          className={`flex items-center justify-between p-2 rounded-xl border mb-1.5 ${
                            isGreen
                              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                              : isRed
                              ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center space-x-2">
                            <span
                              className={`text-xs font-black ${
                                isGreen ? 'text-emerald-300' : isRed ? 'text-rose-300' : 'text-emerald-400'
                              }`}
                            >
                              {item.pickLabel}
                            </span>
                          </div>

                          <div className="flex items-center space-x-2">
                            <span className="text-[10px] text-slate-400 font-semibold">
                              %{item.confidence} Güven
                            </span>
                            <span
                              className={`text-xs font-black font-mono px-2 py-0.5 rounded-md ${
                                isGreen
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : isRed
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  : 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                              }`}
                            >
                              {item.odd.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {/* AI Reasoning Note */}
                        <div className="text-[10px] text-slate-400 leading-tight italic">
                          "{item.reasoning}"
                        </div>
                      </div>
                    );
                  })}

                  {/* VIP Locked Paywall Card for Free Users */}
                  {isLocked && (
                    <div className="p-4 rounded-2xl bg-gradient-to-b from-amber-500/10 via-slate-950 to-slate-950 border border-amber-400/30 text-center space-y-2 mt-2 shadow-lg">
                      <div className="flex items-center justify-center gap-1.5 text-amber-300 font-black text-xs uppercase tracking-wider">
                        <Lock className="w-4 h-4 text-amber-400" />
                        <span>Kalan {coupon.items.length - 1} Karşılaşma VIP Üyelere Özeldir</span>
                      </div>
                      <p className="text-[11px] text-slate-400 max-w-xs mx-auto leading-relaxed">
                        Yapay zekanın bu kupondaki diğer {coupon.items.length - 1} maçını, yüksek oranlarını ve simülasyon analizlerini görmek için VIP Kulübü'ne katılın.
                      </p>
                      {onOpenVIP && (
                        <button
                          onClick={onOpenVIP}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs transition-all shadow-md shadow-amber-500/20 active:scale-95 cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Unlock className="w-3.5 h-3.5 text-slate-950" />
                          <span>Hemen Aç &amp; VIP Ol (7 Gün Hediye)</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Actions: Transfer to Betslip & Copy Coupon */}
              <div className="pt-4 mt-4 border-t border-slate-800/80 relative z-10 space-y-2.5">
                {isLocked ? (
                  onOpenVIP && (
                    <button
                      onClick={onOpenVIP}
                      className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer shadow-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 active:scale-95"
                    >
                      <Crown className="w-4 h-4 text-slate-950 fill-current" />
                      <span>👑 VIP KULÜBÜNE KATIL &amp; BU KUPONU AÇ</span>
                    </button>
                  )
                ) : (
                  onAddCouponToBetslip && (
                    <button
                      onClick={() => onAddCouponToBetslip(coupon)}
                      className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer shadow-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:from-emerald-400 hover:to-teal-300 text-slate-950 active:scale-95 border-2 border-emerald-300/80 ring-2 ring-emerald-500/30"
                    >
                      <Zap className="w-4 h-4 fill-slate-950 text-slate-950 stroke-[2.5]" />
                      <span>⚡ BU KUPONU KUPONUMA AKTAR ({coupon.items.length} MAÇ)</span>
                    </button>
                  )
                )}

                <button
                  onClick={() => handleCopyCoupon(coupon)}
                  className={`w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md ${
                    isCopied
                      ? 'bg-emerald-500 text-slate-950 font-black'
                      : isCouponWon
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold shadow-emerald-500/25'
                      : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 hover:border-slate-600'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="w-4 h-4 text-slate-950" />
                      <span>Kupon Panoya Kopyalandı!</span>
                    </>
                  ) : isCouponWon ? (
                    <>
                      <Star className="w-4 h-4 fill-slate-950 text-slate-950" />
                      <span>Tutan Kuponu Paylaş / Kopyala</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-400" />
                      <span>Kuponu Kopyala (WhatsApp / Metin)</span>
                    </>
                  )}
                </button>

                {onShareCoupon && (
                  <button
                    onClick={() => onShareCoupon(coupon)}
                    className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md bg-slate-800 hover:bg-slate-750 text-amber-300 border border-amber-400/30"
                  >
                    <Share2 className="w-4 h-4 text-amber-400" />
                    <span>📸 Kupon Kartını Paylaş / İndir</span>
                  </button>
                )}
              </div>

            </div>
          );
        })}
      </div>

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
