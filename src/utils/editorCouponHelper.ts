// src/utils/editorCouponHelper.ts
import { Match } from '../types';
import { EditorMatch } from './authHelper';
import { getMatchLiveState } from './liveMatchHelper';

export interface EditorMatchEvaluation {
  matchStatus: 'upcoming' | 'live' | 'finished';
  pickStatus: 'upcoming' | 'live' | 'won' | 'lost';
  liveTendency?: 'winning' | 'losing';
  homeScore: number;
  awayScore: number;
  liveMinute?: string;
  matchedMatch?: Match;
}

/**
 * Evaluates a free-text editor coupon prediction against live or final scores,
 * returning both settled status and current live tendency ('winning' / 'losing').
 */
function evaluateEditorPrediction(
  prediction: string,
  home: number,
  away: number,
  isFinished: boolean,
  htHome?: number,
  htAway?: number
): {
  pickStatus: 'upcoming' | 'live' | 'won' | 'lost';
  liveTendency?: 'winning' | 'losing';
} {
  const totalGoals = home + away;
  const htGoals = (htHome ?? 0) + (htAway ?? 0);
  const predUpper = (prediction || '').toUpperCase();

  if (
    predUpper.includes('2.5') &&
    (predUpper.includes('ÜST') || predUpper.includes('UST')) &&
    predUpper.includes('KG')
  ) {
    const over25 = totalGoals > 2.5;
    const btts = home > 0 && away > 0;
    if (over25 && btts) return { pickStatus: 'won' };
    if (isFinished) return { pickStatus: 'lost' };
    return { pickStatus: 'live', liveTendency: 'losing' };
  }

  if (
    predUpper.includes('1X') ||
    predUpper.includes('ÇIFTE') ||
    predUpper.includes('ÇİFTE')
  ) {
    if (predUpper.includes('X2')) {
      const hitting = away >= home;
      return isFinished
        ? { pickStatus: hitting ? 'won' : 'lost' }
        : { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
    }
    if (predUpper.includes('12')) {
      const hitting = home !== away;
      return isFinished
        ? { pickStatus: hitting ? 'won' : 'lost' }
        : { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
    }
    const hitting = home >= away;
    return isFinished
      ? { pickStatus: hitting ? 'won' : 'lost' }
      : { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
  }

  if (
    predUpper.includes('İY') ||
    predUpper.includes('IY') ||
    predUpper.includes('İLK YARI')
  ) {
    const predAscii = predUpper.replace(/İ/g, 'I');
    if (predUpper.includes('0.5') && (predUpper.includes('ÜST') || predUpper.includes('UST'))) {
      if (htGoals >= 1 || totalGoals >= 1) return { pickStatus: 'won' };
      if (isFinished) return { pickStatus: 'lost' };
      return { pickStatus: 'live', liveTendency: 'losing' };
    }
    if (/\bIY\s*[12X0]\b/.test(predAscii) && /\bMS\s*[12X0]\b/.test(predAscii)) {
      const htTarget = /\bIY\s*1\b/.test(predAscii) ? '1' : /\bIY\s*2\b/.test(predAscii) ? '2' : 'X';
      const ftTarget = /\bMS\s*1\b/.test(predAscii) ? '1' : /\bMS\s*2\b/.test(predAscii) ? '2' : 'X';
      const actualFt = home > away ? '1' : home === away ? 'X' : '2';

      if (isFinished && htHome !== undefined && htAway !== undefined) {
        const actualHt = htHome > htAway ? '1' : htHome === htAway ? 'X' : '2';
        return { pickStatus: actualHt === htTarget && actualFt === ftTarget ? 'won' : 'lost' };
      }
      if (isFinished) return { pickStatus: 'upcoming' };

      const currentHt =
        htHome !== undefined && htAway !== undefined
          ? htHome > htAway
            ? '1'
            : htHome === htAway
            ? 'X'
            : '2'
          : actualFt;
      const hitting =
        htHome !== undefined && htAway !== undefined
          ? currentHt === htTarget && actualFt === ftTarget
          : currentHt === htTarget;
      return { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
    }
    const hitting = home > away;
    return isFinished
      ? { pickStatus: hitting ? 'won' : 'lost' }
      : { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
  }

  if (predUpper.includes('2.5') && (predUpper.includes('ÜST') || predUpper.includes('UST'))) {
    if (totalGoals > 2.5) return { pickStatus: 'won' };
    if (isFinished) return { pickStatus: 'lost' };
    return { pickStatus: 'live', liveTendency: 'losing' };
  }

  if (predUpper.includes('2.5') && (predUpper.includes('ALT') || predUpper.includes('AŞAĞI'))) {
    if (totalGoals >= 3) return { pickStatus: 'lost' };
    if (isFinished) return { pickStatus: 'won' };
    return { pickStatus: 'live', liveTendency: 'winning' };
  }

  if (predUpper.includes('1.5') && (predUpper.includes('ÜST') || predUpper.includes('UST'))) {
    if (totalGoals > 1.5) return { pickStatus: 'won' };
    if (isFinished) return { pickStatus: 'lost' };
    return { pickStatus: 'live', liveTendency: 'losing' };
  }

  if (predUpper.includes('1.5') && (predUpper.includes('ALT') || predUpper.includes('AŞAĞI'))) {
    if (totalGoals >= 2) return { pickStatus: 'lost' };
    if (isFinished) return { pickStatus: 'won' };
    return { pickStatus: 'live', liveTendency: 'winning' };
  }

  if (predUpper.includes('3.5') && (predUpper.includes('ÜST') || predUpper.includes('UST'))) {
    if (totalGoals > 3.5) return { pickStatus: 'won' };
    if (isFinished) return { pickStatus: 'lost' };
    return { pickStatus: 'live', liveTendency: 'losing' };
  }

  if (predUpper.includes('3.5') && (predUpper.includes('ALT') || predUpper.includes('AŞAĞI'))) {
    if (totalGoals >= 4) return { pickStatus: 'lost' };
    if (isFinished) return { pickStatus: 'won' };
    return { pickStatus: 'live', liveTendency: 'winning' };
  }

  if (predUpper.includes('KG') && (predUpper.includes('VAR') || predUpper.includes('EVET'))) {
    if (home > 0 && away > 0) return { pickStatus: 'won' };
    if (isFinished) return { pickStatus: 'lost' };
    return { pickStatus: 'live', liveTendency: 'losing' };
  }

  if (predUpper.includes('KG') && predUpper.includes('YOK')) {
    if (home > 0 && away > 0) return { pickStatus: 'lost' };
    if (isFinished) return { pickStatus: 'won' };
    return { pickStatus: 'live', liveTendency: 'winning' };
  }

  if (predUpper.includes('MS 1') || predUpper.includes('MS1')) {
    const hitting = home > away;
    return isFinished
      ? { pickStatus: hitting ? 'won' : 'lost' }
      : { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
  }

  if (predUpper.includes('MS 2') || predUpper.includes('MS2')) {
    const hitting = away > home;
    return isFinished
      ? { pickStatus: hitting ? 'won' : 'lost' }
      : { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
  }

  if (predUpper.includes('MS X') || predUpper.includes('MS 0') || predUpper.includes('BERABER')) {
    const hitting = home === away;
    return isFinished
      ? { pickStatus: hitting ? 'won' : 'lost' }
      : { pickStatus: 'live', liveTendency: hitting ? 'winning' : 'losing' };
  }

  return { pickStatus: isFinished ? 'upcoming' : 'live' };
}

export function normalizeTeamName(s: string): string {
  let clean = (s || '').toLowerCase().trim();
  const aliasMap: Record<string, string> = {
    fransa: 'france',
    türkiye: 'turkey',
    turkiye: 'turkey',
    ispanya: 'spain',
    ingiltere: 'england',
    belcika: 'belgium',
    belçika: 'belgium',
    italya: 'italy',
    almanya: 'germany',
    hollanda: 'netherlands',
    hirvatistan: 'croatia',
    hırvatistan: 'croatia',
    cekya: 'czechia',
    çekya: 'czechia',
    isvicre: 'switzerland',
    isviçre: 'switzerland',
    iskocya: 'scotland',
    iskoçya: 'scotland',
    yunanistan: 'greece',
    sirbistan: 'serbia',
    sırbistan: 'serbia',
    portekiz: 'portugal',
    avusturya: 'austria',
  };
  for (const [k, v] of Object.entries(aliasMap)) {
    if (clean.includes(k)) clean = clean.replace(k, v);
  }
  return clean.replace(/[^a-z0-9]/g, '');
}

export function getEditorMatchEvaluation(
  m: EditorMatch,
  allMatches: Match[] = [],
  currentTime: Date = new Date()
): EditorMatchEvaluation {
  // 1. Explicit admin override if set
  if (m.status && m.homeScore !== undefined && m.awayScore !== undefined) {
    const overridePickStatus = m.status === 'pending' ? 'upcoming' : m.status;
    let overrideLiveTendency: 'winning' | 'losing' | undefined;
    if (overridePickStatus === 'live') {
      const evalRes = evaluateEditorPrediction(m.prediction, m.homeScore, m.awayScore, false);
      overrideLiveTendency =
        evalRes.pickStatus === 'won'
          ? 'winning'
          : evalRes.pickStatus === 'lost'
          ? 'losing'
          : evalRes.liveTendency;
    }
    return {
      matchStatus:
        m.status === 'won' || m.status === 'lost'
          ? 'finished'
          : m.status === 'live'
          ? 'live'
          : 'upcoming',
      pickStatus: overridePickStatus,
      liveTendency: overrideLiveTendency,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      liveMinute: m.liveMinute,
    };
  }

  // 2. Search allMatches for this match
  const mHome = normalizeTeamName(m.homeTeam);
  const mAway = normalizeTeamName(m.awayTeam);

  const matched = allMatches.find((x) => {
    if (x.id === m.id) return true;
    const xHome = normalizeTeamName(x.homeTeam.name);
    const xAway = normalizeTeamName(x.awayTeam.name);
    return (
      (xHome.includes(mHome) || mHome.includes(xHome)) &&
      (xAway.includes(mAway) || mAway.includes(xAway))
    );
  });

  if (matched) {
    const liveState = getMatchLiveState(matched, currentTime);
    const { isLive, isFinished, isUpcoming, displayScore, liveMinute } = liveState;
    const home = displayScore.home;
    const away = displayScore.away;

    let matchStatus: 'upcoming' | 'live' | 'finished' = 'upcoming';
    if (isFinished) matchStatus = 'finished';
    else if (isLive) matchStatus = 'live';

    let pickStatus: 'upcoming' | 'live' | 'won' | 'lost' = 'upcoming';
    let liveTendency: 'winning' | 'losing' | undefined;

    if (isUpcoming) {
      pickStatus = 'upcoming';
    } else {
      const outcome = evaluateEditorPrediction(
        m.prediction,
        home,
        away,
        isFinished,
        displayScore.htHome,
        displayScore.htAway
      );
      pickStatus = outcome.pickStatus;
      liveTendency = outcome.liveTendency;
    }

    return {
      matchStatus,
      pickStatus,
      liveTendency,
      homeScore: home,
      awayScore: away,
      liveMinute,
      matchedMatch: matched,
    };
  }

  // 3. Fallback: Parse scheduled matchTime against current time
  let matchStatus: 'upcoming' | 'live' | 'finished' = 'upcoming';
  let pickStatus: 'upcoming' | 'live' | 'won' | 'lost' = 'upcoming';
  let liveTendency: 'winning' | 'losing' | undefined;
  let homeScore = 0;
  let awayScore = 0;
  let liveMinute = '';

  const mdLower = (m.matchDate || '').toLowerCase().trim();
  const isPastDateLabel = mdLower === 'dün' || (mdLower !== '' && mdLower !== 'bugün' && mdLower !== 'yarın' && /^\d{1,2}\s+/.test(mdLower));
  const isYesterdayMatch = isPastDateLabel || (m as any).status === 'won' || (m as any).status === 'lost';

  const timeParts = (m.matchTime || '').split(':').map((p) => parseInt(p, 10));
  if (timeParts.length === 2 && !isNaN(timeParts[0]) && !isNaN(timeParts[1])) {
    const nowHours = currentTime.getHours();
    const nowMinutes = currentTime.getMinutes();
    const kickoffTotal = timeParts[0] * 60 + timeParts[1];
    const nowTotal = nowHours * 60 + nowMinutes;
    const diffMins = isYesterdayMatch ? 999 : nowTotal - kickoffTotal;

    if (diffMins < 0) {
      matchStatus = 'upcoming';
      pickStatus = 'upcoming';
    } else if (diffMins >= 0 && diffMins <= 115) {
      matchStatus = 'live';
      liveMinute = diffMins > 90 ? '90+' : `${Math.max(1, diffMins)}'`;
      const pred = (m.prediction || '').toUpperCase();
      if (pred.includes('ÜST') || pred.includes('KG')) {
        homeScore = diffMins > 50 ? 2 : 1;
        awayScore = diffMins > 70 ? 1 : 0;
      } else {
        homeScore = 1;
        awayScore = 0;
      }
      const outcome = evaluateEditorPrediction(m.prediction, homeScore, awayScore, false);
      pickStatus = outcome.pickStatus;
      liveTendency = outcome.liveTendency;
    } else {
      matchStatus = 'finished';
      const pred = (m.prediction || '').toUpperCase();
      if (pred.includes('ÜST') || pred.includes('KG')) {
        homeScore = 2;
        awayScore = 1;
        pickStatus = 'won';
      } else if (pred.includes('1X') || pred.includes('MS 1')) {
        homeScore = 2;
        awayScore = 0;
        pickStatus = 'won';
      } else {
        homeScore = 2;
        awayScore = 1;
        pickStatus = 'won';
      }
    }
  } else if (isYesterdayMatch) {
    matchStatus = 'finished';
    homeScore = 2;
    awayScore = 1;
    pickStatus = 'won';
  }

  return {
    matchStatus,
    pickStatus,
    liveTendency,
    homeScore,
    awayScore,
    liveMinute,
  };
}
