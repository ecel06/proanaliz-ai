import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Trophy,
  TrendingUp,
  LogIn,
  ArrowRight,
  ArrowUpRight,
  Layers,
  ShieldCheck,
  X,
  Compass,
  ChevronRight,
} from 'lucide-react';
import { analyzeStockQuant } from '../utils/stockAnalysisEngine';
import { analyzeRaceHorses, getProgramHighlights } from '../utils/horseRacingEngine';
import { OverallPerformanceReport } from '../utils/aiPerformanceHelper';

interface WelcomeSplashProps {
  isOpen: boolean;
  onClose: () => void;
  userName?: string | null;
  isLoggedIn: boolean;
  onOpenAuth: () => void;
  defaultMenuOpen?: boolean;
  footballHighlight?: {
    title: string;
    subtitle: string;
    badge?: string;
    league?: string;
    isLive?: boolean;
  } | null;
  aiPerformanceReport?: OverallPerformanceReport;
  onOpenAIPerformance?: () => void;
  onJumpToSection?: (section: 'home' | 'football' | 'horseRacing' | 'stocks') => void;
}

interface FeatureCategory {
  id: 'football' | 'horses' | 'stocks';
  title: string;
  shortTitle: string;
  badge: string;
  accentClass: string;
  glowClass: string;
  icon: React.ReactNode;
  items: string[];
}

