import React, { useMemo, useState, useEffect } from 'react';
import { Match, MatchAnalysis, UserBetslipItem } from '../types';
import { BettingPickOption, resolveMarketOdd } from '../utils/oddsHelper';
import { getMatchParsedDate, TURKISH_MONTHS } from '../utils/dateHelper';
import { getMatchLiveState, parseMatchKickoffEpoch } from '../utils/liveMatchHelper';
import { detectMatchValueBets } from '../utils/valueBetHelper';
import { CategoryFilter } from '../utils/categoryFilterHelper';
import { Clock, Star, ChevronRight, Trophy, Bot, Radio, Target, Zap, Sparkles, Flame, ShieldAlert, Play } from 'lucide-react';

interface NesineBulletinViewProps {
  matches: Match[];
  matchAnalysesMap: Map<string, MatchAnalysis>;
  onSelectMatch: (match: Match) => void;
  favorites?: string[];
  onToggleFavorite?: (matchId: string) => void;
  betslipItems: UserBetslipItem[];
  onToggleBetslip: (match: Match, option: BettingPickOption) => void;
  sortOption?: string;
  selectedCategory?: CategoryFilter;
  onOpenLiveTV?: (match: Match) => void;
}

interface QuickOddDef {
  key: string;
  shortLabel: string;
  marketName: string;
  getFullLabel: (match: Match) => string;
  getProbAndOdd: (match: Match, analysis: MatchAnalysis) => { prob: number; odd: number; isOfficial: boolean };
}

const QUICK_ODDS_DEFS: QuickOddDef[] = [
  {
    key: 'ms1',
    shortLabel: '1',
    marketName: 'Maç Sonucu',
    getFullLabel: (m) => `MS 1 (${m.homeTeam.shortName || m.homeTeam.name})`,
    getProbAndOdd: (m, a) => ({ prob: a.ms1, ...resolveMarketOdd(m, 'ms1', a.ms1) })
  },
  {
    key: 'msX',
    shortLabel: 'X',
    marketName: 'Maç Sonucu',
    getFullLabel: () => 'MS X (Beraberlik)',
    getProbAndOdd: (m, a) => ({ prob: a.msX, ...resolveMarketOdd(m, 'msX', a.msX, 0.91) })
  },
  {
    key: 'ms2',
    shortLabel: '2',
    marketName: 'Maç Sonucu',
    getFullLabel: (m) => `MS 2 (${m.awayTeam.shortName || m.awayTeam.name})`,
    getProbAndOdd: (m, a) => ({ prob: a.ms2, ...resolveMarketOdd(m, 'ms2', a.ms2) })
  },
  {
    key: 'under25',
    shortLabel: '2.5 Alt',
    marketName: '2.5 Gol',
    getFullLabel: () => '2.5 Gol Alt',
    getProbAndOdd: (m, a) => ({ prob: a.under25, ...resolveMarketOdd(m, 'under25', a.under25) })
  },
  {
    key: 'over25',
    shortLabel: '2.5 Üst',
    marketName: '2.5 Gol',
    getFullLabel: () => '2.5 Gol Üst',
    getProbAndOdd: (m, a) => ({ prob: a.over25, ...resolveMarketOdd(m, 'over25', a.over25) })
  },
  {
    key: 'bttsYes',
    shortLabel: 'KG Var',
    marketName: 'Karşılıklı Gol',
    getFullLabel: () => 'KG Var',
    getProbAndOdd: (m, a) => ({ prob: a.bttsYes, ...resolveMarketOdd(m, 'bttsYes', a.bttsYes) })
  },
  {
    key: 'bttsNo',
    shortLabel: 'KG Yok',
    marketName: 'Karşılıklı Gol',
    getFullLabel: () => 'KG Yok',
    getProbAndOdd: (m, a) => ({ prob: a.bttsNo, ...resolveMarketOdd(m, 'bttsNo', a.bttsNo) })
  }
];

/**
 * Checks if a 7-column quick odd definition (ms1, msX, ms2, under25, over25, bttsYes, bttsNo)
 * matches an AI recommendation or category label (e.g. "MS 1 (FRA)", "2.5 Gol Üst", "KG Var")
 */
