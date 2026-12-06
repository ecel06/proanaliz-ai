// src/components/BetslipDrawer.tsx
// Interactive Kupon Hesaplayıcı & Betslip Drawer for ProAnaliz AI

import React, { useState, useMemo, useEffect } from 'react';
import { Match, UserBetslipItem } from '../types';
import { simulateBetslipMonteCarlo } from '../utils/monteCarloHelper';
import { calculateSystemBet, getAvailableSystemNumbers, SavedSystemConfig } from '../utils/systemBetHelper';
import { formatDynamicMatchTime } from '../utils/dateHelper';
import { getMatchLiveState } from '../utils/liveMatchHelper';
import { getBroadcasterShortLabel } from '../utils/broadcasterHelper';
import { CouponShareModal } from './CouponShareModal';
import {
  Ticket,
  X,
  Trash2,
  Copy,
  Check,
  Calculator,
  Bot,
  Sparkles,
  TrendingUp,
  Percent,
  Coins,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  Share2,
  Wallet,
  Play
} from 'lucide-react';

interface BetslipDrawerProps {
  items: UserBetslipItem[];
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onConsultAI?: (couponSummary: string) => void;
  onSaveToBankroll?: (items: UserBetslipItem[], stake: number, totalOdds: number, systemConfig?: SavedSystemConfig) => void;
  onOpenLiveTV?: (match?: Match) => void;
}

const MIN_COUPON_COST = 20; // Resmi İddaa / Nesine minimum kupon oynama limiti (20 ₺)

