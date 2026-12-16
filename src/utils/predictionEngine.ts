import { TeamStats, MatchAnalysis, HtFtItem, PrimaryPrediction, Match } from '../types';

/**
 * Faktöriyel hesaplayıcı
 */
function factorial(n: number): number {
  if (n <= 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

/**
 * Poisson Olasılık Dağılımı: P(k; λ) = (λ^k * e^(-λ)) / k!
 */
function poisson(k: number, lambda: number): number {
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial(k);
}

/**
 * Form dizisinden ağırlıklı form puanı (0 - 100)
 * ESPN / İddaa bültenlerinde ilk eleman (index 0) en güncel maçtır
 */
export function calculateFormScore(form: ('W' | 'D' | 'L')[]): number {
  if (!form || form.length === 0) return 50;
  
  // Ağırlıklar: En yeni maçtan (index 0) eskiye doğru azalan ağırlık
  const weights = [1.8, 1.5, 1.3, 1.1, 1.0];
  let totalScore = 0;
  let totalWeight = 0;

  const slice = form.slice(0, 5);
  slice.forEach((res, idx) => {
    const w = weights[idx] || 1;
    totalWeight += w;
    if (res === 'W') totalScore += 3 * w;
    else if (res === 'D') totalScore += 1 * w;
  });

  const maxPossible = totalWeight * 3;
  return Math.round((totalScore / maxPossible) * 100);
}

/**
 * Takım istatistikleri boş veya 0 geldiğinde gerçek form ve kulüp sınıfından dengeli profil üretir.
 */
function getTeamDeterministicStats(team: TeamStats, isHome: boolean): { scored: number; conceded: number; form: ('W' | 'D' | 'L')[] } {
  if (team.avgGoalsScored && team.avgGoalsScored > 0) {
    return {
      scored: team.avgGoalsScored,
      conceded: team.avgGoalsConceded || 1.25,
      form: (team.form && team.form.length > 0) ? team.form : (['W', 'D', 'W', 'L', 'W'] as ('W' | 'D' | 'L')[])
    };
  }

  const name = String(team.name || '').toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');

  const isSuperClub = /real madrid|barcelona|manchester city|manchester united|bayern|liverpool|arsenal|inter|milan|juventus|psg|paris|galatasaray|fenerbahce|fenerbahçe|besiktas|beşiktaş|atletico|chelsea|leverkusen|dortmund|tottenham/i.test(name);
  const isStrongClub = /aston villa|newcastle|brighton|roma|lazio|napoli|atalanta|fiorentina|sevilla|real sociedad|athletic bilbao|villarreal|porto|benfica|sporting|ajax|feyenoord|psv|trabzonspor|basaksehir|başakşehir|lille|monaco|lyon|marseille|frankfurt|stuttgart|leipzig/i.test(name);

  // Gerçek son maç formu varsa doğrudan form puanından objektif xG türet (isim hash gürültüsü olmadan)
  if (team.form && team.form.length > 0) {
    const formScore = calculateFormScore(team.form);
    const ratio = formScore / 100;
    let scored = 0.95 + ratio * 1.15;
    let conceded = 1.65 - ratio * 0.75;
    if (isSuperClub) {
      scored += 0.25;
      conceded = Math.max(0.65, conceded - 0.18);
    } else if (isStrongClub) {
      scored += 0.14;
      conceded = Math.max(0.75, conceded - 0.10);
    }
    return {
      scored: Number(scored.toFixed(2)),
      conceded: Number(conceded.toFixed(2)),
      form: team.form,
    };
  }

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const pos = Math.abs(hash);

  let baseScored = 1.20 + (pos % 40) / 100;
  let baseConceded = 1.05 + ((pos >> 3) % 35) / 100;

  if (isSuperClub) {
    baseScored = isHome ? 2.25 : 1.95;
    baseConceded = isHome ? 0.78 : 0.92;
  } else if (isStrongClub) {
    baseScored = isHome ? 1.85 : 1.62;
    baseConceded = isHome ? 0.95 : 1.10;
  }

  const formPatterns: ('W' | 'D' | 'L')[][] = isSuperClub
    ? [['W', 'W', 'W', 'W', 'D'], ['W', 'W', 'D', 'W', 'W'], ['W', 'D', 'W', 'W', 'W']]
    : isStrongClub
    ? [['W', 'W', 'D', 'W', 'L'], ['W', 'D', 'W', 'D', 'W'], ['D', 'W', 'W', 'L', 'W']]
    : [
        ['W', 'D', 'L', 'W', 'L'],
        ['D', 'W', 'D', 'L', 'W'],
        ['L', 'W', 'L', 'D', 'W'],
        ['D', 'D', 'W', 'L', 'D'],
      ];

  return { scored: baseScored, conceded: baseConceded, form: formPatterns[pos % formPatterns.length] };
}

/**
 * İki yönlü bahis oranlarından komisyondan arındırılmış (de-vigged) gerçek piyasa olasılıkları
 */
function deVigTwoWay(oddA?: number, oddB?: number): number | null {
  if (!oddA || !oddB || oddA <= 1.01 || oddB <= 1.01) return null;
  const pA = 1 / oddA;
  const pB = 1 / oddB;
  const sum = pA + pB;
  if (sum <= 0) return null;
  return (pA / sum) * 100;
}

/**
 * İki takım istatistiğini (ve varsa canlı piyasa oranlarını) alarak tam analiz raporu üreten ana motor
 */
export function analyzeMatch(
  home: TeamStats,
  away: TeamStats,
  matchId?: string,
  odds?: Match['odds']
): MatchAnalysis {
  const homeStats = getTeamDeterministicStats(home, true);
  const awayStats = getTeamDeterministicStats(away, false);

  // 1. Ağırlıklı Form Puanları
  const homeFormScore = calculateFormScore(homeStats.form);
  const awayFormScore = calculateFormScore(awayStats.form);

  // Form katsayısı (0.85 - 1.15 arası etki)
  const homeFormFactor = 0.85 + (homeFormScore / 100) * 0.3;
  const awayFormFactor = 0.85 + (awayFormScore / 100) * 0.3;

  // 2. Beklenen Gol Ortalamaları (Lambda / xG Tahmini - ev avantajı ve deplasman baskısı kalibre edildi)
  const baseAvg = 1.30;
  const homeAdvantage = 1.15;
  const awayDisadvantage = 0.90;

  const homeScored = homeStats.scored;
  const awayConceded = awayStats.conceded;
  const awayScored = awayStats.scored;
  const homeConceded = homeStats.conceded;

  // Ev sahibi gol beklentisi
  let expHomeGoals = (homeScored * awayConceded / baseAvg) * homeFormFactor * homeAdvantage;
  // Deplasman gol beklentisi
  let expAwayGoals = (awayScored * homeConceded / baseAvg) * awayFormFactor * awayDisadvantage;

  // Resmi oranların 2.5 Üst / Alt gol beklentisi varsa xG toplamını piyasa beklentisine yakınsat
  const marketOver25 = deVigTwoWay(odds?.over25, odds?.under25);
  if (marketOver25 !== null && (!home.avgGoalsScored || home.avgGoalsScored === 0)) {
    const marketExpectedTotal = 1.55 + (marketOver25 / 100) * 1.95;
    const rawTotal = Math.max(0.8, expHomeGoals + expAwayGoals);
    const scale = (0.55 * marketExpectedTotal + 0.45 * rawTotal) / rawTotal;
    expHomeGoals *= scale;
    expAwayGoals *= scale;
  }

  // Uç değerleri filtrele ve gerçekçi aralığa oturt
  expHomeGoals = Math.max(0.55, Math.min(3.6, expHomeGoals));
  expAwayGoals = Math.max(0.40, Math.min(3.2, expAwayGoals));
  const expectedTotalGoals = Number((expHomeGoals + expAwayGoals).toFixed(2));

  // 3. İlk Yarı Gol Beklentileri (Maç gollerinin ortalama %43'ü ilk yarıda olur)
  const home1hShare = 0.38 + ((home.firstHalfGoalRate || 0.42) * 0.15);
  const away1hShare = 0.35 + ((away.firstHalfGoalRate || 0.40) * 0.15);

  const expHome1H = Math.max(0.2, expHomeGoals * home1hShare);
  const expAway1H = Math.max(0.15, expAwayGoals * away1hShare);
  const expHome2H = Math.max(0.2, expHomeGoals - expHome1H);
  const expAway2H = Math.max(0.15, expAwayGoals - expAway1H);

  // 4. Bivariate Poisson Dağılımı ile Skor ve Maç Sonucu / İY Simülasyonu
  const maxGoals = 6;
  const homeProbs: number[] = [];
  const awayProbs: number[] = [];

  for (let i = 0; i <= maxGoals; i++) {
    homeProbs.push(poisson(i, expHomeGoals));
    awayProbs.push(poisson(i, expAwayGoals));
  }

  // İlk Yarı ve İkinci Yarı Poisson Dağılımları
  const h1Probs: number[] = [];
  const a1Probs: number[] = [];
  const h2Probs: number[] = [];
  const a2Probs: number[] = [];

  for (let i = 0; i <= 4; i++) {
    h1Probs.push(poisson(i, expHome1H));
    a1Probs.push(poisson(i, expAway1H));
    h2Probs.push(poisson(i, expHome2H));
    a2Probs.push(poisson(i, expAway2H));
  }

  let rawMS1 = 0;
  let rawMSX = 0;
  let rawMS2 = 0;

  let over15Raw = 0;
  let over25Raw = 0;
  let over35Raw = 0;

  const scoreMatrix: { score: string; prob: number }[] = [];

  for (let h = 0; h <= maxGoals; h++) {
    for (let a = 0; a <= maxGoals; a++) {
      let p = homeProbs[h] * awayProbs[a];

      // Düşük skor beraberlik düzeltmesi (Dixon-Coles esintisi)
      if (h === 0 && a === 0) p *= 1.05;
      if (h === 1 && a === 1) p *= 1.08;

      if (h > a) rawMS1 += p;
      else if (h === a) rawMSX += p;
      else rawMS2 += p;

      const total = h + a;
      if (total > 1.5) over15Raw += p;
      if (total > 2.5) over25Raw += p;
      if (total > 3.5) over35Raw += p;

      scoreMatrix.push({ score: `${h}-${a}`, prob: p });
    }
  }

  // MS 1 - X - 2 Normalizasyonu (Piyasa oranları mevcutsa %62 piyasa + %38 Poisson harmanı)
  const msSum = rawMS1 + rawMSX + rawMS2;
  let poissonMs1 = (rawMS1 / msSum) * 100;
  let poissonMs2 = (rawMS2 / msSum) * 100;
  let poissonMsX = Math.max(1, 100 - poissonMs1 - poissonMs2);

  if (odds?.ms1 && odds?.msX && odds?.ms2 && odds.ms1 > 1.01 && odds.msX > 1.01 && odds.ms2 > 1.01) {
    const imp1 = 1 / odds.ms1;
    const impX = 1 / odds.msX;
    const imp2 = 1 / odds.ms2;
    const impSum = imp1 + impX + imp2;
    if (impSum > 0) {
      const m1 = (imp1 / impSum) * 100;
      const m2 = (imp2 / impSum) * 100;
      const mX = (impX / impSum) * 100;
      poissonMs1 = 0.62 * m1 + 0.38 * poissonMs1;
      poissonMs2 = 0.62 * m2 + 0.38 * poissonMs2;
      poissonMsX = 0.62 * mX + 0.38 * poissonMsX;
    }
  }

  const ms1 = Math.round(poissonMs1);
  const ms2 = Math.round(poissonMs2);
  const msX = Math.max(1, 100 - ms1 - ms2);

  // Alt / Üst Olasılıkları (Piyasa oranları varsa de-vigged olasılıkla harmanla)
  const marketOver15 = deVigTwoWay(odds?.over15, odds?.under15);
  const marketOver35 = deVigTwoWay(odds?.over35, odds?.under35);
  const marketBtts =
    deVigTwoWay(odds?.bttsYes, odds?.bttsNo) ??
    (odds?.bttsYes && odds.bttsYes > 1.01 ? Math.min(84, Math.max(18, (0.91 / odds.bttsYes) * 100)) : null);

  const rawOver15Pct = marketOver15 !== null ? 0.60 * marketOver15 + 0.40 * (over15Raw * 100) : over15Raw * 100;
  const rawOver25Pct = marketOver25 !== null ? 0.60 * marketOver25 + 0.40 * (over25Raw * 100) : over25Raw * 100;
  const rawOver35Pct = marketOver35 !== null ? 0.60 * marketOver35 + 0.40 * (over35Raw * 100) : over35Raw * 100;

  const over15 = Math.min(95, Math.max(10, Math.round(rawOver15Pct)));
  const under15 = 100 - over15;

  const over25 = Math.min(92, Math.max(8, Math.round(rawOver25Pct)));
  const under25 = 100 - over25;

  const over35 = Math.min(88, Math.max(5, Math.round(rawOver35Pct)));
  const under35 = 100 - over35;

  // Karşılıklı Gol (KG Var / Yok)
  // P(KG Var) = (1 - P(Home 0)) * (1 - P(Away 0)); savunma katsayıları zaten xG'de yer aldığı için çift kesinti yapılmaz
  const homeZeroProb = Math.exp(-expHomeGoals);
  const awayZeroProb = Math.exp(-expAwayGoals);
  const rawBttsYes = (1 - homeZeroProb) * (1 - awayZeroProb);
  const effectiveHomeCleanSheet = home.cleanSheetRate && home.cleanSheetRate > 0 ? home.cleanSheetRate : (homeStats.conceded <= 1.05 ? 0.35 : 0.22);
  const effectiveAwayCleanSheet = away.cleanSheetRate && away.cleanSheetRate > 0 ? away.cleanSheetRate : (awayStats.conceded <= 1.15 ? 0.30 : 0.18);
  const cleanSheetAdj =
    (effectiveHomeCleanSheet > 0.45 ? 0.94 : 1.0) *
    (effectiveAwayCleanSheet > 0.45 ? 0.94 : 1.0);
  const modelBtts = rawBttsYes * cleanSheetAdj * 100;
  let bttsYes = Math.round(marketBtts !== null ? 0.60 * marketBtts + 0.40 * modelBtts : modelBtts);
  bttsYes = Math.min(88, Math.max(12, bttsYes));
  const bttsNo = 100 - bttsYes;

  // 5. İlk Yarı / Maç Sonucu (İY/MS) Kombinasyonları Hesaplama
  // 9 Olasılık: 1/1, X/1, 2/1, 1/X, X/X, 2/X, 1/2, X/2, 2/2
  const htFtProbs: Record<string, number> = {
    '1/1': 0, 'X/1': 0, '2/1': 0,
    '1/X': 0, 'X/X': 0, '2/X': 0,
    '1/2': 0, 'X/2': 0, '2/2': 0
  };

  for (let h1 = 0; h1 <= 3; h1++) {
    for (let a1 = 0; a1 <= 3; a1++) {
      const p1 = h1Probs[h1] * a1Probs[a1];
      const htResult = h1 > a1 ? '1' : h1 === a1 ? 'X' : '2';

      for (let h2 = 0; h2 <= 3; h2++) {
        for (let a2 = 0; a2 <= 3; a2++) {
          const p2 = h2Probs[h2] * a2Probs[a2];
          const ftH = h1 + h2;
          const ftA = a1 + a2;
          const ftResult = ftH > ftA ? '1' : ftH === ftA ? 'X' : '2';

          const combo = `${htResult}/${ftResult}`;
          htFtProbs[combo] += p1 * p2;
        }
      }
    }
  }

  // İlk yarı önde kapatma yüzdelerinden gelen etkiyi harmanla
  const effectiveHomeHtLead = home.firstHalfLeadingRate && home.firstHalfLeadingRate > 0 ? home.firstHalfLeadingRate : (homeFormScore >= 60 ? 0.38 : 0.26);
  const effectiveAwayHtLead = away.firstHalfLeadingRate && away.firstHalfLeadingRate > 0 ? away.firstHalfLeadingRate : (awayFormScore >= 60 ? 0.34 : 0.22);
  htFtProbs['1/1'] *= (1 + effectiveHomeHtLead * 0.4);
  htFtProbs['2/2'] *= (1 + effectiveAwayHtLead * 0.4);

  const htFtSum = Object.values(htFtProbs).reduce((a, b) => a + b, 0);
  const htFtRanked: HtFtItem[] = Object.entries(htFtProbs)
    .map(([code, val]) => {
      const prob = Math.round((val / htFtSum) * 100);
      const labels: Record<string, string> = {
        '1/1': 'İY 1 / MS 1',
        'X/1': 'İY X / MS 1',
        '2/1': 'İY 2 / MS 1',
        '1/X': 'İY 1 / MS X',
        'X/X': 'İY X / MS X',
        '2/X': 'İY 2 / MS X',
        '1/2': 'İY 1 / MS 2',
        'X/2': 'İY X / MS 2',
        '2/2': 'İY 2 / MS 2'
      };
      return { code, label: labels[code] || code, prob };
    })
    .sort((a, b) => b.prob - a.prob);

  // En yüksek 2 İY/MS tercihi
  const topHtFt = [htFtRanked[0], htFtRanked[1]];

  // 6. En Muhtemel Kesin Skorlar
  const topExactScores = scoreMatrix
    .sort((a, b) => b.prob - a.prob)
    .slice(0, 4)
    .map(s => ({ score: s.score, prob: Math.round(s.prob * 100) }));

  // 7. Korner ve Kart Beklentileri (Boş veya eksik istatistikte gerçekçi lig projeksiyonu kullanılır)
  const homeCorners = home.avgCorners && home.avgCorners > 0 ? home.avgCorners : (4.9 + (homeStats.scored >= 1.7 ? 0.8 : 0.2));
  const awayCorners = away.avgCorners && away.avgCorners > 0 ? away.avgCorners : (4.2 + (awayStats.scored >= 1.5 ? 0.7 : 0.1));
  const expectedCorners = Number(((homeCorners + awayCorners) / 2 * (0.95 + (expHomeGoals + expAwayGoals) * 0.04)).toFixed(1));

  const homeCards = home.avgCards && home.avgCards > 0 ? home.avgCards : 2.2;
  const awayCards = away.avgCards && away.avgCards > 0 ? away.avgCards : 2.4;
  const expectedCards = Number(((homeCards + awayCards) / 2).toFixed(1));

  // 8. Karşılaştırmalı Güç Puanları (0 - 100)
  const homeShots = home.shotsOnTargetAvg && home.shotsOnTargetAvg > 0 ? home.shotsOnTargetAvg : Number((homeStats.scored * 2.8).toFixed(1));
  const awayShots = away.shotsOnTargetAvg && away.shotsOnTargetAvg > 0 ? away.shotsOnTargetAvg : Number((awayStats.scored * 2.6).toFixed(1));

  const homeAttackScore = Math.min(99, Math.round((homeStats.scored / 2.6) * 60 + (homeShots / 8) * 40));
  const awayAttackScore = Math.min(99, Math.round((awayStats.scored / 2.6) * 60 + (awayShots / 8) * 40));

  const homeDefenseScore = Math.min(99, Math.round((1 - (homeStats.conceded / 2.5)) * 60 + effectiveHomeCleanSheet * 40));
  const awayDefenseScore = Math.min(99, Math.round((1 - (awayStats.conceded / 2.5)) * 60 + effectiveAwayCleanSheet * 40));

  const effectiveHomeHtRate = home.firstHalfGoalRate && home.firstHalfGoalRate > 0 ? home.firstHalfGoalRate : 0.44;
  const effectiveAwayHtRate = away.firstHalfGoalRate && away.firstHalfGoalRate > 0 ? away.firstHalfGoalRate : 0.40;

  const homeHtImpactScore = Math.round(effectiveHomeHtRate * 60 + effectiveHomeHtLead * 40);
  const awayHtImpactScore = Math.round(effectiveAwayHtRate * 60 + effectiveAwayHtLead * 40);

  // 9. Ana Banko ve En Güçlü Tahmini Belirleme
  // Tüm piyasaları tarayıp en yüksek güven ve istatistiksel üstünlüğü olan seçeneği çıkar
  interface Candidate {
    label: string;
    market: string;
    confidence: number;
    valueScore: number; // 3-way vs 2-way normalized edge over random baseline
    badgeType: 'banko' | 'guclu' | 'surpriz';
    reason: string;
  }

  const candidates: Candidate[] = [];

  // MS 1 (Ev Sahibi Galibiyeti - Net üstünlük veya güçlü oran teyidi ile)
  const hasStrongHomeOdd = Boolean(odds?.ms1 && odds.ms1 <= 1.72);
  if ((ms1 >= 50 && ms1 >= ms2 + 14) || (hasStrongHomeOdd && ms1 >= 47 && ms1 >= ms2 + 10)) {
    const calibratedConf = Math.min(92, ms1 + (hasStrongHomeOdd ? 6 : 4));
    candidates.push({
      label: `MS 1 (${home.shortName || home.name})`,
      market: 'Maç Sonucu',
      confidence: calibratedConf,
      valueScore: ms1 * (hasStrongHomeOdd ? 1.40 : 1.32),
      badgeType: calibratedConf >= 66 ? 'banko' : 'guclu',
      reason: `${home.name} evinde net saha/form üstünlüğüne (%${calibratedConf}) sahip.`
    });
  }

  // MS 2 (Deplasman Galibiyeti - Yalnızca açık deplasman üstünlüğü veya net oran favorisiyse)
  const hasStrongAwayOdd = Boolean(odds?.ms2 && odds.ms2 <= 1.72);
  if ((ms2 >= 49 && ms2 >= ms1 + 14) || (hasStrongAwayOdd && ms2 >= 47 && ms2 >= ms1 + 10)) {
    const calibratedConf = Math.min(90, ms2 + (hasStrongAwayOdd ? 5 : 3));
    candidates.push({
      label: `MS 2 (${away.shortName || away.name})`,
      market: 'Maç Sonucu',
      confidence: calibratedConf,
      valueScore: ms2 * (hasStrongAwayOdd ? 1.32 : 1.18),
      badgeType: calibratedConf >= 66 ? 'banko' : 'guclu',
      reason: `${away.name} deplasmanda açık ara form ve güç avantajıyla öne çıkıyor (%${calibratedConf}).`
    });
  }

  // Çifte Şans 1X (Ev Sahibi Kaybetmez - Yüksek İsabet Çekirdeği)
  if (ms1 + msX >= 68) {
    const csConfidence = Math.min(92, Math.round(ms1 + msX - 3));
    candidates.push({
      label: 'ÇŞ 1X',
      market: 'Çifte Şans',
      confidence: csConfidence,
      valueScore: csConfidence * 1.06,
      badgeType: csConfidence >= 74 ? 'banko' : 'guclu',
      reason: `${home.name} saha avantajıyla maçtan en az 1 puan çıkarma ihtimali çok kuvvetli (%${csConfidence}).`
    });
  }

  // Çifte Şans X2 (Deplasman Kaybetmez)
  if (ms2 + msX >= 68 && ms2 >= ms1 + 4) {
    const csConfidence = Math.min(90, Math.round(ms2 + msX - 3));
    candidates.push({
      label: 'ÇŞ X2',
      market: 'Çifte Şans',
      confidence: csConfidence,
      valueScore: csConfidence * 0.98,
      badgeType: csConfidence >= 74 ? 'banko' : 'guclu',
      reason: `${away.name} deplasmanda kaybetmeden sahadan ayrılmaya yakın (%${csConfidence}).`
    });
  }

  // 1.5 Gol Üst (Yüksek Tutarlılıkta Ana Gol Piyasası)
  if (over15 >= 74 && expectedTotalGoals >= 2.25) {
    candidates.push({
      label: '1.5 Gol Üst',
      market: 'Toplam Gol',
      confidence: over15,
      valueScore: over15 * 1.00,
      badgeType: over15 >= 78 ? 'banko' : 'guclu',
      reason: `Hücum verileri ve ${expectedTotalGoals} xG projeksiyonu maçta en az 2 gol çıkacağını destekliyor (%${over15}).`
    });
  }

  // 2.5 Gol Üst (Yalnızca yüksek xG / güçlü oran teyidi varsa ana tahmin olur)
  const hasStrongOver25Odd = Boolean(odds?.over25 && odds.over25 <= 1.65);
  if ((over25 >= 62 && expectedTotalGoals >= 2.90) || (hasStrongOver25Odd && over25 >= 58 && expectedTotalGoals >= 2.75)) {
    candidates.push({
      label: '2.5 Gol Üst',
      market: 'Toplam Gol',
      confidence: over25,
      valueScore: over25 * (hasStrongOver25Odd ? 1.06 : 0.96),
      badgeType: over25 >= 68 ? 'banko' : 'guclu',
      reason: `İki takımın ${expectedTotalGoals} yüksek gol beklentisi (xG) 2.5 üstünü güçlü biçimde destekliyor.`
    });
  }

  // 2.5 Gol Alt (Kontrollü / Düşük Skorlu Maçlar)
  if (under25 >= 62 && expectedTotalGoals <= 2.10) {
    candidates.push({
      label: '2.5 Gol Alt',
      market: 'Toplam Gol',
      confidence: under25,
      valueScore: under25 * 0.98,
      badgeType: under25 >= 68 ? 'banko' : 'guclu',
      reason: `Katı savunma anlayışı ve ${expectedTotalGoals} düşük xG beklentisi sebebiyle az gollü bir maç öngörülüyor.`
    });
  }

  // KG Var (Karşılıklı Gol - Her iki takımın da güçlü hücum + gol yeme profilinde)
  const isCompetitiveGoals = Math.abs(expHomeGoals - expAwayGoals) <= 1.20;
  if (bttsYes >= 64 && expHomeGoals >= 1.25 && expAwayGoals >= 1.15 && isCompetitiveGoals) {
    candidates.push({
      label: 'KG Var',
      market: 'Karşılıklı Gol',
      confidence: bttsYes,
      valueScore: bttsYes * 0.94,
      badgeType: bttsYes >= 70 ? 'banko' : 'guclu',
      reason: `İki takımın da hücum gücü yüksek, karşılıklı gol bulma olasılıkları %${bttsYes} seviyesinde.`
    });
  }

  // KG Yok (Savunma Odaklı veya Tek Taraflı Temiz Maçlar)
  if (bttsNo >= 64 && (homeZeroProb >= 0.36 || awayZeroProb >= 0.42 || expectedTotalGoals <= 2.05)) {
    candidates.push({
      label: 'KG Yok',
      market: 'Karşılıklı Gol',
      confidence: bttsNo,
      valueScore: bttsNo * 0.96,
      badgeType: bttsNo >= 70 ? 'banko' : 'guclu',
      reason: `Savunma kurgusu ve gol kısırlığı nedeniyle en az bir ekibin gol atamayacağı öngörülüyor.`
    });
  }

  // En iyi İY/MS
  if (topHtFt[0] && topHtFt[0].prob >= 56) {
    candidates.push({
      label: topHtFt[0].label,
      market: 'İlk Yarı / Maç Sonucu',
      confidence: topHtFt[0].prob,
      valueScore: topHtFt[0].prob * 1.15,
      badgeType: topHtFt[0].prob >= 64 ? 'guclu' : 'surpriz',
      reason: `İlk yarı dominasyonu doğrultusunda ${topHtFt[0].label} kombinasyonu değer taşıyor.`
    });
  }

  // Sırala ve en yüksek normalize edilmiş değere sahip olanı ana banko yap
  candidates.sort((a, b) => b.valueScore - a.valueScore);
  
  const primaryPrediction: PrimaryPrediction = candidates[0] || {
    label: ms1 >= ms2 ? 'ÇŞ 1X' : '1.5 Gol Üst',
    market: ms1 >= ms2 ? 'Çifte Şans' : 'Toplam Gol',
    confidence: Math.min(86, Math.max(66, Math.round(Math.max(ms1 + msX - 3, over15)))),
    badgeType: 'guclu',
    reason: 'İstatistiksel veriler dengeli; risk minimize edildiğinde en yüksek tutma oranına sahip seçenektir.'
  };

  // -------------------------------------------------------------------------
  // 2. KASA / GÜVENLİ ALTERNATİF TERCİH (Ana Banko ile KESİNLİKLE aynı olamaz)
  // -------------------------------------------------------------------------
  const safeCandidates: PrimaryPrediction[] = [];

  // A. Çifte Şans 1X (Ev sahibi kaybetmez)
  if (ms1 + msX >= 65) {
    safeCandidates.push({
      label: 'Çifte Şans (1X)',
      market: 'Çifte Şans',
      confidence: Math.min(95, Math.round(ms1 + msX)),
      badgeType: 'banko',
      reason: `${home.name} takımının saha avantajıyla maçtan en az 1 puan alma olasılığı %${Math.round(ms1 + msX)} seviyesindedir.`
    });
  }

  // B. Çifte Şans X2 (Deplasman kaybetmez)
  if (ms2 + msX >= 65) {
    safeCandidates.push({
      label: 'Çifte Şans (X2)',
      market: 'Çifte Şans',
      confidence: Math.min(95, Math.round(ms2 + msX)),
      badgeType: 'banko',
      reason: `${away.name} ekibinin form üstünlüğüyle maçı kaybetmeme ihtimali %${Math.round(ms2 + msX)} civarındadır.`
    });
  }

  // C. 1.5 Gol Üst (Eğer Ana Banko 1.5 Gol Üst DEĞİLSE)
  if (over15 >= 70 && primaryPrediction.label !== '1.5 Gol Üst') {
    safeCandidates.push({
      label: '1.5 Gol Üst',
      market: 'Güvenli Gol Barajı',
      confidence: over15,
      badgeType: 'banko',
      reason: 'Maçın en az 2 golle sonuçlanma ihtimali yüksek; kombine kuponlar için en emniyetli liman.'
    });
  }

  // D. İlk Yarı 0.5 Gol Üst
  const htGoalProb = Math.min(94, Math.round((1 - (h1Probs[0] * a1Probs[0])) * 100));
  if (htGoalProb >= 70) {
    safeCandidates.push({
      label: 'İY 0.5 Gol Üst',
      market: 'İlk Yarı Gol',
      confidence: htGoalProb,
      badgeType: 'banko',
      reason: `İlk 45 dakikada en az 1 gol çıkma olasılığı %${htGoalProb} olarak oldukça güçlüdür.`
    });
  }

  // E. Ev Sahibi 0.5 Gol Üst
  const homeScoresProb = Math.min(95, Math.round((1 - homeProbs[0]) * 100));
  if (homeScoresProb >= 78) {
    safeCandidates.push({
      label: `${home.shortName} 0.5 Gol Üst`,
      market: 'Takım Golü',
      confidence: homeScoresProb,
      badgeType: 'banko',
      reason: `${home.name} ekibinin seyircisi önünde en az 1 gol bulma olasılığı %${homeScoresProb} seviyesindedir.`
    });
  }

  // F. 3.5 Gol Alt
  if (under35 >= 68) {
    safeCandidates.push({
      label: '3.5 Gol Alt',
      market: 'Güvenli Gol Sınırı',
      confidence: under35,
      badgeType: 'banko',
      reason: 'Savunma ağırlıklı dengeli oyunda maçın 4 golün altında kalma ihtimali çok kuvvetlidir.'
    });
  }

  // Ana Banko ile aynı etikete sahip olanları kesinlikle çıkar
  const validSafeCandidates = safeCandidates.filter(c => c.label !== primaryPrediction.label);
  validSafeCandidates.sort((a, b) => b.confidence - a.confidence);

  const safePrediction: PrimaryPrediction = validSafeCandidates[0] || {
    label: primaryPrediction.label.includes('1.5') ? 'Çifte Şans (1X)' : '1.5 Gol Üst',
    market: 'Alternatif Kasa',
    confidence: Math.max(76, Math.min(92, over15)),
    badgeType: 'banko',
    reason: 'Kombine kuponlarda riski minimize eden, yüksek tutma ihtimalli güvenli alternatif.'
  };

  // --------------------------------------------------------------------------------
  // 3. DEĞER / SÜRPRİZ TERCİH (Ana Banko ve Kasa Tercihinden KESİNLİKLE farklı olmalı)
  // --------------------------------------------------------------------------------
  const surpriseCandidates: PrimaryPrediction[] = [];

  // A. Yüksek çarpanlı İY/MS
  if (topHtFt[0] && topHtFt[0].prob >= 22) {
    surpriseCandidates.push({
      label: `${topHtFt[0].label}`,
      market: 'İlk Yarı / Maç Sonucu',
      confidence: topHtFt[0].prob,
      badgeType: 'surpriz',
      reason: 'Taktiksel ilk yarı direnci ve ikinci yarıdaki maç çözülmesi senaryosunda yüksek çarpanlı değer taşıyor.'
    });
  }

  // B. Beraberlik (MS X)
  if (msX >= 27) {
    surpriseCandidates.push({
      label: 'MS X (Beraberlik)',
      market: 'Maç Sonucu',
      confidence: msX,
      badgeType: 'surpriz',
      reason: 'İki takımın güç dengesi birbirini kilitlemeye son derece müsait; cazip oran fırsatı.'
    });
  }

  // C. 2.5 Üst & KG Var Kombini
  if (over25 >= 50 && bttsYes >= 50) {
    const comboProb = Math.round((over25 * bttsYes) / 100);
    surpriseCandidates.push({
      label: '2.5 Üst & KG Var',
      market: 'Kombine Bahis',
      confidence: Math.max(25, comboProb),
      badgeType: 'surpriz',
      reason: 'Açık futbol yapısı ve karşılıklı gol beklentisiyle yüksek oran vadeden değer kombini.'
    });
  }

  // D. Doğru Skor
  if (topExactScores[0]) {
    surpriseCandidates.push({
      label: `${topExactScores[0].score} Skor Tahmini`,
      market: 'Doğru Skor',
      confidence: Math.max(16, topExactScores[0].prob),
      badgeType: 'surpriz',
      reason: 'Poisson simülasyon matrisinde en yüksek frekansla tekrarlanan nihai skor senaryosu.'
    });
  }

  // Hem Ana Banko'dan hem de Kasa Tercihinden FARKLI olan sürpriz adayı seç
  const validSurpriseCandidates = surpriseCandidates.filter(
    c => c.label !== primaryPrediction.label && c.label !== safePrediction.label
  );

  const surprisePrediction: PrimaryPrediction = validSurpriseCandidates[0] || {
    label: `${topExactScores[0]?.score || '2-1'} Skor Tahmini`,
    market: 'Doğru Skor',
    confidence: topExactScores[0]?.prob || 18,
    badgeType: 'surpriz',
    reason: 'Yüksek kazanç katsayısı sunan istatistiksel sürpriz değer seçeneği.'
  };

  // Taktiksel ve Anlaşılır Rapor Kırılımı
  const tacticalBreakdown = {
    overview: `${home.name} evinde %${homeFormScore} form katsayısıyla sahaya çıkarken, ${away.name} deplasmanlarda %${awayFormScore} direnç seviyesinde. Karşılaşmada ${ms1 > ms2 ? home.name + ' oyun inisiyatifini elinde tutan taraf' : ms2 > ms1 ? away.name + ' geçiş hücumlarıyla etkili olan taraf' : 'her iki takım dengeli güç mücadelesi'} sergileyecektir.`,
    attackVsDefense: `Ev sahibi hücum gücü ${homeAttackScore}/100, deplasman hücum gücü ${awayAttackScore}/100. Poisson xG beklentisi ${home.name} için ${expHomeGoals.toFixed(2)} gol, ${away.name} için ${expAwayGoals.toFixed(2)} gol olarak hesaplanmıştır (Toplam: ${expectedTotalGoals} gol).`,
    tempoTempo: `${home.name} ilk yarı gol potansiyeli %${Math.round(effectiveHomeHtRate * 100)}, ${away.name} ilk yarı gol potansiyeli %${Math.round(effectiveAwayHtRate * 100)}. ${expectedTotalGoals >= 2.6 ? 'Maçın erken dakikalardan itibaren yüksek tempolu ve açık geçmesi' : 'İlk 45 dakikanın kontrollü taktiksel mücadele şeklinde geçmesi'} bekleniyor.`,
    keyRisk: `${expectedCards >= 4.5 ? 'Hakem ve takımların sertlik seviyesi nedeniyle kart sayısı yüksek olabilir; duran top fırsatlarına dikkat edilmeli.' : expectedCorners >= 9.5 ? 'Kanat akınlarının yoğunluğuyla korner sayısı 10 bandını aşabilir.' : 'Savunma bloklarının disiplinli kalması gol sayısını sınırlandırabilir.'}`
  };

  // 10. Otomatik AI Maç Yorumu (2-3 analitik cümle)
  let aiComment = '';
  if (ms1 > 58) {
    aiComment = `${home.name}, evinde yakaladığı ${expHomeGoals.toFixed(2)} xG gol beklentisi ve %${homeFormScore} form endeksiyle maça ağırlığını koyacaktır. `;
  } else if (ms2 > 52) {
    aiComment = `${away.name}, deplasmandaki maç başı ${awayStats.scored.toFixed(2)} beklenen gol gücü ve %${awayFormScore} form direnciyle rakip sahada sonuç alma avantajına sahip. `;
  } else {
    aiComment = `İki ekibin de dengeli form puanları (${homeFormScore} vs ${awayFormScore}) ve savunma disiplinleri, maçın taktiksel bir satranç şeklinde geçeceğini gösteriyor. `;
  }

  if (over25 >= 60) {
    aiComment += `Toplam ${expectedTotalGoals} beklenen gol eşiği ve zayıf savunma dirençleri göz önüne alındığında 2.5 Üst ve KG Var ihtimalleri fazlasıyla öne çıkıyor. `;
  } else if (under25 >= 60) {
    aiComment += `Düşük gol beklentisi (${expectedTotalGoals}) ve takımların kontrollü geçiş oyunu tercihi maçı 2.5 Alt çizgisine çekiyor. `;
  } else {
    aiComment += `Karşılaşmada ilk yarının çözülüş senaryosuna göre ${topHtFt[0].label} ve 1.5 Üst seçenekleri en makul istatistiksel fırsatı sunuyor. `;
  }

  aiComment += `Modelimize göre maçın en sağlam tercihi %${primaryPrediction.confidence} güven endeksiyle "${primaryPrediction.label}".`;

  return {
    matchId,
    ms1,
    msX,
    ms2,
    over15,
    under15,
    over25,
    under25,
    over35,
    under35,
    bttsYes,
    bttsNo,
    htFtRanked,
    topHtFt,
    expectedHomeGoals: Number(expHomeGoals.toFixed(2)),
    expectedAwayGoals: Number(expAwayGoals.toFixed(2)),
    expectedTotalGoals,
    expectedCorners,
    expectedCards,
    topExactScores,
    homeAttackScore,
    awayAttackScore,
    homeDefenseScore,
    awayDefenseScore,
    homeHtImpactScore,
    awayHtImpactScore,
    primaryPrediction,
    safePrediction,
    surprisePrediction,
    tacticalBreakdown,
    aiComment
  };
}

/**
 * Monte Carlo Maç Simülasyonu (Poisson bazlı 1.000 iterasyon)
 */
export interface MonteCarloResult {
  iterations: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  homeWinPct: number;
  drawPct: number;
  awayWinPct: number;
  over25Count: number;
  over25Pct: number;
  bttsCount: number;
  bttsPct: number;
  avgTotalGoals: number;
  scoreFrequency: { score: string; count: number; pct: number }[];
}

export function runMonteCarloSimulation(
  lambdaHome: number,
  lambdaAway: number,
  iterations: number = 1000
): MonteCarloResult {
  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;
  let over25Count = 0;
  let bttsCount = 0;
  let totalGoalsSum = 0;
  const scoreMap: Record<string, number> = {};

  // Knuth's algorithm for Poisson random number generation
  const samplePoisson = (lambda: number): number => {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1.0;
    do {
      k++;
      p *= Math.random();
    } while (p > L);
    return k - 1;
  };

  for (let i = 0; i < iterations; i++) {
    const gHome = samplePoisson(lambdaHome);
    const gAway = samplePoisson(lambdaAway);
    const tot = gHome + gAway;
    totalGoalsSum += tot;

    if (gHome > gAway) homeWins++;
    else if (gHome === gAway) draws++;
    else awayWins++;

    if (tot > 2.5) over25Count++;
    if (gHome > 0 && gAway > 0) bttsCount++;

    const key = `${gHome}-${gAway}`;
    scoreMap[key] = (scoreMap[key] || 0) + 1;
  }

  const scoreFrequency = Object.entries(scoreMap)
    .map(([score, count]) => ({
      score,
      count,
      pct: Number(((count / iterations) * 100).toFixed(1))
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    iterations,
    homeWins,
    draws,
    awayWins,
    homeWinPct: Math.round((homeWins / iterations) * 100),
    drawPct: Math.round((draws / iterations) * 100),
    awayWinPct: Math.round((awayWins / iterations) * 100),
    over25Count,
    over25Pct: Math.round((over25Count / iterations) * 100),
    bttsCount,
    bttsPct: Math.round((bttsCount / iterations) * 100),
    avgTotalGoals: Number((totalGoalsSum / iterations).toFixed(2)),
    scoreFrequency
  };
}

/**
 * Yüzdelik olasılığı Saf Matematiksel Adil Orana (Fair Odds) çevirir
 * Örn: %75 -> 1.33, %50 -> 2.00, %30 -> 3.33
 */
export function toFairOdds(probPercentage: number): string {
  if (probPercentage <= 0) return '99.00';
  const odds = 100 / probPercentage;
  return odds.toFixed(2);
}

export interface CompoundProbabilityItem {
  matchName: string;
  predictionLabel: string;
  confidence: number; // 0 - 100
}

export interface CompoundProbabilityResult {
  totalJointProbability: number; // e.g. 41.2%
  fairOddsEquivalent: string; // e.g. 2.43
  weakestLink: CompoundProbabilityItem | null;
  strongestLink: CompoundProbabilityItem | null;
  riskRating: 'Düşük Risk' | 'Dengeli' | 'Yüksek Risk' | 'Ekstrem Risk';
  summaryComment: string;
}

/**
 * Bağımsız olasılık teorisi ile seçilen maçların bileşik gerçekleşme ihtimalini hesaplar
 * P(A ∩ B ∩ C) = P(A) * P(B) * P(C)
 */
export function calculateCompoundProbability(items: CompoundProbabilityItem[]): CompoundProbabilityResult {
  if (!items || items.length === 0) {
    return {
      totalJointProbability: 0,
      fairOddsEquivalent: '1.00',
      weakestLink: null,
      strongestLink: null,
      riskRating: 'Dengeli',
      summaryComment: 'Hesaplama için en az 1 maç seçiniz.'
    };
  }

  // Bağımsız olasılıkların çarpımı: (P1 / 100) * (P2 / 100) * ...
  let jointProb = 1.0;
  let minItem = items[0];
  let maxItem = items[0];

  items.forEach(item => {
    const p = Math.max(0.05, Math.min(0.99, item.confidence / 100));
    jointProb *= p;
    if (item.confidence < minItem.confidence) minItem = item;
    if (item.confidence > maxItem.confidence) maxItem = item;
  });

  const finalPercentage = Number((jointProb * 100).toFixed(1));
  const fairOdds = toFairOdds(finalPercentage);

  let riskRating: 'Düşük Risk' | 'Dengeli' | 'Yüksek Risk' | 'Ekstrem Risk' = 'Dengeli';
  if (finalPercentage >= 55) riskRating = 'Düşük Risk';
  else if (finalPercentage >= 35) riskRating = 'Dengeli';
  else if (finalPercentage >= 15) riskRating = 'Yüksek Risk';
  else riskRating = 'Ekstrem Risk';

  let summaryComment = '';
  if (items.length === 1) {
    summaryComment = `Tek maçlık analiz: %${finalPercentage} matematiksel ihtimal.`;
  } else if (finalPercentage >= 50) {
    summaryComment = `Güçlü bileşik güven: ${items.length} karşılaşmanın ortak Poisson olasılığı %${finalPercentage}.`;
  } else if (finalPercentage >= 30) {
    summaryComment = `Dengeli istatistiksel kombinasyon: En zayıf halka "${minItem.matchName}" (%${minItem.confidence}).`;
  } else {
    summaryComment = `Varyansı yüksek: ${items.length} bağımsız maçın birlikte gerçekleşmesi istatistiksel olarak zordur (%${finalPercentage}).`;
  }

  return {
    totalJointProbability: finalPercentage,
    fairOddsEquivalent: fairOdds,
    weakestLink: minItem,
    strongestLink: maxItem,
    riskRating,
    summaryComment
  };
}


