// src/components/AIPerformanceModal.tsx
// Comprehensive Multi-Branch AI Accuracy & Performance Scorecard Modal (Futbol, At Yarışı, Borsa).
// Strictly computes metrics from live completed Football matches, live finished TJK races, and live BIST radar history.

import React, { useEffect, useMemo, useState } from 'react';
import { OverallPerformanceReport } from '../utils/aiPerformanceHelper';
import { analyzeRaceHorses } from '../utils/horseRacingEngine';
import { fetchBistRadarHistory } from '../services/stockService';
import { RadarHistoryPick, RadarHistoryResponse } from '../types/stocks';
import { ProgramDetail } from '../types/horseRacing';
import {
  Trophy,
  X,
  ShieldCheck,
  TrendingUp,
  CheckCircle2,
  XCircle,
  BarChart3,
  Layers,
  Star,
  RefreshCw,
} from 'lucide-react';

export type PerformanceTab = 'overall' | 'football' | 'horse' | 'stocks';

interface AIPerformanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: OverallPerformanceReport;
  initialTab?: PerformanceTab;
  horseRate?: number;
  stockRate?: number;
  horseCount?: number;
  stockCount?: number;
}

interface HorseRaceAuditItem {
  raceNumber: number;
  place: string;
  raceDesc: string;
  winnerName: string;
  winnerGanyan?: number;
  aiPickName: string;
  aiScore: number;
  isTop1Win: boolean;
  isTop3Hit: boolean;
  isTabela: boolean;
}

interface HorseBulletinAudit {
  place: string;
  totalRaces: number;
  programCount: number;
  finishedCount: number;
  top1Wins: number;
  top3Hits: number;
  tabelaHits: number;
  top1Rate: number;
  top3Rate: number;
  tabelaRate: number;
  races: HorseRaceAuditItem[];
}

interface AutoTrackDayRow {
  dateKey: string;
  football: { total: number; won: number; preMatchLocked: number; pending: number; rate: number | null };
  horseRacing: { total: number; top1Wins: number; top3Hits: number; preRaceLocked: number; pending: number; top1Rate: number | null; top3Rate: number | null };
  bist: { totalSignals7d: number; plus2HitRate7d: number; positiveCloseRate7d: number; avgNextHighPct7d: number } | null;
}

interface AutoTrackingHistoryResponse {
  success: boolean;
  schedulerActive: boolean;
  intervalMinutes: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  cumulative: {
    football: { settled: number; won: number; rate: number | null; preMatchLocked: number; totalTracked: number };
    horseRacing: { settled: number; top1Wins: number; top3Hits: number; top1Rate: number | null; top3Rate: number | null; preRaceLocked: number; totalTracked: number };
  };
  days: AutoTrackDayRow[];
}

