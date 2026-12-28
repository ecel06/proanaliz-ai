// src/utils/couponEngine.ts
// Intelligent daily coupon generation and live outcome tracking engine for ProAnaliz AI

import { Match, MatchAnalysis } from '../types';
import { getMatchIddaaCode } from './iddaaHelper';
import { formatDynamicMatchTime, isMatchOnDateFilter } from './dateHelper';
import { getMatchLiveState, parseMatchKickoffEpoch } from './liveMatchHelper';
import { resolveMarketOdd } from './oddsHelper';

export type PickStatus = 'upcoming' | 'live' | 'won' | 'lost';
export type LiveTendency = 'winning' | 'losing';
export type CouponStatus = 'won' | 'lost' | 'pending';
export type CouponDayFilter = 'today' | 'yesterday' | 'all';

export interface CouponMatchItem {
  id: string;
  matchId: string;
  match: Match;
  homeTeamName: string;
  awayTeamName: string;
  league: string;
  iddaaCode: string;
  matchTimeText: string;
  pickLabel: string;
  pickType: 'ms1' | 'ms2' | 'msX' | 'over15' | 'under15' | 'over25' | 'under25' | 'over35' | 'under35' | 'btts' | 'htft' | 'cs1X' | 'csX2' | 'cs12';
  odd: number;
  confidence: number;
  reasoning: string;
  // Dynamic Live / Finished Outcome
  matchStatus: 'upcoming' | 'live' | 'finished';
  pickStatus: PickStatus;
  liveTendency?: LiveTendency;
  currentScore: { home: number; away: number };
  liveMinute?: string;
}

export interface CuratedCoupon {
  id: 'banko' | 'ideal' | 'surpriz';
  title: string;
  shortTitle: string;
  badge: string;
  riskRating: 'Düşük Risk' | 'Dengeli Değer' | 'Yüksek Oran';
  description: string;
  accentColor: string;
  borderColor: string;
  badgeBg: string;
  badgeText: string;
  glowColor: string;
  items: CouponMatchItem[];
  totalOdds: number;
  avgConfidence: number;
  // Outcome state
  status: CouponStatus;
  wonCount: number;
  lostCount: number;
  liveCount: number;
  upcomingCount: number;
  totalCount: number;
}

/**
 * Evaluates whether a specific betting pick won, lost, is live, or upcoming.
 */
