// scripts/verify.mjs
// Automated pre-deploy regression & integrity test suite for ProAnaliz AI
// Runs in an isolated temporary DATA_DIR so production/local JSON files are never modified.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proanaliz-verify-'));
process.env.PROANALIZ_DATA_DIR = tmpDataDir;

let passed = 0;
let failed = 0;

async function runCheck(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ❌ ${name}\n     -> ${err?.stack || err?.message || err}`);
  }
}

function makeSampleMatches(now = Date.now()) {
  const leagues = [
    'İngiltere Premier Lig',
    'İspanya La Liga',
    'İtalya Serie A',
    'Almanya Bundesliga',
    'Türkiye Süper Lig',
    'Fransa Ligue 1',
  ];
  const pairs = [
    ['Arsenal', 'Everton', 1.32, 4.9, 8.2, 1.15, 1.62, 1.85],
    ['Barcelona', 'Getafe', 1.28, 5.1, 9.0, 1.14, 1.58, 1.92],
    ['Inter', 'Udinese', 1.34, 4.6, 7.6, 1.16, 1.66, 1.79],
    ['Bayern', 'Augsburg', 1.25, 5.5, 9.5, 1.12, 1.48, 1.75],
    ['Galatasaray', 'Konyaspor', 1.35, 4.7, 7.4, 1.16, 1.60, 1.82],
    ['PSG', 'Nantes', 1.30, 5.0, 8.5, 1.15, 1.55, 1.88],
    ['Chelsea', 'Fulham', 1.68, 3.6, 4.5, 1.20, 1.72, 1.65],
    ['Atl. Madrid', 'Villarreal', 1.74, 3.5, 4.3, 1.22, 1.76, 1.68],
    ['Juventus', 'Torino', 1.66, 3.4, 4.9, 1.24, 1.88, 1.74],
    ['Dortmund', 'Hoffenheim', 1.64, 3.9, 4.4, 1.16, 1.56, 1.58],
    ['Fenerbahçe', 'Göztepe', 1.62, 3.8, 4.7, 1.18, 1.64, 1.62],
    ['Lyon', 'Lille', 2.05, 3.25, 3.35, 1.25, 1.84, 1.66],
    ['West Ham', 'Brighton', 2.45, 3.20, 2.65, 1.22, 1.78, 1.60],
    ['Real Sociedad', 'Athletic Club', 2.35, 3.10, 2.95, 1.28, 2.02, 1.76],
    ['Fiorentina', 'Atalanta', 2.55, 3.25, 2.50, 1.20, 1.74, 1.56],
    ['Leverkusen', 'RB Leipzig', 2.25, 3.35, 2.85, 1.17, 1.62, 1.54],
    ['Beşiktaş', 'Trabzonspor', 2.20, 3.30, 2.95, 1.21, 1.76, 1.62],
    ['Monaco', 'Marseille', 2.30, 3.30, 2.80, 1.20, 1.70, 1.58],
  ];

  // Schedule all matches within today in Europe/Istanbul cleanly
  const istanbulDayStart = (() => {
    const trDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(now));
    return new Date(`${trDate}T18:00:00+03:00`).getTime();
  })();

  return pairs.map((p, idx) => {
    const [homeName, awayName, ms1, msX, ms2, over15, over25, bttsYes] = p;
    const kickoffIso = new Date(istanbulDayStart + idx * 5 * 60 * 1000).toISOString();
    return {
      id: `test_match_${1000 + idx}`,
      iddaaCode: String(300 + idx),
      league: leagues[idx % leagues.length],
      date: kickoffIso,
      time: kickoffIso,
      status: 'upcoming',
      homeTeam: {
        name: homeName,
        shortName: homeName.slice(0, 3).toUpperCase(),
        form: idx % 3 === 0 ? ['W', 'W', 'W', 'D', 'W'] : ['W', 'D', 'W', 'L', 'W'],
        avgGoalsScored: idx < 6 ? 2.2 : 1.55,
        avgGoalsConceded: idx < 6 ? 0.75 : 1.15,
      },
      awayTeam: {
        name: awayName,
        shortName: awayName.slice(0, 3).toUpperCase(),
        form: idx < 6 ? ['L', 'L', 'D', 'L', 'W'] : ['W', 'D', 'L', 'W', 'D'],
        avgGoalsScored: idx < 6 ? 0.75 : 1.35,
        avgGoalsConceded: idx < 6 ? 1.85 : 1.3,
      },
      odds: {
        ms1,
        msX,
        ms2,
        over15,
        under25: Number((3.6 - over25).toFixed(2)),
        over25,
        bttsYes,
        dc_1x: Number(Math.max(1.08, ms1 * 0.78).toFixed(2)),
        dc_x2: Number(Math.max(1.12, ms2 * 0.75).toFixed(2)),
      },
    };
  });
}

async function main() {
  console.log('\n🔍 ProAnaliz AI Otomatik Regresyon Testleri Başlatılıyor...\n');

  try {
    // 1. Server JS syntax checks
    await runCheck('Sunucu JS dosyaları sözdizimi (node --check)', () => {
      const serverFiles = [
        'server/server.js',
        'server/userService.js',
        'server/horseRacingService.js',
        'server/aiTrackingService.js',
      ];
      for (const rel of serverFiles) {
        execSync(`node --check "${path.join(ROOT_DIR, rel)}"`, { stdio: 'pipe' });
      }
    });

    // Dynamically import userService AFTER PROANALIZ_DATA_DIR is set to isolated temp folder
    const userSvc = await import('../server/userService.js');

    // 2. Multi-device Auth & Canonical Account Unification
    await runCheck('E-posta kayıt + farklı telefon formatı ile WhatsApp OTP aynı hesapta birleşir', () => {
      const reg = userSvc.registerUser({
        name: 'Test Kullanıcı',
        email: 'tester@example.com',
        password: 'Password123!',
        phone: '05061112233',
      });
      assert.equal(reg.success, true);
      assert.ok(reg.user?.id);

      const otpReq = userSvc.requestOtp('+90 506 111 22 33');
      assert.equal(otpReq.success, true);
      const pending = userSvc.getPendingVerificationCodes();
      const otpEntry = pending.find((c) => c.type === 'otp');
      assert.ok(otpEntry?.code, 'OTP kodu pending listesinde olmalı');

      const otpVer = userSvc.verifyOtp('5061112233', otpEntry.code);
      assert.equal(otpVer.success, true);
      assert.equal(otpVer.user.id, reg.user.id, 'Farklı telefon formatıyla OTP yeni hesap açmamalı!');
      assert.equal(otpVer.user.email, 'tester@example.com');
    });

    await runCheck('Google sosyal hesap başka cihazdan yeniden giriş yapabilir, şifreli/admin hesap korunur', async () => {
      const first = await userSvc.googleAuth({
        email: 'sosyal.uye@gmail.com',
        name: 'Sosyal Üye',
      });
      assert.equal(first.success, true);
      assert.equal(first.isNew, true);

      // Same social account logging in from a 2nd device (no passwordHash on account)
      const secondDevice = await userSvc.googleAuth({
        email: 'sosyal.uye@gmail.com',
        name: 'Sosyal Üye',
      });
      assert.equal(secondDevice.success, true);
      assert.equal(secondDevice.isNew, false);
      assert.equal(secondDevice.user.id, first.user.id);

      // Password-protected user cannot be bypassed without OAuth token
      const pwdBlocked = await userSvc.googleAuth({
        email: 'tester@example.com',
      });
      assert.equal(pwdBlocked.success, false);

      // Admin cannot be bypassed without OAuth token
      const adminBlocked = await userSvc.googleAuth({
        email: 'admin@proanaliz.ai',
      });
      assert.equal(adminBlocked.success, false);
    });

    await runCheck('Bulut senkronu (Tema, Kupon, Kasa, Borsa) kaydedilip cihazlar arasında eksiksiz döner', () => {
      const login = userSvc.loginUser({ email: 'tester@example.com', password: 'Password123!' });
      assert.equal(login.success, true);

      const savedApp = userSvc.saveUserFullAppSync(login.user.id, {
        betslipItems: [{ id: 'm1_ms1', matchId: 'm1', odd: 1.85 }],
        favorites: ['m1', 'm2'],
        savedSlips: [{ id: 'slip_1', stake: 50 }],
        initialBankroll: 2500,
        activeTheme: { id: 'galatasaray', name: 'Galatasaray' },
      });
      assert.equal(savedApp.success, true);
      assert.ok(savedApp.appData.updatedAt > 0);

      // Fetch using a simulated second device token holding stale userId but matching email
      const syncedApp = userSvc.getUserFullAppSync('stale_device_token_id', {
        id: 'stale_device_token_id',
        email: 'tester@example.com',
      });
      assert.equal(syncedApp.success, true);
      assert.equal(syncedApp.appData.activeTheme?.id, 'galatasaray');
      assert.equal(syncedApp.appData.betslipItems?.length, 1);
      assert.equal(syncedApp.appData.initialBankroll, 2500);

      const savedStock = userSvc.saveUserStockSync(login.user.id, {
        watchlist: ['THYAO', 'ASELS'],
      });
      assert.equal(savedStock.success, true);
      const syncedStock = userSvc.getUserStockSync('stale_device_token_id', {
        id: 'stale_device_token_id',
        email: 'tester@example.com',
      });
      assert.deepEqual(syncedStock.stockData.watchlist, ['THYAO', 'ASELS']);
    });

    // 3. Daily AI Coupon Tiers & Strict Immutability
    await runCheck('AI Kuponları (Banko < İdeal < Sürpriz) artan oranla kilitlenir ve gün içi değişmez', () => {
      const matches = makeSampleMatches();
      const locked = userSvc.ensureTodayAiCouponsLocked(matches);
      assert.ok(Array.isArray(locked) && locked.length === 3, '3 günlük AI kuponu kilitlenmeli');

      const banko = locked.find((c) => c.id === 'banko');
      const ideal = locked.find((c) => c.id === 'ideal');
      const surpriz = locked.find((c) => c.id === 'surpriz');

      assert.ok(banko && ideal && surpriz);
      assert.ok(banko.items.length >= 2 && ideal.items.length >= 2 && surpriz.items.length >= 2);
      assert.ok(
        ideal.totalOdds > banko.totalOdds * 1.25,
        `İdeal (${ideal.totalOdds}) Banko'dan (${banko.totalOdds}) belirgin yüksek olmalı`
      );
      assert.ok(
        surpriz.totalOdds > ideal.totalOdds * 1.4 && surpriz.totalOdds <= 150,
        `Sürpriz (${surpriz.totalOdds}) İdeal'den (${ideal.totalOdds}) yüksek ve <=150 olmalı`
      );

      // Mutate matches (mark finished with altered odds) and ensure locked picks & odds NEVER change mid-day
      const snapshotSignature = JSON.stringify(
        locked.map((c) => ({ id: c.id, totalOdds: c.totalOdds, picks: c.items.map((i) => i.pickLabel + '@' + i.odd) }))
      );
      const mutated = matches.map((m, idx) =>
        idx < 8
          ? {
              ...m,
              status: 'finished',
              currentScore: { home: 2, away: 1 },
              score: { home: 2, away: 1 },
              odds: { ...m.odds, ms1: 9.99 },
            }
          : m
      );
      const lockedAfter = userSvc.ensureTodayAiCouponsLocked(mutated);
      const afterSignature = JSON.stringify(
        lockedAfter.map((c) => ({ id: c.id, totalOdds: c.totalOdds, picks: c.items.map((i) => i.pickLabel + '@' + i.odd) }))
      );
      assert.equal(afterSignature, snapshotSignature, 'Gün içi maçlar bitse bile AI kupon seçimleri ve oranları değişmemeli');
    });

    // 4. Editor Coupon Rollover & Today Lock
    await runCheck('Yönetici Şeref & Çelik Kasa kuponları gün içi sabit kalır, skor güncellenir', () => {
      const matches = makeSampleMatches();
      userSvc.autoCheckAndRolloverCoupons(matches, false);
      const listBefore = userSvc.getEditorCoupons();
      const todayAuto = listBefore.filter((c) => c.dayBucket === 'today');
      assert.equal(todayAuto.length, 2, 'Bugün için Şeref + Kasa kuponu oluşmalı');

      const idsBefore = todayAuto.map((c) => c.id).sort();

      // Finish all matches in coupon and re-run rollover with force=false -> MUST NOT replace today's coupons
      const finishedMatches = matches.map((m) => ({
        ...m,
        status: 'finished',
        currentScore: { home: 3, away: 1 },
        score: { home: 3, away: 1 },
      }));
      userSvc.autoCheckAndRolloverCoupons(finishedMatches, false);
      const listAfter = userSvc.getEditorCoupons();
      const todayAfter = listAfter.filter((c) => c.dayBucket === 'today');
      assert.deepEqual(
        todayAfter.map((c) => c.id).sort(),
        idsBefore,
        'Maçlar bitse bile gün içi yeni Şeref/Kasa kuponu üretilmemeli'
      );
    });

    // 5. Cross-file Version Consistency & Frontend Safety Invariants
    await runCheck('İstemci, Sunucu ve Deploy sürüm numaraları birebir eşleşiyor', () => {
      const appTsx = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf-8');
      const serverJs = fs.readFileSync(path.join(ROOT_DIR, 'server/server.js'), 'utf-8');
      const deployJs = fs.readFileSync(path.join(ROOT_DIR, 'scripts/deploy.js'), 'utf-8');

      const clientVer = appTsx.match(/CLIENT_BUILD_VERSION\s*=\s*'([^']+)'/)?.[1];
      const serverVer = serverJs.match(/APP_VERSION\s*=\s*'([^']+)'/)?.[1];
      const deployVer = deployJs.match(/EXPECTED_VERSION\s*=\s*'([^']+)'/)?.[1];

      assert.ok(clientVer && serverVer && deployVer, 'Tüm sürüm sabitleri tanımlı olmalı');
      assert.equal(clientVer, serverVer, `App.tsx (${clientVer}) != server.js (${serverVer})`);
      assert.equal(serverVer, deployVer, `server.js (${serverVer}) != deploy.js (${deployVer})`);
    });

    await runCheck('Nesine Min 20 TL Kupon Limiti, Liste+Modal Kapat, ve Ana Sayfa+Futbol Tema kontrolü', () => {
      const betslip = fs.readFileSync(path.join(ROOT_DIR, 'src/components/BetslipDrawer.tsx'), 'utf-8');
      const coupons = fs.readFileSync(path.join(ROOT_DIR, 'src/components/CouponsSection.tsx'), 'utf-8');
      const appTsx = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf-8');

      assert.ok(betslip.includes('MIN_COUPON_COST = 20'), 'BetslipDrawer 20 TL min limit içermeli');
      assert.ok(coupons.includes('openedCouponRef') && coupons.includes('Kapat (Listeye Dön)'), 'CouponsSection liste+modal Kapat içermeli');
      assert.ok(coupons.includes('Kuponuma Ekle'), 'Editör kuponlarında Kuponuma Ekle olmalı');
      assert.ok(
        appTsx.includes("activeSection === 'football' || activeSection === 'home'"),
        'Tema Ana Sayfa + Futbol bölümlerinde uygulanmalı'
      );
    });

    await runCheck('BIST Tavan Radar & Kırılım Motoru EMA20/EMA50 yükseliş trendi koruması', () => {
      const stockServiceJs = fs.readFileSync(path.join(ROOT_DIR, 'server/stockService.js'), 'utf-8');
      const stockEngineTs = fs.readFileSync(path.join(ROOT_DIR, 'src/utils/stockAnalysisEngine.ts'), 'utf-8');

      assert.ok(
        stockServiceJs.includes('aboveEma20') && stockServiceJs.includes('aboveEma50') && stockServiceJs.includes('uptrendHealthy') && stockServiceJs.includes('isTavanLockContinuation'),
        'server/stockService.js EMA20/EMA50 yükseliş trendi + Tavan Kilit devam koruması içermeli'
      );
      assert.ok(
        stockEngineTs.includes('aboveEma20') && stockEngineTs.includes('aboveEma50') && stockEngineTs.includes('uptrendHealthy') && stockEngineTs.includes('isTavanLockContinuation'),
        'src/utils/stockAnalysisEngine.ts EMA20/EMA50 yükseliş trendi + Tavan Kilit devam koruması içermeli'
      );
      assert.ok(
        !stockEngineTs.includes("quantContext?.rawSignal !== 'SAT' || isDipReversal || isFreshVolBreak"),
        'stockAnalysisEngine.ts SAT sinyali istisnası kaldırmış olmalı'
      );
    });

    await runCheck('KG Var olasılığı çift savunma kesintisi olmadan ve %55+ eşiğiyle hesaplanır', () => {
      const predEngine = fs.readFileSync(path.join(ROOT_DIR, 'src/utils/predictionEngine.ts'), 'utf-8');
      const perfHelper = fs.readFileSync(path.join(ROOT_DIR, 'src/utils/aiPerformanceHelper.ts'), 'utf-8');

      assert.ok(!predEngine.includes('defensiveDampener'), 'predictionEngine.ts çift KG Var kesintisi içermemeli');
      assert.ok(perfHelper.includes('a.bttsYes >= 55'), 'aiPerformanceHelper.ts KG Var eşiği %55 olmalı');
    });
  } finally {
    try {
      fs.rmSync(tmpDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log(`\n📊 Sonuç: ${passed} geçti, ${failed} başarısız.\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main();
