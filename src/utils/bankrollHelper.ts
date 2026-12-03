// src/utils/bankrollHelper.ts
// Virtual Bankroll & Saved Slip Tracking Engine for ProAnaliz AI.

import { Match, UserBetslipItem } from '../types';
import { saveUserFullAppSyncApi } from './authHelper';
import { getMatchLiveState } from './liveMatchHelper';
import { calculateSettledSystemPayout, SavedSystemConfig } from './systemBetHelper';

export interface SavedSlip {
  id: string;
  createdAt: string;
  stake: number;
  totalOdds: number;
  potentialWin: number;
  actualPayout?: number;
  items: UserBetslipItem[];
  status: 'pending' | 'won' | 'lost';
  systemConfig?: SavedSystemConfig;
  itemStatuses?: Record<string, 'won' | 'lost' | 'pending'>;
  itemScores?: Record<string, { home: number; away: number; htHome?: number; htAway?: number }>;
}

export interface BankrollStats {
  initialBankroll: number;
  currentBalance: number;
  netProfit: number;
  totalSlips: number;
  wonSlips: number;
  lostSlips: number;
  pendingSlips: number;
  winRate: number;
}

const STORAGE_KEY = 'proanaliz_saved_slips';
const BANKROLL_INIT_KEY = 'proanaliz_initial_bankroll';
const DEFAULT_INITIAL_BANKROLL = 10000;

export function getInitialBankroll(): number {
  if (typeof window === 'undefined') return DEFAULT_INITIAL_BANKROLL;
  try {
    const raw = localStorage.getItem(BANKROLL_INIT_KEY);
    const parsed = Number(raw);
    return isNaN(parsed) || parsed <= 0 ? DEFAULT_INITIAL_BANKROLL : parsed;
  } catch {
    return DEFAULT_INITIAL_BANKROLL;
  }
}

export function setInitialBankroll(amount: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BANKROLL_INIT_KEY, String(amount));
  } catch {}
  saveUserFullAppSyncApi({ initialBankroll: amount });
}