export function evaluatePickStatus(
  pickType: CouponMatchItem['pickType'],
  match: Match,
  now?: Date
): {
  matchStatus: 'upcoming' | 'live' | 'finished';
  pickStatus: PickStatus;
  liveTendency?: LiveTendency;
  score: { home: number; away: number; htHome?: number; htAway?: number };
  liveMinute?: string;
} {
  const liveState = getMatchLiveState(match, now);
  const { isLive, isFinished, isUpcoming, displayScore, liveMinute } = liveState;
  const home = displayScore.home;
  const away = displayScore.away;
  const totalGoals = home + away;

  let matchStatus: 'upcoming' | 'live' | 'finished' = 'upcoming';
  if (isFinished) {
    matchStatus = 'finished';
  } else if (isLive) {
    matchStatus = 'live';
  }

  let pickStatus: PickStatus = 'upcoming';
  let liveTendency: LiveTendency | undefined;

  if (isUpcoming) {
    pickStatus = 'upcoming';
  } else {
    switch (pickType) {
      case 'ms1':
        if (isFinished) {
          pickStatus = home > away ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = home > away ? 'winning' : 'losing';
        }
        break;

      case 'ms2':
        if (isFinished) {
          pickStatus = away > home ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = away > home ? 'winning' : 'losing';
        }
        break;

      case 'msX':
        if (isFinished) {
          pickStatus = home === away ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = home === away ? 'winning' : 'losing';
        }
        break;

      case 'over25':
        // Over 2.5 is guaranteed won once 3 goals are scored even if live!
        if (totalGoals > 2.5) {
          pickStatus = 'won';
        } else if (isFinished) {
          pickStatus = 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = 'losing';
        }
        break;

      case 'over15':
        if (totalGoals > 1.5) {
          pickStatus = 'won';
        } else if (isFinished) {
          pickStatus = 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = 'losing';
        }
        break;

      case 'under15':
        if (totalGoals >= 2) {
          pickStatus = 'lost';
        } else if (isFinished) {
          pickStatus = 'won';
        } else {
          pickStatus = 'live';
          liveTendency = 'winning';
        }
        break;

      case 'over35':
        if (totalGoals > 3.5) {
          pickStatus = 'won';
        } else if (isFinished) {
          pickStatus = 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = 'losing';
        }
        break;

      case 'under35':
        if (totalGoals >= 4) {
          pickStatus = 'lost';
        } else if (isFinished) {
          pickStatus = 'won';
        } else {
          pickStatus = 'live';
          liveTendency = 'winning';
        }
        break;

      case 'under25':
        if (totalGoals >= 3) {
          pickStatus = 'lost';
        } else if (isFinished) {
          pickStatus = 'won';
        } else {
          pickStatus = 'live';
          liveTendency = 'winning';
        }
        break;

      case 'btts': // Karşılıklı Gol Var
        if (home > 0 && away > 0) {
          pickStatus = 'won';
        } else if (isFinished) {
          pickStatus = 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = 'losing';
        }
        break;

      case 'htft': // İY 0 / MS 1
        if (isFinished) {
          const htDraw = displayScore.htHome !== undefined && displayScore.htHome === displayScore.htAway;
          const ftHomeWin = home > away;
          pickStatus = htDraw && ftHomeWin ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          if (displayScore.htHome !== undefined && displayScore.htAway !== undefined) {
            liveTendency =
              displayScore.htHome === displayScore.htAway && home > away ? 'winning' : 'losing';
          } else {
            liveTendency = home === away ? 'winning' : 'losing';
          }
        }
        break;

      case 'cs1X': // 1X Çifte Şans
        if (isFinished) {
          pickStatus = home >= away ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = home >= away ? 'winning' : 'losing';
        }
        break;

      case 'csX2': // X2 Çifte Şans
        if (isFinished) {
          pickStatus = away >= home ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = away >= home ? 'winning' : 'losing';
        }
        break;

      case 'cs12': // 12 Çifte Şans
        if (isFinished) {
          pickStatus = home !== away ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = home !== away ? 'winning' : 'losing';
        }
        break;

      default:
        if (isFinished) {
          pickStatus = home > away ? 'won' : 'lost';
        } else {
          pickStatus = 'live';
          liveTendency = home > away ? 'winning' : 'losing';
        }
    }
  }

  return {
    matchStatus,
    pickStatus,
    liveTendency,
    score: displayScore,
    liveMinute
  };
}

interface DynamicPickCandidate {
  match: Match;
  pickLabel: string;
  pickType: CouponMatchItem['pickType'];
  odd: number;
  confidence: number;
  reasoning: string;
  scoreRank: number;
}