export const BetslipDrawer: React.FC<BetslipDrawerProps> = ({
  items,
  isOpen,
  onOpen,
  onClose,
  onRemoveItem,
  onClearAll,
  onConsultAI,
  onSaveToBankroll,
  onOpenLiveTV
}) => {
  const [stake, setStake] = useState<number>(20); // Nesine Misli adedi (1 Misli = 1 ₺/kolon, Kombine için min 20 Misli = 20 ₺)
  const [copied, setCopied] = useState(false);
  const [savedToBankroll, setSavedToBankroll] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [selectedSystems, setSelectedSystems] = useState<number[]>([]);
  const [bankoMatchIds, setBankoMatchIds] = useState<string[]>([]);

  // Clean up banko ids if matches are removed & reset invalid system numbers
  useEffect(() => {
    const validIds = new Set(items.map(it => it.matchId));
    setBankoMatchIds(prev => prev.filter(id => validIds.has(id)));
    if (items.length < 2) {
      setSelectedSystems([]);
    }
  }, [items]);

  // Monte Carlo Simulation Engine (Runs 5,000 runs)
  const monteCarlo = useMemo(() => simulateBetslipMonteCarlo(items), [items]);

  const availableSystems = useMemo(
    () => getAvailableSystemNumbers(items.length, bankoMatchIds.length),
    [items.length, bankoMatchIds.length]
  );

  const effectiveSystems = useMemo(() => {
    const valid = selectedSystems.filter(k => availableSystems.includes(k));
    if (valid.length > 0) return valid;
    return items.length > 0 ? [items.length] : [];
  }, [selectedSystems, availableSystems, items.length]);

  const systemCalc = useMemo(
    () => calculateSystemBet(items, bankoMatchIds, effectiveSystems, stake),
    [items, bankoMatchIds, effectiveSystems, stake]
  );

  const toggleBanko = (matchId: string) => {
    setBankoMatchIds(prev =>
      prev.includes(matchId) ? prev.filter(id => id !== matchId) : [...prev, matchId]
    );
  };

  const toggleSystemNumber = (k: number) => {
    setSelectedSystems(prev => {
      const base = prev.filter(x => availableSystems.includes(x));
      if (base.length === 0) {
        return [k];
      }
      if (base.includes(k)) {
        const next = base.filter(x => x !== k);
        return next.length > 0 ? next : [items.length];
      }
      return [...base, k].sort((a, b) => a - b);
    });
  };

  // Calculate totals
  const totalOdds = Number(
    items.reduce((acc, it) => acc * it.odd, 1).toFixed(2)
  );
  const avgConfidence = items.length > 0
    ? Math.round(items.reduce((acc, it) => acc + it.probability, 0) / items.length)
    : 0;

  const estimatedWin = systemCalc.isSystemActive ? systemCalc.maxWin : (stake * totalOdds);
  const totalBetCost = systemCalc.isSystemActive ? systemCalc.totalCost : stake;
  const netProfit = Math.max(0, estimatedWin - totalBetCost);

  const minRequiredMisli = Math.max(1, Math.ceil(MIN_COUPON_COST / Math.max(1, systemCalc.totalColumns)));
  const isBelowMinLimit = totalBetCost < MIN_COUPON_COST;

  // Sistem veya maç sayısı değişip kolon adedi azaldığında minimum 20 ₺ oynama limitini otomatik koru
  useEffect(() => {
    setStake((prev) => (prev < minRequiredMisli ? minRequiredMisli : prev));
  }, [minRequiredMisli]);

  const nesineMisliOptions = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 50, 100, 200, 500];

  const handleCopySlip = () => {
    let text = `🎫 ProAnaliz AI - Özel Kuponum (${items.length} Maç • ${systemCalc.systemLabel})\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
    items.forEach((it, idx) => {
      const isB = bankoMatchIds.includes(it.matchId);
      text += `${idx + 1}️⃣ ${it.match.homeTeam.name} vs ${it.match.awayTeam.name}${isB ? ' [BANKO]' : ''}\n`;
      text += `   🏆 Tercih: ${it.pickLabel} (${it.marketName})\n`;
      text += `   📈 Oran: ${it.odd.toFixed(2)} (%${it.probability} Güven)\n`;
      text += `   ⏰ ${it.match.date} ${it.match.time} • ${it.match.league}\n\n`;
    });
    text += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
    if (systemCalc.isSystemActive) {
      text += `⚙️ Kupon Türü: ${systemCalc.systemLabel} (${systemCalc.totalColumns} Kolon)\n`;
      text += `💵 Misli: ${stake} Misli | Toplam Kupon Bedeli: ${totalBetCost.toLocaleString('tr-TR')} ₺\n`;
      text += `📉 Min Kazanç: ${systemCalc.minWin.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺\n`;
      text += `🎯 Max Kazanç: ${systemCalc.maxWin.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺\n`;
    } else {
      text += `💰 Toplam Oran: ${totalOdds.toFixed(2)}\n`;
      text += `💵 Misli: ${stake} Misli (${totalBetCost.toLocaleString('tr-TR')} ₺)\n`;
      text += `🎯 Tahmini Kazanç: ${estimatedWin.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺\n`;
    }
    text += `📊 Ortalama Güven: %${avgConfidence}\n`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleAskAI = () => {
    if (!onConsultAI) return;
    const summary = `Benim hazırladığım ${items.length} maçlık kuponum (${systemCalc.systemLabel}) şöyle:\n` +
      items.map(it => `• ${it.match.homeTeam.name} - ${it.match.awayTeam.name}: ${it.pickLabel} (Oran: ${it.odd})${bankoMatchIds.includes(it.matchId) ? ' [Banko]' : ''}`).join('\n') +
      `\nToplam Oran: ${totalOdds.toFixed(2)}. Bu kupon tutar mı, riskleri ve analizi nedir?`;
    onClose();
    onConsultAI(summary);
  };

  const handleSaveToBankroll = () => {
    if (isBelowMinLimit) return;
    if (onSaveToBankroll) {
      const saveOdds = systemCalc.isSystemActive
        ? Number((systemCalc.maxWin / Math.max(1, totalBetCost)).toFixed(2))
        : totalOdds;
      const sysConfig: SavedSystemConfig | undefined = systemCalc.isSystemActive
        ? {
            selectedSystems: systemCalc.selectedSystems,
            bankoMatchIds,
            columnStake: systemCalc.columnStake,
            totalColumns: systemCalc.totalColumns,
            systemLabel: systemCalc.systemLabel
          }
        : undefined;
      onSaveToBankroll(items, totalBetCost, saveOdds, sysConfig);
      setSavedToBankroll(true);
      setTimeout(() => setSavedToBankroll(false), 2500);
    }
  };

  // If no items in slip, show nothing
  if (items.length === 0) return null;

  return (
    <>
      {/* 1. FLOATING BOTTOM PILL / BAR (Always visible when items exist and drawer is closed) */}
      {!isOpen && (
        <div className="fixed bottom-20 sm:bottom-5 left-4 sm:left-6 z-50 animate-in fade-in slide-in-from-bottom duration-300">
          <button
            onClick={onOpen}
            className="flex items-center space-x-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 text-white font-black text-xs sm:text-sm shadow-2xl shadow-emerald-500/40 hover:shadow-emerald-500/60 border-2 border-emerald-300/40 hover:scale-105 active:scale-95 transition-all cursor-pointer group"
          >
            <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-slate-950/40 text-amber-300">
              <Ticket className="w-4 h-4 animate-bounce" />
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white ring-2 ring-slate-900">
                {items.length}
              </span>
            </div>

            <div className="text-left">
              <div className="flex items-center space-x-1.5">
                <span className="tracking-tight font-extrabold">Kuponum ({items.length})</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-950/40 text-emerald-200 font-mono">
                  {systemCalc.isSystemActive ? `${systemCalc.systemLabel} • ${systemCalc.totalColumns}K` : `${totalOdds.toFixed(2)} Oran`}
                </span>
              </div>
              <div className="text-[11px] text-emerald-200 font-semibold font-mono">
                {systemCalc.isSystemActive
                  ? `Max ${estimatedWin.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺ (Bedel: ${totalBetCost.toLocaleString('tr-TR')} ₺)`
                  : `${estimatedWin.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺ Olası Kazanç`}
              </div>
            </div>

            <div className="pl-1">
              <ChevronUp className="w-4 h-4 text-emerald-200 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </button>
        </div>
      )}

      {/* 2. EXPANDED BETSLIP MODAL / DRAWER */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          
          {/* Backdrop click to close */}
          <div className="fixed inset-0" onClick={onClose} />

          {/* Modal Card */}
          <div
            className="relative w-full sm:max-w-2xl bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 h-[92vh] sm:h-auto sm:max-h-[92vh] flex flex-col ring-1 ring-slate-700/50"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950/70 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white flex items-center space-x-2">
                    <span>Kupon Hesaplayıcı</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                      {items.length} Maç
                    </span>
                    {systemCalc.isSystemActive && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-mono">
                        {systemCalc.systemLabel}
                      </span>
                    )}
                  </h3>
                  <div className="text-[11px] text-slate-400">
                    Resmi İddaa uyumlu sistem, banko ve kazanç simülasyonu
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={onClearAll}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold transition-all cursor-pointer flex items-center space-x-1"
                  title="Tüm seçimleri temizle"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Temizle</span>
                </button>

                <button
                  onClick={onClose}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
                  title="Kapat"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Unified Scrollable Body: All Matches + Nesine/İddaa Sistem Bar + Misli + Confidence */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">

              {/* Match Items List (Every Match Spaciously Visible) */}
              <div className="space-y-2">
                {items.map((item, idx) => {
                  const isBanko = bankoMatchIds.includes(item.matchId);
                  const itemLiveState = getMatchLiveState(item.match);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2.5 p-3 rounded-2xl border transition-all ${
                        isBanko
                          ? 'bg-amber-950/20 border-amber-500/40'
                          : 'bg-slate-950/60 border-slate-800/90 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 mb-0.5">
                          <span className="font-mono font-bold text-slate-500">#{idx + 1}</span>
                          {item.match.iddaaCode && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 font-mono font-bold border border-amber-500/25">
                              {item.match.iddaaCode}
                            </span>
                          )}
                          <span className="font-semibold text-emerald-400 truncate max-w-[140px]">{item.match.league}</span>
                          <span>•</span>
                          <span>{formatDynamicMatchTime(item.match)}</span>
                          {itemLiveState.isLive && (
                            <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-bold border border-rose-500/40 text-[9px] animate-pulse">
                              CANLI {itemLiveState.liveMinute ? `• ${itemLiveState.liveMinute}` : ''}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                            {item.match.homeTeam.name} <span className="text-slate-500 font-normal">vs</span> {item.match.awayTeam.name}
                          </div>

                          {/* CANLI İZLE BUTONU (Fotoğraftaki gibi sarı/yeşil parlayan buton + Maçın Kanalı) */}
                          {itemLiveState.isLive && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenLiveTV?.(item.match);
                              }}
                              className="px-2 py-0.5 rounded-md bg-[#c6f052] hover:bg-[#b5e040] text-slate-950 font-black text-[10px] sm:text-[11px] flex items-center gap-1 shrink-0 shadow-sm shadow-[#c6f052]/20 active:scale-95 transition-all cursor-pointer animate-pulse"
                              title={`Canlı Maç Yayınını Aç (${getBroadcasterShortLabel(item.match)})`}
                            >
                              <Play className="w-2.5 h-2.5 fill-slate-950" />
                              <span>İZLE</span>
                              <span className="text-[9px] font-extrabold opacity-75 border-l border-slate-950/30 pl-1">
                                {getBroadcasterShortLabel(item.match)}
                              </span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center space-x-2 mt-1">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            {item.pickLabel}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            %{item.probability} Güven
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
                        {items.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => toggleBanko(item.matchId)}
                            className={`w-7 h-7 rounded-lg text-[11px] font-black border transition-all cursor-pointer flex items-center justify-center ${
                              isBanko
                                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                            title={isBanko ? 'Bankoyu Kaldır' : 'Banko Yap (B)'}
                          >
                            B
                          </button>
                        )}

                        <div className="text-right min-w-[44px]">
                          <div className="text-[9px] text-slate-500 font-semibold uppercase">Oran</div>
                          <div className="text-sm sm:text-base font-black text-amber-400 font-mono leading-tight">
                            {item.odd.toFixed(2)}
                          </div>
                        </div>

                        <button
                          onClick={() => onRemoveItem(item.id)}
                          className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                          title="Kupondan Çıkar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Exact Nesine / İddaa Style Sistem Bar */}
              {items.length >= 2 && (
                <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                        Sistem
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {bankoMatchIds.length > 0
                          ? `(${bankoMatchIds.length} Banko + Diğer Maçlar)`
                          : '(Çoklu seçim yapabilirsiniz)'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setBankoMatchIds([]);
                        setSelectedSystems([items.length]);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition-all cursor-pointer ${
                        !systemCalc.isSystemActive && bankoMatchIds.length === 0
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      Kombine (Tek Kolon)
                    </button>
                  </div>

                  {/* Direct Number Boxes [1] [2] [3] [4]... just like Nesine & İddaa */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {availableSystems.map((k) => {
                      const isPicked = systemCalc.selectedSystems.includes(k);
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleSystemNumber(k)}
                          className={`min-w-[38px] h-9 px-2.5 rounded-xl text-xs font-black font-mono border transition-all cursor-pointer flex items-center justify-center ${
                            isPicked
                              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20'
                              : 'bg-slate-900 text-slate-300 border-slate-700/80 hover:border-amber-400/50 hover:text-amber-300'
                          }`}
                          title={
                            k === items.length
                              ? `Tüm ${k} maç (Kombine)`
                              : `Sistem ${k} (Kolon başına ${k} maç)`
                          }
                        >
                          {k}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-[11px] text-slate-400">
                    <span>
                      Seçili: <strong className="text-slate-200">{systemCalc.systemLabel}</strong>
                    </span>
                    <span className="font-mono">
                      Kolon: <strong className="text-amber-300">{systemCalc.totalColumns}</strong> •{' '}
                      Bedel: <strong className="text-emerald-300">{totalBetCost.toLocaleString('tr-TR')} ₺</strong>
                    </span>
                  </div>
                </div>
              )}

              {/* Nesine / İddaa Style MİSLİ Panel (Min. 20 ₺ Oynama Limiti) */}
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                      Misli
                    </span>
                    <span className="text-[10px] text-slate-400">
                      (Min. 20 ₺ Limit • En az {minRequiredMisli} Misli)
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-300 font-mono">
                    {systemCalc.totalColumns} Kolon × <strong className="text-amber-300">{stake}</strong> Misli ={' '}
                    <strong className={isBelowMinLimit ? 'text-rose-400' : 'text-emerald-300'}>
                      {totalBetCost.toLocaleString('tr-TR')} ₺
                    </strong>
                  </span>
                </div>

                {/* Nesine Misli Grid Boxes */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {nesineMisliOptions.map((opt) => {
                    const disabled = opt < minRequiredMisli;
                    const isPicked = stake === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={disabled}
                        onClick={() => setStake(opt)}
                        title={
                          disabled
                            ? `Min. 20 ₺ kupon limiti için ${systemCalc.totalColumns} kolonda en az ${minRequiredMisli} Misli seçmelisiniz`
                            : `${opt} Misli (${(opt * systemCalc.totalColumns).toLocaleString('tr-TR')} ₺)`
                        }
                        className={`min-w-[38px] h-9 px-2 rounded-xl text-xs font-black font-mono border transition-all flex items-center justify-center ${
                          disabled
                            ? 'bg-slate-900/40 text-slate-600 border-slate-800/60 opacity-45 cursor-not-allowed'
                            : isPicked
                            ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20 cursor-pointer'
                            : 'bg-slate-900 text-slate-300 border-slate-700/80 hover:border-amber-400/50 hover:text-amber-300 cursor-pointer'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Misli Stepper + Direct Input */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStake((prev) => Math.max(minRequiredMisli, prev - 1))}
                      disabled={stake <= minRequiredMisli}
                      className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-black text-sm hover:border-amber-400/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      title="Misli Azalt"
                    >
                      −
                    </button>
                    <div className="relative w-24">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={stake || ''}
                        onChange={(e) => setStake(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                        className={`w-full pl-2.5 pr-10 py-1.5 rounded-lg bg-slate-900 border text-white font-mono font-bold text-xs focus:outline-none focus:ring-2 ${
                          isBelowMinLimit
                            ? 'border-rose-500/70 focus:ring-rose-500/40'
                            : 'border-slate-700 focus:ring-amber-400/50'
                        }`}
                        aria-label="Misli"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                        Misli
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStake((prev) => prev + 1)}
                      className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-black text-sm hover:border-amber-400/60 cursor-pointer"
                      title="Misli Artır"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-slate-400">
                      Oran:{' '}
                      <strong className="text-amber-300 font-mono">
                        {systemCalc.isSystemActive
                          ? `${systemCalc.effectiveMaxMultiplier.toFixed(2)} (Max)`
                          : totalOdds.toFixed(2)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setStake(minRequiredMisli)}
                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-emerald-300 cursor-pointer"
                    >
                      Min {minRequiredMisli}M (20₺)
                    </button>
                  </div>
                </div>

                {isBelowMinLimit && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-rose-950/50 border border-rose-500/40 text-[11px] text-rose-200">
                    <span>
                      ⚠️ Resmi Nesine/İddaa oynama limiti en az <strong>20 ₺</strong>&apos;dir (en az{' '}
                      <strong>{minRequiredMisli} Misli</strong> seçin).
                    </span>
                    <button
                      type="button"
                      onClick={() => setStake(minRequiredMisli)}
                      className="px-2 py-0.5 rounded-md bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-[10px] cursor-pointer"
                    >
                      20 ₺&apos;ye Tamamla
                    </button>
                  </div>
                )}
              </div>

              {/* Monte Carlo Risk & Confidence Bar */}
              {monteCarlo && (
                <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center space-x-1.5 text-slate-300 font-bold">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Kupon Güven Endeksi:</span>
                    </span>
                    <span className={`font-mono font-black text-[11px] px-2 py-0.5 rounded-lg border ${monteCarlo.riskColor}`}>
                      %{monteCarlo.combinedTheoreticalProb} • {monteCarlo.riskLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {monteCarlo.aiAdvice}
                  </p>
                </div>
              )}

            </div>

            {/* Compact Sticky Bottom Footer (Only Totals + Action Buttons so Matches Stay Big!) */}
            <div className="p-3.5 sm:p-4 bg-slate-950 border-t border-slate-800 shrink-0 space-y-2.5">
              {/* Compact Payout Bar */}
              <div className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-950/60 via-slate-900 to-teal-950/60 border border-emerald-500/40 flex items-center justify-between gap-2 shadow-lg">
                <div>
                  <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                    {systemCalc.isSystemActive ? `Max Kazanç (${systemCalc.totalColumns} Kolon)` : `Tahmini Kazanç (${totalOdds.toFixed(2)} Oran)`}
                  </div>
                  <div className="text-lg sm:text-xl font-black text-emerald-300 font-mono">
                    {estimatedWin.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] text-slate-400 font-semibold">
                    {systemCalc.isSystemActive ? 'Min Kazanç' : 'Net Kâr'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-amber-400 font-mono">
                    {systemCalc.isSystemActive
                      ? `${systemCalc.minWin.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`
                      : `+${netProfit.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`}
                  </div>
                </div>
              </div>

              {/* Save to Bankroll Button */}
              {onSaveToBankroll && (
                <button
                  type="button"
                  disabled={isBelowMinLimit}
                  onClick={handleSaveToBankroll}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center space-x-1.5 shadow-md ${
                    isBelowMinLimit
                      ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                      : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 cursor-pointer shadow-amber-500/25 active:scale-95'
                  }`}
                >
                  <Wallet className={`w-4 h-4 ${isBelowMinLimit ? 'text-slate-500' : 'text-slate-950'}`} />
                  <span>
                    {isBelowMinLimit
                      ? `Min. Kupon Limiti 20 ₺ (${minRequiredMisli} Misli Gerekli)`
                      : savedToBankroll
                      ? 'Kupon Kasaya Kaydedildi! 💼'
                      : `Sanal Kasaya Oyna (${totalBetCost.toLocaleString('tr-TR')} ₺ • ${stake} Misli)`}
                  </span>
                </button>
              )}

              {/* Action Buttons Row (3 Columns: Paylaş, Kopyala, AI'a Danış) */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(true)}
                  className="py-2 px-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black transition-all cursor-pointer flex items-center justify-center space-x-1 shadow-md shadow-emerald-500/20 active:scale-95"
                >
                  <Share2 className="w-3.5 h-3.5 text-white" />
                  <span>Paylaş</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopySlip}
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer flex items-center justify-center space-x-1 active:scale-95"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Kopyalandı!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Kopyala</span>
                    </>
                  )}
                </button>

                {onConsultAI && (
                  <button
                    type="button"
                    onClick={handleAskAI}
                    className="py-2 px-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center space-x-1 shadow-md shadow-purple-600/30 active:scale-95"
                  >
                    <Bot className="w-3.5 h-3.5 text-amber-300" />
                    <span>AI'a Danış</span>
                  </button>
                )}
              </div>

            </div>

          </div>

        </div>
      )}

      {/* 3. SHARE COUPON MODAL */}
      <CouponShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        items={items}
        totalOdds={totalOdds}
        stake={stake}
        potentialWin={estimatedWin}
        monteCarlo={monteCarlo}
      />
    </>
  );
};