function isQuickOddMatchingPick(defKey: string, pickLabel?: string): boolean {
  if (!pickLabel) return false;
  const norm = pickLabel.toUpperCase().trim();
  if (defKey === 'ms1') {
    return norm.startsWith('MS 1') || norm.startsWith('MS1') || norm === '1';
  }
  if (defKey === 'msX') {
    return norm.startsWith('MS X') || norm.startsWith('MSX') || norm.includes('BERABERLİK') || norm === 'X';
  }
  if (defKey === 'ms2') {
    return norm.startsWith('MS 2') || norm.startsWith('MS2') || norm === '2';
  }
  if (defKey === 'over25') {
    return norm.includes('2.5 ÜST') || norm.includes('2.5 GOL ÜST');
  }
  if (defKey === 'under25') {
    return norm.includes('2.5 ALT') || norm.includes('2.5 GOL ALT');
  }
  if (defKey === 'bttsYes') {
    return norm.includes('KG VAR') || norm.includes('KARŞILIKLI GOL VAR');
  }
  if (defKey === 'bttsNo') {
    return norm.includes('KG YOK') || norm.includes('KARŞILIKLI GOL YOK');
  }
  return false;
}

/**
 * Returns a clean, short time & date string (e.g. time: "13:00", date: "14 Kas")
 * Prevents bloated raw ISO date strings from crushing team names.
 */
function getCleanTimeAndDate(match: Match): { time: string; date: string } {
  const d = getMatchParsedDate(match);
  const now = new Date();

  let time = '--:--';
  if (d) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    time = `${hh}:${mm}`;
  } else if (match.time && match.time.includes(':')) {
    const parts = match.time.split(':');
    time = `${parts[0].slice(-2)}:${parts[1].slice(0, 2)}`;
  }

  let date = '';
  if (d) {
    const isSameDay =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow =
      d.getDate() === tomorrow.getDate() &&
      d.getMonth() === tomorrow.getMonth() &&
      d.getFullYear() === tomorrow.getFullYear();

    if (isSameDay) {
      date = 'Bugün';
    } else if (isTomorrow) {
      date = 'Yarın';
    } else {
      const dayNum = d.getDate();
      const monthStr = TURKISH_MONTHS[d.getMonth()]?.slice(0, 3) || '';
      date = `${dayNum} ${monthStr}`;
    }
  }

  return { time, date };
}