function resolveBestCandidateForTier(
  match: Match,
  analysis: MatchAnalysis,
  tier: 'banko' | 'ideal' | 'surpriz'
): DynamicPickCandidate | null {
  const candidates: Array<{
    pickType: CouponMatchItem['pickType'];
    oddKey: string;
    pickLabel: string;
    prob: number;
    reasoning: string;
  }> = [
    {
      pickType: 'ms1',
      oddKey: 'ms1',
      pickLabel: `MS 1 (${match.homeTeam.shortName || match.homeTeam.name})`,
      prob: analysis.ms1,
      reasoning: `${match.homeTeam.name} saha ve xG avantajıyla (%${analysis.ms1}) maçın favorisi.`
    },
    {
      pickType: 'ms2',
      oddKey: 'ms2',
      pickLabel: `MS 2 (${match.awayTeam.shortName || match.awayTeam.name})`,
      prob: analysis.ms2,
      reasoning: `${match.awayTeam.name} deplasman formu ve hücum verimliliğiyle (%${analysis.ms2}) öne çıkıyor.`
    },
    {
      pickType: 'msX',
      oddKey: 'msX',
      pickLabel: 'MS X (Beraberlik)',
      prob: analysis.msX,
      reasoning: `İki takımın güç dengesi ve düşük fark beklentisi beraberliği (%${analysis.msX}) öne çıkarıyor.`
    },
    {
      pickType: 'over25',
      oddKey: 'over25',
      pickLabel: '2.5 Gol Üst',
      prob: analysis.over25,
      reasoning: `Beklenen toplam gol (${analysis.expectedTotalGoals} xG) yüksek; tempolu ve gollü maç beklentisi.`
    },
    {
      pickType: 'under25',
      oddKey: 'under25',
      pickLabel: '2.5 Gol Alt',
      prob: analysis.under25,
      reasoning: `Savunma kurguları ve kontrollü tempo nedeniyle 2.5 Alt (%${analysis.under25}) güvenli görünüyor.`
    },
    {
      pickType: 'btts',
      oddKey: 'bttsYes',
      pickLabel: 'KG Var (Karşılıklı Gol)',
      prob: analysis.bttsYes,
      reasoning: `Her iki takımın da gol bulma potansiyeli (%${analysis.bttsYes}) yüksek.`
    },
    {
      pickType: 'over15',
      oddKey: 'over15',
      pickLabel: '1.5 Gol Üst',
      prob: analysis.over15,
      reasoning: `Maçta en az 2 gol çıkma olasılığı (%${analysis.over15}) kasa güvenliği sağlıyor.`
    },
    {
      pickType: 'cs1X',
      oddKey: 'dc_1x',
      pickLabel: `1X Çifte Şans (${match.homeTeam.shortName || match.homeTeam.name})`,
      prob: Math.min(94, Math.round(analysis.ms1 + analysis.msX * 0.95)),
      reasoning: `${match.homeTeam.name} iç sahada yenilgiye kapalı kurgusu ve yüksek direnciyle (%${Math.min(94, Math.round(analysis.ms1 + analysis.msX * 0.95))}) öne çıkıyor.`
    },
    {
      pickType: 'csX2',
      oddKey: 'dc_x2',
      pickLabel: `X2 Çifte Şans (${match.awayTeam.shortName || match.awayTeam.name})`,
      prob: Math.min(94, Math.round(analysis.ms2 + analysis.msX * 0.95)),
      reasoning: `${match.awayTeam.name} deplasmanda puan çıkarma potansiyeliyle (%${Math.min(94, Math.round(analysis.ms2 + analysis.msX * 0.95))}) kasa güvenliği sunuyor.`
    }
  ];

  const enriched = candidates.map(c => {
    const resolved = resolveMarketOdd(match, c.oddKey, c.prob);
    return { ...c, odd: resolved.odd, isOfficial: resolved.isOfficial };
  });

  if (tier === 'banko') {
    // Banko seçimleri: %70+ kazanma ihtimalli, 1.15–1.38 aralığında düşük riskli kasa seçimleri
    const bankoMatches = enriched
      .filter(c => c.prob >= 70 && c.odd >= 1.15 && c.odd <= 1.38)
      .sort((a, b) => (b.prob + (b.isOfficial ? 8 : 0)) - (a.prob + (a.isOfficial ? 8 : 0)));
    const fallbackBanko = enriched
      .filter(c => c.prob >= 62 && c.odd >= 1.14 && c.odd <= 1.44)
      .sort((a, b) => (b.prob + (b.isOfficial ? 6 : 0)) - (a.prob + (a.isOfficial ? 6 : 0)));
    const pick = bankoMatches[0] || fallbackBanko[0] || enriched.sort((a, b) => b.prob - a.prob)[0];
    if (!pick) return null;
    return {
      match,
      pickLabel: pick.pickLabel,
      pickType: pick.pickType,
      odd: pick.odd,
      confidence: pick.prob,
      reasoning: pick.reasoning,
      scoreRank: pick.prob + (pick.isOfficial ? 12 : 0)
    };
  }

  if (tier === 'ideal') {
    // İdeal seçimleri: 1.50–2.15 aralığında, Banko'dan kesinlikle yüksek oranlı dengeli tercihler
    const idealMatches = enriched
      .filter(c => c.prob >= 52 && c.odd >= 1.50 && c.odd <= 2.15)
      .sort((a, b) => {
        const sA = (a.prob / 100) * a.odd * 50 + (a.isOfficial ? 14 : 0) + (a.odd >= 1.58 && a.odd <= 1.98 ? 8 : 0);
        const sB = (b.prob / 100) * b.odd * 50 + (b.isOfficial ? 14 : 0) + (b.odd >= 1.58 && b.odd <= 1.98 ? 8 : 0);
        return sB - sA;
      });
    const fallbackIdeal = enriched
      .filter(c => c.prob >= 45 && c.odd >= 1.45 && c.odd <= 2.35)
      .sort((a, b) => {
        const sA = (a.prob / 100) * a.odd * 45 + (a.isOfficial ? 10 : 0);
        const sB = (b.prob / 100) * b.odd * 45 + (b.isOfficial ? 10 : 0);
        return sB - sA;
      });
    const pick = idealMatches[0] || fallbackIdeal[0];
    if (!pick) return null;
    return {
      match,
      pickLabel: pick.pickLabel,
      pickType: pick.pickType,
      odd: pick.odd,
      confidence: pick.prob,
      reasoning: pick.reasoning,
      scoreRank: (pick.prob / 100) * pick.odd * 50 + (pick.isOfficial ? 14 : 0) + (pick.odd >= 1.58 && pick.odd <= 1.98 ? 8 : 0)
    };
  }

  // surpriz: Yüksek oran öncelikli — 1.85–3.60 arası mantıklı EV seçimleri (uçuk imkansız oranlara kaçmaz)
  const surprizMatches = enriched
    .filter(c => c.odd >= 1.85 && c.odd <= 3.60 && c.prob >= 42)
    .sort((a, b) => {
      const evA = (a.prob / 100) * a.odd * 40 + a.odd * 6 + (a.isOfficial ? 10 : 0);
      const evB = (b.prob / 100) * b.odd * 40 + b.odd * 6 + (b.isOfficial ? 10 : 0);
      return evB - evA;
    });
  const fallbackSurpriz = enriched
    .filter(c => c.odd >= 1.70 && c.odd <= 4.20 && c.prob >= 35)
    .sort((a, b) => ((b.prob / 100) * b.odd * 35 + (b.isOfficial ? 8 : 0)) - ((a.prob / 100) * a.odd * 35 + (a.isOfficial ? 8 : 0)));
  const lastResortSurpriz = [...enriched]
    .filter(c => c.odd >= 1.50 && c.odd <= 3.50)
    .sort((a, b) => Math.abs(a.odd - 2.30) - Math.abs(b.odd - 2.30) || b.prob - a.prob);
  const pick = surprizMatches[0] || fallbackSurpriz[0] || lastResortSurpriz[0] || [...enriched].sort((a, b) => Math.abs(a.odd - 2.30) - Math.abs(b.odd - 2.30))[0];
  if (!pick) return null;
  return {
    match,
    pickLabel: pick.pickLabel,
    pickType: pick.pickType,
    odd: pick.odd,
    confidence: pick.prob,
    reasoning: pick.reasoning,
    scoreRank: (pick.prob / 100) * pick.odd * 40 + pick.odd * 6 + (pick.isOfficial ? 10 : 0)
  };
}

