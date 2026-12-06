// server/aiTrackingService.js
// Built-in automatic multi-branch AI prediction lock & result verification ledger
// Continuously captures pre-match / pre-race predictions and settles real results every 5 minutes.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchProgramList, fetchProgramDetail, fetchProgramsForDate } from './horseRacingService.js';
import { fetchBistRadarHistory } from './stockService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const LEDGER_FILE = path.join(DATA_DIR, 'ai_tracking_history.json');

const ELITE_JOCKEYS_RE =
  /kocakaya|abis|abiş|sözen|sozen|yıldırım|yildirim|karataş|karatas|çankaya|cankaya|akyavuz|kurşun|kursun|avcı|avci|çelik|celik|çizik|cizik|yardımcı|yardimci|çiçek|cicek|bilgin|özçelik|ozcelik|kaya|aktuğ|aktug|şimşek|simsek|kaplan|akçay|akcay|boyraz|tokaçoğlu|tokacoglu|sansar/i;

function getIstanbulDateKey(rawInput) {
  try {
    const d = rawInput ? new Date(rawInput) : new Date();
    if (Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Istanbul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
    }
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function factorial(n) {
  if (n <= 1) return 1;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function poisson(k, lambda) {
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial(k);
}

function calculateFormScore(form) {
  if (!Array.isArray(form) || form.length === 0) return 50;
  const weights = [1.8, 1.5, 1.3, 1.1, 1.0];
  let totalScore = 0;
  let totalWeight = 0;
  form.slice(0, 5).forEach((res, idx) => {
    const w = weights[idx] || 1;
    totalWeight += w;
    if (res === 'W') totalScore += 3 * w;
    else if (res === 'D') totalScore += 1 * w;
  });
  return Math.round((totalScore / (totalWeight * 3)) * 100);
}

function deVigTwoWay(oddA, oddB) {
  if (!oddA || !oddB || oddA <= 1.01 || oddB <= 1.01) return null;
  const pA = 1 / oddA;
  const pB = 1 / oddB;
  const sum = pA + pB;
  return sum > 0 ? (pA / sum) * 100 : null;
}

function getTeamProfile(team, isHome) {
  if (team?.avgGoalsScored && team.avgGoalsScored > 0) {
    return {
      scored: team.avgGoalsScored,
      conceded: team.avgGoalsConceded || 1.25,
      form: Array.isArray(team.form) && team.form.length > 0 ? team.form : ['W', 'D', 'W', 'L', 'W'],
    };
  }
  const name = String(team?.name || '')
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');

  const isSuper =
    /real madrid|barcelona|manchester city|manchester united|bayern|liverpool|arsenal|inter|milan|juventus|psg|paris|galatasaray|fenerbahce|besiktas|atletico|chelsea|leverkusen|dortmund|tottenham/i.test(
      name
    );
  const isStrong =
    /aston villa|newcastle|brighton|roma|lazio|napoli|atalanta|fiorentina|sevilla|real sociedad|athletic bilbao|villarreal|porto|benfica|sporting|ajax|feyenoord|psv|trabzonspor|basaksehir|lille|monaco|lyon|marseille|frankfurt|stuttgart|leipzig/i.test(
      name
    );

  if (Array.isArray(team?.form) && team.form.length > 0) {
    const ratio = calculateFormScore(team.form) / 100;
    let scored = 0.95 + ratio * 1.15;
    let conceded = 1.65 - ratio * 0.75;
    if (isSuper) {
      scored += 0.25;
      conceded = Math.max(0.65, conceded - 0.18);
    } else if (isStrong) {
      scored += 0.14;
      conceded = Math.max(0.75, conceded - 0.1);
    }
    return { scored, conceded, form: team.form };
  }

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const pos = Math.abs(hash);
  let baseScored = 1.2 + (pos % 40) / 100;
  let baseConceded = 1.05 + ((pos >> 3) % 35) / 100;
  if (isSuper) {
    baseScored = isHome ? 2.25 : 1.95;
    baseConceded = isHome ? 0.78 : 0.92;
  } else if (isStrong) {
    baseScored = isHome ? 1.85 : 1.62;
    baseConceded = isHome ? 0.95 : 1.1;
  }
  const patterns = [
    ['W', 'D', 'L', 'W', 'L'],
    ['D', 'W', 'D', 'L', 'W'],
    ['L', 'W', 'L', 'D', 'W'],
    ['D', 'D', 'W', 'L', 'D'],
  ];
  return { scored: baseScored, conceded: baseConceded, form: patterns[pos % patterns.length] };
}

function evaluateFootballPick(match) {
  const home = match.homeTeam || {};
  const away = match.awayTeam || {};
  const odds = match.odds;
  const hp = getTeamProfile(home, true);
  const ap = getTeamProfile(away, false);
  const hfs = calculateFormScore(hp.form);
  const afs = calculateFormScore(ap.form);
  const hff = 0.85 + (hfs / 100) * 0.3;
  const aff = 0.85 + (afs / 100) * 0.3;

  let lamH = (hp.scored * ap.conceded / 1.3) * hff * 1.15;
  let lamA = (ap.scored * hp.conceded / 1.3) * aff * 0.9;

  const marketOver25 = deVigTwoWay(odds?.over25, odds?.under25);
  if (marketOver25 !== null && (!home.avgGoalsScored || home.avgGoalsScored === 0)) {
    const marketTotal = 1.55 + (marketOver25 / 100) * 1.95;
    const rawTot = Math.max(0.8, lamH + lamA);
    const scale = (0.55 * marketTotal + 0.45 * rawTot) / rawTot;
    lamH *= scale;
    lamA *= scale;
  }

  lamH = Math.max(0.55, Math.min(3.6, lamH));
  lamA = Math.max(0.4, Math.min(3.2, lamA));
  const expTotal = lamH + lamA;

  const hProbs = [];
  const aProbs = [];
  for (let i = 0; i <= 6; i++) {
    hProbs.push(poisson(i, lamH));
    aProbs.push(poisson(i, lamA));
  }

  let raw1 = 0;
  let rawX = 0;
  let raw2 = 0;
  let o15 = 0;
  let o25 = 0;
  for (let h = 0; h <= 6; h++) {
    for (let a = 0; a <= 6; a++) {
      let p = hProbs[h] * aProbs[a];
      if (h === 0 && a === 0) p *= 1.05;
      if (h === 1 && a === 1) p *= 1.08;
      if (h > a) raw1 += p;
      else if (h === a) rawX += p;
      else raw2 += p;
      if (h + a >= 2) o15 += p;
      if (h + a >= 3) o25 += p;
    }
  }
  const msSum = raw1 + rawX + raw2;
  let p1 = (raw1 / msSum) * 100;
  let p2 = (raw2 / msSum) * 100;
  let pX = Math.max(1, 100 - p1 - p2);

  if (odds?.ms1 && odds?.msX && odds?.ms2 && odds.ms1 > 1.01 && odds.msX > 1.01 && odds.ms2 > 1.01) {
    const i1 = 1 / odds.ms1;
    const iX = 1 / odds.msX;
    const i2 = 1 / odds.ms2;
    const isum = i1 + iX + i2;
    if (isum > 0) {
      p1 = 0.62 * ((i1 / isum) * 100) + 0.38 * p1;
      p2 = 0.62 * ((i2 / isum) * 100) + 0.38 * p2;
      pX = 0.62 * ((iX / isum) * 100) + 0.38 * pX;
    }
  }

  const ms1 = Math.round(p1);
  const ms2 = Math.round(p2);
  const msX = Math.max(1, 100 - ms1 - ms2);

  const mO15 = deVigTwoWay(odds?.over15, odds?.under15);
  const mBtts = deVigTwoWay(odds?.bttsYes, odds?.bttsNo);

  const over15 = Math.min(95, Math.max(10, Math.round(mO15 !== null ? 0.6 * mO15 + 0.4 * (o15 * 100) : o15 * 100)));
  const over25 = Math.min(92, Math.max(8, Math.round(marketOver25 !== null ? 0.6 * marketOver25 + 0.4 * (o25 * 100) : o25 * 100)));
  const under25 = 100 - over25;

  const hZero = Math.exp(-lamH);
  const aZero = Math.exp(-lamA);
  const modelBtts = (1 - hZero) * (1 - aZero) * 0.85 * 100;
  const bttsYes = Math.min(88, Math.max(12, Math.round(mBtts !== null ? 0.6 * mBtts + 0.4 * modelBtts : modelBtts)));
  const bttsNo = 100 - bttsYes;

  const cands = [];
  const strongH = Boolean(odds?.ms1 && odds.ms1 <= 1.72);
  if ((ms1 >= 50 && ms1 >= ms2 + 14) || (strongH && ms1 >= 47 && ms1 >= ms2 + 10)) {
    const conf = Math.min(92, ms1 + (strongH ? 6 : 4));
    cands.push({ label: `MS 1 (${home.shortName || home.name})`, market: 'Maç Sonucu', confidence: conf, vs: ms1 * (strongH ? 1.4 : 1.32) });
  }
  const strongA = Boolean(odds?.ms2 && odds.ms2 <= 1.72);
  if ((ms2 >= 49 && ms2 >= ms1 + 14) || (strongA && ms2 >= 47 && ms2 >= ms1 + 10)) {
    const conf = Math.min(90, ms2 + (strongA ? 5 : 3));
    cands.push({ label: `MS 2 (${away.shortName || away.name})`, market: 'Maç Sonucu', confidence: conf, vs: ms2 * (strongA ? 1.32 : 1.18) });
  }
  if (ms1 + msX >= 68) {
    const conf = Math.min(92, Math.round(ms1 + msX - 3));
    cands.push({ label: 'ÇŞ 1X', market: 'Çifte Şans', confidence: conf, vs: conf * 1.06 });
  }
  if (ms2 + msX >= 68 && ms2 >= ms1 + 4) {
    const conf = Math.min(90, Math.round(ms2 + msX - 3));
    cands.push({ label: 'ÇŞ X2', market: 'Çifte Şans', confidence: conf, vs: conf * 0.98 });
  }
  if (over15 >= 74 && expTotal >= 2.25) {
    cands.push({ label: '1.5 Gol Üst', market: 'Toplam Gol', confidence: over15, vs: over15 * 1.0 });
  }
  const strongO25 = Boolean(odds?.over25 && odds.over25 <= 1.65);
  if ((over25 >= 62 && expTotal >= 2.9) || (strongO25 && over25 >= 58 && expTotal >= 2.75)) {
    cands.push({ label: '2.5 Gol Üst', market: 'Toplam Gol', confidence: over25, vs: over25 * (strongO25 ? 1.06 : 0.96) });
  }
  if (under25 >= 62 && expTotal <= 2.1) {
    cands.push({ label: '2.5 Gol Alt', market: 'Toplam Gol', confidence: under25, vs: under25 * 0.98 });
  }
  if (bttsYes >= 64 && lamH >= 1.25 && lamA >= 1.15 && Math.abs(lamH - lamA) <= 1.2) {
    cands.push({ label: 'KG Var', market: 'Karşılıklı Gol', confidence: bttsYes, vs: bttsYes * 0.94 });
  }
  if (bttsNo >= 64 && (hZero >= 0.36 || aZero >= 0.42 || expTotal <= 2.05)) {
    cands.push({ label: 'KG Yok', market: 'Karşılıklı Gol', confidence: bttsNo, vs: bttsNo * 0.96 });
  }

  cands.sort((a, b) => b.vs - a.vs);
  return (
    cands[0] || {
      label: ms1 >= ms2 ? 'ÇŞ 1X' : '1.5 Gol Üst',
      market: ms1 >= ms2 ? 'Çifte Şans' : 'Toplam Gol',
      confidence: Math.min(86, Math.max(66, Math.round(Math.max(ms1 + msX - 3, over15)))),
    }
  );
}

function didFootballLabelHit(label, homeScore, awayScore) {
  const norm = String(label || '').toLowerCase();
  const total = homeScore + awayScore;
  if (norm.includes('ms 1') && !norm.includes('x')) return homeScore > awayScore;
  if (norm.includes('ms 2') && !norm.includes('x')) return awayScore > homeScore;
  if (norm.includes('1x')) return homeScore >= awayScore;
  if (norm.includes('x2')) return awayScore >= homeScore;
  if (norm.includes('ms x') || norm === 'x') return homeScore === awayScore;
  if (norm.includes('1.5') && (norm.includes('üst') || norm.includes('over'))) return total >= 2;
  if (norm.includes('2.5') && (norm.includes('üst') || norm.includes('over'))) return total >= 3;
  if (norm.includes('2.5') && (norm.includes('alt') || norm.includes('under'))) return total <= 2;
  if (norm.includes('kg var')) return homeScore > 0 && awayScore > 0;
  if (norm.includes('kg yok')) return homeScore === 0 || awayScore === 0;
  return homeScore > awayScore;
}

function scoreRaceHorses(race) {
  const active = (race?.horses || []).filter((h) => h.status !== false);
  if (active.length === 0) return [];
  const maxHp = Math.max(1, ...active.map((h) => parseInt(h.handicap || '0', 10) || 0));
  const surf = String(race.raceCourseType || '').toLowerCase();

  return active
    .map((h) => {
      const agfList = Array.isArray(h.agf) ? h.agf : [];
      const primaryAgf = agfList.length
        ? [...agfList].sort((a, b) => (b.percentage || 0) - (a.percentage || 0))[0]
        : { percentage: 0, isFavorite: false };

      let formPts = 0;
      const last6 = Array.isArray(h.last6) ? h.last6 : [];
      last6.forEach((item, idx) => {
        const pos = parseInt(item.result, 10);
        let pts =
          pos === 1 ? 18 : pos === 2 ? 13 : pos === 3 ? 9 : pos === 4 ? 6 : pos === 5 ? 3 : pos > 0 && pos <= 9 ? 1 : 0;
        if (surf && item.raceCourseType && item.raceCourseType.toLowerCase().includes(surf)) pts *= 1.15;
        const rec = 1.2 - (idx / Math.max(1, last6.length - 1)) * 0.4;
        formPts += pts * rec;
      });
      formPts = Math.min(35, formPts * 0.42);

      let score = 15;
      const agfPct = Number(primaryAgf.percentage || 0);
      const ganyan = Number(h.ganyan || 0);
      if (agfPct > 0) {
        score += Math.min(68, agfPct * 1.4);
        if (primaryAgf.isFavorite) score += 2;
      } else if (ganyan > 0) {
        score += Math.min(64, (80 / Math.max(1.05, ganyan)) * 1.15);
      }

      score += Math.min(6, formPts * 0.14);
      const hp = parseInt(h.handicap || '0', 10) || 0;
      if (hp > 0) score += (hp / maxHp) * 1.5;
      if (ELITE_JOCKEYS_RE.test(String(h.jockey?.name || '').toLowerCase())) score += 2.0;
      if (h.kgs > 0 && h.kgs <= 21) score += 1.0;
      if (h.last20 > 0) score += Math.min(2.0, (h.last20 / 20) * 2.0);
      if (h.stablemate > 0) score += 1.5;

      return {
        horseNumber: h.number,
        horseName: h.name,
        rawScore: score,
        score: Math.max(15, Math.min(98, Math.round(score))),
        agfPct,
      };
    })
    .sort((a, b) => b.rawScore - a.rawScore || b.agfPct - a.agfPct || a.horseNumber - b.horseNumber);
}

let inMemoryLedger = null;
let lastRunAt = null;
let nextRunAt = null;
let schedulerActive = false;
let isCycleRunning = false;

function readLedger() {
  if (inMemoryLedger) return inMemoryLedger;
  try {
    if (fs.existsSync(LEDGER_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        inMemoryLedger = {
          footballRecords: parsed.footballRecords || {},
          horseRecords: parsed.horseRecords || {},
          bistDaily: parsed.bistDaily || {},
          updatedAt: parsed.updatedAt || null,
        };
        return inMemoryLedger;
      }
    }
  } catch (err) {
    console.warn('[AutoTrack] Ledger read warning:', err.message);
  }
  inMemoryLedger = {
    footballRecords: {},
    horseRecords: {},
    bistDaily: {},
    updatedAt: null,
  };
  return inMemoryLedger;
}

function writeLedger(ledger) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    ledger.updatedAt = new Date().toISOString();
    inMemoryLedger = ledger;
    fs.writeFileSync(LEDGER_FILE, JSON.stringify(ledger, null, 2), 'utf8');
  } catch (err) {
    console.warn('[AutoTrack] Ledger write warning:', err.message);
  }
}

function pruneOldRecords(ledger) {
  const cutoffMs = Date.now() - 21 * 24 * 60 * 60 * 1000;
  for (const [k, rec] of Object.entries(ledger.footballRecords)) {
    const t = new Date(rec.updatedAt || rec.capturedAt || 0).getTime();
    if (t > 0 && t < cutoffMs) delete ledger.footballRecords[k];
  }
  for (const [k, rec] of Object.entries(ledger.horseRecords)) {
    const t = new Date(rec.updatedAt || rec.capturedAt || 0).getTime();
    if (t > 0 && t < cutoffMs) delete ledger.horseRecords[k];
  }
  const bistDates = Object.keys(ledger.bistDaily).sort();
  while (bistDates.length > 30) {
    const oldest = bistDates.shift();
    if (oldest) delete ledger.bistDaily[oldest];
  }
}

export async function runAutoTrackingCycle(matches = []) {
  if (isCycleRunning) return { skipped: true, lastRunAt };
  isCycleRunning = true;

  try {
    const ledger = readLedger();
    const nowIso = new Date().toISOString();
    const todayKey = getIstanbulDateKey(nowIso);

    // 1. Track Football Matches (lock pre-match/live before final whistle; settle finished)
    if (Array.isArray(matches) && matches.length > 0) {
      for (const m of matches) {
        const mid = String(m.id || '');
        if (!mid) continue;
        const dateKey = getIstanbulDateKey(m.utcDate || m.date || m.time || nowIso);
        const existing = ledger.footballRecords[mid];

        // Lock prediction if not stored yet, OR upgrade when real odds arrive before finish
        if (!existing || (!existing.isSettled && !existing.hasOdds && m.odds && Object.keys(m.odds).length > 0)) {
          const pick = evaluateFootballPick(m);
          ledger.footballRecords[mid] = {
            matchId: mid,
            dateKey,
            matchText: `${m.homeTeam?.name || 'Ev'} - ${m.awayTeam?.name || 'Dep'}`,
            league: m.league || 'Futbol',
            prediction: pick.label,
            confidence: pick.confidence,
            hasOdds: Boolean(m.odds && (m.odds.ms1 || m.odds.over25)),
            isPreMatchLocked: m.status === 'upcoming',
            isSettled: false,
            won: null,
            actualScore: null,
            capturedAt: existing?.capturedAt || nowIso,
            updatedAt: nowIso,
          };
        }

        const target = ledger.footballRecords[mid];
        if (m.status === 'finished' && m.currentScore && typeof m.currentScore.home === 'number' && typeof m.currentScore.away === 'number') {
          const h = m.currentScore.home;
          const a = m.currentScore.away;
          target.isSettled = true;
          target.won = didFootballLabelHit(target.prediction, h, a);
          target.actualScore = `${h}-${a}`;
          target.settledAt = target.settledAt || nowIso;
          target.updatedAt = nowIso;
        }
      }
    }

    // 2. Track TJK Horse Racing Programs (lock before race start; settle finished + backfill yesterday if needed)
    try {
      const programResp = await fetchProgramList(false);
      const programs = Array.isArray(programResp) ? programResp : (programResp?.programs || []);
      const todayPrograms = Array.isArray(programs) ? programs.slice(0, 8).map((p) => ({ ...p, fallbackDate: todayKey })) : [];

      // If ledger has no settled TJK races yet (e.g. cold server start before afternoon races), backfill yesterday & 2 days ago
      const settledHrCount = Object.values(ledger.horseRecords).filter((r) => r.isSettled).length;
      const pastPrograms = [];
      if (settledHrCount < 6) {
        const yestKey = getIstanbulDateKey(Date.now() - 86400000);
        const prevKey = getIstanbulDateKey(Date.now() - 2 * 86400000);
        const [yestList, prevList] = await Promise.all([
          fetchProgramsForDate(yestKey).catch(() => []),
          fetchProgramsForDate(prevKey).catch(() => []),
        ]);
        const pickMajor = (arr, dk) =>
          (arr || [])
            .filter((p) => p.isCompleted)
            .slice(0, 4)
            .map((p) => ({ ...p, fallbackDate: dk }));
        pastPrograms.push(...pickMajor(yestList, yestKey), ...pickMajor(prevList, prevKey));
      }

      const uniqueProgMap = new Map();
      [...todayPrograms, ...pastPrograms].forEach((p) => {
        if (p?.id && !uniqueProgMap.has(p.id)) uniqueProgMap.set(p.id, p);
      });
      const allTargetPrograms = Array.from(uniqueProgMap.values());
      const details = await Promise.all(
        allTargetPrograms.map((p) =>
          fetchProgramDetail(p.id, false)
            .then((det) => (det ? { det, meta: p } : null))
            .catch(() => null)
        )
      );

      for (const item of details) {
        const det = item?.det;
        const meta = item?.meta;
        if (!det?.races || !det?.program?.id) continue;
        const progDate = meta?.date || det.program.date ? getIstanbulDateKey(meta?.date || det.program.date) : (meta?.fallbackDate || todayKey);
        const place = (det.program.place && det.program.place !== 'Hipodrom') ? det.program.place : (meta?.place || 'TJK');

        for (const race of det.races) {
          if (race.canceled || !Array.isArray(race.horses) || race.horses.length === 0) continue;
          const raceKey = `${det.program.id}_R${race.number}`;
          const existing = ledger.horseRecords[raceKey];

          if (!existing || (!existing.isSettled && !race.isFinished)) {
            const ranked = scoreRaceHorses(race);
            if (ranked.length > 0) {
              ledger.horseRecords[raceKey] = {
                raceKey,
                dateKey: progDate,
                place,
                raceNumber: race.number,
                ai1Number: ranked[0].horseNumber,
                ai1Name: ranked[0].horseName,
                ai1Score: ranked[0].score,
                aiTop3Numbers: ranked.slice(0, 3).map((x) => x.horseNumber),
                isPreRaceLocked: !race.isFinished,
                isSettled: false,
                top1Hit: null,
                top3Hit: null,
                winnerText: null,
                capturedAt: existing?.capturedAt || nowIso,
                updatedAt: nowIso,
              };
            }
          }

          const target = ledger.horseRecords[raceKey];
          if (target && race.isFinished) {
            const winner = race.horses.find((h) => h.order === 1);
            if (winner) {
              target.isSettled = true;
              target.top1Hit = target.ai1Number === winner.number;
              target.top3Hit = target.aiTop3Numbers.includes(winner.number);
              target.winnerText = `#${winner.number} ${winner.name}`;
              target.settledAt = target.settledAt || nowIso;
              target.updatedAt = nowIso;
            }
          }
        }
      }
    } catch (hrErr) {
      console.warn('[AutoTrack] TJK tracking warning:', hrErr.message);
    }

    // 3. Record Daily BIST Radar Telemetry Snapshot
    try {
      const bistHist = await fetchBistRadarHistory(14, false);
      if (bistHist?.success && bistHist?.summary7d?.all) {
        const s7 = bistHist.summary7d.all;
        const s14 = bistHist.summary14d?.all;
        ledger.bistDaily[todayKey] = {
          dateKey: todayKey,
          totalSignals7d: s7.totalSignals || 0,
          plus2HitRate7d: s7.plus2HitRate || 0,
          positiveCloseRate7d: s7.positiveCloseRate || 0,
          ceilingRate7d: s7.ceilingHitRate || 0,
          avgNextHighPct7d: s7.avgNextHighPct || 0,
          totalSignals14d: s14?.totalSignals || 0,
          plus2HitRate14d: s14?.plus2HitRate || 0,
          latestSessionDate: bistHist.sessions?.[0]?.sessionDate || null,
          updatedAt: nowIso,
        };
      }
    } catch (bistErr) {
      console.warn('[AutoTrack] BIST snapshot warning:', bistErr.message);
    }

    pruneOldRecords(ledger);
    writeLedger(ledger);
    lastRunAt = nowIso;
    nextRunAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    return { skipped: false, lastRunAt };
  } finally {
    isCycleRunning = false;
  }
}

export function getTrackingHistory(daysLimit = 14) {
  const ledger = readLedger();
  const fbList = Object.values(ledger.footballRecords);
  const hrList = Object.values(ledger.horseRecords);

  const dayMap = new Map();
  const ensureDay = (dateKey) => {
    if (!dayMap.has(dateKey)) {
      dayMap.set(dateKey, {
        dateKey,
        football: { total: 0, won: 0, preMatchLocked: 0, pending: 0, rate: null },
        horseRacing: { total: 0, top1Wins: 0, top3Hits: 0, preRaceLocked: 0, pending: 0, top1Rate: null, top3Rate: null },
        bist: ledger.bistDaily[dateKey] || null,
      });
    }
    return dayMap.get(dateKey);
  };

  let cumFbTotal = 0;
  let cumFbWon = 0;
  let cumFbLocked = 0;

  for (const r of fbList) {
    const day = ensureDay(r.dateKey);
    if (r.isPreMatchLocked) cumFbLocked++;
    if (r.isSettled) {
      cumFbTotal++;
      day.football.total++;
      if (r.won) {
        cumFbWon++;
        day.football.won++;
      }
      if (r.isPreMatchLocked) day.football.preMatchLocked++;
    } else {
      day.football.pending++;
    }
  }

  let cumHrTotal = 0;
  let cumHrTop1 = 0;
  let cumHrTop3 = 0;
  let cumHrLocked = 0;

  for (const r of hrList) {
    const day = ensureDay(r.dateKey);
    if (r.isPreRaceLocked) cumHrLocked++;
    if (r.isSettled) {
      cumHrTotal++;
      day.horseRacing.total++;
      if (r.top1Hit) {
        cumHrTop1++;
        day.horseRacing.top1Wins++;
      }
      if (r.top3Hit) {
        cumHrTop3++;
        day.horseRacing.top3Hits++;
      }
      if (r.isPreRaceLocked) day.horseRacing.preRaceLocked++;
    } else {
      day.horseRacing.pending++;
    }
  }

  for (const dk of Object.keys(ledger.bistDaily)) {
    ensureDay(dk);
  }

  const todayKey = getIstanbulDateKey(new Date());
  const days = Array.from(dayMap.values())
    .map((d) => ({
      ...d,
      football: {
        ...d.football,
        rate: d.football.total > 0 ? Number(((d.football.won / d.football.total) * 100).toFixed(1)) : null,
      },
      horseRacing: {
        ...d.horseRacing,
        top1Rate: d.horseRacing.total > 0 ? Number(((d.horseRacing.top1Wins / d.horseRacing.total) * 100).toFixed(1)) : null,
        top3Rate: d.horseRacing.total > 0 ? Number(((d.horseRacing.top3Hits / d.horseRacing.total) * 100).toFixed(1)) : null,
      },
    }))
    .filter((d) => d.dateKey <= todayKey || d.football.total > 0 || d.horseRacing.total > 0 || d.bist !== null)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, Math.max(1, Math.min(30, daysLimit)));

  const latestBistKey = Object.keys(ledger.bistDaily).sort().pop();
  const latestBist = latestBistKey ? ledger.bistDaily[latestBistKey] : null;

  return {
    success: true,
    schedulerActive,
    intervalMinutes: 5,
    lastRunAt,
    nextRunAt,
    updatedAt: ledger.updatedAt,
    cumulative: {
      football: {
        settled: cumFbTotal,
        won: cumFbWon,
        rate: cumFbTotal > 0 ? Number(((cumFbWon / cumFbTotal) * 100).toFixed(1)) : null,
        preMatchLocked: cumFbLocked,
        totalTracked: fbList.length,
      },
      horseRacing: {
        settled: cumHrTotal,
        top1Wins: cumHrTop1,
        top3Hits: cumHrTop3,
        top1Rate: cumHrTotal > 0 ? Number(((cumHrTop1 / cumHrTotal) * 100).toFixed(1)) : null,
        top3Rate: cumHrTotal > 0 ? Number(((cumHrTop3 / cumHrTotal) * 100).toFixed(1)) : null,
        preRaceLocked: cumHrLocked,
        totalTracked: hrList.length,
      },
      bist7d: latestBist,
    },
    days,
  };
}

export function startAutoTrackingScheduler(getMatchesFn) {
  if (schedulerActive) return;
  schedulerActive = true;
  nextRunAt = new Date(Date.now() + 20 * 1000).toISOString();

  setTimeout(() => {
    const matches = typeof getMatchesFn === 'function' ? getMatchesFn() : [];
    runAutoTrackingCycle(matches).catch((e) => console.warn('[AutoTrack] Initial run failed:', e.message));
  }, 20 * 1000);

  setInterval(() => {
    const matches = typeof getMatchesFn === 'function' ? getMatchesFn() : [];
    runAutoTrackingCycle(matches).catch((e) => console.warn('[AutoTrack] Scheduled run failed:', e.message));
  }, 5 * 60 * 1000);

  console.log('📊 [AutoTrack] Otomatik AI Takip Zamanlayıcısı başlatıldı (Her 5 dakikada bir Futbol + TJK + BIST kilit & sonuç doğrulama)');
}
