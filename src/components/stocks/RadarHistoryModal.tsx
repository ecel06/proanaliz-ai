// src/components/stocks/RadarHistoryModal.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Flame,
  History,
  RefreshCw,
  Rocket,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  RadarHistoryCategory,
  RadarHistoryPick,
  RadarHistoryResponse,
  RadarHistorySummary,
} from '../../types/stocks';
import { fetchBistRadarHistory } from '../../services/stockService';

interface RadarHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectStock: (symbol: string) => void;
}

type WindowDays = 7 | 14;
type CategoryFilter = 'all' | RadarHistoryCategory;

function formatTrShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: 'UTC',
  });
}

function formatPct(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return `${val > 0 ? '+' : ''}${val.toFixed(2)}%`;
}

function getPctColorClass(val: number | null | undefined, ceilingHighlight = false): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'text-slate-500';
  if (ceilingHighlight && val >= 9.4) return 'text-amber-300 font-black';
  if (val >= 2.0) return 'text-emerald-300 font-bold';
  if (val > 0) return 'text-emerald-400 font-semibold';
  if (val < -2.0) return 'text-rose-400 font-bold';
  if (val < 0) return 'text-rose-300 font-medium';
  return 'text-slate-300';
}

export const RadarHistoryModal: React.FC<RadarHistoryModalProps> = ({
  isOpen,
  onClose,
  onSelectStock,
}) => {
  const [data, setData] = useState<RadarHistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [windowDays, setWindowDays] = useState<WindowDays>(14);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [selectedPick, setSelectedPick] = useState<RadarHistoryPick | null>(null);

  const loadHistory = async (force = false) => {
    try {
      if (force) setRefreshing(true);
      else if (!data) setLoading(true);
      setErrorMsg(null);
      const res = await fetchBistRadarHistory(14, force);
      if (!res) {
        setErrorMsg('Geçmiş BIST tarama verileri şu an alınamadı. Lütfen birkaç saniye sonra tekrar deneyin.');
        return;
      }
      setData(res);
    } catch {
      setErrorMsg('Geçmiş performans raporu yüklenirken bağlantı hatası oluştu.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isOpen && !data && !loading) {
      loadHistory(false);
    }
    if (!isOpen) {
      setSelectedPick(null);
    }
  }, [isOpen]);

  const visibleSessions = useMemo(() => {
    if (!data?.sessions) return [];
    const sliced = data.sessions.slice(0, windowDays);
    return sliced.map((session) => {
      const picks =
        categoryFilter === 'all'
          ? session.picks
          : session.picks.filter((p) => p.categories.includes(categoryFilter));
      return {
        ...session,
        filteredPicks: picks,
      };
    });
  }, [data, windowDays, categoryFilter]);

  const activeSummary: RadarHistorySummary | null = useMemo(() => {
    if (!data) return null;
    const bundle = windowDays === 7 ? data.summary7d : data.summary14d;
    if (!bundle) return null;
    if (categoryFilter === 'breakout') return bundle.breakout;
    if (categoryFilter === 'tavan_aday') return bundle.tavanAday;
    return bundle.all;
  }, [data, windowDays, categoryFilter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[95000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl bg-slate-900 border border-cyan-500/30 shadow-2xl shadow-cyan-950/50 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 bg-gradient-to-r from-slate-900 via-slate-800/90 to-slate-900 border-b border-slate-800">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-500/20 to-cyan-500/20 border border-purple-400/30 text-cyan-300 shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                  Geçmiş 14 İş Günü — Kırılım, Flama & Tavan Karnesi
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  GERÇEK BIST OHLCV DENETİMİ
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Sistemdeki Düşen Kırılımı / Flama ve Yarının Tavan Adayı kurallarının geçmiş günlerde seçtiği hisselerin +1G ve +2G gerçek borsa performansları.{' '}
                <span className="text-cyan-300 font-semibold">Bir hisseye tıklayarak o tarihten sonraki 1 haftalık günlük serisini açabilirsiniz.</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              onClick={() => loadHistory(true)}
              disabled={loading || refreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50 transition-all"
              title="BIST geçmiş taramasını yeniden hesapla"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
              Yenile
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-all"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-4 py-2.5 bg-slate-950/70 border-b border-slate-800/80">
          {/* Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: '🌐 Tüm Sinyaller' },
              { id: 'breakout', label: '📐 Düşen Kırılımı / Flama' },
              { id: 'tavan_aday', label: '🎯 Yarının Tavan Adayları' },
            ].map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setCategoryFilter(tab.id as CategoryFilter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    active
                      ? tab.id === 'breakout'
                        ? 'bg-gradient-to-r from-purple-500 to-cyan-500 text-slate-950 border-cyan-300 shadow-md shadow-cyan-500/20'
                        : tab.id === 'tavan_aday'
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20'
                        : 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-md shadow-cyan-500/20'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* 7 vs 14 Days Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 self-start md:self-auto">
            {([7, 14] as WindowDays[]).map((d) => (
              <button
                key={d}
                onClick={() => setWindowDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  windowDays === d
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                Son {d} İş Günü
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {loading && !data ? (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
              <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
              <div>
                <p className="text-sm font-bold text-white">
                  240 BIST Hissesi Son 14 İş Günü İçin Taranıyor...
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Her seansın kapanışından sonraki +1G açılış, gün içi zirve, kapanış ve +2G getirileri hesaplanıyor.
                </p>
              </div>
            </div>
          ) : errorMsg ? (
            <div className="p-6 rounded-xl bg-rose-950/30 border border-rose-500/30 text-center space-y-2">
              <p className="text-sm font-bold text-rose-300">{errorMsg}</p>
              <button
                onClick={() => loadHistory(true)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40"
              >
                Tekrar Dene
              </button>
            </div>
          ) : (
            <>
              {/* KPI Summary Strip */}
              {activeSummary && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-between">
                      <span>Seçilen Sinyal ({windowDays}G)</span>
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <div className="text-xl font-black text-white mt-1">
                      {activeSummary.totalSignals} <span className="text-xs font-medium text-slate-400">hisse</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {data?.universeSize || 0} BIST tahtası denetlendi
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/25">
                    <div className="text-[11px] font-semibold text-emerald-300/90 flex items-center justify-between">
                      <span>+1G Zirve &ge; %2 Başarısı</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <div className="text-xl font-black text-emerald-300 mt-1">
                      %{activeSummary.plus2HitRate.toFixed(1)}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {activeSummary.plus2HitCount} / {activeSummary.totalSignals} sinyal +1G &ge; %2 verdi
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/25">
                    <div className="text-[11px] font-semibold text-cyan-300/90 flex items-center justify-between">
                      <span>Pozitif Kapanış & Ort. Zirve</span>
                      <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <div className="text-xl font-black text-cyan-300 mt-1">
                      %{activeSummary.positiveCloseRate.toFixed(1)}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Ort. Zirve: <span className="text-emerald-300 font-bold">{formatPct(activeSummary.avgNextHighPct)}</span> | Kapanış: <span className={getPctColorClass(activeSummary.avgNextClosePct)}>{formatPct(activeSummary.avgNextClosePct)}</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/25">
                    <div className="text-[11px] font-semibold text-amber-300/90 flex items-center justify-between">
                      <span>Yakalanan Tavanlar 🚀</span>
                      <Rocket className="w-3.5 h-3.5 text-amber-400" />
                    </div>
                    <div className="text-xl font-black text-amber-300 mt-1">
                      {activeSummary.ceilingHitCount}{' '}
                      <span className="text-xs font-bold text-amber-200/80">
                        (%{activeSummary.ceilingHitRate.toFixed(1)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      +2G dahil: <span className="text-amber-300 font-semibold">{activeSummary.twoDayCeilingCount} tavan</span> | En iyi: <span className="text-emerald-300 font-bold">{formatPct(activeSummary.bestNextHighPct)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Sessions Timeline */}
              <div className="space-y-3">
                {visibleSessions.map((session) => {
                  const picks: RadarHistoryPick[] = session.filteredPicks;
                  const hit2Count = picks.filter((p) => p.hitPlus2).length;
                  const ceilCount = picks.filter((p) => p.hitCeiling).length;

                  return (
                    <div
                      key={session.signalDate}
                      className="rounded-xl bg-slate-950/75 border border-slate-800 overflow-hidden"
                    >
                      {/* Session Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-900/90 border-b border-slate-800/90">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Calendar className="w-4 h-4 text-cyan-400" />
                          <span className="text-xs sm:text-sm font-extrabold text-white">
                            Tarama: {formatTrShortDate(session.signalDate)}
                          </span>
                          <span className="text-slate-500 text-xs">→</span>
                          <span className="text-xs font-semibold text-cyan-300">
                            Ertesi Gün (+1G): {formatTrShortDate(session.nextDate)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-semibold">
                            {picks.length} Sinyal
                          </span>
                          {picks.length > 0 && (
                            <span
                              className={`px-2 py-0.5 rounded-md font-bold ${
                                hit2Count / picks.length >= 0.5
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {hit2Count}/{picks.length} +%2 Zirve
                            </span>
                          )}
                          {ceilCount > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black">
                              🚀 {ceilCount} Tavan
                            </span>
                          )}
                          <span className="text-slate-500 hidden sm:inline">
                            BIST geneli +1G tavan: {session.marketCeilingCountNextDay}
                          </span>
                        </div>
                      </div>

                      {picks.length === 0 ? (
                        <div className="px-4 py-4 text-xs text-slate-500 italic">
                          Bu seans ve filtre kriterinde yüksek teyitli sinyal üretilmedi.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800/70 bg-slate-950/40">
                                <th className="py-2 px-3">Hisse</th>
                                <th className="py-2 px-2">Tespit Edilen Formasyon</th>
                                <th className="py-2 px-2 text-right">Sinyal Fiyatı</th>
                                <th className="py-2 px-2 text-right">RVol / RSI</th>
                                <th className="py-2 px-2 text-right">+1G Açılış</th>
                                <th className="py-2 px-2 text-right">+1G Zirve</th>
                                <th className="py-2 px-2 text-right">+1G Kapanış</th>
                                <th className="py-2 px-3 text-right">+2G Max</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/50 text-xs">
                              {picks.map((pick) => {
                                const rowKey = `${session.signalDate}-${pick.symbol}`;
                                const isSelected =
                                  selectedPick?.symbol === pick.symbol &&
                                  selectedPick?.signalDate === pick.signalDate;

                                return (
                                  <tr
                                    key={rowKey}
                                    onClick={() => setSelectedPick(pick)}
                                    className={`cursor-pointer transition-colors ${
                                      isSelected ? 'bg-cyan-950/45' : 'hover:bg-slate-800/45'
                                    }`}
                                    title="Tavsiye tarihinden sonraki 1 haftalık günlük seriyi aç"
                                  >
                                    <td className="py-2 px-3">
                                      <div className="flex items-center gap-1.5">
                                        <span className={`font-black ${isSelected ? 'text-cyan-300' : 'text-white hover:text-cyan-300'}`}>
                                          {pick.symbol}
                                        </span>
                                        {pick.isGoldenPick && (
                                          <span
                                            className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                            title="Yüksek Güvenli Altın Sinyal"
                                          >
                                            ALTIN
                                          </span>
                                        )}
                                        {pick.hitCeiling && (
                                          <span title="Ertesi gün tavan gördü">🚀</span>
                                        )}
                                        <ArrowUpRight className="w-3 h-3 text-cyan-400/75 shrink-0" />
                                      </div>
                                      <div className="text-[10px] text-slate-500 truncate max-w-[140px]">
                                        {pick.name}
                                      </div>
                                    </td>

                                    <td className="py-2 px-2">
                                      <div className="flex flex-wrap items-center gap-1">
                                        {pick.categories.includes('breakout') && (
                                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                            📐 Kırılım/Flama
                                          </span>
                                        )}
                                        {pick.categories.includes('tavan_aday') && (
                                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                            🎯 Tavan Adayı{pick.tavanScore ? ` (${pick.tavanScore})` : ''}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] text-slate-400 mt-0.5">
                                        {pick.primaryLabel}
                                      </div>
                                    </td>

                                    <td className="py-2 px-2 text-right font-mono">
                                      <div className="font-bold text-slate-200">
                                        {pick.signalPrice.toFixed(2)} ₺
                                      </div>
                                      <div
                                        className={`text-[10px] ${
                                          pick.signalChangePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                        }`}
                                      >
                                        {formatPct(pick.signalChangePct)}
                                      </div>
                                    </td>

                                    <td className="py-2 px-2 text-right font-mono">
                                      <div className="text-cyan-300 font-semibold">
                                        {pick.rvol.toFixed(2)}x
                                      </div>
                                      <div className="text-[10px] text-slate-400">
                                        RSI {pick.rsi.toFixed(0)}
                                      </div>
                                    </td>

                                    <td className={`py-2 px-2 text-right font-mono ${getPctColorClass(pick.nextOpenPct)}`}>
                                      {formatPct(pick.nextOpenPct)}
                                    </td>

                                    <td className={`py-2 px-2 text-right font-mono ${getPctColorClass(pick.nextHighPct, true)}`}>
                                      <span className="inline-flex items-center gap-1 justify-end">
                                        {pick.nextHighPct >= 9.5 && <Flame className="w-3 h-3 text-amber-400" />}
                                        {formatPct(pick.nextHighPct)}
                                      </span>
                                    </td>

                                    <td className={`py-2 px-2 text-right font-mono ${getPctColorClass(pick.nextClosePct, true)}`}>
                                      <span className="inline-flex items-center gap-1 justify-end">
                                        {pick.nextClosePct >= 0 ? (
                                          <TrendingUp className="w-3 h-3 text-emerald-400" />
                                        ) : (
                                          <TrendingDown className="w-3 h-3 text-rose-400" />
                                        )}
                                        {formatPct(pick.nextClosePct)}
                                      </span>
                                    </td>

                                    <td className={`py-2 px-3 text-right font-mono ${getPctColorClass(pick.twoDayMaxHighPct, true)}`}>
                                      {formatPct(pick.twoDayMaxHighPct)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Sayfa İçinde Sayfa: Seçilen Hissenin Tavsiye Sonrası 1 Haftalık Serisi Alt Penceresi */}
      {selectedPick && (() => {
        const series = selectedPick.followUpSeries || [];
        const maxCumHigh = series.length > 0 ? Math.max(...series.map((d) => d.cumHighPct)) : selectedPick.nextHighPct;
        const lastCumClose = series.length > 0 ? series[series.length - 1].cumClosePct : selectedPick.nextClosePct;
        const ceilingCount = series.filter((d) => d.hitCeiling).length;

        return (
          <div
            className="fixed inset-0 z-[96000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-2.5 sm:p-4 animate-fadeIn"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPick(null);
            }}
          >
            <div
              className="relative w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-slate-950 border-2 border-cyan-500/45 shadow-[0_24px_80px_rgba(0,0,0,0.9)] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Alt Sayfa Başlık */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 bg-slate-900 border-b border-slate-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base sm:text-lg font-black text-white">
                      {selectedPick.symbol}
                    </span>
                    {selectedPick.isGoldenPick && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        ALTIN
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold">
                      {formatTrShortDate(selectedPick.signalDate)} Sonrası Seri
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {selectedPick.name} • {selectedPick.primaryLabel}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectStock(selectedPick.symbol);
                      setSelectedPick(null);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/35 transition-colors cursor-pointer"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Grafik / Analiz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPick(null)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/45 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Kapat</span>
                  </button>
                </div>
              </div>

              {/* Alt Sayfa Özet Kartları */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 sm:p-4 pb-2 bg-slate-950/60 border-b border-slate-900">
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-semibold">Sinyal Kapanışı</div>
                  <div className="text-sm font-black font-mono text-white mt-0.5">
                    {selectedPick.signalPrice.toFixed(2)} ₺
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Gün: {formatPct(selectedPick.signalChangePct)} • {selectedPick.rvol.toFixed(2)}x
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/25">
                  <div className="text-[10px] text-emerald-300/80 font-semibold">Dönem En Yüksek</div>
                  <div className={`text-sm font-black font-mono mt-0.5 ${getPctColorClass(maxCumHigh, true)}`}>
                    {formatPct(maxCumHigh)}
                  </div>
                  <div className="text-[10px] text-slate-400">Sinyal fiyatına göre</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-semibold">Son Gün Birikimli</div>
                  <div className={`text-sm font-black font-mono mt-0.5 ${getPctColorClass(lastCumClose, true)}`}>
                    {formatPct(lastCumClose)}
                  </div>
                  <div className="text-[10px] text-slate-400">{series.length} işlem günü toplamı</div>
                </div>

                <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/25">
                  <div className="text-[10px] text-amber-300/80 font-semibold">Serideki Tavan</div>
                  <div className="text-sm font-black font-mono text-amber-300 mt-0.5">
                    {ceilingCount > 0 ? `🚀 ${ceilingCount} Gün` : '0 Gün'}
                  </div>
                  <div className="text-[10px] text-slate-400">Takip penceresi</div>
                </div>
              </div>

              {/* Günlük Seri Tablosu */}
              <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
                {series.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 rounded-xl bg-slate-900/50 border border-slate-800">
                    Bu sinyal için sonraki işlem günleri henüz oluşmadı.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/50">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800 bg-slate-900/90">
                          <th className="py-2 px-2.5">Gün</th>
                          <th className="py-2 px-2.5">Tarih</th>
                          <th className="py-2 px-2 text-right">Açılış</th>
                          <th className="py-2 px-2 text-right">En Yüksek</th>
                          <th className="py-2 px-2 text-right">En Düşük</th>
                          <th className="py-2 px-2 text-right">Kapanış</th>
                          <th className="py-2 px-2 text-right">Günlük %</th>
                          <th className="py-2 px-2 text-right">Sinyal Zirve %</th>
                          <th className="py-2 px-2.5 text-right">Sinyal Net %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono">
                        {series.map((day) => (
                          <tr key={day.date} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-2 px-2.5 font-sans font-bold text-cyan-300">
                              +{day.dayIndex}G
                            </td>
                            <td className="py-2 px-2.5 font-sans text-slate-200 whitespace-nowrap">
                              {formatTrShortDate(day.date)}
                            </td>
                            <td className="py-2 px-2 text-right text-slate-300">
                              {day.open.toFixed(2)} ₺
                            </td>
                            <td className="py-2 px-2 text-right text-emerald-300">
                              {day.high.toFixed(2)} ₺
                            </td>
                            <td className="py-2 px-2 text-right text-rose-300/80">
                              {day.low.toFixed(2)} ₺
                            </td>
                            <td className="py-2 px-2 text-right font-bold text-white">
                              {day.close.toFixed(2)} ₺
                            </td>
                            <td className={`py-2 px-2 text-right ${getPctColorClass(day.dayChangePct, true)}`}>
                              <span className="inline-flex items-center gap-1 justify-end">
                                {day.hitCeiling && <span title="Günlük tavan">🚀</span>}
                                {formatPct(day.dayChangePct)}
                              </span>
                            </td>
                            <td className={`py-2 px-2 text-right ${getPctColorClass(day.cumHighPct, true)}`}>
                              {formatPct(day.cumHighPct)}
                            </td>
                            <td className={`py-2 px-2.5 text-right ${getPctColorClass(day.cumClosePct, true)}`}>
                              {formatPct(day.cumClosePct)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {series.length > 0 && series.length < 5 && (
                  <div className="text-[11px] text-slate-400">
                    ℹ️ Bu sinyal {series.length} işlem günü önce oluştuğu için şu ana kadar tamamlanan {series.length} gün listelenmektedir.
                  </div>
                )}
              </div>

              {/* Alt Kapat Çubuğu */}
              <div className="px-4 py-2.5 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  Geçmiş listesine dönmek için Kapat’a tıklayın.
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPick(null)}
                  className="px-4 py-1.5 rounded-lg text-xs font-black bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-colors cursor-pointer"
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