export const NesineBulletinView: React.FC<NesineBulletinViewProps> = ({
  matches,
  matchAnalysesMap,
  onSelectMatch,
  favorites = [],
  onToggleFavorite,
  betslipItems,
  onToggleBetslip,
  sortOption = 'time',
  selectedCategory = 'all',
  onOpenLiveTV
}) => {
  // If user selected a Rank-based sort (confidence, goals, ms1), show a single unified ranked leaderboard!
  // If user selected 'time', group chronologically by league (traditional Nesine style).
  const isRankedSort = Boolean(sortOption && sortOption !== 'time');

  const [visibleCount, setVisibleCount] = useState(80);

  useEffect(() => {
    setVisibleCount(80);
  }, [matches.length, sortOption, selectedCategory]);

  const visibleMatches = useMemo(
    () => (matches.length > visibleCount ? matches.slice(0, visibleCount) : matches),
    [matches, visibleCount]
  );

  const groupedMatches = useMemo(() => {
    if (isRankedSort) {
      let title = '🏆 En Yüksek Güven Skoru Sıralaması';
      let subtitle = 'Yapay zeka başarı olasılığı en yüksek olan maçtan aşağıya doğru sıralanmıştır';
      if (sortOption === 'goals') {
        title = '⚡ En Yüksek Gol Beklentisi (xG) Sıralaması';
        subtitle = 'Maç başına beklenen toplam gol (xG) potansiyeli en yüksek olan maçlar başta';
      } else if (sortOption === 'ms1') {
        title = '👑 Ev Sahibi Üstünlüğü (MS 1) Sıralaması';
        subtitle = 'Ev sahibi galibiyet olasılığı en yüksek karşılaşmalar başta';
      }

      return [
        {
          league: title,
          subtitle,
          isRanked: true,
          matches: visibleMatches // strictly in sorted order from App.tsx!
        }
      ];
    }

    const groups: { league: string; subtitle?: string; isRanked?: boolean; matches: Match[] }[] = [];
    const leagueMap = new Map<string, Match[]>();

    visibleMatches.forEach((m) => {
      const lg = m.league || 'Diğer Ligler';
      if (!leagueMap.has(lg)) {
        leagueMap.set(lg, []);
      }
      leagueMap.get(lg)!.push(m);
    });

    leagueMap.forEach((mList, lg) => {
      mList.sort((a, b) => parseMatchKickoffEpoch(a) - parseMatchKickoffEpoch(b));
      groups.push({ league: lg, matches: mList });
    });

    // Sort league blocks by their earliest kickoff time (next upcoming league at top!)
    groups.sort((g1, g2) => {
      const t1 = g1.matches[0] ? parseMatchKickoffEpoch(g1.matches[0]) : 0;
      const t2 = g2.matches[0] ? parseMatchKickoffEpoch(g2.matches[0]) : 0;
      return t1 - t2;
    });

    return groups;
  }, [visibleMatches, sortOption, isRankedSort]);

  if (matches.length === 0) {
    return (
      <div className="p-12 text-center rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3">
        <Trophy className="w-10 h-10 text-slate-600 mx-auto" />
        <h4 className="text-base font-bold text-slate-200">
          Bu kriterlere uygun bülten maçı bulunamadı
        </h4>
        <p className="text-xs text-slate-400 max-w-sm mx-auto">
          Filtreleri veya arama kelimesini temizleyerek tüm bülteni görüntüleyebilirsiniz.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {groupedMatches.map((group) => (
        <div
          key={group.league}
          className="rounded-2xl bg-slate-900/95 border border-slate-800/90 shadow-xl overflow-hidden"
        >
          {/* League Header Strip (Nesine Style) or Ranked Leaderboard Strip */}
          <div className="bg-slate-950/80 px-3.5 sm:px-5 py-2.5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <span className={`w-2.5 h-2.5 rounded-full inline-block shadow-sm ${
                group.isRanked ? 'bg-amber-400 shadow-amber-400/50' : 'bg-emerald-400 shadow-emerald-400/50'
              }`} />
              <div className="flex flex-col">
                <div className="flex items-center space-x-2">
                  <h3 className="text-xs sm:text-sm font-black text-white tracking-wide uppercase">
                    {group.league}
                  </h3>
                  <span className="text-[10px] sm:text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/60">
                    {group.matches.length} Maç
                  </span>
                </div>
                {group.subtitle && (
                  <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 font-medium">
                    {group.subtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Desktop Table Headers Hint */}
            <div className="hidden lg:flex items-center space-x-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider pr-1">
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center w-[360px]">
                <div>1</div>
                <div>X</div>
                <div>2</div>
                <div>2.5 Alt</div>
                <div className={selectedCategory === 'over25' ? 'text-amber-400 font-black' : ''}>2.5 Üst</div>
                <div className={selectedCategory === 'btts' ? 'text-purple-400 font-black' : ''}>KG Var</div>
                <div>KG Yok</div>
              </div>
              <div className="w-12 text-center">Detay</div>
            </div>
          </div>

          {/* Matches List */}
          <div className="divide-y divide-slate-800/70">
            {group.matches.map((match, matchIndex) => {
              const analysis = matchAnalysesMap.get(match.id);
              if (!analysis) return null;

              const liveState = getMatchLiveState(match);
              const isFav = favorites.includes(match.id);
              const { primaryPrediction } = analysis;
              const { time, date } = getCleanTimeAndDate(match);
              const valueSummary = detectMatchValueBets(match, analysis);

              const sortPill = (() => {
                if (selectedCategory === 'btts') {
                  return {
                    icon: <Sparkles className="w-3.5 h-3.5 text-purple-400" />,
                    label: 'KG Var',
                    sub: `%${analysis.bttsYes}`,
                    style: 'bg-purple-500/20 text-purple-300 border-purple-500/40 ring-1 ring-purple-400/30'
                  };
                }
                if (selectedCategory === 'over25') {
                  return {
                    icon: <Zap className="w-3.5 h-3.5 text-amber-400" />,
                    label: '2.5 Gol Üst',
                    sub: `%${analysis.over25}`,
                    style: 'bg-amber-500/20 text-amber-300 border-amber-500/40 ring-1 ring-amber-400/30'
                  };
                }
                if (selectedCategory === 'banko') {
                  return {
                    icon: <Flame className="w-3.5 h-3.5 text-emerald-400" />,
                    label: primaryPrediction.label,
                    sub: `%${primaryPrediction.confidence} Banko`,
                    style: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 ring-1 ring-emerald-400/30'
                  };
                }
                if (selectedCategory === 'value' && valueSummary.hasValue && valueSummary.bestValuePick) {
                  return {
                    icon: <Target className="w-3.5 h-3.5 text-amber-400" />,
                    label: valueSummary.bestValuePick.pickLabel,
                    sub: `+${valueSummary.bestValuePick.edgePercent}% Değer`,
                    style: 'bg-amber-500/20 text-amber-300 border-amber-500/40 ring-1 ring-amber-400/30'
                  };
                }
                if (selectedCategory === 'htft' && analysis.topHtFt && analysis.topHtFt[0]) {
                  return {
                    icon: <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />,
                    label: analysis.topHtFt[0].label || analysis.topHtFt[0].code,
                    sub: `%${analysis.topHtFt[0].prob}`,
                    style: 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  };
                }
                if (sortOption === 'goals') {
                  return {
                    icon: <Zap className="w-3.5 h-3.5 text-amber-400" />,
                    label: `xG ${analysis.expectedTotalGoals.toFixed(1)}`,
                    sub: `%${analysis.over25} Üst`,
                    style: 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  };
                }
                if (sortOption === 'ms1') {
                  return {
                    icon: <Trophy className="w-3.5 h-3.5 text-emerald-400" />,
                    label: 'MS 1',
                    sub: `%${analysis.ms1}`,
                    style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  };
                }
                return {
                  icon: <Bot className="w-3.5 h-3.5 text-emerald-400" />,
                  label: primaryPrediction.label,
                  sub: `%${primaryPrediction.confidence}`,
                  style: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                };
              })();

              return (
                <div
                  key={match.id}
                  className="px-3 py-2 sm:px-4 sm:py-2.5 hover:bg-slate-800/40 transition-colors group"
                >
                  {/* DESKTOP & TABLET VIEW (lg and up): 3 clear non-colliding columns */}
                  <div className="hidden lg:flex items-center justify-between gap-3 xl:gap-4">
                    {/* Col 1: Star, Rank, Time & Code (Clean width, never crushes teams) */}
                    <div className="flex items-center space-x-1.5 w-24 sm:w-28 shrink-0">
                      {group.isRanked && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black font-mono shrink-0 ${
                            matchIndex === 0
                              ? 'bg-amber-400 text-slate-950 ring-1 ring-amber-300 shadow-xs'
                              : matchIndex === 1
                              ? 'bg-slate-300 text-slate-950 ring-1 ring-slate-200'
                              : matchIndex === 2
                              ? 'bg-amber-700 text-amber-100 ring-1 ring-amber-600'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                          title={`Sıralama: #${matchIndex + 1}`}
                        >
                          #{matchIndex + 1}
                        </span>
                      )}

                      {onToggleFavorite && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(match.id);
                          }}
                          className={`p-1 rounded-md transition-colors cursor-pointer ${
                            isFav ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'
                          }`}
                          title={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      )}

                      <div className="flex flex-col min-w-0">
                        {liveState.isLive ? (
                          <span className={`flex items-center space-x-1 font-extrabold text-xs animate-pulse ${
                            liveState.liveMinute === 'Devre Arası' ? 'text-amber-400' : 'text-rose-400'
                          }`}>
                            <Radio className={`w-3 h-3 ${liveState.liveMinute === 'Devre Arası' ? 'text-amber-400' : 'text-rose-400'}`} />
                            <span>{liveState.liveMinute}</span>
                          </span>
                        ) : (match.status === 'postponed' || (match as any).isPostponed) ? (
                          <span className="font-bold text-amber-400 text-xs bg-amber-400/10 border border-amber-400/30 px-1.5 py-0.5 rounded">
                            Ertelendi
                          </span>
                        ) : (
                          <span className="font-mono font-black text-emerald-400 text-sm">
                            {time}
                          </span>
                        )}

                        <div className="flex items-center space-x-1 text-[10px] text-slate-400 font-medium truncate">
                          <span>{date}</span>
                          {group.isRanked && match.league && (
                            <>
                              <span className="text-slate-600">•</span>
                              <span className="text-emerald-400 font-semibold truncate max-w-[55px]" title={match.league}>
                                {match.league}
                              </span>
                            </>
                          )}
                          {match.iddaaCode && (
                            <>
                              <span className="text-slate-600">•</span>
                              <span className="font-mono text-amber-400/90 font-bold">#{match.iddaaCode}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Col 2: Teams & AI Pick (Guaranteed min width for teams + stacked badges to never squash names) */}
                    <div
                      onClick={() => onSelectMatch(match)}
                      className="flex-1 min-w-[170px] sm:min-w-[200px] cursor-pointer flex items-center justify-between gap-2.5 pr-2"
                    >
                      {/* Teams: Side by Side Single Row + Micro Stats */}
                      <div className="flex flex-col min-w-[140px] flex-1 truncate">
                        <div className="flex items-center space-x-1.5 truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: match.homeTeam.primaryColor || '#10b981' }}
                          />
                          <span className="font-black text-xs sm:text-sm text-white truncate group-hover:text-emerald-300 transition-colors">
                            {match.homeTeam.name}
                          </span>
                          <span className="text-slate-500 font-bold text-xs shrink-0 px-0.5">-</span>
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: match.awayTeam.primaryColor || '#6366f1' }}
                          />
                          <span className="font-black text-xs sm:text-sm text-slate-300 truncate group-hover:text-indigo-300 transition-colors">
                            {match.awayTeam.name}
                          </span>
                          {liveState.isLive && (
                            <div className="flex items-center space-x-1.5 ml-auto shrink-0">
                              <span className="font-mono font-black text-rose-400 text-xs bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded">
                                {liveState.displayScore.home} - {liveState.displayScore.away}
                              </span>
                              {onOpenLiveTV && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenLiveTV(match);
                                  }}
                                  className="px-2 py-0.5 rounded bg-[#c6f052] hover:bg-[#b5e040] text-slate-950 font-black text-[10px] flex items-center gap-1 shrink-0 shadow-xs active:scale-95 transition-all cursor-pointer"
                                  title="Canlı Maç Yayınını Aç"
                                >
                                  <Play className="w-2.5 h-2.5 fill-slate-950" />
                                  <span>İZLE</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center space-x-2 text-[10px] text-slate-400 font-medium pt-0.5">
                          <span className="text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                            xG {analysis.expectedTotalGoals.toFixed(1)}
                          </span>
                          <span className="text-slate-600">•</span>
                          <span className="text-purple-300 font-mono">KG %{analysis.bttsYes}</span>
                          <span className="text-slate-600">•</span>
                          <span className="text-amber-300 font-mono">2.5Ü %{analysis.over25}</span>
                        </div>
                      </div>

                      {/* AI & Value Recommendation Pills (Stacked vertically when both exist to save 140px width!) */}
                      <div className="shrink-0 flex flex-col items-end justify-center space-y-1 pl-1">
                        <span
                          className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-lg text-[11px] font-black border whitespace-nowrap shadow-xs ${sortPill.style}`}
                          title="Yapay Zeka Poisson & Kategori Değeri"
                        >
                          {sortPill.icon}
                          <span>{sortPill.label}</span>
                          <span className="font-mono font-bold opacity-90">{sortPill.sub}</span>
                        </span>

                        {valueSummary.hasValue && valueSummary.bestValuePick && selectedCategory !== 'value' && (
                          <span
                            className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-lg text-[10px] font-black border bg-amber-500/15 text-amber-300 border-amber-500/40 whitespace-nowrap shadow-xs"
                            title={`Değer Bahsi: ${valueSummary.bestValuePick.pickLabel} (Piyasa oranından +%${valueSummary.bestValuePick.edgePercent} daha değerli!)`}
                          >
                            <Target className="w-2.5 h-2.5 text-amber-400" />
                            <span>+%{valueSummary.bestValuePick.edgePercent} Değer</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Col 3: Odds Grid + Detail Button (Fixed width, shrink-0) */}
                    <div className="flex items-center space-x-2 shrink-0">
                      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 w-[360px]">
                        {QUICK_ODDS_DEFS.map((def) => {
                          const { prob, odd } = def.getProbAndOdd(match, analysis);
                          const isSelected = betslipItems.some(
                            (item) => item.matchId === match.id && item.pickKey === def.key
                          );
                          const isValueOdd = valueSummary.hasValue && valueSummary.bestValuePick?.pickKey === def.key;
                          const isAIPick =
                            isQuickOddMatchingPick(def.key, sortPill.label) ||
                            isQuickOddMatchingPick(def.key, primaryPrediction.label);
                          const isCategoryTarget =
                            (selectedCategory === 'btts' && (def.key === 'bttsYes' || isAIPick)) ||
                            (selectedCategory === 'over25' && (def.key === 'over25' || isAIPick)) ||
                            (selectedCategory === 'banko' && isAIPick);

                          const option: BettingPickOption = {
                            key: def.key,
                            label: def.getFullLabel(match),
                            marketKey: def.key.startsWith('ms')
                              ? 'match_result'
                              : def.key.includes('25')
                              ? 'goals_25'
                              : 'btts',
                            marketName: def.marketName,
                            odd,
                            probability: prob
                          };

                          return (
                            <button
                              key={def.key}
                              type="button"
                              onClick={() => onToggleBetslip(match, option)}
                              title={`${def.getFullLabel(match)} - Oran: ${odd.toFixed(2)} (%${prob} Güven)${isAIPick ? ' • 🤖 Yapay Zeka Tercihi!' : ''}${isValueOdd ? ' • 🎯 Değer Bahsi!' : ''}${isCategoryTarget ? ' • ✨ Filtrelenen Tercih!' : ''}`}
                              className={`relative flex flex-col items-center justify-center min-w-[44px] px-1 py-1 sm:py-1.5 rounded-lg text-center transition-all cursor-pointer select-none active:scale-95 ${
                                isSelected
                                  ? 'bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/30 ring-2 ring-emerald-300 scale-105'
                                  : isCategoryTarget
                                  ? selectedCategory === 'btts'
                                    ? 'bg-purple-950/60 text-purple-200 border border-purple-400/80 ring-2 ring-purple-400/60 font-black shadow-md'
                                    : selectedCategory === 'banko'
                                    ? 'bg-emerald-950/70 text-emerald-200 border-2 border-emerald-400 ring-2 ring-emerald-400/60 font-black shadow-md shadow-emerald-950/50'
                                    : 'bg-amber-950/60 text-amber-200 border border-amber-400/80 ring-2 ring-amber-400/60 font-black shadow-md'
                                  : isValueOdd
                                  ? 'bg-amber-950/40 text-amber-200 border border-amber-500/60 ring-1 ring-amber-400/50 hover:bg-amber-900/40'
                                  : isAIPick
                                  ? 'bg-emerald-950/60 text-emerald-200 border-2 border-emerald-400/90 ring-2 ring-emerald-400/40 font-black shadow-md shadow-emerald-950/40 hover:bg-emerald-900/40'
                                  : 'bg-slate-950/80 hover:bg-slate-800 text-slate-200 border border-slate-800 hover:border-emerald-500/40 hover:text-emerald-300'
                              }`}
                            >
                              {(isAIPick || isCategoryTarget || isValueOdd) && !isSelected && (
                                <span className={`absolute -top-1 -right-0.5 w-2 h-2 rounded-full shadow-sm ring-1 ring-white/70 ${
                                  isCategoryTarget && selectedCategory === 'btts'
                                    ? 'bg-purple-400 shadow-purple-400'
                                    : isValueOdd
                                    ? 'bg-amber-400 shadow-amber-400'
                                    : 'bg-emerald-400 shadow-emerald-400'
                                }`} />
                              )}
                              <span
                                className={`text-[9px] uppercase tracking-wider font-extrabold ${
                                  isSelected
                                    ? 'text-slate-950'
                                    : isCategoryTarget
                                    ? selectedCategory === 'btts'
                                      ? 'text-purple-300 font-black'
                                      : selectedCategory === 'banko'
                                      ? 'text-emerald-300 font-black'
                                      : 'text-amber-300 font-black'
                                    : isValueOdd
                                    ? 'text-amber-300'
                                    : isAIPick
                                    ? 'text-emerald-300 font-black'
                                    : 'text-slate-400'
                                }`}
                              >
                                {def.shortLabel}
                              </span>
                              <span
                                className={`font-mono text-xs sm:text-[13px] font-bold ${
                                  isSelected
                                    ? 'text-slate-950 font-black'
                                    : isCategoryTarget || isAIPick
                                    ? 'text-white font-black'
                                    : isValueOdd
                                    ? 'text-amber-200 font-black'
                                    : 'text-white'
                                }`}
                              >
                                {odd.toFixed(2)}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Detail Modal Opener Button (+24 Oran & Analiz) */}
                      <button
                        type="button"
                        onClick={() => onSelectMatch(match)}
                        className="flex items-center justify-center p-2 w-12 rounded-lg bg-slate-950/70 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-colors shrink-0 cursor-pointer"
                        title="Tüm Bahis Oranları & Detaylı Analiz Raporu"
                      >
                        <span className="text-[11px] font-bold font-mono text-emerald-400 mr-0.5">
                          +24
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
                      </button>
                    </div>
                  </div>

                  {/* MOBILE & TABLET COMPACT VIEW (< lg): 3 clean stacked rows */}
                  <div className="lg:hidden flex flex-col space-y-1.5">
                    {/* Row 1: Time, Rank, Code, Favorite on left, AI Pick on right */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        {group.isRanked && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black font-mono shrink-0 ${
                              matchIndex === 0
                                ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                                : matchIndex === 1
                                ? 'bg-slate-300 text-slate-950 font-black'
                                : matchIndex === 2
                                ? 'bg-amber-700 text-amber-100 font-black'
                                : 'bg-slate-800 text-slate-400 font-bold'
                            }`}
                          >
                            #{matchIndex + 1}
                          </span>
                        )}

                        {onToggleFavorite && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(match.id);
                            }}
                            className={`p-1 rounded-md transition-colors ${
                              isFav ? 'text-amber-400' : 'text-slate-600'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        )}

                        {group.isRanked && match.league && (
                          <span className="text-[10px] text-emerald-400 font-bold truncate max-w-[85px] bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                            {match.league}
                          </span>
                        )}

                        {match.iddaaCode && (
                          <span className="font-mono font-black text-amber-300 bg-amber-400/10 border border-amber-400/30 px-1.5 py-0.5 rounded text-[10px]">
                            #{match.iddaaCode}
                          </span>
                        )}

                        {liveState.isLive ? (
                          <span className={`flex items-center space-x-1 font-black text-[11px] px-2 py-0.5 rounded-md animate-pulse border ${
                            liveState.liveMinute === 'Devre Arası'
                              ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                              : 'text-rose-400 bg-rose-500/15 border-rose-500/30'
                          }`}>
                            <Radio className={`w-3 h-3 ${liveState.liveMinute === 'Devre Arası' ? 'text-amber-400' : 'text-rose-400'}`} />
                            <span>{liveState.liveMinute === 'Devre Arası' ? 'DEVRE ARASI' : `CANLI ${liveState.liveMinute}`}</span>
                          </span>
                        ) : (match.status === 'postponed' || (match as any).isPostponed) ? (
                          <span className="flex items-center space-x-1 text-amber-400 font-bold text-[11px] bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-md">
                            <span>Ertelendi</span>
                          </span>
                        ) : (
                          <span className="flex items-center space-x-1 text-emerald-400 font-semibold text-[11px] bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                            <Clock className="w-3 h-3 text-emerald-400" />
                            <span>{time} ({date})</span>
                          </span>
                        )}
                      </div>

                      {/* AI & Value Pill on top right */}
                      <div className="flex items-center space-x-1 shrink-0">
                        <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-black border ${sortPill.style}`}>
                          {sortPill.icon}
                          <span>{sortPill.label}</span>
                          <span className="font-mono">{sortPill.sub}</span>
                        </span>

                        {valueSummary.hasValue && valueSummary.bestValuePick && (
                          <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-black border bg-amber-500/15 text-amber-300 border-amber-500/40">
                            <Target className="w-2.5 h-2.5 text-amber-400" />
                            <span>+%{valueSummary.bestValuePick.edgePercent}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Team Names Side by Side (Ultra Sleek, Thin & Space-Saving) */}
                    <div
                      onClick={() => onSelectMatch(match)}
                      className="flex items-center justify-between gap-2 cursor-pointer py-0.5 hover:text-emerald-300 transition-colors min-w-0"
                    >
                      <div className="flex items-center space-x-1.5 min-w-0 truncate text-xs sm:text-sm font-black text-white">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: match.homeTeam.primaryColor || '#10b981' }}
                        />
                        <span className="truncate">{match.homeTeam.name}</span>
                        <span className="text-slate-500 font-bold text-[11px] shrink-0 px-0.5">-</span>
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: match.awayTeam.primaryColor || '#6366f1' }}
                        />
                        <span className="truncate text-slate-200">{match.awayTeam.name}</span>
                      </div>

                      {liveState.isLive && (
                        <div className="shrink-0 flex items-center space-x-1 font-mono font-black text-rose-400 text-xs bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded">
                          <span>{liveState.displayScore.home}</span>
                          <span>-</span>
                          <span>{liveState.displayScore.away}</span>
                        </div>
                      )}
                    </div>

                    {/* Row 2.5: Micro Analytics Strip (xG, KG %, 2.5Ü %) */}
                    <div className="flex items-center space-x-1.5 text-[10px] text-slate-400 font-medium px-0.5 overflow-hidden">
                      <span className="text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 shrink-0 truncate max-w-[150px]">
                        AI: {primaryPrediction.label} (%{primaryPrediction.confidence})
                      </span>
                      <span className="text-slate-600 shrink-0">•</span>
                      <span className="text-slate-300 font-mono shrink-0">
                        xG {analysis.expectedTotalGoals.toFixed(1)}
                      </span>
                      <span className="text-slate-600 shrink-0">•</span>
                      <span className="text-purple-300 font-mono shrink-0">
                        KG %{analysis.bttsYes}
                      </span>
                    </div>

                    {/* Row 3: Quick Odds Bar (8 columns: 7 odds + 1 detail button) */}
                    <div className="grid grid-cols-8 gap-1 pt-1">
                      {QUICK_ODDS_DEFS.map((def) => {
                        const { prob, odd } = def.getProbAndOdd(match, analysis);
                        const isSelected = betslipItems.some(
                          (item) => item.matchId === match.id && item.pickKey === def.key
                        );
                        const isValueOdd = valueSummary.hasValue && valueSummary.bestValuePick?.pickKey === def.key;
                        const isAIPick =
                          isQuickOddMatchingPick(def.key, sortPill.label) ||
                          isQuickOddMatchingPick(def.key, primaryPrediction.label);
                        const isCategoryTarget =
                          (selectedCategory === 'btts' && (def.key === 'bttsYes' || isAIPick)) ||
                          (selectedCategory === 'over25' && (def.key === 'over25' || isAIPick)) ||
                          (selectedCategory === 'banko' && isAIPick);

                        const option: BettingPickOption = {
                          key: def.key,
                          label: def.getFullLabel(match),
                          marketKey: def.key.startsWith('ms')
                            ? 'match_result'
                            : def.key.includes('25')
                            ? 'goals_25'
                            : 'btts',
                          marketName: def.marketName,
                          odd,
                          probability: prob
                        };

                        return (
                          <button
                            key={def.key}
                            type="button"
                            onClick={() => onToggleBetslip(match, option)}
                            title={`${def.getFullLabel(match)} - Oran: ${odd.toFixed(2)}${isAIPick ? ' • 🤖 Yapay Zeka Tercihi!' : ''}${isValueOdd ? ' • 🎯 Değer Bahsi!' : ''}${isCategoryTarget ? ' • ✨ Filtrelenen Tercih' : ''}`}
                            className={`relative flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg text-center transition-all cursor-pointer select-none active:scale-95 shadow-xs ${
                              isSelected
                                ? 'bg-emerald-500 text-slate-950 font-black ring-2 ring-emerald-300 shadow-md shadow-emerald-500/30'
                                : isCategoryTarget
                                ? selectedCategory === 'btts'
                                  ? 'bg-purple-950/70 text-purple-200 border border-purple-400/80 ring-1 ring-purple-400'
                                  : selectedCategory === 'banko'
                                  ? 'bg-emerald-950/70 text-emerald-200 border-2 border-emerald-400 ring-1 ring-emerald-400 font-black shadow-sm'
                                  : 'bg-amber-950/70 text-amber-200 border border-amber-400/80 ring-1 ring-amber-400'
                                : isValueOdd
                                ? 'bg-amber-950/40 text-amber-200 border border-amber-500/60 ring-1 ring-amber-400/50'
                                : isAIPick
                                ? 'bg-emerald-950/70 text-emerald-200 border-2 border-emerald-400/90 ring-1 ring-emerald-400 font-black shadow-sm'
                                : 'bg-slate-950/90 hover:bg-slate-800 text-slate-200 border border-slate-800/80'
                            }`}
                          >
                            {(isAIPick || isCategoryTarget || isValueOdd) && !isSelected && (
                              <span className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full shadow-sm ring-1 ring-white/60 ${
                                isCategoryTarget && selectedCategory === 'btts'
                                  ? 'bg-purple-400 shadow-purple-400'
                                  : isValueOdd
                                  ? 'bg-amber-400 shadow-amber-400'
                                  : 'bg-emerald-400 shadow-emerald-400'
                              }`} />
                            )}
                            <span
                              className={`text-[8.5px] uppercase tracking-wider font-extrabold leading-none mb-0.5 ${
                                isSelected
                                  ? 'text-slate-950'
                                  : isCategoryTarget
                                  ? selectedCategory === 'btts'
                                    ? 'text-purple-300'
                                    : selectedCategory === 'banko'
                                    ? 'text-emerald-300 font-black'
                                    : 'text-amber-300'
                                  : isAIPick
                                  ? 'text-emerald-300 font-black'
                                  : 'text-slate-400'
                              }`}
                            >
                              {def.key === 'under25' ? 'Alt' : def.key === 'over25' ? 'Üst' : def.key === 'bttsYes' ? 'Var' : def.key === 'bttsNo' ? 'Yok' : def.shortLabel}
                            </span>
                            <span
                              className={`font-mono text-xs font-black leading-none ${
                                isSelected
                                  ? 'text-slate-950 font-black'
                                  : isAIPick || isCategoryTarget
                                  ? 'text-emerald-300 font-black'
                                  : 'text-white'
                              }`}
                            >
                              {odd.toFixed(2)}
                            </span>
                          </button>
                        );
                      })}

                      {/* Detail button (+24) */}
                      <button
                        type="button"
                        onClick={() => onSelectMatch(match)}
                        className="flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 text-emerald-400 border border-slate-800/80 text-xs font-bold font-mono cursor-pointer active:scale-95 transition-all"
                        title="Tüm Oranlar & Analiz"
                      >
                        <span className="text-[8px] text-slate-400 leading-none mb-0.5">TÜM</span>
                        <span className="text-[11px] text-emerald-400 font-black leading-none">+24</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {matches.length > visibleCount && (
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + 80)}
            className="w-full sm:w-auto px-6 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 hover:border-emerald-500/50 hover:bg-slate-800 text-white font-black text-xs shadow-lg active:scale-95 transition-all cursor-pointer flex items-center justify-center space-x-2"
          >
            <span>Daha Fazla Maç Göster (+80)</span>
            <span className="text-[10px] font-mono text-emerald-400 font-bold">
              ({visibleMatches.length} / {matches.length})
            </span>
          </button>
          {matches.length > visibleCount + 80 && (
            <button
              type="button"
              onClick={() => setVisibleCount(matches.length)}
              className="text-xs text-slate-400 hover:text-white underline cursor-pointer py-1"
            >
              Tümünü Göster ({matches.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
};