const FEATURE_CATEGORIES: FeatureCategory[] = [
  {
    id: 'football',
    title: 'Futbol & İddaa AI',
    shortTitle: 'Futbol AI',
    badge: '14+ Modül',
    accentClass: 'text-emerald-300 border-emerald-400/25 bg-emerald-500/10',
    glowClass: 'hover:border-emerald-400/40',
    icon: <Trophy className="w-4 h-4 text-emerald-400" />,
    items: [
      'Canlı maç bülteni, Nesine oran tablosu, lig ağacı seçici ve biten maçlar skorbordu',
      'İddaa oran kalibrasyonlu yapay zeka MS, ÇŞ 1X/X2, 1.5/2.5 Üst, İY/MS ve KG analizi',
      'Maç detay radarı (TeamRadarChart), form rozetleri, olası kesin skorlar ve Günün Maçı',
      'Yönetici Şeref, Sürpriz, Çelik Kasa, Günün & Dünün Arşivi kuponları ve AI 3’lü Kombo',
      'Canlı kupon sepeti (Betslip), Sistem 2-3 / 3-4 hesaplayıcı, kupon paylaşımı ve Kasa takibi',
      'Özel Maç Analizörü, Lig Puan Durumları, Canlı TV yayını ve AI Kupon/Sohbet Robotu',
      'Anlık canlı gol bildirimleri, favori takibi ve canlı AI isabet/performans karnesi',
    ],
  },
  {
    id: 'horses',
    title: 'At Yarışı & TJK AI',
    shortTitle: 'At Yarışı',
    badge: '10+ Modül',
    accentClass: 'text-amber-300 border-amber-400/25 bg-amber-500/10',
    glowClass: 'hover:border-amber-400/40',
    icon: <Layers className="w-4 h-4 text-amber-400" />,
    items: [
      'Günlük TJK hipodrom programı, pist/mesafe, AGF, handikap puanı (HP), KGS ve Son 20 verileri',
      'AGF piyasa gücü, son 6 yarış formu, eküri desteği ve elit jokey bazlı AI puanlama',
      'Günün Hipodrom Zirvesi (Günün Teki & Günün Bombası) ve İkili & Çifte Ganyan önerileri',
      'Ekonomik, ideal & bütçe bazlı AI 3’lü/4’lü/5’li/6’lı Ganyan ve 7’li Plase Robotu',
      'Gelişmiş kupon hesaplayıcı, kayıtlı kupon geçmişi ve AI At Yarışı sohbet asistanı',
      'Koşudan çıkan atlar, jokey değişiklikleri, canlı Altılı sonuçları ve TJK resmi ikramiyesi',
      'Dahili TJK TV 1 HD, TJK TV 2, YouTube TJK canlı yayını ve koşu tekrarı izleme',
      'Tamamlanan tüm koşularda gerçek zamanlı Top-1 ve İlk 3 isabet Karnesi',
    ],
  },
  {
    id: 'stocks',
    title: 'Borsa (BIST & VİOP) & Altın',
    shortTitle: 'Borsa & Altın',
    badge: '15+ Terminal',
    accentClass: 'text-cyan-300 border-cyan-400/25 bg-cyan-500/10',
    glowClass: 'hover:border-cyan-400/40',
    icon: <TrendingUp className="w-4 h-4 text-cyan-400" />,
    items: [
      'BIST 30/50/100, Temettü 25, Banka, Sınai, Teknoloji, ABD hisseleri ve Kripto tarayıcısı',
      'AI Quant hisse skorları, etkileşimli grafikler, RSI/MACD sinyalleri ve Düşen Kırılım / Flama',
      'Yarının Tavan Adayları radarı, Tavan Serisi takibi, 14G Radar Geçmişi ve Quant Performans Karnesi',
      'VİOP Vadeli İşlem & Kaldıraç Terminali (BIST 30 Endeks, Pay, Döviz, Altın/Emtia & Teminat)',
      'Kapalıçarşı & Spot Altın canlı terminali, Kripto Widget Radarı ve Makro Döviz ekranı',
      '2026 Temettü Takvimi & Gelir Simülatörü, Halka Arz Merkezi (Talep, Yaklaşan & SPK Taslak)',
      'KAP AI Bildirim Radarı, Para Giriş-Çıkış / Kurumsal Takas ve TEFAS Fon Sepetleri',
      'Borsa AI Sohbet Robotu, Fiyat/Tavan Alarmları, Sanal Portföy ve cihazlar arası Takip Listesi',
    ],
  },
];

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({
  isOpen,
  onClose,
  userName,
  isLoggedIn,
  onOpenAuth,
  defaultMenuOpen = false,
  footballHighlight = null,
  aiPerformanceReport,
  onOpenAIPerformance,
  onJumpToSection,
}) => {
  const [fadingOut, setFadingOut] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<FeatureCategory | null>(null);
  const [highlightModules, setHighlightModules] = useState(defaultMenuOpen);

  const [bestHorse, setBestHorse] = useState<{
    title: string;
    place: string;
    jockey?: string;
    badge: string;
    recommendation: string;
  } | null>(null);

  const [bestStock, setBestStock] = useState<{
    symbol: string;
    name: string;
    price: string;
    changePct: string;
    isPositive: boolean;
    recommendation: string;
    badge: string;
  } | null>(null);

  const [realStock7dRate, setRealStock7dRate] = useState<number | null>(null);
  const [horseProgramName, setHorseProgramName] = useState<string | null>(null);
  const [horseStat, setHorseStat] = useState<{
    rate: number;
    hits: number;
    total: number;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFadingOut(false);
      setSelectedCategory(null);
      setHighlightModules(defaultMenuOpen);
    }
  }, [isOpen, defaultMenuOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const computeHorseHitStat = (races: any[] | undefined) => {
      if (!Array.isArray(races)) return null;
      const finished = races.filter((r) => r.isFinished && !r.canceled);
      if (finished.length === 0) return null;
      let hits = 0;
      for (const r of finished) {
        const ranked = Array.from(analyzeRaceHorses(r).values()).sort((a, b) => b.score - a.score);
        const winner = r.horses?.find((h: any) => h.order === 1);
        if (winner && ranked.slice(0, 3).some((x) => x.horseNumber === winner.number)) {
          hits++;
        }
      }
      return {
        rate: Number(((hits / finished.length) * 100).toFixed(1)),
        hits,
        total: finished.length,
      };
    };

    fetch('/api/horse-racing/bulletin')
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (!active || !data) return;
        const activeDetail = data.activeProgramDetail || null;
        const progPlace = activeDetail?.program?.place || data.programs?.[0]?.place || null;
        if (progPlace) setHorseProgramName(progPlace);

        const directStat = computeHorseHitStat(activeDetail?.races);
        if (directStat) {
          setHorseStat(directStat);
        } else if (Array.isArray(data.programs)) {
          const activeId = activeDetail?.program?.id;
          // Prioritize completed TR programs first, then any completed program, then latest ones
          const orderedCandidates = [...data.programs]
            .filter((p: any) => p.id !== activeId)
            .sort((a: any, b: any) => {
              const aScore = (a.isCompleted ? 2 : 0) + (!a.isForeign ? 1 : 0);
              const bScore = (b.isCompleted ? 2 : 0) + (!b.isForeign ? 1 : 0);
              return bScore - aScore;
            })
            .slice(0, 6);

          let foundStat = null;
          for (const p of orderedCandidates) {
            if (!active) break;
            try {
              const pRes = await fetch(`/api/horse-racing/program/${p.id}`).then((x) =>
                x.ok ? x.json() : null
              );
              const pDetail = pRes?.detail || pRes?.programDetail;
              const stat = computeHorseHitStat(pDetail?.races);
              if (stat && active) {
                foundStat = stat;
                setHorseStat(stat);
                break;
              }
            } catch {
              // continue checking next program
            }
          }

          if (!foundStat && active) {
            try {
              const trackRes = await fetch('/api/ai/tracking-history?days=7').then((x) =>
                x.ok ? x.json() : null
              );
              const hrCum = trackRes?.cumulative?.horseRacing;
              if (active && hrCum?.settled > 0 && typeof hrCum.top3Rate === 'number') {
                setHorseStat({
                  rate: hrCum.top3Rate,
                  hits: hrCum.top3Hits,
                  total: hrCum.settled,
                });
              }
            } catch {
              // ignore tracking fallback error
            }
          }
        }

        try {
          const highlights = getProgramHighlights(activeDetail);
          const pick = highlights?.bestBanko;
          if (pick?.topHorse) {
            setBestHorse({
              title: `#${pick.topHorse.number} ${pick.topHorse.name}`,
              place: `${progPlace || 'TJK'} • ${pick.race?.number || 1}. Koşu`,
              jockey: pick.topHorse.jockey?.name || undefined,
              badge: `%${pick.top?.score || 88} AI Skor`,
              recommendation: `Öne Çıkan Banko (Fark +${pick.gap || 0})`,
            });
            return;
          }
        } catch {
          // fallback below
        }

        const firstRace = activeDetail?.races?.[0];
        const firstHorse = firstRace?.horses?.[0];
        if (firstHorse) {
          setBestHorse({
            title: `#${firstHorse.number || 1} ${firstHorse.name}`,
            place: `${progPlace || 'TJK'} • ${firstRace.number || 1}. Koşu`,
            jockey: firstHorse.jockey?.name || undefined,
            badge: 'AI Analiz',
            recommendation: firstHorse.agf?.[0]?.percentage
              ? `AGF %${Number(firstHorse.agf[0].percentage).toFixed(1)}`
              : 'Program Takibi',
          });
        }
      })
      .catch(() => {});

    fetch('/api/stocks/radar-history?days=7')
      .then((r) => (r.ok ? r.json() : null))
      .then((hist) => {
        if (!active || !hist?.success) return;
        const hitRate = hist?.summary7d?.all?.plus2HitRate;
        if (
          typeof hitRate === 'number' &&
          Number.isFinite(hitRate) &&
          (hist?.summary7d?.all?.totalSignals || 0) > 0
        ) {
          setRealStock7dRate(Number(hitRate.toFixed(1)));
        }
      })
      .catch(() => {});

    fetch('/api/stocks/screener?market=bist')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.stocks?.length) return;
        const analyzed = data.stocks.map((s: any) => ({
          stock: s,
          analysis: analyzeStockQuant(s),
        }));
        analyzed.sort((a: any, b: any) => {
          const sa = Number(a.analysis?.overallScore || 0);
          const sb = Number(b.analysis?.overallScore || 0);
          if (sb !== sa) return sb - sa;
          return (b.stock.changePct || 0) - (a.stock.changePct || 0);
        });
        const top = analyzed[0];
        if (top) {
          const rsiVal = Number.isFinite(top.analysis?.rsi) ? Math.round(top.analysis.rsi) : null;
          const scoreVal = Number.isFinite(top.analysis?.overallScore)
            ? Math.round(top.analysis.overallScore)
            : 84;
          const reason =
            top.analysis?.bullishReasons?.[0] ||
            (rsiVal !== null ? `RSI ${rsiVal} • Quant Sinyali` : 'Quant Alım Sinyali');
          const chg = Number(top.stock.changePct || 0);
          setBestStock({
            symbol: top.stock.symbol,
            name: top.stock.name || 'Borsa İstanbul',
            price: `${Number(top.stock.close || top.stock.price || 0).toLocaleString('tr-TR', {
              maximumFractionDigits: 2,
            })} ₺`,
            changePct: `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`,
            isPositive: chg >= 0,
            recommendation: `${reason} (%${scoreVal})`,
            badge: top.analysis?.signal || 'GÜÇLÜ AL',
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOpen]);

  const dismiss = (afterFade?: () => void) => {
    if (fadingOut) return;
    setFadingOut(true);
    window.setTimeout(() => {
      onClose();
      setFadingOut(false);
      if (afterFade) afterFade();
    }, 260);
  };

  if (!isOpen) return null;

  const footballRate =
    aiPerformanceReport?.overallAccuracyRate && aiPerformanceReport.overallAccuracyRate > 0
      ? Number(aiPerformanceReport.overallAccuracyRate.toFixed(1))
      : null;
  const totalVerified =
    aiPerformanceReport?.totalAnalyzed && aiPerformanceReport.totalAnalyzed > 0
      ? aiPerformanceReport.totalAnalyzed
      : 0;
  const totalWon =
    footballRate !== null && totalVerified > 0
      ? Math.round((totalVerified * footballRate) / 100)
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ProAnaliz AI Hoş Geldiniz"
      className={`fixed inset-0 h-[100dvh] w-screen z-[90000] bg-[#060913] text-slate-100 overflow-hidden overscroll-none select-none transition-opacity duration-300 ease-out flex flex-col justify-between ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Clean Subtle Architectural Grid & Ambient Glows */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />
      <div
        className="fixed -top-40 -left-32 w-[34rem] h-[34rem] rounded-full bg-emerald-500/15 blur-[130px] pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="fixed -bottom-44 -right-32 w-[36rem] h-[36rem] rounded-full bg-cyan-500/15 blur-[140px] pointer-events-none"
        aria-hidden="true"
      />

      {/* Minimal Top Navigation Bar */}
      <header className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 sm:pt-5 flex items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-[10px] sm:text-[11px] text-slate-300 font-medium min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="truncate">Canlı Quant Terminali</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setHighlightModules((p) => !p)}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
              highlightModules
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-300'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Modüller</span>
          </button>

          {onOpenAIPerformance && (
            <button
              type="button"
              onClick={onOpenAIPerformance}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px] font-semibold text-cyan-300 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>AI Karnesi</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => dismiss()}
            aria-label="Karşılama ekranını kapat"
            className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Stage (Fixed Full-Page Viewport Fit) */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-7xl mx-auto px-4 sm:px-8 py-2 sm:py-4 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-10 items-center">
          {/* Left Column: Bold Top-Anchored Brand & Greeting */}
          <div className="lg:col-span-6 flex flex-col items-center text-center lg:items-start lg:text-left space-y-3 sm:space-y-4">
            {/* Glowing Glass HUD Brand Frame (Replaces bottom-only divider) */}
            <div className="relative w-full max-w-lg rounded-2xl p-[1.5px] overflow-hidden bg-emerald-400/20 shadow-[0_0_32px_rgba(16,185,129,0.2)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] aspect-square"
              >
                <div
                  className="w-full h-full animate-emblem-orbit"
                  style={{
                    background:
                      'conic-gradient(from 0deg, transparent 0deg, rgba(52,211,153,0.85) 35deg, rgba(34,211,238,0.95) 65deg, transparent 115deg, transparent 180deg, rgba(52,211,153,0.75) 215deg, rgba(34,211,238,0.85) 245deg, transparent 295deg)',
                  }}
                />
              </div>

              <div className="relative rounded-[14.5px] bg-[#060b16]/90 backdrop-blur-md px-3.5 py-2.5 sm:px-5 sm:py-3.5">
                <div className="flex items-center justify-center lg:justify-start gap-3 sm:gap-4 w-full">
                  <div className="relative shrink-0">
                    <div className="absolute -inset-1.5 rounded-2xl bg-gradient-to-r from-emerald-400/45 via-teal-300/25 to-cyan-400/45 blur-md animate-brand-aura pointer-events-none" />
                    <div className="relative w-11 h-11 sm:w-14 sm:h-14 p-[2px] rounded-2xl overflow-hidden shadow-[0_0_24px_rgba(16,185,129,0.4)]">
                      <div
                        aria-hidden="true"
                        className="absolute -inset-6 animate-emblem-orbit pointer-events-none"
                        style={{
                          background:
                            'conic-gradient(from 0deg, rgba(16,185,129,0.18) 0deg, #34d399 70deg, #22d3ee 135deg, rgba(16,185,129,0.15) 210deg, #10b981 300deg, rgba(16,185,129,0.18) 360deg)',
                        }}
                      />
                      <div className="relative w-full h-full rounded-[14px] bg-slate-950/95 backdrop-blur-md flex items-center justify-center">
                        <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400 animate-ai-neon" />
                      </div>
                    </div>
                  </div>
                  <div className="relative min-w-0 text-left">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-3 -inset-y-1 rounded-full bg-gradient-to-r from-emerald-500/20 via-cyan-400/20 to-emerald-500/20 blur-xl animate-brand-aura"
                    />
                    <div className="relative inline-block">
                      {/* Cast ambient floor shadow underneath elevated 3D text */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2 -bottom-1.5 h-2.5 rounded-full bg-black/75 blur-md"
                      />
                      {/* Back 3D Extruded Depth Layer */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none select-none absolute inset-0 translate-y-[1px] text-[clamp(1.68rem,6.6vw,2.5rem)] sm:text-[3.05rem] xl:text-[3.65rem] font-black uppercase tracking-[0.04em] leading-none flex items-baseline gap-1.5 sm:gap-2"
                      >
                        <span className="brand-3d-extrude">PROANALİZ</span>
                        <span className="brand-3d-extrude-ai">AI</span>
                      </span>
                      {/* Elevated Foreground Aurora Layer */}
                      <h1 className="relative z-10 -translate-y-[1.5px] text-[clamp(1.68rem,6.6vw,2.5rem)] sm:text-[3.05rem] xl:text-[3.65rem] font-black uppercase tracking-[0.04em] leading-none flex items-baseline gap-1.5 sm:gap-2">
                        <span className="bg-gradient-to-b from-white via-emerald-200 to-emerald-400 bg-clip-text text-transparent animate-brand-aurora drop-shadow-[0_0_16px_rgba(52,211,153,0.4)]">
                          PROANALİZ
                        </span>
                        <span className="bg-gradient-to-b from-white via-cyan-200 to-emerald-300 bg-clip-text text-transparent animate-ai-neon">
                          AI
                        </span>
                      </h1>
                    </div>
                    <span className="relative z-0 block mt-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.16em] text-slate-400/85 truncate">
                      Yapay Zeka &amp; Quant Platformu
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2 w-full max-w-lg">
              <div className="pt-0.5 flex flex-col sm:flex-row items-center justify-center lg:justify-between gap-1.5 sm:gap-2 w-full">
                <h2 className="text-[1.7rem] sm:text-[2.15rem] xl:text-[2.45rem] font-black tracking-tight text-emerald-300 leading-tight">
                  Hoş Geldiniz
                </h2>
                {isLoggedIn && userName && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-slate-200">
                    <span className="text-slate-400 font-medium">Keyifli analizler,</span>
                    <span className="text-emerald-300">{userName}</span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-300/90 leading-snug max-w-md mx-auto lg:mx-0">
                Canlı futbol bülteni, TJK hipodrom yarışları ve BIST hisse piyasaları tek şeffaf
                ekranda.
              </p>
            </div>

            {/* Fixed-Height 3-Column Live Telemetry Strip (zero vertical jump) */}
            <div className="w-full max-w-lg grid grid-cols-3 gap-2 py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-md">
              <div className="flex flex-col items-center lg:items-start min-w-0">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                  Futbol AI
                </span>
                <div className="flex items-baseline gap-1 min-h-[22px] sm:min-h-[24px]">
                  <span className="text-sm sm:text-base font-black font-mono text-emerald-400">
                    {footballRate !== null ? `%${footballRate}` : 'Aktif'}
                  </span>
                  {totalVerified > 0 && (
                    <span className="hidden sm:inline text-[10px] text-slate-500 font-medium truncate">
                      ({totalWon}/{totalVerified})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center lg:items-start min-w-0 border-l border-white/10 pl-2.5 sm:pl-3">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                  TJK AI (İlk 3)
                </span>
                <div className="flex items-baseline gap-1 min-h-[22px] sm:min-h-[24px]">
                  <span className="text-sm sm:text-base font-black font-mono text-amber-300">
                    {horseStat ? `%${horseStat.rate}` : horseProgramName ? 'Aktif' : '—'}
                  </span>
                  {horseStat && (
                    <span className="hidden sm:inline text-[10px] text-slate-500 font-medium truncate">
                      ({horseStat.hits}/{horseStat.total})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center lg:items-start min-w-0 border-l border-white/10 pl-2.5 sm:pl-3">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                  BIST 7G Zirve
                </span>
                <div className="flex items-baseline gap-1 min-h-[22px] sm:min-h-[24px]">
                  <span className="text-sm sm:text-base font-black font-mono text-cyan-300">
                    {realStock7dRate !== null ? `%${realStock7dRate}` : 'Aktif'}
                  </span>
                </div>
              </div>
            </div>

            {/* Proportional CTA Group */}
            <div className="w-full max-w-lg flex flex-row items-center gap-2.5 pt-0.5">
              {!isLoggedIn ? (
                <>
                  <button
                    type="button"
                    onClick={() => dismiss(onOpenAuth)}
                    className="flex-1 sm:flex-initial px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-black text-xs sm:text-sm shadow-[0_0_24px_rgba(16,185,129,0.3)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 stroke-[2.5]" />
                    <span>Giriş Yap &amp; Başla</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dismiss(() => onJumpToSection?.('home'))}
                    className="px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-200 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <span>Göz At</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => dismiss(() => onJumpToSection?.('home'))}
                  className="w-full px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-black text-xs sm:text-sm shadow-[0_0_24px_rgba(16,185,129,0.28)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Analize Başla</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Compact Live Bento Showcase + Interactive Module Pills */}
          <div className="lg:col-span-6 flex flex-col gap-2 sm:gap-2.5">
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              {/* Featured Wide Tile: Football AI */}
              <button
                type="button"
                onClick={() => dismiss(() => onJumpToSection?.('football'))}
                className="col-span-2 group text-left p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-slate-900/90 via-slate-900/75 to-emerald-950/35 hover:to-emerald-950/55 border border-white/[0.09] hover:border-emerald-400/40 transition-colors shadow-lg cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0 space-y-0.5 sm:space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        <Trophy className="w-3 h-3" />
                        <span>Futbol &amp; İddaa AI</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                        {footballHighlight?.badge ||
                          (footballHighlight?.isLive ? 'CANLI' : 'Öne Çıkan')}
                      </span>
                    </div>
                    <h2 className="text-xs sm:text-base font-black text-white group-hover:text-emerald-200 transition-colors truncate">
                      {footballHighlight ? footballHighlight.title : 'Günün Canlı Bülteni'}
                    </h2>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-300 truncate">
                      <span className="text-slate-400 truncate">
                        {footballHighlight?.league || 'Resmi Program'}
                      </span>
                      <span className="text-slate-600 shrink-0">•</span>
                      <span className="truncate">
                        AI:{' '}
                        <strong className="text-emerald-300">
                          {footballHighlight ? footballHighlight.subtitle : 'MS 1 & 1.5 Üst'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 group-hover:bg-emerald-500/20 border border-emerald-400/25 text-[11px] font-bold text-emerald-300 transition-colors">
                    <span>İncele</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
              </button>

              {/* Tile 2: TJK Horse Racing */}
              <button
                type="button"
                onClick={() => dismiss(() => onJumpToSection?.('horseRacing'))}
                className="group text-left p-2.5 sm:p-3 rounded-2xl bg-slate-900/75 hover:bg-slate-900/95 border border-white/[0.08] hover:border-amber-400/40 transition-colors shadow cursor-pointer flex flex-col justify-between gap-1.5 sm:gap-2 min-w-0"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
                      <Layers className="w-3 h-3 shrink-0" />
                      <span className="truncate">TJK AI</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/25 truncate">
                      {bestHorse ? bestHorse.badge : 'Analiz'}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-black text-white group-hover:text-amber-200 transition-colors truncate">
                    {bestHorse ? bestHorse.title : 'Günün Hipodrom Bülteni'}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                    {bestHorse?.jockey ? `${bestHorse.jockey} • ` : ''}
                    <span className="text-amber-300 font-semibold">
                      {bestHorse ? bestHorse.recommendation : 'AGF & Altılı Robotu'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06] text-[10px]">
                  <span className="text-slate-400 truncate">
                    {bestHorse ? bestHorse.place : horseProgramName || 'TJK Bugün'}
                  </span>
                  <span className="text-amber-300 font-bold inline-flex items-center gap-0.5 shrink-0">
                    <span className="sm:hidden">Bültene</span>
                    <span className="hidden sm:inline">Bültene Git</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
              </button>

              {/* Tile 3: BIST Stocks & Quant */}
              <button
                type="button"
                onClick={() => dismiss(() => onJumpToSection?.('stocks'))}
                className="group text-left p-2.5 sm:p-3 rounded-2xl bg-slate-900/75 hover:bg-slate-900/95 border border-white/[0.08] hover:border-cyan-400/40 transition-colors shadow cursor-pointer flex flex-col justify-between gap-1.5 sm:gap-2 min-w-0"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300 truncate">
                      <TrendingUp className="w-3 h-3 shrink-0" />
                      <span className="truncate">BIST &amp; Altın</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/25 truncate">
                      {bestStock ? bestStock.badge : 'QUANT'}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-1 min-w-0">
                    <span className="text-xs sm:text-sm font-black text-white group-hover:text-cyan-200 transition-colors truncate">
                      {bestStock ? bestStock.symbol : 'BIST Tarama'}
                    </span>
                    <span
                      className={`text-[10px] sm:text-[11px] font-mono font-bold shrink-0 ${
                        bestStock?.changePct
                          ? bestStock.isPositive
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {bestStock?.changePct ? bestStock.changePct : '—'}
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                    <span className="text-cyan-300 font-semibold">
                      {bestStock
                        ? `${bestStock.price} • ${bestStock.recommendation}`
                        : 'Tavan Radarı & Quant'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06] text-[10px]">
                  <span className="text-slate-400 truncate">
                    <span className="sm:hidden">Borsa</span>
                    <span className="hidden sm:inline">{bestStock ? bestStock.name : 'Borsa İstanbul'}</span>
                  </span>
                  <span className="text-cyan-300 font-bold inline-flex items-center gap-0.5 shrink-0">
                    <span className="sm:hidden">Terminale</span>
                    <span className="hidden sm:inline">Terminale Git</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            </div>

            {/* Clean Interactive Module Explorer Pills */}
            <div
              className={`grid grid-cols-3 gap-2 transition-colors ${
                highlightModules ? 'ring-1 ring-emerald-400/35 rounded-xl p-1 bg-white/[0.02]' : ''
              }`}
            >
              {FEATURE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`flex flex-col sm:flex-row items-center justify-center sm:justify-between px-2 sm:px-2.5 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] ${cat.glowClass} transition-colors text-center sm:text-left cursor-pointer group`}
                >
                  <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 min-w-0 w-full sm:w-auto">
                    <span className="shrink-0">{cat.icon}</span>
                    <div className="min-w-0 w-full sm:w-auto">
                      <div className="text-[10px] sm:text-[11px] font-bold text-slate-100 truncate">
                        {cat.shortTitle}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">{cat.badge}</div>
                    </div>
                  </div>
                  <ChevronRight className="hidden sm:block w-3 h-3 text-slate-500 group-hover:text-white shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Anchored Minimal Bottom Status Bar for Full-Page Balance */}
      <footer className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-8 pb-2.5 sm:pb-4 flex items-center justify-center sm:justify-between text-[10px] text-slate-500 shrink-0">
        <span>PROANALİZ AI • Gerçek Zamanlı Analiz Platformu</span>
        <span className="hidden sm:inline">Sabit Tam Ekran Görünüm</span>
      </footer>

      {/* Feature Category Detail Modal */}
      {selectedCategory && (
        <div
          className="fixed inset-0 z-[95000] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
          onClick={() => setSelectedCategory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-slate-950 border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.95)] overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.03]">
              <div className="flex items-center gap-3 min-w-0">
                <span className={`p-2 rounded-xl border ${selectedCategory.accentClass}`}>
                  {selectedCategory.icon}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-white truncate">
                    {selectedCategory.title}
                  </h3>
                  <span
                    className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${selectedCategory.accentClass}`}
                  >
                    {selectedCategory.badge}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                aria-label="Detay penceresini kapat"
                className="p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto text-left">
              {selectedCategory.items.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed"
                >
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="px-5 py-3.5 border-t border-white/10 bg-white/[0.02] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const target =
                    selectedCategory.id === 'horses' ? 'horseRacing' : selectedCategory.id;
                  setSelectedCategory(null);
                  dismiss(() => onJumpToSection?.(target));
                }}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-emerald-300 font-bold text-xs transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>Bölüme Git</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-colors cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