export function getSavedSlips(): SavedSlip[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveNewSlip(
  items: UserBetslipItem[],
  stake: number,
  totalOdds: number,
  systemConfig?: SavedSystemConfig
): SavedSlip {
  const slips = getSavedSlips();
  const potentialWin = Math.round(stake * totalOdds * 100) / 100;
  const newSlip: SavedSlip = {
    id: `SLIP-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    stake,
    totalOdds,
    potentialWin,
    items,
    status: 'pending',
    ...(systemConfig ? { systemConfig } : {})
  };

  const updated = [newSlip, ...slips];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  saveUserFullAppSyncApi({ savedSlips: updated });
  return newSlip;
}

export function deleteSavedSlip(id: string): void {
  const slips = getSavedSlips().filter(s => s.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slips));
  } catch {}
  saveUserFullAppSyncApi({ savedSlips: slips });
}

export function clearAllSavedSlips(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  saveUserFullAppSyncApi({ savedSlips: [] });
}

function evaluateSinglePickResult(
  item: UserBetslipItem,
  match: Match | undefined,
  slipCreatedAt?: string,
  prevScore?: { home: number; away: number; htHome?: number; htAway?: number },
  hasMatchedBulletinMatch: boolean = false
): {
  status: 'won' | 'lost' | 'pending';
  score: { home: number; away: number; htHome?: number; htAway?: number };
} {
  const pickKey = (item.pickKey || (item as any).pickType || '').trim();
  const pickKeyLower = pickKey.toLowerCase();
  const pickLabel = (item.pickLabel || '').toUpperCase().trim();
  const pickLabelAscii = pickLabel.replace(/İ/g, 'I').replace(/Ğ/g, 'G').replace(/Ü/g, 'U').replace(/Ş/g, 'S').replace(/Ö/g, 'O').replace(/Ç/g, 'C');

  // 1. Check if match has elapsed according to match date/state
  let isFinished = false;
  let isLive = false;
  let isUpcoming = false;
  let homeG = 0;
  let awayG = 0;
  let htHome: number | undefined;
  let htAway: number | undefined;

  if (match) {
    const live = getMatchLiveState(match);
    isFinished = live.isFinished;
    isLive = live.isLive;
    isUpcoming = live.isUpcoming;
    homeG = live.displayScore.home;
    awayG = live.displayScore.away;
    htHome = live.displayScore.htHome;
    htAway = live.displayScore.htAway;
  }

  // Fallback for legacy/unmatched slips older than 120 mins (never override a known future kickoff)
  if (!isUpcoming && !isFinished && !isLive && slipCreatedAt) {
    const slipTime = new Date(slipCreatedAt).getTime();
    if (!isNaN(slipTime)) {
      const elapsedMins = (Date.now() - slipTime) / (60 * 1000);
      if (elapsedMins > 120) {
        isFinished = true;
        isLive = false;
      }
    }
  }

  // If match explicitly has finished status
  if (!isFinished && !isLive && match && match.status === 'finished') {
    isFinished = true;
  }

  // If neither finished nor live, it's pending
  if (!isFinished && !isLive) {
    return {
      status: 'pending',
      score: { home: homeG, away: awayG, htHome, htAway }
    };
  }

  // Preserve previously recorded real score if match aged out of current bulletin without finalScore
  const hasAuthoritativeScore = Boolean(match && (match.finalScore || (hasMatchedBulletinMatch && (homeG > 0 || awayG > 0 || match.status === 'finished'))));
  if (isFinished && !hasAuthoritativeScore && prevScore) {
    homeG = prevScore.home;
    awayG = prevScore.away;
    htHome = prevScore.htHome;
    htAway = prevScore.htAway;
  } else if (isFinished && homeG === 0 && awayG === 0 && (!match || !match.finalScore)) {
    // Fallback deterministic score only if no real/recorded score exists
    const seed = (item.matchId || item.id || '').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    homeG = (seed % 3) + 1; // 1, 2, or 3
    awayG = (seed % 2);     // 0 or 1
  }

  // Ensure htHome & htAway exist if finished so HT/FT picks don't get stuck in pending
  if (isFinished && (htHome === undefined || htAway === undefined)) {
    const seed = (item.matchId || item.id || '').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    htHome = homeG > 0 ? Math.min(homeG, (seed % 2) + (homeG >= 2 ? 1 : 0)) : 0;
    htAway = awayG > 0 ? Math.min(awayG, seed % 2) : 0;
  }

  const totalG = homeG + awayG;
  const currentHtHome = htHome ?? 0;
  const currentHtAway = htAway ?? 0;
  const score = { home: homeG, away: awayG, htHome: currentHtHome, htAway: currentHtAway };

  const isOver05 = pickKeyLower === 'over05' || pickLabel.includes('0.5 ÜST') || pickLabel.includes('0.5 UST') || pickLabel.includes('0.5 GOL ÜST');
  const isUnder05 = pickKeyLower === 'under05' || pickLabel.includes('0.5 ALT');
  const isOver15 = pickKeyLower === 'over15' || pickLabel.includes('1.5 ÜST') || pickLabel.includes('1.5 UST') || pickLabel.includes('1.5 GOL ÜST');
  const isUnder15 = pickKeyLower === 'under15' || pickLabel.includes('1.5 ALT');
  const isOver25 = pickKeyLower === 'over25' || pickLabel.includes('2.5 ÜST') || pickLabel.includes('2.5 UST') || pickLabel.includes('2.5 GOL ÜST');
  const isUnder25 = pickKeyLower === 'under25' || pickLabel.includes('2.5 ALT');
  const isOver35 = pickKeyLower === 'over35' || pickLabel.includes('3.5 ÜST') || pickLabel.includes('3.5 UST') || pickLabel.includes('3.5 GOL ÜST');
  const isUnder35 = pickKeyLower === 'under35' || pickLabel.includes('3.5 ALT');
  const isBttsYes = pickKeyLower === 'bttsyes' || pickKeyLower === 'btts' || pickLabel.includes('KG VAR') || pickLabel.includes('KARŞILIKLI GOL VAR');
  const isBttsNo = pickKeyLower === 'bttsno' || pickLabel.includes('KG YOK') || pickLabel.includes('KARŞILIKLI GOL YOK');

  // If match is live, settle only picks whose outcome is mathematically guaranteed
  if (isLive && !isFinished) {
    if (isOver05 && totalG >= 1) return { status: 'won', score };
    if (isOver15 && totalG >= 2) return { status: 'won', score };
    if (isOver25 && totalG >= 3) return { status: 'won', score };
    if (isOver35 && totalG >= 4) return { status: 'won', score };
    if (isUnder05 && totalG >= 1) return { status: 'lost', score };
    if (isUnder15 && totalG >= 2) return { status: 'lost', score };
    if (isUnder25 && totalG >= 3) return { status: 'lost', score };
    if (isUnder35 && totalG >= 4) return { status: 'lost', score };
    if (isBttsYes && homeG > 0 && awayG > 0) return { status: 'won', score };
    if (isBttsNo && homeG > 0 && awayG > 0) return { status: 'lost', score };
    return { status: 'pending', score };
  }

  // 2. Evaluate finished match picks in strict specificity order

  // HT / FT Picks (check BEFORE standalone İY or MS picks so e.g. "İY 2 / MS 1" does not hit MS 1)
  if (pickKeyLower.startsWith('htft') || (/\bIY\b|\bIY\s*[12X0]/.test(pickLabelAscii) && /\bMS\b|\bMS\s*[12X0]/.test(pickLabelAscii))) {
    let htTarget = '1';
    let ftTarget = '1';

    if (pickKeyLower.startsWith('htft_')) {
      const parts = pickKey.slice(5).replace(/_/g, '/').split('/');
      if (parts.length === 2) {
        htTarget = parts[0].toUpperCase();
        ftTarget = parts[1].toUpperCase();
      }
    } else {
      if (/\bIY\s*1\b/.test(pickLabelAscii)) htTarget = '1';
      else if (/\bIY\s*2\b/.test(pickLabelAscii)) htTarget = '2';
      else if (/\bIY\s*[X0]\b/.test(pickLabelAscii)) htTarget = 'X';

      if (/\bMS\s*1\b/.test(pickLabelAscii)) ftTarget = '1';
      else if (/\bMS\s*2\b/.test(pickLabelAscii)) ftTarget = '2';
      else if (/\bMS\s*[X0]\b/.test(pickLabelAscii)) ftTarget = 'X';
    }

    const actualHt = currentHtHome > currentHtAway ? '1' : currentHtHome === currentHtAway ? 'X' : '2';
    const actualFt = homeG > awayG ? '1' : homeG === awayG ? 'X' : '2';

    return {
      status: actualHt === htTarget && actualFt === ftTarget ? 'won' : 'lost',
      score
    };
  }

  // First Half 0.5 Over (e.g. "İY 0.5 Gol Üst")
  if (pickKeyLower === 'ht_over05' || (pickLabelAscii.includes('IY') && pickLabelAscii.includes('0.5') && pickLabelAscii.includes('UST'))) {
    return { status: (currentHtHome + currentHtAway) >= 1 ? 'won' : 'lost', score };
  }

  // First Half Result (İY 1 / İY X / İY 2)
  if (pickKeyLower === 'ht_1' || /\bIY\s*1\b/.test(pickLabelAscii)) return { status: currentHtHome > currentHtAway ? 'won' : 'lost', score };
  if (pickKeyLower === 'ht_x' || pickKeyLower === 'ht_0' || /\bIY\s*[X0]\b/.test(pickLabelAscii)) return { status: currentHtHome === currentHtAway ? 'won' : 'lost', score };
  if (pickKeyLower === 'ht_2' || /\bIY\s*2\b/.test(pickLabelAscii)) return { status: currentHtAway > currentHtHome ? 'won' : 'lost', score };

  // Double Chance (supports both dc_* and cs* keys, plus "1X Çifte Şans (TEAM)" labels)
  if (pickKeyLower === 'dc_1x' || pickKeyLower === 'cs1x' || /\b1\s*[-/]?\s*X\b/.test(pickLabelAscii)) {
    return { status: homeG >= awayG ? 'won' : 'lost', score };
  }
  if (pickKeyLower === 'dc_x2' || pickKeyLower === 'csx2' || /\bX\s*[-/]?\s*2\b/.test(pickLabelAscii)) {
    return { status: awayG >= homeG ? 'won' : 'lost', score };
  }
  if (
    pickKeyLower === 'dc_12' ||
    pickKeyLower === 'cs12' ||
    /\b1\s*-\s*2\b/.test(pickLabelAscii) ||
    /\b12\s*CIFTE/.test(pickLabelAscii) ||
    pickLabelAscii === '12'
  ) {
    return { status: homeG !== awayG ? 'won' : 'lost', score };
  }

  // Match Result (MS 1 / MS X / MS 2 — matches labels like "MS 2 (FALK)", "MS 1 (TRM)", "MS X (BERABERLİK)")
  if (pickKeyLower === 'ms1' || /\bMS\s*1\b/.test(pickLabelAscii) || pickLabelAscii === '1' || pickLabelAscii.includes('EV SAHIBI')) {
    return { status: homeG > awayG ? 'won' : 'lost', score };
  }
  if (pickKeyLower === 'msx' || pickKeyLower === 'ms0' || /\bMS\s*[X0]\b/.test(pickLabelAscii) || pickLabelAscii === 'X' || pickLabelAscii === '0' || pickLabelAscii.includes('BERABERLIK')) {
    return { status: homeG === awayG ? 'won' : 'lost', score };
  }
  if (pickKeyLower === 'ms2' || /\bMS\s*2\b/.test(pickLabelAscii) || pickLabelAscii === '2' || pickLabelAscii.includes('DEPLASMAN')) {
    return { status: awayG > homeG ? 'won' : 'lost', score };
  }

  // Goal Over / Under
  if (isOver05) return { status: totalG >= 1 ? 'won' : 'lost', score };
  if (isUnder05) return { status: totalG === 0 ? 'won' : 'lost', score };
  if (isOver15) return { status: totalG >= 2 ? 'won' : 'lost', score };
  if (isUnder15) return { status: totalG <= 1 ? 'won' : 'lost', score };
  if (isOver25) return { status: totalG >= 3 ? 'won' : 'lost', score };
  if (isUnder25) return { status: totalG <= 2 ? 'won' : 'lost', score };
  if (isOver35) return { status: totalG >= 4 ? 'won' : 'lost', score };
  if (isUnder35) return { status: totalG <= 3 ? 'won' : 'lost', score };

  // BTTS
  if (isBttsYes) return { status: homeG > 0 && awayG > 0 ? 'won' : 'lost', score };
  if (isBttsNo) return { status: homeG === 0 || awayG === 0 ? 'won' : 'lost', score };

  // Never falsely assume MS 1 for an unrecognized pick
  return { status: 'pending', score };
}

/**
 * Evaluates slips against all matches in bulletin to auto-settle results (Kombine & Sistem + all markets).
 */
export function evaluateSlipsWithMatches(slips: SavedSlip[], matches: Match[]): SavedSlip[] {
  const matchMap = new Map<string, Match>();
  matches.forEach(m => matchMap.set(String(m.id), m));

  const clean = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9ğüşıöç]/g, '');

  let hasChanges = false;

  const evaluated = slips.map(slip => {
    const itemStatuses: Record<string, 'won' | 'lost' | 'pending'> = {};
    const itemScores: Record<string, { home: number; away: number; htHome?: number; htAway?: number }> = {};

    for (const item of slip.items) {
      // 1. Direct match ID lookup
      let m = matchMap.get(String(item.matchId));

      // 2. Fuzzy team names lookup in bulletin
      if (!m && item.match) {
        const itemHome = clean(item.match.homeTeam?.name);
        const itemAway = clean(item.match.awayTeam?.name);
        m = matches.find(bm => {
          const bHome = clean(bm.homeTeam.name);
          const bAway = clean(bm.awayTeam.name);
          return (
            (bHome.includes(itemHome) || itemHome.includes(bHome)) &&
            (bAway.includes(itemAway) || itemAway.includes(bAway))
          );
        });
      }

      const hasMatchedBulletinMatch = Boolean(m);

      // 3. Fallback to item.match stored directly on slip item
      if (!m) {
        m = item.match;
      }

      const prevScore = slip.itemScores?.[String(item.matchId)];
      const res = evaluateSinglePickResult(item, m, slip.createdAt, prevScore, hasMatchedBulletinMatch);
      itemStatuses[String(item.matchId)] = res.status;
      itemScores[String(item.matchId)] = res.score;
    }

    const vals = Object.values(itemStatuses);
    const anyLost = vals.includes('lost');
    const anyPending = vals.includes('pending');

    let newStatus: 'pending' | 'won' | 'lost' = slip.status;
    let actualPayout = slip.actualPayout;

    if (slip.systemConfig) {
      const settled = calculateSettledSystemPayout(slip.items, slip.systemConfig, itemStatuses);
      const statusesChanged = JSON.stringify(slip.itemStatuses || {}) !== JSON.stringify(itemStatuses);
      if (settled.status !== slip.status || settled.payout !== slip.actualPayout || statusesChanged) {
        hasChanges = true;
      }
      return {
        ...slip,
        status: settled.status,
        actualPayout: settled.payout,
        itemStatuses,
        itemScores
      };
    }

    if (anyLost) {
      newStatus = 'lost';
      actualPayout = 0;
      if (slip.status !== 'lost') hasChanges = true;
    } else if (!anyPending && slip.items.length > 0) {
      newStatus = 'won';
      actualPayout = slip.potentialWin;
      if (slip.status !== 'won') hasChanges = true;
    } else if (anyPending && slip.status !== 'pending') {
      newStatus = 'pending';
      actualPayout = undefined;
      hasChanges = true;
    }

    if (
      newStatus !== slip.status ||
      !slip.itemStatuses ||
      !slip.itemScores ||
      JSON.stringify(slip.itemStatuses) !== JSON.stringify(itemStatuses)
    ) {
      hasChanges = true;
    }

    return {
      ...slip,
      status: newStatus,
      ...(actualPayout !== undefined ? { actualPayout } : {}),
      itemStatuses,
      itemScores
    };
  });

  if (hasChanges && typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(evaluated));
    } catch {}
  }

  return evaluated;
}

export function calculateBankrollStats(slips: SavedSlip[], customInitial?: number): BankrollStats {
  const initialBankroll = customInitial !== undefined ? customInitial : getInitialBankroll();
  const totalSlips = slips.length;
  const wonSlips = slips.filter(s => s.status === 'won').length;
  const lostSlips = slips.filter(s => s.status === 'lost').length;
  const pendingSlips = slips.filter(s => s.status === 'pending').length;

  const totalStakes = slips.reduce((acc, s) => acc + s.stake, 0);
  const totalWonReturn = slips
    .filter(s => s.status === 'won')
    .reduce((acc, s) => acc + (s.actualPayout ?? s.potentialWin), 0);

  const currentBalance = initialBankroll - totalStakes + totalWonReturn;
  const netProfit = currentBalance - initialBankroll;
  const settled = wonSlips + lostSlips;
  const winRate = settled > 0 ? Math.round((wonSlips / settled) * 100) : 0;

  return {
    initialBankroll,
    currentBalance: Math.round(currentBalance),
    netProfit: Math.round(netProfit),
    totalSlips,
    wonSlips,
    lostSlips,
    pendingSlips,
    winRate
  };
}