function finalizeCoupon(
  id: CuratedCoupon['id'],
  title: string,
  shortTitle: string,
  badge: string,
  riskRating: CuratedCoupon['riskRating'],
  description: string,
  accentColor: string,
  borderColor: string,
  badgeBg: string,
  badgeText: string,
  glowColor: string,
  prefix: string,
  rawPicks: DynamicPickCandidate[],
  now: Date
): CuratedCoupon {
  const items: CouponMatchItem[] = rawPicks.map((raw, idx) => {
    const outcome = evaluatePickStatus(raw.pickType, raw.match, now);
    return {
      id: `${prefix}_${idx + 1}`,
      matchId: raw.match.id,
      match: raw.match,
      homeTeamName: raw.match.homeTeam.name,
      awayTeamName: raw.match.awayTeam.name,
      league: raw.match.league,
      iddaaCode: raw.match.iddaaCode || getMatchIddaaCode(raw.match),
      matchTimeText: formatDynamicMatchTime(raw.match, now),
      pickLabel: raw.pickLabel,
      pickType: raw.pickType,
      odd: raw.odd,
      confidence: raw.confidence,
      reasoning: raw.reasoning,
      matchStatus: outcome.matchStatus,
      pickStatus: outcome.pickStatus,
      liveTendency: outcome.liveTendency,
      currentScore: { home: outcome.score.home, away: outcome.score.away },
      liveMinute: outcome.liveMinute
    };
  });

  const totalOdds = Number(items.reduce((acc, item) => acc * item.odd, 1).toFixed(2));
  const avgConfidence = Math.round(items.reduce((acc, item) => acc + item.confidence, 0) / (items.length || 1));
  const wonCount = items.filter(p => p.pickStatus === 'won').length;
  const lostCount = items.filter(p => p.pickStatus === 'lost').length;
  const liveCount = items.filter(p => p.pickStatus === 'live').length;
  const upcomingCount = items.filter(p => p.pickStatus === 'upcoming').length;

  let status: CouponStatus = 'pending';
  if (lostCount > 0) status = 'lost';
  else if (wonCount === items.length && items.length > 0) status = 'won';

  return {
    id,
    title,
    shortTitle,
    badge,
    riskRating,
    description,
    accentColor,
    borderColor,
    badgeBg,
    badgeText,
    glowColor,
    items,
    totalOdds,
    avgConfidence,
    status,
    wonCount,
    lostCount,
    liveCount,
    upcomingCount,
    totalCount: items.length
  };
}