export const AIPerformanceModal: React.FC<AIPerformanceModalProps> = ({
  isOpen,
  onClose,
  report,
  initialTab = 'overall',
  horseRate,
  stockRate,
  horseCount,
  stockCount,
}) => {
  const [activeTab, setActiveTab] = useState<PerformanceTab>(initialTab);
  const [loadingLive, setLoadingLive] = useState(false);
  const [horseAudit, setHorseAudit] = useState<HorseBulletinAudit | null>(null);
  const [radarHist, setRadarHist] = useState<RadarHistoryResponse | null>(null);
  const [trackingHist, setTrackingHist] = useState<AutoTrackingHistoryResponse | null>(null);
  const [runningManualTrack, setRunningManualTrack] = useState(false);

  const handleRunManualTracking = async () => {
    if (runningManualTrack) return;
    setRunningManualTrack(true);
    try {
      const res = await fetch('/api/ai/tracking-run', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data?.success) setTrackingHist(data);
      }
    } catch {
      // ignore network glitches
    } finally {
      setRunningManualTrack(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingLive(true);

    Promise.all([
      fetch('/api/horse-racing/bulletin')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetchBistRadarHistory(14, false).catch(() => null),
      fetch('/api/ai/tracking-history?days=14')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([hrData, stockData, autoTrackData]) => {
      if (!active) return;
      if (autoTrackData?.success) {
        setTrackingHist(autoTrackData);
      }

      if (hrData) {
        const detail: ProgramDetail | null = hrData.activeProgramDetail || null;
        const programsCount = Array.isArray(hrData.programs) ? hrData.programs.length : 0;
        if (detail && Array.isArray(detail.races)) {
          const finishedRaces = detail.races.filter((r) => r.isFinished && !r.canceled);
          let top1Wins = 0;
          let top3Hits = 0;
          let tabelaHits = 0;

          const raceAudits: HorseRaceAuditItem[] = finishedRaces.map((race) => {
            const analysisMap = analyzeRaceHorses(race);
            const ranked = Array.from(analysisMap.values()).sort((a, b) => b.score - a.score);
            const top1 = ranked[0];
            const top3Numbers = ranked.slice(0, 3).map((x) => x.horseNumber);

            const winner = race.horses.find((h) => h.order === 1);
            const tabelaHorses = race.horses.filter((h) => h.order >= 1 && h.order <= 3);

            const isTop1Win = Boolean(winner && top1 && winner.number === top1.horseNumber);
            const isTop3Hit = Boolean(winner && top3Numbers.includes(winner.number));
            const isTabela = Boolean(top1 && tabelaHorses.some((h) => h.number === top1.horseNumber));

            if (isTop1Win) top1Wins++;
            if (isTop3Hit) top3Hits++;
            if (isTabela) tabelaHits++;

            const aiHorse = race.horses.find((h) => h.number === top1?.horseNumber);

            return {
              raceNumber: race.number,
              place: detail.program?.place || 'Hipodrom',
              raceDesc: `${race.distance || '—'}m ${race.raceCourseType || ''}`.trim(),
              winnerName: winner ? `#${winner.number} ${winner.name}` : 'Sonuç bekleniyor',
              winnerGanyan: winner?.ganyan,
              aiPickName: aiHorse ? `#${aiHorse.number} ${aiHorse.name}` : `#${top1?.horseNumber || '—'}`,
              aiScore: Math.round(top1?.score || 0),
              isTop1Win,
              isTop3Hit,
              isTabela,
            };
          });

          const fc = finishedRaces.length;
          setHorseAudit({
            place: detail.program?.place || 'TJK',
            totalRaces: detail.races.length,
            programCount: programsCount,
            finishedCount: fc,
            top1Wins,
            top3Hits,
            tabelaHits,
            top1Rate: fc > 0 ? Number(((top1Wins / fc) * 100).toFixed(1)) : 0,
            top3Rate: fc > 0 ? Number(((top3Hits / fc) * 100).toFixed(1)) : 0,
            tabelaRate: fc > 0 ? Number(((tabelaHits / fc) * 100).toFixed(1)) : 0,
            races: raceAudits,
          });
        }
      }

      if (stockData && stockData.success) {
        setRadarHist(stockData);
      }

      setLoadingLive(false);
    });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const realStockPicks: RadarHistoryPick[] = useMemo(() => {
    if (!radarHist?.sessions) return [];
    return radarHist.sessions.flatMap((s) => s.picks || []);
  }, [radarHist]);

  if (!isOpen) return null;

  const footballRate =
    report?.totalAnalyzed > 0 && report?.overallAccuracyRate > 0
      ? Number(report.overallAccuracyRate.toFixed(1))
      : null;
  const footballCount = report?.totalAnalyzed || 0;

  const effectiveHorseRate =
    horseAudit && horseAudit.finishedCount > 0
      ? horseAudit.top3Rate
      : typeof horseRate === 'number' && horseRate > 0
      ? horseRate
      : null;
  const effectiveHorseCount =
    horseAudit && horseAudit.finishedCount > 0
      ? horseAudit.finishedCount
      : typeof horseCount === 'number' && horseCount > 0
      ? horseCount
      : 0;

  const summary7dAll = radarHist?.summary7d?.all;
  const summary14dAll = radarHist?.summary14d?.all;

  const effectiveStockRate =
    summary7dAll && summary7dAll.totalSignals > 0
      ? summary7dAll.plus2HitRate
      : typeof stockRate === 'number' && stockRate > 0
      ? stockRate
      : null;
  const effectiveStockCount =
    summary7dAll && summary7dAll.totalSignals > 0
      ? summary7dAll.totalSignals
      : typeof stockCount === 'number' && stockCount > 0
      ? stockCount
      : 0;

  const totalVerifiedCount = footballCount + effectiveHorseCount + effectiveStockCount;
  const totalWonCount = Math.round(
    (footballRate !== null ? footballCount * (footballRate / 100) : 0) +
      (horseAudit && horseAudit.finishedCount > 0
        ? horseAudit.top3Hits
        : effectiveHorseRate !== null
        ? effectiveHorseCount * (effectiveHorseRate / 100)
        : 0) +
      (summary7dAll && summary7dAll.totalSignals > 0
        ? summary7dAll.plus2HitCount
        : effectiveStockRate !== null
        ? effectiveStockCount * (effectiveStockRate / 100)
        : 0)
  );
  const overallRate =
    totalVerifiedCount > 0 ? Number(((totalWonCount / totalVerifiedCount) * 100).toFixed(1)) : null;

  const topStockWin = realStockPicks
    .filter((p) => p.nextHighPct >= 2.0)
    .sort((a, b) => b.nextHighPct - a.nextHighPct)[0];

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-black text-white">Yapay Zeka Başarı Karnesi</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                  Canlı Gerçek Veri
                </span>
                {loadingLive && <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />}
              </div>
              <p className="text-xs text-slate-400">
                Resmi sonuçlarla doğrulanmış Futbol, TJK At Yarışı ve Borsa İstanbul gerçek performans dökümü
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Karneden çık"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs: Genel, Futbol, At Yarışı, Borsa */}
        <div className="flex items-center gap-1.5 px-4 sm:px-6 pt-3 pb-2 border-b border-slate-800 bg-slate-950/40 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('overall')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'overall'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>🌟 Genel Karne</span>
          </button>

          <button
            onClick={() => setActiveTab('football')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'football'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span>⚽ Futbol Karnesi</span>
          </button>

          <button
            onClick={() => setActiveTab('horse')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'horse'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span>🏇 TJK At Yarışı</span>
          </button>

          <button
            onClick={() => setActiveTab('stocks')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'stocks'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span>📈 Borsa &amp; Quant</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* ======================================================== */}
          {/* TAB 1: 🌟 GENEL KARNE (OVERALL MULTI-BRANCH SHOWCASE)     */}
          {/* ======================================================== */}
          {activeTab === 'overall' && (
            <div className="space-y-6 animate-fadeIn">
              {/* Overall Top KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-gradient-to-b from-emerald-950/40 to-slate-950/70 border border-emerald-500/30 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Genel Doğrulama</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-1">
                    {overallRate !== null ? `%${overallRate}` : '—'}
                  </div>
                  <div className="text-[10px] text-slate-400 font-bold mt-0.5">
                    {totalVerifiedCount} Gerçek Örneklem
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">⚽ Futbol İsabeti</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-1">
                    {footballRate !== null ? `%${footballRate}` : '—'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{footballCount} Bitmiş Maç</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">🏇 TJK İlk 3 Ayak</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-amber-400 mt-1">
                    {effectiveHorseRate !== null ? `%${effectiveHorseRate}` : '—'}
                  </div>
                  <div className="text-[10px] text-amber-300/90 font-bold mt-0.5">
                    {horseAudit ? `${horseAudit.place}: ${horseAudit.top3Hits}/${horseAudit.finishedCount} Koşu` : 'Veri Yükleniyor'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">📈 Borsa 7G Zirve</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-cyan-400 mt-1">
                    {effectiveStockRate !== null ? `%${effectiveStockRate}` : '—'}
                  </div>
                  <div className="text-[10px] text-cyan-400/90 font-bold mt-0.5">
                    {summary7dAll ? `+1G ≥ %2 (${summary7dAll.plus2HitCount}/${summary7dAll.totalSignals})` : '14G Tarama'}
                  </div>
                </div>
              </div>

              {/* Progress Bar & Verification Meter */}
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs flex-wrap gap-1">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Resmi Olarak Doğrulanan Toplam Analizler</span>
                  </span>
                  <span className="font-mono font-black text-emerald-400">
                    {totalWonCount} / {totalVerifiedCount} Başarılı ({overallRate !== null ? `%${overallRate}` : '—'})
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-500"
                    style={{ width: `${Math.min(overallRate || 0, 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Tüm istatistikler statik şablon olmadan canlı maç skorları, resmi TJK koşu neticeleri ve BIST günlük OHLCV verileri üzerinden anlık hesaplanır.
                </p>
              </div>

              {/* Live Highlight Hits Across All 3 Branches */}
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center space-x-2">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <span>Canlı Doğrulanan Öne Çıkan Başarılar (Tüm Branşlar)</span>
                </h3>

                <div className="space-y-2">
                  {/* Live Horse Highlights */}
                  {horseAudit?.races
                    .filter((r) => r.isTop1Win || r.isTop3Hit)
                    .slice(0, 2)
                    .map((r) => (
                      <div
                        key={`hr-${r.raceNumber}`}
                        className="p-3 rounded-xl bg-slate-950/70 border border-amber-500/30 flex items-center justify-between text-xs gap-2"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30 shrink-0">
                            🏇 AT YARIŞI
                          </span>
                          <div className="min-w-0 truncate">
                            <div className="font-black text-white truncate">
                              {r.place} {r.raceNumber}. Koşu: {r.winnerName}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              AI #1 Tercihi: {r.aiPickName} ({r.aiScore} Puan)
                            </div>
                          </div>
                        </div>
                        <span className="text-emerald-400 font-black font-mono bg-emerald-500/20 px-2 py-0.5 rounded text-[11px] border border-emerald-500/40 shrink-0">
                          {r.isTop1Win ? '🏆 AI #1 KAZANDI' : '✅ İLK 3 TEŞHİS'}
                        </span>
                      </div>
                    ))}

                  {/* Live Football Verified Wins */}
                  {(report?.recentVerifiedPicks || [])
                    .filter((p) => p.isWon)
                    .slice(0, 2)
                    .map((pick, i) => (
                      <div
                        key={`fb-${i}`}
                        className="p-3 rounded-xl bg-slate-950/70 border border-emerald-500/30 flex items-center justify-between text-xs gap-2"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                            ⚽ FUTBOL
                          </span>
                          <div className="min-w-0 truncate">
                            <div className="font-black text-white truncate">{pick.matchText}</div>
                            <div className="text-[10px] text-slate-400">
                              {pick.league} • MS: {pick.actualScore}
                            </div>
                          </div>
                        </div>
                        <span className="text-emerald-400 font-bold font-mono bg-emerald-500/10 px-2 py-0.5 rounded text-[11px] border border-emerald-500/30 shrink-0">
                          {pick.prediction} TUTTU ✅
                        </span>
                      </div>
                    ))}

                  {/* Live BIST Stock Radar Highlight */}
                  {topStockWin && (
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-cyan-500/30 flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">
                          📈 BORSA
                        </span>
                        <div className="min-w-0 truncate">
                          <div className="font-black text-white truncate">
                            {topStockWin.symbol} ({topStockWin.name}) • {topStockWin.signalDate}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {topStockWin.primaryLabel} ({topStockWin.rvol.toFixed(2)}x RVol)
                          </div>
                        </div>
                      </div>
                      <span className="text-emerald-400 font-bold font-mono bg-emerald-500/10 px-2 py-0.5 rounded text-[11px] border border-emerald-500/30 shrink-0">
                        +1G Zirve +{topStockWin.nextHighPct.toFixed(2)}% {topStockWin.hitCeiling ? '🚀 TAVAN' : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Automated Background Multi-Day Tracking Ledger */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/75 border border-cyan-500/25 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <h3 className="text-xs sm:text-sm font-black text-white">
                        Otomatik Günlük AI Takip Defteri
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                        Her {trackingHist?.intervalMinutes || 5} dk aktif
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Sunucu maç/koşu başlamadan tahminleri otomatik kilitler ve sonuçlandıkça günlük karnelere işler
                      {trackingHist?.lastRunAt
                        ? ` • Son kontrol: ${new Date(trackingHist.lastRunAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`
                        : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleRunManualTracking}
                    disabled={runningManualTrack}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-bold text-cyan-300 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${runningManualTrack ? 'animate-spin' : ''}`} />
                    <span>{runningManualTrack ? 'Taranıyor...' : 'Şimdi Güncelle'}</span>
                  </button>
                </div>

                {trackingHist && (
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                      <div className="text-[10px] text-slate-400 font-semibold">Kilitli Futbol Maçı</div>
                      <div className="font-mono font-black text-emerald-400 text-sm">
                        {trackingHist.cumulative?.football?.totalTracked || 0} maç
                        {trackingHist.cumulative?.football?.rate !== null
                          ? ` • %${trackingHist.cumulative.football.rate}`
                          : ''}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                      <div className="text-[10px] text-slate-400 font-semibold">Kilitli TJK Koşusu</div>
                      <div className="font-mono font-black text-amber-300 text-sm">
                        {trackingHist.cumulative?.horseRacing?.totalTracked || 0} koşu
                        {trackingHist.cumulative?.horseRacing?.top3Rate !== null
                          ? ` • %${trackingHist.cumulative.horseRacing.top3Rate}`
                          : ''}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                      <div className="text-[10px] text-slate-400 font-semibold">Takip Edilen Gün</div>
                      <div className="font-mono font-black text-cyan-300 text-sm">
                        {trackingHist.days?.length || 0} gün
                      </div>
                    </div>
                  </div>
                )}

                {trackingHist && trackingHist.days && trackingHist.days.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="px-3 py-2">Tarih</th>
                          <th className="px-3 py-2">⚽ Futbol AI</th>
                          <th className="px-3 py-2">🏇 TJK AI (İlk 3 / #1)</th>
                          <th className="px-3 py-2">📈 BIST 7G Zirve</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 bg-slate-950/60">
                        {trackingHist.days.map((day) => (
                          <tr key={day.dateKey} className="hover:bg-slate-900/40">
                            <td className="px-3 py-2 font-mono font-bold text-white whitespace-nowrap">
                              {day.dateKey}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {day.football.total > 0 ? (
                                <span className="text-emerald-400 font-bold">
                                  %{day.football.rate}{' '}
                                  <span className="text-slate-400 font-normal">
                                    ({day.football.won}/{day.football.total})
                                  </span>
                                </span>
                              ) : day.football.pending > 0 ? (
                                <span className="text-slate-400">{day.football.pending} maç bekliyor</span>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {day.horseRacing.total > 0 ? (
                                <span className="text-amber-300 font-bold">
                                  %{day.horseRacing.top3Rate}{' '}
                                  <span className="text-slate-400 font-normal">
                                    ({day.horseRacing.top3Hits}/{day.horseRacing.total} • #1: {day.horseRacing.top1Wins})
                                  </span>
                                </span>
                              ) : day.horseRacing.pending > 0 ? (
                                <span className="text-slate-400">{day.horseRacing.pending} koşu bekliyor</span>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {day.bist ? (
                                <span className="text-cyan-300 font-bold">
                                  %{day.bist.plus2HitRate7d}{' '}
                                  <span className="text-slate-400 font-normal">
                                    ({day.bist.totalSignals7d} sinyal)
                                  </span>
                                </span>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 py-2">
                    Otomatik takip döngüsü ilk gün verilerini topluyor... Dilerseniz “Şimdi Güncelle” butonuna basabilirsiniz.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: ⚽ FUTBOL KARNESİ (DEEP DIVE FOOTBALL STATS)      */}
          {/* ======================================================== */}
          {activeTab === 'football' && (
            <div className="space-y-6 animate-fadeIn">
              {/* Top KPI Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Genel Başarı</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-1">
                    %{report.overallAccuracyRate}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Tüm Olasılıklar</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Banko İsabeti</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-amber-400 mt-1">
                    %{report.bankoAccuracyRate}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">+%75 Güvenliler</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">2.5 Gol Üst</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-indigo-400 mt-1">
                    %{report.over25AccuracyRate}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Yüksek Tempo</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">KG Var İsabeti</div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-purple-400 mt-1">
                    %{report.bttsAccuracyRate}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Karşılıklı Skor</div>
                </div>
              </div>

              {/* Detailed Categories */}
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center space-x-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  <span>Bahis Kategorisi Performans Dökümü</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {report.categories.map((cat) => (
                    <div key={cat.id} className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sm text-white">{cat.label}</span>
                        <span className="font-mono font-black text-emerald-400 text-base">%{cat.accuracyRate}</span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                          style={{ width: `${cat.accuracyRate}%` }}
                        />
                      </div>

                      <p className="text-[11px] text-slate-400 leading-snug">{cat.description}</p>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/60 font-mono">
                        <span>Örneklem: {cat.totalPicks} Karşılaşma</span>
                        <span>Ortalama Oran: @{cat.avgOdds.toFixed(2)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* League Accuracy Breakdown */}
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>Lig Bazlı Başarı Sıralaması</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {report.leagueBreakdown.map((lb, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-950/50 border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-200">{lb.league}</div>
                        <div className="text-[10px] text-slate-500">{lb.topTrend}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-black text-emerald-400">%{lb.accuracyRate}</div>
                        <div className="text-[10px] text-slate-500">{lb.totalMatches} Maç</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Verified Hits List */}
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Son Doğrulanan Maç Tahminleri</span>
                </h3>

                <div className="space-y-2">
                  {report.recentVerifiedPicks.map((pick, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        {pick.isWon ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        <div className="min-w-0 truncate">
                          <div className="font-bold text-slate-200 truncate">{pick.matchText}</div>
                          <div className="text-[10px] text-slate-500">{pick.league}</div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2.5 shrink-0 font-mono">
                        <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded text-[11px] border border-emerald-500/30">
                          {pick.prediction}
                        </span>
                        <span className="text-slate-300 font-black">
                          MS: {pick.actualScore}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: 🏇 AT YARIŞI KARNESİ (LIVE TJK BULLETIN AUDIT)   */}
          {/* ======================================================== */}
          {activeTab === 'horse' && (
            <div className="space-y-6 animate-fadeIn">
              {horseAudit ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">AI #1 1.lik İsabeti</div>
                      <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-1">
                        %{horseAudit.top1Rate}
                      </div>
                      <div className="text-[10px] text-amber-300 font-bold mt-0.5">
                        {horseAudit.top1Wins}/{horseAudit.finishedCount} Koşu 🏆
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">AI İlk 3 Ayak İsabeti</div>
                      <div className="text-2xl sm:text-3xl font-black font-mono text-amber-400 mt-1">
                        %{horseAudit.top3Rate}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Kazanan AI İlk 3 İçinde ({horseAudit.top3Hits}/{horseAudit.finishedCount})
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">AI #1 Tabela Oranı</div>
                      <div className="text-2xl sm:text-3xl font-black font-mono text-purple-400 mt-1">
                        %{horseAudit.tabelaRate}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        İlk 3 Derece ({horseAudit.tabelaHits}/{horseAudit.finishedCount})
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Aktif Program</div>
                      <div className="text-xl sm:text-2xl font-black text-cyan-400 mt-1 truncate">
                        {horseAudit.place}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {horseAudit.finishedCount}/{horseAudit.totalRaces} Biten ({horseAudit.programCount} Hipodrom)
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>{horseAudit.place} Hipodromu — Bugünün Gerçek Koşu Denetimi</span>
                    </h3>

                    {horseAudit.races.length === 0 ? (
                      <div className="p-5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
                        Bugünkü {horseAudit.place} programında henüz tamamlanmış koşu bulunmuyor.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {horseAudit.races.map((r) => (
                          <div
                            key={r.raceNumber}
                            className={`p-3 rounded-xl bg-slate-950/70 border flex flex-wrap items-center justify-between text-xs gap-2 ${
                              r.isTop1Win
                                ? 'border-emerald-500/45'
                                : r.isTop3Hit
                                ? 'border-amber-500/35'
                                : 'border-slate-800'
                            }`}
                          >
                            <div>
                              <div className="font-black text-white flex items-center gap-1.5 flex-wrap">
                                <span className="text-amber-400">{r.raceNumber}. Koşu ({r.raceDesc}):</span>
                                <span>1. {r.winnerName}</span>
                                {r.winnerGanyan ? (
                                  <span className="text-[10px] font-mono text-slate-400">
                                    (Gny {r.winnerGanyan.toFixed(2)})
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                AI #1 Önerisi: <strong className="text-slate-200">{r.aiPickName}</strong> ({r.aiScore} Puan)
                              </div>
                            </div>

                            <div>
                              {r.isTop1Win ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                                  🏆 AI #1 KAZANDI
                                </span>
                              ) : r.isTop3Hit ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-400/40">
                                  ✅ İLK 3 ŞABLONDA
                                </span>
                              ) : r.isTabela ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                                  TABELA (2-3.)
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                  ❌ DIŞINDA KALDI
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 rounded-2xl bg-slate-950/60 border border-slate-800">
                  TJK bülteni canlı verileri yükleniyor...
                </div>
              )}

              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400 flex items-start space-x-3">
                <ShieldCheck className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>TJK Doğrulama Prensibi:</strong> Yukarıdaki koşular resmi TJK canlı bülteninden okunur; her bitmiş koşuda `analyzeRaceHorses` AI sıralaması ile gerçek `1.` at karşılaştırılır.
                </p>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 4: 📈 BORSA & QUANT KARNESİ (LIVE BIST RADAR AUDIT)  */}
          {/* ======================================================== */}
          {activeTab === 'stocks' && (
            <div className="space-y-6 animate-fadeIn">
              {radarHist && summary7dAll && summary14dAll ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Son 7G +1G ≥ %2</div>
                      <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-1">
                        %{summary7dAll.plus2HitRate.toFixed(1)}
                      </div>
                      <div className="text-[10px] text-emerald-400/90 font-bold mt-0.5">
                        {summary7dAll.plus2HitCount} / {summary7dAll.totalSignals} Sinyal
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Son 7G Tavan 🚀</div>
                      <div className="text-2xl sm:text-3xl font-black font-mono text-amber-400 mt-1">
                        {summary7dAll.ceilingHitCount}
                      </div>
                      <div className="text-[10px] text-amber-300 font-bold mt-0.5">
                        %{summary7dAll.ceilingHitRate.toFixed(1)} • Ort +{summary7dAll.avgNextHighPct.toFixed(2)}%
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Son 14G +1G ≥ %2</div>
                      <div className="text-2xl sm:text-3xl font-black font-mono text-cyan-400 mt-1">
                        %{summary14dAll.plus2HitRate.toFixed(1)}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {summary14dAll.plus2HitCount} / {summary14dAll.totalSignals} Sinyal
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">En Yüksek Zirve</div>
                      <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-1">
                        +{summary14dAll.bestNextHighPct.toFixed(2)}%
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {radarHist.universeSize} BIST Tahtası
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center space-x-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span>Son 14 İş Günü — Gerçek Kırılım &amp; Tavan Adayı Sonuçları</span>
                    </h3>

                    {realStockPicks.length === 0 ? (
                      <div className="p-5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
                        Son 14 günde sıkı S1/F1 kriterini geçen sinyal bulunamadı.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {realStockPicks.slice(0, 8).map((pick) => (
                          <div
                            key={`${pick.signalDate}-${pick.symbol}`}
                            className={`p-3 rounded-xl bg-slate-950/70 border flex flex-wrap items-center justify-between text-xs gap-2 ${
                              pick.hitCeiling
                                ? 'border-amber-500/45'
                                : pick.hitPlus2
                                ? 'border-cyan-500/35'
                                : 'border-slate-800'
                            }`}
                          >
                            <div>
                              <div className="font-black text-white flex items-center gap-1.5">
                                <span>{pick.symbol} ({pick.name})</span>
                                {pick.hitCeiling && <span title="Tavan">🚀</span>}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {pick.signalDate} → {pick.nextDate} • {pick.primaryLabel} ({pick.rvol.toFixed(2)}x RVol)
                              </div>
                            </div>
                            <div className="text-right font-mono flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-black border ${
                                  pick.nextHighPct >= 2
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                                    : 'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                Zirve {pick.nextHighPct >= 0 ? '+' : ''}{pick.nextHighPct.toFixed(2)}%
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                  pick.nextClosePct >= 0
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                    : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                }`}
                              >
                                Kapanış {pick.nextClosePct >= 0 ? '+' : ''}{pick.nextClosePct.toFixed(2)}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 rounded-2xl bg-slate-950/60 border border-slate-800">
                  Borsa İstanbul 14 günlük radar karnesi yükleniyor...
                </div>
              )}

              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400 flex items-start space-x-3">
                <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Şeffaf Quant Prensibi:</strong> Tüm BIST istatistikleri doğrudan `/api/stocks/radar-history` uç noktasından son 14 tamamlanmış BIST seansının gerçek açılış, gün içi zirve ve kapanış verileriyle hesaplanır.
                </p>
              </div>
            </div>
          )}

          {/* Principle Note */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400 flex items-start space-x-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Şeffaflık İlkesi:</strong> ProAnaliz AI istatistikleri gerçek sonuçlarla anlık doğrulanır; sahte veya sabit başarı rakamları gösterilmez.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex justify-between items-center">
          <div className="text-[11px] text-slate-400">
            Aktif Karne:{' '}
            <strong className="text-white capitalize">
              {activeTab === 'overall'
                ? 'Genel Başarı'
                : activeTab === 'football'
                ? 'Futbol'
                : activeTab === 'horse'
                ? 'At Yarışı'
                : 'Borsa'}
            </strong>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