/**
 * Curates 3 live AI coupons dynamically from active bulletin matches + Poisson analyses + official İddaa odds.
 */
export const MIN_CONFIDENCE = 75;
export const MIN_CONFIDENCE_IDEAL = 65;
export const MIN_ODD_BANKO = 1.18;
export const MIN_ODD_IDEAL = 1.42;
export const MIN_ODD = 1.5;
export const MAX_ODD_BANKO_IDEAL = 3.5;
export const MAX_ODD_SURPRIZ = 8;
export const MIN_CONFIDENCE_SURPRIZ = 55;

export function generateCuratedCoupons(
  allMatches: Match[],
  analysesMap: Map<string, MatchAnalysis>,
  now: Date = new Date(),
  selectedDay: CouponDayFilter = 'today'
): CuratedCoupon[] {
  let candidatePool: Match[] = [];

  if (selectedDay === 'yesterday') {
    // Dünün AI kuponları dünün kendi maçlarından; bitmiş maç şartı esnetilerek son 48 saatteki maçlardan da aday havuzu oluşturulur
    candidatePool = allMatches.filter(
      m => isMatchOnDateFilter(m, 'yesterday', now) || (now.getTime() - parseMatchKickoffEpoch(m) < 48 * 3600 * 1000 && now.getTime() - parseMatchKickoffEpoch(m) > 0)
    );
    if (candidatePool.length === 0) {
      candidatePool = allMatches.filter(m => {
        const epoch = parseMatchKickoffEpoch(m);
        const diff = now.getTime() - epoch;
        return diff >= 0 && diff <= 48 * 3600 * 1000;
      });
    }
    if (candidatePool.length < 6) {
      const recentFinished = allMatches
        .filter(m => {
          const st = getMatchLiveState(m, now);
          const diff = now.getTime() - parseMatchKickoffEpoch(m);
          return st.isFinished && diff >= 0 && diff <= 7 * 24 * 3600 * 1000;
        })
        .sort((a, b) => parseMatchKickoffEpoch(b) - parseMatchKickoffEpoch(a));
      if (recentFinished.length > candidatePool.length) {
        candidatePool = recentFinished.slice(0, 60);
      }
    }
  } else if (selectedDay === 'today') {
    // Bugünün kuponları canlı, oynanacak veya bugünkü maçları hedefler — asla günler öncesinin bayat bültenine düşmez
    const todayMatches = allMatches.filter(m => isMatchOnDateFilter(m, 'today', now));
    const playable = todayMatches.filter(m => {
      const st = getMatchLiveState(m, now);
      return st.isUpcoming || st.isLive;
    });
    candidatePool = playable.length >= 6 ? playable : todayMatches;
    if (candidatePool.length < 6) {
      const recentCutoff = now.getTime() - 18 * 60 * 60 * 1000;
      const futureOrLive = allMatches.filter(m => {
        const st = getMatchLiveState(m, now);
        if (st.isUpcoming || st.isLive) return true;
        const rawDate = m.utcDate || m.date;
        const ts = rawDate ? new Date(rawDate).getTime() : 0;
        return Number.isFinite(ts) && ts >= recentCutoff;
      });
      if (futureOrLive.length > candidatePool.length) {
        candidatePool = futureOrLive;
      }
    }
  } else {
    candidatePool = allMatches;
  }

  if (candidatePool.length === 0 && selectedDay !== 'today' && selectedDay !== 'yesterday') {
    candidatePool = allMatches;
  }

  // Resmi İddaa oranlı maçları öne al (yetersizse geri kalanları sona ekle)
  const officialPool = candidatePool.filter(
    m => m.odds && (Number(m.odds.ms1) > 1.01 || Number(m.odds.over25) > 1.01 || Number(m.odds.bttsYes) > 1.01)
  );
  if (officialPool.length >= 12) {
    candidatePool = officialPool;
  } else if (officialPool.length > 0) {
    const officialIds = new Set(officialPool.map(m => m.id));
    candidatePool = [...officialPool, ...candidatePool.filter(m => !officialIds.has(m.id))];
  }

  const usedMatchIds = new Set<string>();
  const pickTierMatches = (
    tier: 'banko' | 'ideal' | 'surpriz',
    count: number,
    preferredFilter: (p: DynamicPickCandidate) => boolean
  ): DynamicPickCandidate[] => {
    const scored: DynamicPickCandidate[] = [];
    for (const m of candidatePool) {
      if (usedMatchIds.has(m.id)) continue;
      const a = analysesMap.get(m.id);
      if (!a) continue;
      const cand = resolveBestCandidateForTier(m, a, tier);
      if (cand) scored.push(cand);
    }
    scored.sort((a, b) => b.scoreRank - a.scoreRank);

    // Select preferred tier picks first, then fill any remaining slots up to `count` while preserving tier bounds
    const preferred = scored.filter(preferredFilter);
    const preferredIds = new Set(preferred.map(p => p.match.id));
    const extras = scored.filter(p => !preferredIds.has(p.match.id));
    let chosen = [...preferred, ...extras].slice(0, count);

    // Eğer havuzda kullanılmamış maç yeterli değilse, kuponun boş/eksik kalmaması için havuzdaki diğer maçlarla tamamla
    if (chosen.length < count) {
      const chosenIds = new Set(chosen.map(c => c.match.id));
      const reuseScored: DynamicPickCandidate[] = [];
      for (const m of candidatePool) {
        if (chosenIds.has(m.id)) continue;
        const a = analysesMap.get(m.id);
        if (!a) continue;
        const cand = resolveBestCandidateForTier(m, a, tier);
        if (cand) reuseScored.push(cand);
      }
      reuseScored.sort((a, b) => b.scoreRank - a.scoreRank);
      chosen = [...chosen, ...reuseScored].slice(0, count);
    }

    chosen.forEach(c => usedMatchIds.add(c.match.id));
    return chosen;
  };

  const finalBanko = pickTierMatches(
    'banko',
    3,
    p => p.confidence >= 70 && p.odd >= 1.15 && p.odd <= 1.38
  );
  const finalIdeal = pickTierMatches(
    'ideal',
    3,
    p => p.confidence >= 52 && p.odd >= 1.50 && p.odd <= 2.15
  );
  const finalSurpriz = pickTierMatches(
    'surpriz',
    4,
    p => p.confidence >= 42 && p.odd >= 1.85 && p.odd <= 3.60
  );

  const dayTitleSuffix = selectedDay === 'today' ? ' (Bugün)' : selectedDay === 'yesterday' ? ' (Dün)' : '';

  return [
    finalizeCoupon(
      'banko',
      `Günün Banko Kuponu${dayTitleSuffix}`,
      `Banko Kupon${dayTitleSuffix}`,
      'YÜKSEK GÜVEN',
      'Düşük Risk',
      'Canlı bültende Poisson & form modeline göre kazanma olasılığı en yüksek seçimler.',
      'text-emerald-400',
      'border-emerald-500/40 hover:border-emerald-400',
      'bg-emerald-500/15 border border-emerald-500/40',
      'text-emerald-300',
      'shadow-emerald-950/40',
      'b',
      finalBanko,
      now
    ),
    finalizeCoupon(
      'ideal',
      `Günün İdeal Kuponu${dayTitleSuffix}`,
      `İdeal Kupon${dayTitleSuffix}`,
      'DENGELİ DEĞER',
      'Dengeli Değer',
      'Canlı oran/olasılık dengesinde gol ve taraf bahislerinden derlenen günlük ideal kupon.',
      'text-amber-400',
      'border-amber-500/40 hover:border-amber-400',
      'bg-amber-500/15 border border-amber-500/40',
      'text-amber-300',
      'shadow-amber-950/40',
      'i',
      finalIdeal,
      now
    ),
    finalizeCoupon(
      'surpriz',
      `Günün Sürpriz Kuponu${dayTitleSuffix}`,
      `Sürpriz Kupon${dayTitleSuffix}`,
      'YÜKSEK ORAN',
      'Yüksek Oran',
      'Resmi yüksek oranlarda beklenen değeri öne çıkan sürpriz ve beraberlik tercihleri.',
      'text-purple-400',
      'border-purple-500/40 hover:border-purple-400',
      'bg-purple-500/15 border border-purple-500/40',
      'text-purple-300',
      'shadow-purple-950/40',
      's',
      finalSurpriz,
      now
    )
  ];
}

export function getIstanbulDateKeyFrontend(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Re-evaluates previously locked AI coupon snapshots against live/finished bulletin matches
 * without modifying any originally locked pick or odd.
 */
export function rehydrateSnapshotCoupons(
  snapshotCoupons: CuratedCoupon[],
  allMatches: Match[],
  now: Date = new Date()
): CuratedCoupon[] {
  if (!Array.isArray(snapshotCoupons) || snapshotCoupons.length === 0) return [];
  const norm = (s?: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  return snapshotCoupons.map((coupon) => {
    const updatedItems: CouponMatchItem[] = (coupon.items || []).map((item) => {
      const ih = norm(item.homeTeamName || item.match?.homeTeam?.name);
      const ia = norm(item.awayTeamName || item.match?.awayTeam?.name);
      const liveMatch =
        allMatches.find((m) => {
          if (String(m.id) === String(item.matchId)) return true;
          if (!ih || !ia) return false;
          return norm(m.homeTeam?.name) === ih && norm(m.awayTeam?.name) === ia;
        }) || item.match;
      if (!liveMatch) return item;
      const outcome = evaluatePickStatus(item.pickType, liveMatch, now);
      return {
        ...item,
        match: liveMatch,
        matchStatus: outcome.matchStatus,
        pickStatus: outcome.pickStatus,
        liveTendency: outcome.liveTendency,
        currentScore: { home: outcome.score.home, away: outcome.score.away },
        liveMinute: outcome.liveMinute,
      };
    });

    const wonCount = updatedItems.filter((p) => p.pickStatus === 'won').length;
    const lostCount = updatedItems.filter((p) => p.pickStatus === 'lost').length;
    const liveCount = updatedItems.filter((p) => p.pickStatus === 'live').length;
    const upcomingCount = updatedItems.filter((p) => p.pickStatus === 'upcoming').length;

    let status: CouponStatus = 'pending';
    if (lostCount > 0) status = 'lost';
    else if (wonCount === updatedItems.length && updatedItems.length > 0) status = 'won';

    return {
      ...coupon,
      items: updatedItems,
      wonCount,
      lostCount,
      liveCount,
      upcomingCount,
      totalCount: updatedItems.length,
      status,
    };
  });
}
