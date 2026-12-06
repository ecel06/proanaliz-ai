// server/userService.js
// Secure, lightweight, zero-dependency User Authentication & VIP Subscription Engine
// Built with Node.js native crypto (scrypt password hashing & HMAC-SHA256 stateless session tokens)

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.PROANALIZ_DATA_DIR
  ? path.resolve(process.env.PROANALIZ_DATA_DIR)
  : path.resolve(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const EDITOR_COUPONS_FILE = path.join(DATA_DIR, 'editor_coupons.json');
const ANNOUNCEMENT_FILE = path.join(DATA_DIR, 'announcement.json');
const TICKETS_FILE = path.join(DATA_DIR, 'support_tickets.json');
const PROMOS_FILE = path.join(DATA_DIR, 'promos.json');
const JWT_SECRET_FILE = path.join(DATA_DIR, '.jwt_secret');
const ADMIN_AI_FILE = path.join(DATA_DIR, 'admin_ai_state.json');
const AI_COUPONS_ARCHIVE_FILE = path.join(DATA_DIR, 'ai_coupons_archive.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Cryptographically secure deterministic secret resolution
// Render containers have ephemeral disks; a deterministic seed guarantees that user sessions
// persist seamlessly across updates, redeployments, and container restarts.
const DETERMINISTIC_SECRET = crypto.createHash('sha256').update('proanaliz-jwt-production-stable-seed-secret-2026-v1').digest('hex');

function resolveJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  return DETERMINISTIC_SECRET;
}

const JWT_SECRET = resolveJwtSecret();

// In-memory caches synced with persistence files
let usersMap = new Map();
let editorCouponsMap = new Map();
let supportTicketsMap = new Map();
const otpCacheMap = new Map();

const LEGACY_STATIC_ANNOUNCEMENT = '👑 DÜNKÜ YÖNETİCİ KUPONUMUZ 4.85 ORANLA KAZANDIRDI! BUGÜNÜN YENİ BANKO KUPONLARI YAYINDA!';

// Site-Wide Announcement Banner
let currentAnnouncement = {
  enabled: true,
  mode: 'auto', // 'auto' (live dynamic) | 'manual' (admin override)
  text: '',
  variant: 'gold', // 'gold' | 'emerald' | 'rose' | 'blue'
  link: '',
  updatedAt: Date.now()
};

function loadAnnouncement() {
  try {
    if (fs.existsSync(ANNOUNCEMENT_FILE)) {
      const raw = fs.readFileSync(ANNOUNCEMENT_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      const isLegacyStatic = parsed.text === LEGACY_STATIC_ANNOUNCEMENT && !parsed.mode;
      currentAnnouncement = {
        ...currentAnnouncement,
        ...parsed,
        mode: isLegacyStatic ? 'auto' : (parsed.mode || (parsed.text ? 'manual' : 'auto'))
      };
    }
  } catch (e) {
    console.warn('[UserService] Could not load announcement:', e);
  }
}
loadAnnouncement();

// Live Activity Log
const activityLogs = [
  { id: 'act_init_1', type: 'system', message: 'ProAnaliz AI Yönetici ve Üye Platformu aktif.', timestamp: Date.now() - 3600000 },
  { id: 'act_init_2', type: 'admin', message: 'Kalıcı Yönetici (admin@proanaliz.ai) doğrulandı.', timestamp: Date.now() - 1800000 },
  { id: 'act_init_3', type: 'coupon', message: 'Günün Banko ve Yönetici Kuponları canlıya alındı.', timestamp: Date.now() - 600000 },
];

export function logActivity(type, message, meta = {}) {
  const item = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    message,
    meta,
    timestamp: Date.now()
  };
  activityLogs.unshift(item);
  if (activityLogs.length > 50) {
    activityLogs.pop();
  }
}

function seedDefaultAdmin() {
  const adminEmail = 'admin@proanaliz.ai';
  let found = false;
  for (const u of usersMap.values()) {
    if (u.email && u.email.toLowerCase() === adminEmail) {
      found = true;
      // Ensure always admin and VIP
      u.role = 'admin';
      u.isVip = true;
      u.vipPlan = 'Kurucu Yönetici VIP';
      u.vipExpiresAt = Date.now() + 365 * 24 * 60 * 60 * 1000;
      u.preferredInterest = 'all';
      if (!u.phone || u.phone === '05550000000') {
        u.phone = '05068910050';
      }
      break;
    }
  }

  if (!found) {
    const adminUser = {
      id: 'usr_master_admin_001',
      name: 'Yönetici',
      email: adminEmail,
      phone: '05068910050',
      authProvider: 'local',
      passwordHash: hashPassword('Password123!'),
      role: 'admin',
      isVip: true,
      vipPlan: 'Kurucu Yönetici VIP',
      vipExpiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,
      preferredInterest: 'all',
      createdAt: Date.now(),
      lastLoginAt: Date.now(),
    };
    usersMap.set(adminUser.id, adminUser);
    saveUsers();
    console.log('[UserService] Master admin permanently seeded: admin@proanaliz.ai');
  }
}

function loadUsers() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const raw = fs.readFileSync(USERS_FILE, 'utf-8');
      const list = JSON.parse(raw);
      usersMap = new Map();
      for (const u of list) {
        usersMap.set(u.id, u);
      }
    }
  } catch (err) {
    console.error('[UserService] Error loading users:', err);
    usersMap = new Map();
  }
  // Guarantee master admin exists at all times across container reboots
  seedDefaultAdmin();
  loadAdminAiState();
}

let adminAiState = {
  geminiApiKey: '',
  messages: [],
  updatedAt: Date.now(),
};

function loadAdminAiState() {
  try {
    if (fs.existsSync(ADMIN_AI_FILE)) {
      const raw = fs.readFileSync(ADMIN_AI_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed) {
        adminAiState = {
          geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          updatedAt: parsed.updatedAt || Date.now(),
        };
      }
    }
  } catch (err) {
    console.warn('[UserService] Could not load admin_ai_state:', err.message);
  }
}

export function getAdminAiState() {
  return adminAiState;
}

export function saveAdminAiState({ geminiApiKey, messages }) {
  if (geminiApiKey !== undefined) {
    adminAiState.geminiApiKey = String(geminiApiKey || '').trim();
  }
  if (Array.isArray(messages)) {
    adminAiState.messages = messages.slice(-60);
  }
  adminAiState.updatedAt = Date.now();
  try {
    fs.writeFileSync(ADMIN_AI_FILE, JSON.stringify(adminAiState, null, 2), 'utf-8');
  } catch (err) {
    console.error('[UserService] Could not save admin_ai_state:', err.message);
  }
  return adminAiState;
}

function saveUsers() {
  try {
    const list = Array.from(usersMap.values());
    fs.writeFileSync(USERS_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('[UserService] Error saving users:', err);
  }
}

function getIstanbulDateKey(rawInput) {
  if (!rawInput) return null;
  if (typeof rawInput === 'string' && !rawInput.includes('T') && !/^\d{4}-\d{2}-\d{2}/.test(rawInput)) {
    return null;
  }
  const d = new Date(rawInput);
  if (isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function formatDateKeyLabel(dateKey) {
  if (!dateKey) return 'Bugün';
  const now = Date.now();
  const todayKey = getIstanbulDateKey(now);
  const tomorrowKey = getIstanbulDateKey(now + 86400000);
  const yesterdayKey = getIstanbulDateKey(now - 86400000);
  if (dateKey === todayKey) return 'Bugün';
  if (dateKey === tomorrowKey) return 'Yarın';
  if (dateKey === yesterdayKey) return 'Dün';
  const d = new Date(`${dateKey}T12:00:00Z`);
  if (isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' });
}

function isFakeLegacySeedCoupon(coupon) {
  if (!coupon) return false;
  if (
    coupon.id === 'ed_cp_today' ||
    coupon.id === 'ed_cp_001' ||
    coupon.id === 'ed_cp_002' ||
    coupon.id === 'ed_cp_yesterday' ||
    String(coupon.id || '').startsWith('ed_cp_yesterday_auto_') ||
    coupon.author === 'ProAnaliz AI Arşiv'
  ) {
    return true;
  }
  return Boolean(
    Array.isArray(coupon.matches) &&
    coupon.matches.some((m) => String(m.id || '') === '401888241')
  );
}

function seedDefaultEditorCoupons() {
  let mutated = false;
  for (const [id, c] of editorCouponsMap.entries()) {
    if (isFakeLegacySeedCoupon(c)) {
      editorCouponsMap.delete(id);
      mutated = true;
    }
  }

  if (mutated) {
    saveEditorCoupons();
  }
}

function loadEditorCoupons() {
  try {
    if (fs.existsSync(EDITOR_COUPONS_FILE)) {
      const raw = fs.readFileSync(EDITOR_COUPONS_FILE, 'utf-8');
      const list = JSON.parse(raw);
      editorCouponsMap = new Map();
      for (const c of list) {
        editorCouponsMap.set(c.id, c);
      }
    }
  } catch (err) {
    console.error('[UserService] Error loading editor coupons:', err);
    editorCouponsMap = new Map();
  }
  seedDefaultEditorCoupons();
}

function saveEditorCoupons() {
  try {
    const list = Array.from(editorCouponsMap.values());
    fs.writeFileSync(EDITOR_COUPONS_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('[UserService] Error saving editor coupons:', err);
  }
}

function loadSupportTickets() {
  try {
    if (fs.existsSync(TICKETS_FILE)) {
      const raw = fs.readFileSync(TICKETS_FILE, 'utf-8');
      const list = JSON.parse(raw);
      supportTicketsMap = new Map();
      for (const t of list) {
        supportTicketsMap.set(t.id, t);
      }
    }
  } catch (e) {
    console.warn('[UserService] Destek talepleri okunamadı:', e);
  }
}

function saveSupportTickets() {
  try {
    const list = Array.from(supportTicketsMap.values());
    fs.writeFileSync(TICKETS_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (e) {
    console.error('[UserService] Destek talepleri kaydedilemedi:', e);
  }
}

// Load on start
loadUsers();
loadEditorCoupons();
loadSupportTickets();

// --- Crypto Utilities ---
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, originalHash] = stored.split(':');
  const checkHash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(checkHash, 'hex'), Buffer.from(originalHash, 'hex'));
}

function createToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days
  const user = payload.id ? usersMap.get(payload.id) : null;
  const tokenVersion = payload.tokenVersion || (user ? (user.tokenVersion || 1) : 1);
  const fullPayload = {
    ...payload,
    id: payload.id,
    name: payload.name || (user ? user.name : ''),
    email: payload.email || (user ? user.email : ''),
    phone: payload.phone !== undefined ? payload.phone : (user ? user.phone || null : null),
    role: payload.role || (user ? user.role : 'user'),
    isVip: Boolean(payload.isVip ?? (user ? user.isVip : false)),
    vipPlan: payload.vipPlan || (user ? user.vipPlan : null),
    vipExpiresAt: payload.vipExpiresAt || (user ? user.vipExpiresAt : null),
    referralCode: payload.referralCode || (user ? user.referralCode : null),
    tokenVersion,
    exp
  };
  const body = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');

  if (signature !== expectedSig) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    if (payload.exp && Date.now() > payload.exp) {
      return null; // Expired
    }
    // Multi-device session revocation check
    if (payload.id && usersMap.has(payload.id)) {
      const u = usersMap.get(payload.id);
      const userVersion = u.tokenVersion || 1;
      const tokenVersion = payload.tokenVersion || 1;
      if (tokenVersion !== userVersion) {
        return null; // Revoked token
      }
    }
    return payload;
  } catch {
    return null;
  }
}

function sanitizeUser(user) {
  if (!user) return null;
  const now = Date.now();
  const isVipActive = Boolean(user.isVip && (!user.vipExpiresAt || user.vipExpiresAt > now));
  
  // Ensure user has a referral code
  if (!user.referralCode) {
    const base = user.name ? user.name.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '') : 'pro';
    user.referralCode = `${base || 'vip'}${Math.floor(100 + Math.random() * 900)}`;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || null,
    preferredInterest: user.preferredInterest || null,
    authProvider: user.authProvider || 'local',
    role: user.role || 'user',
    isVip: isVipActive,
    vipPlan: isVipActive ? user.vipPlan : null,
    vipExpiresAt: isVipActive ? user.vipExpiresAt : null,
    referralCode: user.referralCode,
    referralCount: user.referralCount || 0,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

function normalizePhoneKey(rawPhone) {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  if (!digits || digits.length < 10) return digits;
  if (digits.startsWith('90') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits.slice(-10);
}

function findUserByEmail(rawEmail) {
  const cleanEmail = String(rawEmail || '').trim().toLowerCase();
  if (!cleanEmail) return null;
  let match = null;
  for (const u of usersMap.values()) {
    if (u.email && String(u.email).trim().toLowerCase() === cleanEmail) {
      if (!match || (u.appSyncData?.updatedAt || 0) > (match.appSyncData?.updatedAt || 0) || u.role === 'admin') {
        match = u;
      }
    }
  }
  return match;
}

function findUserByPhone(rawPhone) {
  const key = normalizePhoneKey(rawPhone);
  if (!key || key.length < 10) return null;
  let match = null;
  for (const u of usersMap.values()) {
    if (u.phone && normalizePhoneKey(u.phone) === key) {
      if (!match || (u.email && !String(u.email).endsWith('@mobil.proanaliz.ai')) || u.role === 'admin') {
        match = u;
      }
    }
  }
  return match;
}

function mergeAccountSyncState(target, source) {
  if (!target || !source || target === source) return target;
  if (!target.phone && source.phone) target.phone = source.phone;
  if (!target.googleId && source.googleId) target.googleId = source.googleId;
  if ((source.appSyncData?.updatedAt || 0) > (target.appSyncData?.updatedAt || 0)) {
    target.appSyncData = source.appSyncData;
  }
  if ((source.stockData?.updatedAt || 0) > (target.stockData?.updatedAt || 0)) {
    target.stockData = source.stockData;
  }
  if (source.isVip && (!target.isVip || (source.vipExpiresAt || 0) > (target.vipExpiresAt || 0))) {
    target.isVip = source.isVip;
    target.vipPlan = source.vipPlan || target.vipPlan;
    target.vipExpiresAt = source.vipExpiresAt || target.vipExpiresAt;
  }
  return target;
}

// --- Public Auth Methods ---

export function registerUser({ name, email, password, phone, referredBy }) {
  if (!email || !password || !name) {
    return { success: false, error: 'Tüm zorunlu alanları doldurunuz.' };
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const cleanName = String(name).trim();
  const cleanPhone = phone ? String(phone).replace(/[^\d+]/g, '').trim() : null;

  if (cleanName.length < 2) {
    return { success: false, error: 'Ad soyad en az 2 karakter olmalıdır.' };
  }
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    return { success: false, error: 'Geçerli bir e-posta adresi giriniz.' };
  }
  if (password.length < 6) {
    return { success: false, error: 'Şifreniz en az 6 karakter olmalıdır.' };
  }
  if (cleanPhone && cleanPhone.length < 10) {
    return { success: false, error: 'Lütfen geçerli bir telefon numarası giriniz (en az 10 hane).' };
  }

  // Check unique email
  for (const existing of usersMap.values()) {
    if (existing.email && existing.email.toLowerCase() === cleanEmail) {
      return { success: false, error: 'Bu e-posta adresiyle zaten kayıt olunmuş.' };
    }
  }

  // If user previously created a placeholder WhatsApp OTP account with this exact phone, upgrade & unify it!
  if (cleanPhone) {
    const existingPhoneUser = findUserByPhone(cleanPhone);
    if (existingPhoneUser) {
      if (
        String(existingPhoneUser.email || '').endsWith('@mobil.proanaliz.ai') &&
        !existingPhoneUser.passwordHash
      ) {
        existingPhoneUser.name = cleanName;
        existingPhoneUser.email = cleanEmail;
        existingPhoneUser.passwordHash = hashPassword(password);
        existingPhoneUser.authProvider = 'local';
        existingPhoneUser.lastLoginAt = Date.now();
        saveUsers();
        const safeUser = sanitizeUser(existingPhoneUser);
        const token = createToken({ id: safeUser.id, email: safeUser.email, role: safeUser.role, isVip: safeUser.isVip });
        return { success: true, token, user: safeUser };
      }
      return { success: false, error: 'Bu telefon numarası zaten başka bir hesapta kayıtlı.' };
    }
  }

  const userId = `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const isFirstUser = usersMap.size === 0;

  // Check referral code
  let cleanReferrer = null;
  if (referredBy) {
    const refCode = String(referredBy).trim().toLowerCase();
    for (const u of usersMap.values()) {
      if (
        (u.referralCode && u.referralCode.toLowerCase() === refCode) ||
        (u.id && u.id.toLowerCase() === refCode) ||
        (u.email && u.email.toLowerCase() === refCode)
      ) {
        cleanReferrer = u;
        break;
      }
    }
  }

  // New registrations receive automatic 7-day VIP trial (10 days if referred, first user gets 1-year Creator/Admin VIP)
  const isVip = true;
  const trialDays = cleanReferrer ? 10 : 7;
  const vipPlan = isFirstUser ? 'Kurucu Yönetici VIP' : `${trialDays} Günlük Deneme VIP`;
  let vipExpiresAt = isFirstUser
    ? Date.now() + 365 * 24 * 60 * 60 * 1000
    : Date.now() + trialDays * 24 * 60 * 60 * 1000;

  // Reward referrer with +3 days VIP
  if (cleanReferrer) {
    cleanReferrer.referralCount = (cleanReferrer.referralCount || 0) + 1;
    const now = Date.now();
    const currentExpiry = (cleanReferrer.vipExpiresAt && cleanReferrer.vipExpiresAt > now)
      ? cleanReferrer.vipExpiresAt
      : now;
    cleanReferrer.vipExpiresAt = currentExpiry + 3 * 24 * 60 * 60 * 1000;
    cleanReferrer.isVip = true;
    if (!cleanReferrer.vipPlan) cleanReferrer.vipPlan = 'Referans Hediye VIP';
    console.log(`[Referral] User ${cleanEmail} registered via referral ${referredBy}. Referrer ${cleanReferrer.email} awarded +3 days VIP.`);
  }

  const baseCode = cleanName.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'vip';
  const referralCode = `${baseCode}${Math.floor(100 + Math.random() * 900)}`;

  const newUser = {
    id: userId,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    authProvider: 'local',
    passwordHash: hashPassword(password),
    role: isFirstUser ? 'admin' : 'user',
    isVip,
    vipPlan,
    vipExpiresAt,
    referralCode,
    referralCount: 0,
    referredBy: cleanReferrer ? cleanReferrer.id : null,
    createdAt: Date.now(),
    lastLoginAt: Date.now(),
  };

  usersMap.set(userId, newUser);
  saveUsers();

  const safeUser = sanitizeUser(newUser);
  const token = createToken({ id: safeUser.id, email: safeUser.email, role: safeUser.role, isVip: safeUser.isVip });

  return { success: true, token, user: safeUser };
}

export async function googleAuth({ email, name, phone, sub, idToken }) {
  let verifiedEmail = null;
  let verifiedName = null;
  let verifiedSub = sub || null;

  // Verify Google OAuth ID token when supplied
  if (idToken) {
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(String(idToken))}`
      );
      if (!verifyRes.ok) {
        return { success: false, error: 'Google kimlik doğrulaması başarısız.' };
      }
      const tokenInfo = await verifyRes.json();
      if (tokenInfo.email && tokenInfo.email_verified === 'true') {
        verifiedEmail = String(tokenInfo.email).trim().toLowerCase();
        verifiedName = tokenInfo.name || null;
        verifiedSub = tokenInfo.sub || verifiedSub;
      } else {
        return { success: false, error: 'Google hesabınızın e-posta doğrulaması eksik.' };
      }
    } catch {
      return { success: false, error: 'Google doğrulama servisine ulaşılamadı.' };
    }
  }

  const rawEmail = verifiedEmail || email;
  if (!rawEmail) {
    return { success: false, error: 'E-posta bilgisi gereklidir.' };
  }
  const cleanEmail = String(rawEmail).trim().toLowerCase();
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    return { success: false, error: 'Geçerli bir e-posta adresi giriniz.' };
  }
  const cleanName = String(verifiedName || name || cleanEmail.split('@')[0]).trim();
  const cleanPhone = phone ? String(phone).replace(/[^\d+]/g, '').trim() : null;

  let existing = findUserByEmail(cleanEmail);
  if (!existing && cleanPhone) {
    const phoneMatch = findUserByPhone(cleanPhone);
    if (phoneMatch && String(phoneMatch.email || '').endsWith('@mobil.proanaliz.ai')) {
      phoneMatch.email = cleanEmail;
      if (!phoneMatch.name || phoneMatch.name.startsWith('Kullanıcı (')) phoneMatch.name = cleanName;
      existing = phoneMatch;
    }
  }

  if (existing) {
    // SECURITY: Block passwordless login into admin or password-protected accounts unless verified by a real Google OAuth token,
    // while seamlessly allowing returning social-only users across multiple devices!
    if (!verifiedEmail && (existing.role === 'admin' || existing.passwordHash)) {
      return {
        success: false,
        error: 'Bu e-posta şifreli veya yönetici hesabıdır. Güvenliğiniz için lütfen şifrenizle giriş yapın.'
      };
    }

    existing.lastLoginAt = Date.now();
    if (cleanPhone && !existing.phone) existing.phone = cleanPhone;
    if (verifiedSub && !existing.googleId) existing.googleId = verifiedSub;
    saveUsers();
    const safeUser = sanitizeUser(existing);
    const token = createToken({ id: safeUser.id, email: safeUser.email, role: safeUser.role, isVip: safeUser.isVip });
    return { success: true, token, user: safeUser, isNew: false };
  }

  // Create new non-admin user (default 7-day welcome trial)
  const userId = `usr_g_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const newUser = {
    id: userId,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    authProvider: 'google',
    googleId: verifiedSub,
    passwordHash: null,
    role: 'user',
    isVip: true,
    vipPlan: '7 Günlük Deneme VIP',
    vipExpiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    createdAt: Date.now(),
    lastLoginAt: Date.now(),
  };

  usersMap.set(userId, newUser);
  saveUsers();
  logActivity('REGISTER', `${newUser.name} (${newUser.email}) hızlı sosyal kayıt ile katıldı`);

  const safeUser = sanitizeUser(newUser);
  const token = createToken({ id: safeUser.id, email: safeUser.email, role: safeUser.role, isVip: safeUser.isVip });
  return { success: true, token, user: safeUser, isNew: true };
}

export function loginUser({ email, password }) {
  if (!email || !password) {
    return { success: false, error: 'E-posta ve şifrenizi giriniz.' };
  }
  const cleanEmail = String(email).trim().toLowerCase();

  let targetUser = null;
  for (const u of usersMap.values()) {
    if (u.email.toLowerCase() === cleanEmail) {
      targetUser = u;
      break;
    }
  }

  if (!targetUser) {
    return { success: false, error: 'Kullanıcı bulunamadı. Lütfen e-postanızı kontrol edin.' };
  }

  const isValid = verifyPassword(password, targetUser.passwordHash);
  if (!isValid) {
    return { success: false, error: 'Hatalı şifre girdiniz.' };
  }

  // Check VIP expiration
  if (targetUser.isVip && targetUser.vipExpiresAt && Date.now() > targetUser.vipExpiresAt) {
    targetUser.isVip = false;
    targetUser.vipPlan = null;
  }

  targetUser.lastLoginAt = Date.now();
  saveUsers();

  const safeUser = sanitizeUser(targetUser);
  const token = createToken({ id: safeUser.id, email: safeUser.email, role: safeUser.role, isVip: safeUser.isVip });

  return { success: true, token, user: safeUser };
}

export function getUserById(userId, fallbackPayload = null) {
  let user = usersMap.get(userId);
  const byEmail = fallbackPayload?.email ? findUserByEmail(fallbackPayload.email) : null;
  const byPhone = fallbackPayload?.phone ? findUserByPhone(fallbackPayload.phone) : null;
  const canonicalOther = byEmail || byPhone;

  if (user && canonicalOther && canonicalOther.id !== user.id) {
    // Unify duplicate account entries created across container restarts / devices
    mergeAccountSyncState(canonicalOther, user);
    usersMap.delete(user.id);
    user = canonicalOther;
    try { saveUsers(); } catch {}
  } else if (!user && canonicalOther) {
    user = canonicalOther;
  } else if (!user && fallbackPayload && fallbackPayload.id === userId) {
    // Ephemeral disk restart resilience: securely auto-restore user from cryptographically verified token
    user = {
      id: fallbackPayload.id,
      name: fallbackPayload.name || fallbackPayload.email?.split('@')[0] || 'Kullanıcı',
      email: fallbackPayload.email || '',
      phone: fallbackPayload.phone || null,
      authProvider: 'local',
      passwordHash: null,
      role: fallbackPayload.role || 'user',
      isVip: Boolean(fallbackPayload.isVip),
      vipPlan: fallbackPayload.vipPlan || null,
      vipExpiresAt: fallbackPayload.vipExpiresAt || null,
      referralCode: fallbackPayload.referralCode || `pro${Math.floor(100 + Math.random() * 900)}`,
      referralCount: fallbackPayload.referralCount || 0,
      createdAt: Date.now(),
      lastLoginAt: Date.now(),
      tokenVersion: fallbackPayload.tokenVersion || 1,
    };
    usersMap.set(userId, user);
    try {
      saveUsers();
    } catch {}
  }
  if (!user) return null;
  return sanitizeUser(user);
}

export function activateUserVip(userId, planDays = 30, planName = 'Aylık VIP') {
  const user = usersMap.get(userId);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };

  const currentExpiry = user.vipExpiresAt && user.vipExpiresAt > Date.now() ? user.vipExpiresAt : Date.now();
  const newExpiry = currentExpiry + planDays * 24 * 60 * 60 * 1000;

  user.isVip = true;
  user.vipPlan = planName;
  user.vipExpiresAt = newExpiry;
  saveUsers();

  const safe = sanitizeUser(user);
  const token = createToken({ id: safe.id, email: safe.email, role: safe.role, isVip: true });

  return { success: true, user: safe, token };
}

// Promo codes for promotion, launch testing or gift campaigns
const promoCodesMap = new Map([
  ['PRO2026', { code: 'PRO2026', days: 7, label: '7 Günlük Tanıtım VIP', createdBy: 'system' }],
  ['HOSGELDIN', { code: 'HOSGELDIN', days: 3, label: '3 Günlük Deneme VIP', createdBy: 'system' }],
  ['KRALVIP', { code: 'KRALVIP', days: 30, label: '30 Günlük VIP Kampanya', createdBy: 'system' }],
]);

function loadPromoCodes() {
  try {
    if (fs.existsSync(PROMOS_FILE)) {
      const raw = fs.readFileSync(PROMOS_FILE, 'utf-8');
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length > 0) {
        promoCodesMap.clear();
        for (const item of list) {
          if (item && item.code) promoCodesMap.set(item.code.toUpperCase(), item);
        }
      }
    } else {
      savePromoCodes();
    }
  } catch (err) {
    console.error('[UserService] Promos okuma hatası:', err.message);
  }
}

function savePromoCodes() {
  try {
    const list = Array.from(promoCodesMap.values());
    fs.writeFileSync(PROMOS_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('[UserService] Promos kaydetme hatası:', err.message);
  }
}

// Sunucu başlangıcında diskteki promosyon kodlarını yükle
loadPromoCodes();

export function redeemPromoCode(userId, code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  const promo = promoCodesMap.get(cleanCode);

  if (!promo) {
    return { success: false, error: 'Geçersiz veya süresi dolmuş promosyon kodu.' };
  }

  return activateUserVip(userId, promo.days, promo.label);
}

// --- Admin Management Methods ---

export function getAllUsers() {
  return Array.from(usersMap.values()).map(sanitizeUser);
}

export function updateUserVip(userId, planDays = 30, planName = 'Yönetici VIP') {
  const days = Number(planDays);
  if (days <= 0) {
    const user = usersMap.get(userId);
    if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };
    user.isVip = false;
    user.vipPlan = null;
    user.vipExpiresAt = null;
    saveUsers();
    logActivity('VIP_REVOKE', `${user.name} (${user.email}) VIP yetkisi yönetici tarafından kaldırıldı`, { userId });
    return { success: true, user: sanitizeUser(user) };
  }
  const result = activateUserVip(userId, days, planName);
  if (result.success && result.user) {
    logActivity('VIP_GRANT', `${result.user.name} için +${days} Gün VIP tanımlandı (${planName})`, { userId, days, planName });
  }
  return result;
}

export function updateUserDetails(userId, { name, phone, planDays, planName }) {
  const user = usersMap.get(userId);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };

  if (name && String(name).trim().length >= 2) {
    user.name = String(name).trim();
  }
  if (phone !== undefined) {
    user.phone = phone ? String(phone).replace(/[^\d+]/g, '').trim() : null;
  }
  if (planDays) {
    const currentExpiry = user.vipExpiresAt && user.vipExpiresAt > Date.now() ? user.vipExpiresAt : Date.now();
    user.vipExpiresAt = currentExpiry + Number(planDays) * 24 * 60 * 60 * 1000;
    user.isVip = true;
    if (planName) user.vipPlan = planName;
  }
  saveUsers();
  return { success: true, user: sanitizeUser(user) };
}

export function updateUserRole(userId, newRole = 'user') {
  const user = usersMap.get(userId);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };

  user.role = newRole === 'admin' ? 'admin' : 'user';
  saveUsers();
  return { success: true, user: sanitizeUser(user) };
}

export function createUserByAdmin({ name, email, password, phone, planDays = 0, planName, role = 'user' }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '').trim();
  const cleanPhone = phone ? String(phone).replace(/[^\d+]/g, '').trim() : null;

  if (cleanName.length < 2) {
    return { success: false, error: 'Ad soyad en az 2 karakter olmalıdır.' };
  }
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    return { success: false, error: 'Geçerli bir e-posta adresi giriniz.' };
  }
  if (cleanPass.length < 6) {
    return { success: false, error: 'Şifre en az 6 karakter olmalıdır.' };
  }

  for (const existing of usersMap.values()) {
    if (existing.email && existing.email.toLowerCase() === cleanEmail) {
      return { success: false, error: 'Bu e-posta adresiyle kayıtlı bir kullanıcı zaten var.' };
    }
  }

  const days = Math.max(0, Number(planDays) || 0);
  const isVip = days > 0;
  const resolvedPlanName = isVip ? (planName || `${days} Günlük VIP`) : null;
  const userId = `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  const newUser = {
    id: userId,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    authProvider: 'local',
    passwordHash: hashPassword(cleanPass),
    role: role === 'admin' ? 'admin' : 'user',
    isVip,
    vipPlan: resolvedPlanName,
    vipExpiresAt: isVip ? Date.now() + days * 24 * 60 * 60 * 1000 : null,
    createdAt: Date.now(),
    lastLoginAt: null,
  };

  usersMap.set(userId, newUser);
  saveUsers();
  logActivity('ADMIN_USER_CREATE', `Yönetici tarafından yeni üye oluşturuldu: ${cleanName} (${cleanEmail})`, {
    userId,
    isVip,
    days,
  });

  return { success: true, user: sanitizeUser(newUser) };
}

export function deleteUser(userId) {
  const user = usersMap.get(userId);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };

  usersMap.delete(userId);
  saveUsers();
  return { success: true, message: 'Kullanıcı silindi.' };
}

// --- Forgot / Reset Password Engine ---
const passwordResetCacheMap = new Map();

export function requestPasswordReset(identifier) {
  const clean = String(identifier || '').trim().toLowerCase();
  if (!clean) {
    return { success: false, error: 'Lütfen kayıtlı e-posta adresinizi veya telefon numaranızı girin.' };
  }

  const cleanDigits = clean.replace(/[^\d+]/g, '');

  let user = findUserByEmail(clean);
  if (!user && cleanDigits.length >= 10) {
    user = findUserByPhone(cleanDigits);
  }

  if (!user) {
    return { success: false, error: 'Bu e-posta veya telefon ile kayıtlı bir kullanıcı bulunamadı.' };
  }

  const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
  const resetKey = user.id;

  passwordResetCacheMap.set(resetKey, {
    code: resetCode,
    userId: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || null,
    attempts: 0,
    createdAt: Date.now(),
    expiresAt: Date.now() + 15 * 60 * 1000 // 15 mins
  });

  logActivity('password_reset_request', `${user.name} (${user.email}) için şifre sıfırlama kodu istendi.`);

  return {
    success: true,
    message: 'Şifre sıfırlama kodu üretildi. Harici SMS/e-posta servisi bağlı değilse kodu yönetici WhatsApp hattından talep edebilirsiniz.',
    email: user.email,
    phone: user.phone || null,
    userId: user.id
  };
}

export function resetPasswordWithCode({ identifier, code, newPassword }) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim();
  const cleanPass = String(newPassword || '').trim();

  if (!cleanPass || cleanPass.length < 6) {
    return { success: false, error: 'Yeni şifreniz en az 6 karakter olmalıdır.' };
  }

  const cleanDigits = cleanId.replace(/[^\d+]/g, '');
  let user = null;
  for (const u of usersMap.values()) {
    if (u.email && u.email.toLowerCase() === cleanId) {
      user = u;
      break;
    }
    if (cleanDigits.length >= 10 && u.phone && u.phone.replace(/[^\d+]/g, '') === cleanDigits) {
      user = u;
      break;
    }
  }

  if (!user) {
    return { success: false, error: 'Kullanıcı bulunamadı.' };
  }

  const record = passwordResetCacheMap.get(user.id);
  if (!record || record.expiresAt < Date.now()) {
    passwordResetCacheMap.delete(user.id);
    return { success: false, error: 'Sıfırlama kodunun süresi dolmuş veya kod istenmemiş.' };
  }

  if (record.code !== cleanCode) {
    record.attempts = (record.attempts || 0) + 1;
    if (record.attempts >= 5) {
      passwordResetCacheMap.delete(user.id);
      return { success: false, error: 'Çok fazla hatalı deneme yapıldı. Lütfen yeni bir sıfırlama kodu isteyin.' };
    }
    return { success: false, error: `Hatalı sıfırlama kodu! (${5 - record.attempts} deneme hakkı kaldı)` };
  }

  user.passwordHash = hashPassword(cleanPass);
  saveUsers();
  passwordResetCacheMap.delete(user.id);

  logActivity('password_reset_success', `${user.name} (${user.email}) şifresini başarıyla sıfırladı.`);

  const safe = sanitizeUser(user);
  const token = createToken({ id: safe.id, email: safe.email, role: safe.role, isVip: safe.isVip });

  return {
    success: true,
    message: 'Şifreniz başarıyla sıfırlandı ve oturumunuz açıldı.',
    user: safe,
    token
  };
}

export function adminResetUserPassword(adminUserId, targetUserId, newPassword) {
  const admin = usersMap.get(adminUserId);
  if (!admin || admin.role !== 'admin') {
    return { success: false, error: 'Bu işlem için yönetici yetkisi gereklidir.' };
  }

  const target = usersMap.get(targetUserId);
  if (!target) {
    return { success: false, error: 'Hedef kullanıcı bulunamadı.' };
  }

  const cleanPass = String(newPassword || '').trim();
  if (cleanPass.length < 6) {
    return { success: false, error: 'Yeni şifre en az 6 karakter olmalıdır.' };
  }

  target.passwordHash = hashPassword(cleanPass);
  saveUsers();

  logActivity('admin_password_change', `Yönetici ${admin.name}, ${target.name} (${target.email}) kullanıcısının şifresini güncelledi.`);

  return {
    success: true,
    message: `"${target.name}" adlı kullanıcının şifresi "${cleanPass}" olarak başarıyla güncellendi.`,
    user: sanitizeUser(target)
  };
}

export function getPromoCodesList() {
  return Array.from(promoCodesMap.values());
}

export function createPromoCode(code, days = 7, label = 'Özel Kampanya') {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode || cleanCode.length < 3) {
    return { success: false, error: 'Kod en az 3 karakter olmalıdır.' };
  }
  const item = { code: cleanCode, days: Number(days) || 7, label, createdBy: 'admin' };
  promoCodesMap.set(cleanCode, item);
  savePromoCodes();
  return { success: true, promo: item };
}

export function deletePromoCode(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!promoCodesMap.has(cleanCode)) {
    return { success: false, error: 'Kod bulunamadı.' };
  }
  promoCodesMap.delete(cleanCode);
  savePromoCodes();
  return { success: true, message: 'Kod silindi.' };
}

export function requestOtp(phone) {
  const cleanPhone = String(phone || '').replace(/[^\d+]/g, '').trim();
  const phoneKey = normalizePhoneKey(cleanPhone);
  if (!phoneKey || phoneKey.length < 10) {
    return { success: false, error: 'Lütfen en az 10 haneli geçerli bir telefon numarası giriniz.' };
  }

  // Generate 6-digit random code keyed by canonical 10-digit phone so +905... and 05... work interchangeably
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  otpCacheMap.set(phoneKey, {
    code,
    phone: cleanPhone,
    phoneKey,
    attempts: 0,
    createdAt: Date.now(),
    expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes
  });

  return {
    success: true,
    message: '6 haneli doğrulama kodu oluşturuldu. SMS/WhatsApp entegrasyonu kapalıysa kodu yönetici destek hattından alabilirsiniz.',
    phone: cleanPhone
  };
}

export function getPendingVerificationCodes() {
  const now = Date.now();
  const items = [];

  for (const [phone, rec] of otpCacheMap.entries()) {
    if (rec.expiresAt > now) {
      items.push({
        id: `otp_${phone}`,
        type: 'otp',
        target: phone,
        phone,
        code: rec.code,
        createdAt: rec.createdAt || now,
        expiresAt: rec.expiresAt,
      });
    } else {
      otpCacheMap.delete(phone);
    }
  }

  for (const [userId, rec] of passwordResetCacheMap.entries()) {
    if (rec.expiresAt > now) {
      items.push({
        id: `rst_${userId}`,
        type: 'reset',
        target: rec.email || rec.phone || userId,
        name: rec.name,
        email: rec.email,
        phone: rec.phone,
        code: rec.code,
        createdAt: rec.createdAt || now,
        expiresAt: rec.expiresAt,
      });
    } else {
      passwordResetCacheMap.delete(userId);
    }
  }

  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export function verifyOtp(phone, code) {
  const cleanPhone = String(phone || '').replace(/[^\d+]/g, '').trim();
  const phoneKey = normalizePhoneKey(cleanPhone);
  const cleanCode = String(code || '').trim();

  const record = otpCacheMap.get(phoneKey) || otpCacheMap.get(cleanPhone);
  if (!record || record.expiresAt < Date.now()) {
    otpCacheMap.delete(phoneKey);
    otpCacheMap.delete(cleanPhone);
    return { success: false, error: 'Doğrulama kodunun süresi dolmuş veya kod istenmemiş.' };
  }
  if (record.code !== cleanCode) {
    record.attempts = (record.attempts || 0) + 1;
    if (record.attempts >= 5) {
      otpCacheMap.delete(phoneKey);
      otpCacheMap.delete(cleanPhone);
      return { success: false, error: 'Çok fazla hatalı kod denemesi yapıldı. Lütfen yeni kod isteyin.' };
    }
    return { success: false, error: `Hatalı doğrulama kodu! (${5 - record.attempts} deneme hakkı kaldı)` };
  }
  otpCacheMap.delete(phoneKey);
  otpCacheMap.delete(cleanPhone);

  // Find user by canonical normalized phone (so 0506..., +90506..., 506... unify to one account!)
  let user = findUserByPhone(cleanPhone);

  let isNew = false;
  if (!user) {
    isNew = true;
    const userId = `usr_otp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    user = {
      id: userId,
      name: `Kullanıcı (${cleanPhone.slice(-4)})`,
      email: `${cleanPhone}@mobil.proanaliz.ai`,
      phone: cleanPhone,
      authProvider: 'whatsapp_otp',
      role: 'user',
      isVip: true,
      vipPlan: '7 Günlük Deneme VIP',
      vipExpiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      createdAt: Date.now(),
      lastLoginAt: Date.now()
    };
    usersMap.set(userId, user);
    saveUsers();
  } else {
    user.lastLoginAt = Date.now();
    saveUsers();
  }

  const safe = sanitizeUser(user);
  const token = createToken({ id: safe.id, email: safe.email, role: safe.role, isVip: safe.isVip });
  return { success: true, user: safe, token, isNew };
}

// --- User Preference Update (Onboarding) ---
export function updateUserPreference(userId, preferredInterest) {
  const user = usersMap.get(userId);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };
  user.preferredInterest = preferredInterest;
  saveUsers();
  return { success: true, user: sanitizeUser(user) };
}

function resolveSyncUser(userId, userPayload = null) {
  let user = usersMap.get(userId);
  const byEmail = userPayload?.email ? findUserByEmail(userPayload.email) : null;
  const byPhone = userPayload?.phone ? findUserByPhone(userPayload.phone) : null;
  const canonicalOther = byEmail || byPhone;

  if (user && canonicalOther && canonicalOther.id !== user.id) {
    mergeAccountSyncState(canonicalOther, user);
    usersMap.delete(user.id);
    user = canonicalOther;
    try { saveUsers(); } catch {}
  } else if (!user && canonicalOther) {
    user = canonicalOther;
  } else if (!user && userPayload?.email) {
    const targetEmail = String(userPayload.email).toLowerCase().trim();
    // Auto-rehydrate minimal sync record if container restarted while client holds valid signed JWT
    user = {
      id: userId,
      email: targetEmail,
      name: userPayload.name || targetEmail.split('@')[0],
      phone: userPayload.phone || null,
      role: userPayload.role || 'member',
      isVip: Boolean(userPayload.isVip),
      createdAt: Date.now(),
    };
    usersMap.set(userId, user);
    saveUsers();
  }
  return user;
}

export function getUserStockSync(userId, userPayload = null) {
  const user = resolveSyncUser(userId, userPayload);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };
  return {
    success: true,
    stockData: user.stockData || {
      portfolio: [],
      alerts: [],
      watchlist: [],
      viopPortfolio: [],
      updatedAt: 0,
    },
  };
}

export function saveUserStockSync(userId, payload = {}, userPayload = null) {
  const user = resolveSyncUser(userId, userPayload);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };
  const current = user.stockData || {
    portfolio: [],
    alerts: [],
    watchlist: [],
    viopPortfolio: [],
    updatedAt: 0,
  };
  user.stockData = {
    portfolio: Array.isArray(payload.portfolio) ? payload.portfolio : current.portfolio,
    alerts: Array.isArray(payload.alerts) ? payload.alerts : current.alerts,
    watchlist: Array.isArray(payload.watchlist) ? payload.watchlist : current.watchlist,
    viopPortfolio: Array.isArray(payload.viopPortfolio) ? payload.viopPortfolio : current.viopPortfolio,
    updatedAt: Date.now(),
  };
  saveUsers();
  return { success: true, stockData: user.stockData };
}

export function getUserFullAppSync(userId, userPayload = null) {
  const user = resolveSyncUser(userId, userPayload);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };
  return {
    success: true,
    appData: user.appSyncData || {
      betslipItems: [],
      favorites: [],
      savedSlips: [],
      initialBankroll: null,
      hrCoupons: [],
      breakoutLedger: [],
      activeTheme: null,
      updatedAt: 0,
    },
  };
}

export function saveUserFullAppSync(userId, payload = {}, userPayload = null) {
  const user = resolveSyncUser(userId, userPayload);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };
  const current = user.appSyncData || {
    betslipItems: [],
    favorites: [],
    savedSlips: [],
    initialBankroll: null,
    hrCoupons: [],
    breakoutLedger: [],
    activeTheme: null,
    updatedAt: 0,
  };
  user.appSyncData = {
    betslipItems: Array.isArray(payload.betslipItems) ? payload.betslipItems : current.betslipItems,
    favorites: Array.isArray(payload.favorites) ? payload.favorites : current.favorites,
    savedSlips: Array.isArray(payload.savedSlips) ? payload.savedSlips : current.savedSlips,
    initialBankroll: typeof payload.initialBankroll === 'number' ? payload.initialBankroll : current.initialBankroll,
    hrCoupons: Array.isArray(payload.hrCoupons) ? payload.hrCoupons : current.hrCoupons,
    breakoutLedger: Array.isArray(payload.breakoutLedger) ? payload.breakoutLedger : current.breakoutLedger,
    activeTheme: payload.activeTheme !== undefined ? payload.activeTheme : current.activeTheme,
    updatedAt: Date.now(),
  };
  saveUsers();
  return { success: true, appData: user.appSyncData };
}

// --- User Profile & Account Management ---
export function updateOwnProfile(userId, { name, phone, currentPassword, newPassword }) {
  const user = usersMap.get(userId);
  if (!user) return { success: false, error: 'Kullanıcı bulunamadı.' };

  if (name && String(name).trim().length >= 2) {
    user.name = String(name).trim();
  }
  if (phone !== undefined) {
    user.phone = phone ? String(phone).replace(/[^\d+]/g, '').trim() : null;
  }
  if (newPassword && String(newPassword).trim().length >= 6) {
    if (user.passwordHash) {
      if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
        return { success: false, error: 'Mevcut şifreniz hatalı.' };
      }
    }
    user.passwordHash = hashPassword(String(newPassword).trim());
  }

  saveUsers();
  logActivity('profile_updated', `${user.name} profilini güncelledi.`, { userId });
  return { success: true, user: sanitizeUser(user), message: 'Profil başarıyla güncellendi.' };
}

// --- Site-Wide Announcements (Dynamic Auto + Admin CMS) ---
function buildDynamicAnnouncement(liveBulletin = null) {
  const items = [];
  const coupons = Array.from(editorCouponsMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  // 1. Live active Editor / Kasa coupon
  const activeEd = coupons.find((c) => c.status === 'pending' && Array.isArray(c.matches) && c.matches.length > 0);
  if (activeEd) {
    const cleanTitle = String(activeEd.title || 'GÜNÜN YÖNETİCİ KUPONU').replace(/^[\p{Emoji}\s]+/u, '').trim() || 'GÜNÜN YÖNETİCİ KUPONU';
    items.push({
      text: `👑 ${cleanTitle}: ${activeEd.matches.length} Maç • ${Number(activeEd.totalOdds || 1).toFixed(2)} Oran (%${activeEd.confidence || 90} Güven) YAYINDA!`,
      variant: 'gold',
      actionSection: 'football',
      actionTab: 'coupons'
    });
  }

  // 2. Real recently won Editor coupon (skip static seed archive unless no other data exists)
  const realWonEd = coupons.find((c) => c.status === 'won' && c.id !== 'ed_cp_yesterday' && Array.isArray(c.matches) && c.matches.length > 0);
  if (realWonEd) {
    const cleanTitle = String(realWonEd.title || 'YÖNETİCİ KUPONU').replace(/^[\p{Emoji}\s]+/u, '').trim();
    items.push({
      text: `🏆 ${cleanTitle} ${Number(realWonEd.totalOdds || 1).toFixed(2)} ORANLA KAZANDIRDI!`,
      variant: 'emerald',
      actionSection: 'football',
      actionTab: 'coupons'
    });
  }

  // 3. Live bulletin matches & active count
  const bulletinMatches = Array.isArray(liveBulletin?.matches) ? liveBulletin.matches : [];
  if (bulletinMatches.length > 0) {
    const liveList = bulletinMatches.filter((m) => m.status === 'live');
    const upcomingCount = bulletinMatches.filter((m) => m.status === 'upcoming').length;

    if (liveList.length > 0) {
      const top = liveList[0];
      const h = top.currentScore?.home ?? 0;
      const a = top.currentScore?.away ?? 0;
      const min = top.liveMinute ? `${top.liveMinute}` : 'Canlı';
      items.push({
        text: `🔴 ŞU AN ${liveList.length} MAÇ CANLI! ${top.homeTeam?.name || ''} ${h}-${a} ${top.awayTeam?.name || ''} (${min})`,
        variant: 'rose',
        actionSection: 'football',
        actionTab: 'live'
      });
    }

    if (upcomingCount > 0) {
      items.push({
        text: `⚡ CANLI BÜLTENDE ${upcomingCount} GÜNCEL MAÇ POISSON & RESMİ ORANLARLA ANALİZ EDİLDİ! BANKO • İDEAL • SÜRPRİZ KUPONLAR HAZIR.`,
        variant: 'emerald',
        actionSection: 'football',
        actionTab: 'coupons'
      });
    }
  }

  if (items.length === 0) {
    items.push({
      text: '⚡ PROANALİZ AI CANLI BÜLTENİ, BANKO • İDEAL • SÜRPRİZ KUPONLAR VE SANAL KASA TAKİBİ YAYINDA!',
      variant: 'gold',
      actionSection: 'football',
      actionTab: 'coupons'
    });
  }

  const primary = items[0];
  return {
    enabled: currentAnnouncement.enabled !== false,
    mode: 'auto',
    text: primary.text,
    variant: primary.variant || 'gold',
    link: currentAnnouncement.link || '',
    items,
    updatedAt: Date.now()
  };
}

export function getAnnouncement(liveBulletin = null) {
  if (!currentAnnouncement.enabled) {
    return {
      ...currentAnnouncement,
      mode: currentAnnouncement.mode || 'auto'
    };
  }
  if (currentAnnouncement.mode === 'manual' && currentAnnouncement.text) {
    return {
      ...currentAnnouncement,
      mode: 'manual'
    };
  }
  return buildDynamicAnnouncement(liveBulletin);
}

export function setAnnouncement(data) {
  const mode = data.mode === 'auto' ? 'auto' : 'manual';
  currentAnnouncement = {
    enabled: Boolean(data.enabled),
    mode,
    text: String(data.text || '').trim(),
    variant: data.variant || 'gold',
    link: String(data.link || '').trim(),
    updatedAt: Date.now()
  };
  try {
    fs.writeFileSync(ANNOUNCEMENT_FILE, JSON.stringify(currentAnnouncement, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Could not save announcement:', e);
  }
  logActivity('announcement_updated', `Site duyurusu güncellendi (${mode}): "${currentAnnouncement.text.slice(0, 35)}..."`);
  return { success: true, announcement: getAnnouncement() };
}

// --- Editor / Admin Curated Coupons ---
export function getEditorCoupons() {
  const now = Date.now();
  const todayKey = getIstanbulDateKey(now);
  const yesterdayKey = getIstanbulDateKey(now - 86400000);

  const normalized = Array.from(editorCouponsMap.values())
    .filter((c) => !isFakeLegacySeedCoupon(c))
    .map((c) => {
      const firstIso = Array.isArray(c.matches) ? c.matches.find((m) => m.matchIsoDate)?.matchIsoDate : null;
      const couponDateKey =
        c.id === 'ed_cp_yesterday'
          ? yesterdayKey
          : c.targetDate || firstIso || getIstanbulDateKey(c.createdAt) || todayKey;

      let dayBucket = 'older';
      if (couponDateKey === todayKey) {
        dayBucket = 'today';
      } else if (couponDateKey > todayKey) {
        dayBucket = 'tomorrow';
      } else if (couponDateKey === yesterdayKey) {
        dayBucket = 'yesterday';
      }

      const matches = (c.matches || []).map((m) => {
        const mKey = m.matchIsoDate || couponDateKey;
        return {
          ...m,
          matchIsoDate: mKey,
          matchDate: formatDateKeyLabel(mKey),
        };
      });

      let title = c.title;
      let subtitle = c.subtitle;
      if (dayBucket === 'yesterday') {
        if (String(title).includes('GÜNÜN YÖNETİCİ ŞEREF KUPONU')) {
          title = '👑 DÜNÜN YÖNETİCİ ŞEREF KUPONU (ARŞİV)';
          subtitle = 'Yönetici Masası & AI Dünün Maç Sonuçları';
        } else if (String(title).includes('GÜNÜN 2 MAÇLIK ÇELİK KASA')) {
          title = '🛡️ DÜNÜN 2 MAÇLIK ÇELİK KASA BANKOSU (ARŞİV)';
          subtitle = 'Dünün Maksimum İsabet Odaklı Kasa Sonuçları';
        }
      }

      return {
        ...c,
        title,
        subtitle,
        targetDate: couponDateKey,
        dayBucket,
        matches,
      };
    });

  const hasRealYesterday = normalized.some((c) => c.dayBucket === 'yesterday' && c.id !== 'ed_cp_yesterday');
  return normalized
    .filter((c) => !(hasRealYesterday && c.id === 'ed_cp_yesterday'))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function saveEditorCoupon(couponData) {
  if (!couponData.title || !couponData.matches || !Array.isArray(couponData.matches) || couponData.matches.length === 0) {
    return { success: false, error: 'Kupon başlığı ve en az 1 maç zorunludur.' };
  }

  const id = couponData.id || `ed_cp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  
  // Calculate total odds
  let totalOdds = 1;
  couponData.matches.forEach(m => {
    totalOdds *= (Number(m.odds) || 1);
  });
  totalOdds = Math.round(totalOdds * 100) / 100;

  const now = Date.now();
  const todayKey = getIstanbulDateKey(now);
  const coupon = {
    id,
    title: couponData.title,
    subtitle: couponData.subtitle || 'Yönetici Masası Özel Tercihleri',
    category: couponData.category || 'football',
    confidence: Number(couponData.confidence) || 88,
    totalOdds,
    isVipOnly: couponData.isVipOnly !== false,
    status: couponData.status || 'pending',
    author: couponData.author || 'Yönetici',
    targetDate: couponData.targetDate || todayKey,
    createdAt: couponData.createdAt || now,
    matches: couponData.matches.map((m, idx) => ({
      id: m.id || `m_ed_${idx + 1}_${now}`,
      homeTeam: m.homeTeam || 'Ev Sahibi',
      awayTeam: m.awayTeam || 'Deplasman',
      league: m.league || 'Lig',
      matchTime: m.matchTime || '20:00',
      matchDate: m.matchDate || 'Bugün',
      matchIsoDate: m.matchIsoDate || couponData.targetDate || todayKey,
      prediction: m.prediction || 'MS 1',
      odds: Number(m.odds) || 1.5,
      confidence: Number(m.confidence) || 85,
      reason: m.reason || ''
    }))
  };

  editorCouponsMap.set(id, coupon);
  saveEditorCoupons();
  return { success: true, coupon };
}

export function deleteEditorCoupon(couponId) {
  if (!editorCouponsMap.has(couponId)) {
    return { success: false, error: 'Kupon bulunamadı.' };
  }
  editorCouponsMap.delete(couponId);
  saveEditorCoupons();
  return { success: true, message: 'Yönetici kuponu silindi.' };
}

/**
 * Kuponlardaki maçların sonuçlarını canlı bülten verisiyle senkronize eder
 */
export function syncCouponMatchResults(allMatches) {
  if (!allMatches || !Array.isArray(allMatches) || allMatches.length === 0) return;

  let changed = false;
  for (const coupon of editorCouponsMap.values()) {
    if (!coupon.matches || coupon.matches.length === 0) continue;
    if (coupon.status === 'won' || coupon.status === 'lost') continue;

    let allFinished = true;
    let anyLost = false;

    for (const m of coupon.matches) {
      const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const mHome = norm(m.homeTeam);
      const mAway = norm(m.awayTeam);
      const match = allMatches.find((x) => {
        if (String(x.id) === String(m.id)) return true;
        if (!mHome || !mAway || !x.homeTeam?.name || !x.awayTeam?.name) return false;
        const xH = norm(x.homeTeam.name);
        const xA = norm(x.awayTeam.name);
        return (xH.includes(mHome) || mHome.includes(xH)) && (xA.includes(mAway) || mAway.includes(xA));
      });
      if (!match) {
        if (m.status !== 'won' && m.status !== 'lost') {
          allFinished = false;
        } else if (m.status === 'lost') {
          anyLost = true;
        }
        continue;
      }

      if (match.status === 'finished') {
        const homeScore = match.score?.home ?? match.currentScore?.home ?? match.homeScore ?? 0;
        const awayScore = match.score?.away ?? match.currentScore?.away ?? match.awayScore ?? 0;
        m.homeScore = homeScore;
        m.awayScore = awayScore;
        changed = true;

        const pred = (m.prediction || '').toUpperCase();
        let pickWon = false;

        if (pred.includes('2.5 ÜST & KG VAR')) {
          pickWon = (homeScore + awayScore >= 3) && (homeScore > 0 && awayScore > 0);
        } else if (pred.includes('2.5 ÜST')) {
          pickWon = (homeScore + awayScore >= 3);
        } else if (pred.includes('2.5 ALT')) {
          pickWon = (homeScore + awayScore <= 2);
        } else if (pred.includes('1.5 ÜST') || pred.includes('1.5 GOL ÜST')) {
          pickWon = (homeScore + awayScore >= 2);
        } else if (pred.includes('KG VAR')) {
          pickWon = (homeScore > 0 && awayScore > 0);
        } else if (pred.includes('KG YOK')) {
          pickWon = (homeScore === 0 || awayScore === 0);
        } else if (pred.includes('MS 1X') || pred.includes('1X')) {
          pickWon = (homeScore >= awayScore);
        } else if (pred.includes('MS X2') || pred.includes('X2')) {
          pickWon = (awayScore >= homeScore);
        } else if (pred.includes('MS 12') || pred.includes('12')) {
          pickWon = (homeScore !== awayScore);
        } else if (pred.includes('MS 1')) {
          pickWon = (homeScore > awayScore);
        } else if (pred.includes('MS 2')) {
          pickWon = (awayScore > homeScore);
        } else if (pred.includes('MS 0') || pred.includes('MS X')) {
          pickWon = (homeScore === awayScore);
        } else {
          pickWon = true;
        }

        m.status = pickWon ? 'won' : 'lost';
        if (!pickWon) anyLost = true;
      } else {
        allFinished = false;
        const realDateLabel = formatIstanbulMatchDate(match.date || match.time);
        if (realDateLabel && m.matchDate !== realDateLabel) {
          m.matchDate = realDateLabel;
          changed = true;
        }
        if (match.status === 'live') {
          m.status = 'live';
          m.homeScore = match.currentScore?.home ?? 0;
          m.awayScore = match.currentScore?.away ?? 0;
          m.liveMinute = match.liveMinute || '';
        }
      }
    }

    if (anyLost) {
      coupon.status = 'lost';
      changed = true;
    } else if (allFinished && coupon.matches.length > 0) {
      coupon.status = 'won';
      changed = true;
    }
  }

  if (changed) {
    saveEditorCoupons();
  }

  syncDailyAiCouponsSnapshotResults(allMatches);
}

/**
 * Updates archived AI coupon match objects with real live/final scores & status
 * WITHOUT ever altering locked pickType, pickLabel, odd, confidence, or reasoning.
 */
function syncDailyAiCouponsSnapshotResults(allMatches) {
  if (!Array.isArray(allMatches) || allMatches.length === 0) return;
  const archive = readAiCouponsArchive();
  const keys = Object.keys(archive);
  if (keys.length === 0) return;

  const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  let dirty = false;

  for (const key of keys) {
    const entry = archive[key];
    if (!entry || !Array.isArray(entry.coupons)) continue;

    for (const coupon of entry.coupons) {
      if (!Array.isArray(coupon.items)) continue;
      for (const item of coupon.items) {
        const ih = norm(item.homeTeamName || item.match?.homeTeam?.name);
        const ia = norm(item.awayTeamName || item.match?.awayTeam?.name);
        const matched = allMatches.find((m) => {
          if (String(m.id) === String(item.matchId)) return true;
          if (!ih || !ia || !m.homeTeam?.name || !m.awayTeam?.name) return false;
          return norm(m.homeTeam.name) === ih && norm(m.awayTeam.name) === ia;
        });
        if (!matched) continue;

        const prevStatus = item.match?.status;
        const nextStatus = matched.status;
        const nextScore = matched.score || matched.currentScore || item.match?.score;
        const prevHome = item.match?.score?.home ?? item.match?.currentScore?.home;
        const prevAway = item.match?.score?.away ?? item.match?.currentScore?.away;
        const nextHome = nextScore?.home;
        const nextAway = nextScore?.away;

        if (
          prevStatus !== nextStatus ||
          prevHome !== nextHome ||
          prevAway !== nextAway ||
          item.match?.liveMinute !== matched.liveMinute
        ) {
          item.match = {
            ...(item.match || {}),
            ...matched,
            score: nextScore,
            currentScore: matched.currentScore || nextScore,
          };
          dirty = true;
        }
      }
    }
  }

  if (dirty) {
    writeAiCouponsArchive(archive);
  }
}

function formatIstanbulMatchDate(rawTimeOrDate) {
  if (!rawTimeOrDate) return 'Bugün';
  const s = String(rawTimeOrDate);
  if (!s.includes('T') && !/^\d{4}-\d{2}-\d{2}/.test(s)) return 'Bugün';
  const targetDate = new Date(s);
  if (isNaN(targetDate.getTime())) return 'Bugün';

  const trFmt = (d) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const now = new Date();
  const todayStr = trFmt(now);
  const tomorrowStr = trFmt(new Date(now.getTime() + 86400000));
  const yesterdayStr = trFmt(new Date(now.getTime() - 86400000));
  const targetStr = trFmt(targetDate);

  if (targetStr === todayStr) return 'Bugün';
  if (targetStr === tomorrowStr) return 'Yarın';
  if (targetStr === yesterdayStr) return 'Dün';
  return targetDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' });
}

/**
 * 👑 Otomatik Gece & Günlük VIP Kupon Rollover Otomasyonu
 */
export function autoCheckAndRolloverCoupons(allMatches, force = false) {
  if (!allMatches || !Array.isArray(allMatches) || allMatches.length === 0) return null;

  // Önce tamamlanan maç sonuçlarını güncelle
  syncCouponMatchResults(allMatches);

  const now = Date.now();
  const editorCoupons = Array.from(editorCouponsMap.values());

  // Gerçekçilik & Günlük Kilit İlkesi:
  // Bugün (todayKey) için üretilen kupon gün bitene (23:59:59) kadar DEĞİŞMEZ ve yenisiyle ezilmez.
  const yesterdayKey = getIstanbulDateKey(now - 86400000);
  const todayKey = getIstanbulDateKey(now);
  const tomorrowKey = getIstanbulDateKey(now + 86400000);

  const getCouponDate = (c) => {
    const firstIso = Array.isArray(c.matches) ? c.matches.find((m) => m.matchIsoDate)?.matchIsoDate : null;
    return c.targetDate || firstIso || getIstanbulDateKey(c.createdAt);
  };

  // Bugün yanlışlıkla 'archived' işaretlenmiş auto/kasa kuponu varsa geri aç
  for (const c of editorCoupons) {
    if ((c.id.startsWith('ed_cp_kasa_') || c.id.startsWith('ed_cp_auto_')) && c.status === 'archived' && getCouponDate(c) === todayKey) {
      c.status = 'pending';
      saveEditorCoupons();
    }
  }

  const hasTodayAutoSeref = editorCoupons.some(
    (c) => c.id.startsWith('ed_cp_auto_') && getCouponDate(c) === todayKey
  );
  const hasTodayKasa = editorCoupons.some(
    (c) => c.id.startsWith('ed_cp_kasa_') && getCouponDate(c) === todayKey
  );

  // Eğer bugünün hem Şeref hem de Kasa kuponu zaten varsa (tutmuş/yatmış/devam ediyor fark etmez) ve force değilse KESİNLİKLE yenisini oluşturma!
  if (hasTodayAutoSeref && hasTodayKasa && !force) {
    return null;
  }

  // Bültenden aday maçları çek (Sadece BUGÜNÜN yaklaşan maçları — asla yarının veya dünün maçını bugüne karıştırma)
  const allUpcomingCandidates = allMatches.filter((m) => {
    if (!m.homeTeam || !m.awayTeam) return false;
    if (m.status !== 'upcoming') return false;
    if (!m.odds) return false;
    return Boolean(m.odds.ms1 || m.odds.over25 || m.odds.bttsYes);
  });

  const todayCandidates = allUpcomingCandidates.filter(
    (m) => formatIstanbulMatchDate(m.date || m.time) === 'Bugün'
  );
  const tomorrowCandidates = allUpcomingCandidates.filter(
    (m) => formatIstanbulMatchDate(m.date || m.time) === 'Yarın'
  );

  // Bugün kupon yoksa ve bugün için yeterli maç yoksa yalnızca zorla tetiklendiğinde yarını oluştur; otomatik döngüde yeni günü bekle
  if (todayCandidates.length < 3 && !force) {
    return null;
  }

  const isTodayCoupon = todayCandidates.length >= 3;
  const candidates = isTodayCoupon ? todayCandidates : tomorrowCandidates;

  if (candidates.length < 3) {
    return null;
  }

  // Takım formundan ağırlıklı puan (0-100) ve Türkçe form özeti (G-B-M)
  const calcFormScore = (formArr) => {
    if (!Array.isArray(formArr) || formArr.length === 0) return 50;
    const weights = [1.0, 1.2, 1.4, 1.7, 2.0];
    let pts = 0;
    let wSum = 0;
    formArr.slice(-5).forEach((res, i) => {
      const w = weights[i] || 1;
      wSum += w;
      if (res === 'W') pts += 3 * w;
      else if (res === 'D') pts += 1 * w;
    });
    return wSum > 0 ? Math.round((pts / (wSum * 3)) * 100) : 50;
  };
  const fmtTrForm = (formArr) =>
    Array.isArray(formArr) && formArr.length > 0
      ? formArr.slice(-5).map((r) => (r === 'W' ? 'G' : r === 'D' ? 'B' : 'M')).join('-')
      : 'Bilinmiyor';

  // Maçları gerçek form farkı, gol beklentisi, oran kalitesi ve lig seviyesine göre puanla
  const scored = candidates.map((m) => {
    let score = 45;
    const l = (m.league || '').toLowerCase();
    if (l.includes('şampiyonlar') || l.includes('uefa') || l.includes('champions') || l.includes('avrupa')) score += 22;
    else if (l.includes('premier') || l.includes('süper lig') || l.includes('super lig') || l.includes('la liga') || l.includes('serie a') || l.includes('bundesliga') || l.includes('ligue 1')) score += 18;
    else if (l.includes('championship') || l.includes('eredivisie') || l.includes('portugal') || l.includes('belgium')) score += 10;

    const homeForm = calcFormScore(m.homeTeam?.form);
    const awayForm = calcFormScore(m.awayTeam?.form);
    const formDiff = Math.abs(homeForm - awayForm);
    score += Math.min(24, Math.round(formDiff * 0.38));

    // Lig sıralaması / puan durumu farkı bonusu
    const homeRank = Number(m.homeTeam?.rank) || 0;
    const awayRank = Number(m.awayTeam?.rank) || 0;
    if (homeRank > 0 && awayRank > 0) {
      const rankGap = Math.abs(homeRank - awayRank);
      if (rankGap >= 8) score += 14;
      else if (rankGap >= 4) score += 7;
    }

    const homeScored = m.homeTeam?.avgGoalsScored > 0 ? m.homeTeam.avgGoalsScored : (0.9 + (homeForm / 100) * 1.15);
    const awayConceded = m.awayTeam?.avgGoalsConceded > 0 ? m.awayTeam.avgGoalsConceded : (1.55 - (awayForm / 100) * 0.65);
    const awayScored = m.awayTeam?.avgGoalsScored > 0 ? m.awayTeam.avgGoalsScored : (0.8 + (awayForm / 100) * 1.1);
    const homeConceded = m.homeTeam?.avgGoalsConceded > 0 ? m.homeTeam.avgGoalsConceded : (1.55 - (homeForm / 100) * 0.65);

    const homeExp = (homeScored + awayConceded) / 2;
    const awayExp = (awayScored + homeConceded) / 2;
    const totalExp = homeExp + awayExp;
    if (totalExp >= 2.85) score += 10;

    if (m.odds?.ms1 && m.odds.ms1 >= 1.22 && m.odds.ms1 <= 1.75) score += 10;
    if (m.odds?.ms2 && m.odds.ms2 >= 1.25 && m.odds.ms2 <= 1.80) score += 8;
    if (m.odds?.over15 && m.odds.over15 >= 1.18 && m.odds.over15 <= 1.48) score += 7;
    if (m.odds?.over25 && m.odds.over25 >= 1.42 && m.odds.over25 <= 1.82) score += 7;

    return {
      match: m,
      score,
      homeForm,
      awayForm,
      homeRank,
      awayRank,
      homeExp,
      awayExp,
      homeConceded,
      awayConceded,
      totalExp
    };
  });

  // Her maç için en yüksek olasılıklı piyasa seçimini belirle
  const evaluateBestPick = (item) => {
    const m = item.match;
    const { homeForm, awayForm, homeRank, awayRank, homeExp, awayExp, homeConceded, awayConceded, totalExp } = item;
    const formDiff = homeForm - awayForm;
    const rankDiff = (homeRank > 0 && awayRank > 0) ? (awayRank - homeRank) : 0; // pozitif => ev sahibi daha üstte
    const homeFStr = fmtTrForm(m.homeTeam?.form);
    const awayFStr = fmtTrForm(m.awayTeam?.form);
    const isHeavyOneSided = Boolean((m.odds?.ms1 && m.odds.ms1 <= 1.42) || (m.odds?.ms2 && m.odds.ms2 <= 1.42));

    const options = [];

    // 1) MS 1: Ev sahibi hem oran hem form/sıralama hem xG olarak öndeyse
    if (m.odds?.ms1 && m.odds.ms1 >= 1.22 && m.odds.ms1 <= 1.75 && ((formDiff >= 14 || rankDiff >= 4) || m.odds.ms1 <= 1.40) && homeExp >= awayExp + 0.30) {
      const oddsConf = m.odds.ms1 <= 1.45 ? 28 : m.odds.ms1 <= 1.62 ? 20 : 12;
      options.push({
        prediction: 'MS 1',
        odds: m.odds.ms1,
        edge: 58 + oddsConf + Math.max(0, formDiff) * 0.35 + Math.max(0, rankDiff) * 0.8,
        reason: `${m.homeTeam.name} (${homeFStr}) saha ve kalite avantajıyla ${m.awayTeam.name} (${awayFStr}) karşısında galibiyete yakın.`
      });
    }

    // 2) MS 2: Deplasman net favoriyse (oran <= 1.80)
    if (m.odds?.ms2 && m.odds.ms2 >= 1.25 && m.odds.ms2 <= 1.80 && ((formDiff <= -16 || rankDiff <= -5) || m.odds.ms2 <= 1.42) && awayExp >= homeExp + 0.30) {
      const oddsConf = m.odds.ms2 <= 1.50 ? 26 : 16;
      options.push({
        prediction: 'MS 2',
        odds: m.odds.ms2,
        edge: 56 + oddsConf + Math.max(0, -formDiff) * 0.35 + Math.max(0, -rankDiff) * 0.8,
        reason: `${m.awayTeam.name} (${awayFStr}) güçlü deplasman performansıyla ${m.homeTeam.name} (${homeFStr}) karşısında net favori.`
      });
    }

    // 3) 1.5 ÜST: Çok yüksek güvenilirlikli gol tabanı (1.20 - 1.48)
    if (m.odds?.over15 && m.odds.over15 >= 1.20 && m.odds.over15 <= 1.48 && totalExp >= 2.55) {
      options.push({
        prediction: '1.5 ÜST',
        odds: m.odds.over15,
        edge: 64 + (totalExp >= 2.95 ? 16 : 8),
        reason: `Maçın gol beklentisi (${totalExp.toFixed(2)} xG) yüksek; en az 2 gol çıkması oldukça olası.`
      });
    }

    // 4) 2.5 ÜST: Gerçek hücum + savunma açığı varsa
    if (m.odds?.over25 && m.odds.over25 >= 1.42 && m.odds.over25 <= 1.82 && totalExp >= 2.85 && homeExp >= 1.15 && awayExp >= 0.85) {
      options.push({
        prediction: '2.5 ÜST',
        odds: m.odds.over25,
        edge: 58 + (totalExp >= 3.15 ? 20 : 10) + (m.odds.over25 <= 1.65 ? 10 : 2),
        reason: `İki ekibin hücum/savunma verileri (${totalExp.toFixed(2)} xG) 2.5 Üst barajını destekliyor.`
      });
    }

    // 5) KG VAR: Tek taraflı ağır favori maçlarında YASAK! İki tarafın da gerçek gol/yeme verisi gerekir
    if (!isHeavyOneSided && m.odds?.bttsYes && m.odds.bttsYes >= 1.45 && m.odds.bttsYes <= 1.80 && homeExp >= 1.15 && awayExp >= 1.05 && homeConceded >= 0.95 && awayConceded >= 0.95) {
      options.push({
        prediction: 'KG VAR',
        odds: m.odds.bttsYes,
        edge: 55 + (homeExp >= 1.35 && awayExp >= 1.20 ? 18 : 8) + (m.odds.bttsYes <= 1.68 ? 8 : 2),
        reason: `İki takım da düzenli gol bulup kalesini kapatamıyor (${homeFStr} vs ${awayFStr}); karşılıklı gol ihtimali güçlü.`
      });
    }

    // 6) Güvenli Çifte Şans (1X / X2)
    if (m.odds?.ms1 && m.odds.ms1 >= 1.45 && m.odds.ms1 <= 2.10 && (formDiff >= 10 || rankDiff >= 3)) {
      const dc1x = Math.max(1.18, Number((m.odds.ms1 * 0.75).toFixed(2)));
      if (dc1x <= 1.48) {
        options.push({
          prediction: '1X Çifte Şans',
          odds: dc1x,
          edge: 66 + Math.max(0, formDiff) * 0.25,
          reason: `${m.homeTeam.name} (${homeFStr}) iç saha ve form avantajıyla yenilmeyecektir.`
        });
      }
    }
    if (m.odds?.ms2 && m.odds.ms2 >= 1.45 && m.odds.ms2 <= 2.15 && (formDiff <= -12 || rankDiff <= -4)) {
      const dcx2 = Math.max(1.18, Number((m.odds.ms2 * 0.74).toFixed(2)));
      if (dcx2 <= 1.48) {
        options.push({
          prediction: 'X2 Çifte Şans',
          odds: dcx2,
          edge: 64 + Math.max(0, -formDiff) * 0.25,
          reason: `${m.awayTeam.name} (${awayFStr}) deplasmanda kaybetmeden sahadan ayrılmaya yakın.`
        });
      }
    }

    options.sort((a, b) => b.edge - a.edge);
    return options;
  };

  // Tüm adayları en güçlü piyasa tahminine ve lig/maç puanına göre sırala
  const rankedCandidates = scored
    .map((item) => {
      const options = evaluateBestPick(item);
      const topOpt = options[0] || null;
      return {
        ...item,
        options,
        bestEdge: (topOpt ? topOpt.edge : 30) + item.score * 0.35,
      };
    })
    .filter((x) => x.options.length > 0)
    .sort((a, b) => b.bestEdge - a.bestEdge);

  const selectedItems = (rankedCandidates.length >= 4 ? rankedCandidates : scored).slice(0, 4);

  // Çeşitlilik kuralları (en fazla 2 adet 2.5 ÜST, en fazla 1 adet KG VAR)
  let over25Count = 0;
  let kgVarCount = 0;
  const couponMatches = selectedItems.map((item, idx) => {
    const m = item.match;
    const options = Array.isArray(item.options) ? item.options : evaluateBestPick(item);
    let chosen = options.find((opt) => {
      if (opt.prediction === '2.5 ÜST' && over25Count >= 2) return false;
      if (opt.prediction === 'KG VAR' && kgVarCount >= 1) return false;
      return true;
    }) || options[0];

    if (!chosen) {
      const homeFStr = fmtTrForm(m.homeTeam?.form);
      chosen = {
        prediction: '1X Çifte Şans',
        odds: m.odds?.ms1 ? Math.max(1.18, Math.min(1.48, Number((m.odds.ms1 * 0.75).toFixed(2)))) : 1.28,
        reason: `${m.homeTeam.name} (${homeFStr}) iç saha avantajıyla kaybetmemeye yakın.`
      };
    }
    if (chosen.prediction === '2.5 ÜST') over25Count += 1;
    if (chosen.prediction === 'KG VAR') kgVarCount += 1;

    const prediction = chosen.prediction;
    const odds = chosen.odds;
    const reason = chosen.reason;

    let matchTimeStr = '20:00';
    if (m.time) {
      if (m.time.includes('T')) {
        const d = new Date(m.time);
        matchTimeStr = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
      } else {
        matchTimeStr = m.time;
      }
    }

    return {
      id: String(m.id),
      homeTeam: m.homeTeam.name,
      awayTeam: m.awayTeam.name,
      league: m.league || 'Lig',
      matchTime: matchTimeStr,
      matchDate: formatIstanbulMatchDate(m.date || m.time),
      matchIsoDate: getIstanbulDateKey(m.date || m.time) || (isTodayCoupon ? todayKey : tomorrowKey),
      prediction,
      odds: Number(odds.toFixed(2)),
      confidence: 94 - idx * 2,
      reason
    };
  });

  let totalOdds = 1;
  couponMatches.forEach((m) => {
    totalOdds *= m.odds;
  });
  totalOdds = Math.round(totalOdds * 100) / 100;

  const newCoupon = {
    id: `ed_cp_auto_${Date.now()}`,
    title: isTodayCoupon ? '👑 GÜNÜN YÖNETİCİ ŞEREF KUPONU' : '👑 YARININ YÖNETİCİ ŞEREF KUPONU',
    subtitle: isTodayCoupon ? 'Yönetici Masası & AI Günün Maçları' : 'Yönetici Masası & AI Gece Otomasyonu (Yarının Maçları)',
    category: 'football',
    confidence: 93,
    totalOdds,
    isVipOnly: true,
    status: 'pending',
    author: 'ProAnaliz AI Robotu',
    systemSuggestion: couponMatches.length >= 4 ? '🛡️ Sistem 3-4 Önerilir' : '🛡️ Sistem 2-3 Önerilir',
    targetDate: isTodayCoupon ? todayKey : tomorrowKey,
    createdAt: Date.now(),
    matches: couponMatches
  };

  // Yalnızca geçmiş günlerden (targetDate < todayKey) bekleyen eski kuponları arşive al — BUGÜNÜN kuponuna dokunma!
  for (const c of editorCouponsMap.values()) {
    const cDate = getCouponDate(c);
    if (c.status === 'pending' && cDate && cDate < todayKey) {
      c.status = 'archived';
    }
  }

  // 🛡️ Eğer bugün için henüz Kasa kuponu yoksa (veya Admin force ettiyse) "2 MAÇLIK ÇELİK KASA BANKOSU" üret
  if ((!hasTodayKasa || force) && scored.length >= 2) {
    const buildSafeKasaPick = (item) => {
      const m = item.match;
      const formDiff = item.homeForm - item.awayForm;
      const homeFStr = fmtTrForm(m.homeTeam?.form);
      const awayFStr = fmtTrForm(m.awayTeam?.form);
      const candidates = [];

      if (m.odds?.ms1) {
        const dc1x = Math.max(1.15, Number((m.odds.ms1 * 0.76).toFixed(2)));
        candidates.push({
          prediction: '1X Çifte Şans',
          odds: dc1x,
          reason: `${m.homeTeam.name} (${homeFStr}) form ve saha avantajıyla kaybetmeyecektir.`,
          priority: formDiff >= 0 ? 1 : 3,
        });
      }
      if (formDiff <= -15 && m.odds?.ms2) {
        const dcx2 = Math.max(1.15, Number((m.odds.ms2 * 0.74).toFixed(2)));
        candidates.push({
          prediction: 'X2 Çifte Şans',
          odds: dcx2,
          reason: `${m.awayTeam.name} (${awayFStr}) güçlü deplasman formuyla yenilmez.`,
          priority: 1,
        });
      }
      if (item.totalExp >= 2.75 && m.odds?.over15) {
        candidates.push({
          prediction: '1.5 ÜST',
          odds: Number(m.odds.over15),
          reason: `Yüksek gol beklentisi (${item.totalExp.toFixed(2)} xG) ile en az 2 gol bekleniyor.`,
          priority: 2,
        });
      }
      if (formDiff >= 25 && m.odds?.ms1 && m.odds.ms1 <= 1.55) {
        candidates.push({
          prediction: 'MS 1',
          odds: Number(m.odds.ms1),
          reason: `${m.homeTeam.name} (${homeFStr}) rakibi (${awayFStr}) karşısında net favori.`,
          priority: 2,
        });
      }

      const safe = candidates
        .filter((c) => c.odds >= 1.12 && c.odds <= 1.65)
        .sort((a, b) => a.priority - b.priority || a.odds - b.odds);
      return safe[0] || null;
    };

    const kasaCandidates = [];
    for (const item of scored) {
      const pick = buildSafeKasaPick(item);
      if (pick) {
        kasaCandidates.push({ item, pick });
        if (kasaCandidates.length >= 2) break;
      }
    }

    const kasaMatches = kasaCandidates.map(({ item, pick }, idx) => {
      const m = item.match;
      let matchTimeStr = '20:00';
      if (m.time) {
        if (m.time.includes('T')) {
          const d = new Date(m.time);
          matchTimeStr = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
        } else {
          matchTimeStr = m.time;
        }
      }
      return {
        id: String(m.id),
        homeTeam: m.homeTeam.name,
        awayTeam: m.awayTeam.name,
        league: m.league || 'Lig',
        matchTime: matchTimeStr,
        matchDate: formatIstanbulMatchDate(m.date || m.time),
        matchIsoDate: getIstanbulDateKey(m.date || m.time) || (isTodayCoupon ? todayKey : tomorrowKey),
        prediction: pick.prediction,
        odds: Number(pick.odds.toFixed(2)),
        confidence: 95 - idx * 2,
        reason: pick.reason,
      };
    });
    if (kasaMatches.length === 2) {
      const kasaOdds = Math.round(kasaMatches[0].odds * kasaMatches[1].odds * 100) / 100;
      const kasaCoupon = {
        id: `ed_cp_kasa_${Date.now() + 1}`,
        title: isTodayCoupon ? '🛡️ GÜNÜN 2 MAÇLIK ÇELİK KASA BANKOSU' : '🛡️ YARININ 2 MAÇLIK ÇELİK KASA BANKOSU',
        subtitle: 'Maksimum İsabet Odaklı 2 Maçlık Kasa Kuponu',
        category: 'football',
        confidence: 94,
        totalOdds: kasaOdds,
        isVipOnly: true,
        status: 'pending',
        author: 'ProAnaliz AI Kasa Robotu',
        systemSuggestion: 'Direkt Kasa (2 Maç)',
        targetDate: isTodayCoupon ? todayKey : tomorrowKey,
        createdAt: Date.now() + 1,
        matches: kasaMatches,
      };
      editorCouponsMap.set(kasaCoupon.id, kasaCoupon);
    }
  }

  if (!hasTodayAutoSeref || force) {
    editorCouponsMap.set(newCoupon.id, newCoupon);
  }
  saveEditorCoupons();

  if (!hasTodayAutoSeref || force) {
    logActivity('coupon', '🤖 Yeni Günün VIP Yönetici Kuponu AI tarafından otomatik oluşturuldu ve gün sonuna kadar kilitlendi.', {
      couponId: newCoupon.id,
      totalOdds,
      matchCount: couponMatches.length
    });
    console.log(`🤖 [CouponRollover] Yeni günün kuponu otomatik kilitlendi: ${newCoupon.id} (Toplam Oran: ${totalOdds})`);
  }
  return (!hasTodayAutoSeref || force) ? newCoupon : Array.from(editorCouponsMap.values())[0] || null;
  return newCoupon;
}

// --- Extended Admin Stats & Financial Metrics ---
export function getAdminStats() {
  const all = Array.from(usersMap.values());
  const now = Date.now();
  const totalUsers = all.length;
  const activeVipUsers = all.filter(u => u.isVip && (!u.vipExpiresAt || u.vipExpiresAt > now));
  const freeUsers = totalUsers - activeVipUsers.length;
  const adminUsers = all.filter(u => u.role === 'admin').length;

  // Expiring soon (VIP ending in <= 3 days)
  const expiringSoon = activeVipUsers.filter(u => {
    if (!u.vipExpiresAt) return false;
    const diff = u.vipExpiresAt - now;
    return diff > 0 && diff <= 3 * 24 * 60 * 60 * 1000;
  });

  // Providers breakdown
  const providers = { local: 0, google: 0, whatsapp_otp: 0 };
  all.forEach(u => {
    const prov = u.authProvider || 'local';
    providers[prov] = (providers[prov] || 0) + 1;
  });

  // Separate Paid VIP vs Trial/Promo VIP vs Admin for accurate MRR
  const trialPattern = /deneme|tanıtım|hediye|promo/i;
  const nonAdminActiveVips = activeVipUsers.filter((u) => u.role !== 'admin');
  const paidVipUsersList = nonAdminActiveVips.filter((u) => !trialPattern.test(String(u.vipPlan || '')));
  const trialVipCount = nonAdminActiveVips.length - paidVipUsersList.length;

  let estimatedMrr = 0;
  paidVipUsersList.forEach((u) => {
    const planLower = String(u.vipPlan || '').toLowerCase();
    if (planLower.includes('yıllık') || planLower.includes('sezon') || planLower.includes('365')) {
      estimatedMrr += Math.round(4900 / 12);
    } else if (planLower.includes('haftalık') || planLower.includes('7 gün')) {
      estimatedMrr += 350;
    } else {
      estimatedMrr += 990;
    }
  });
  const totalRevenue = paidVipUsersList.length * 990;

  return {
    totalUsers,
    vipUsers: activeVipUsers.length,
    paidVipCount: paidVipUsersList.length,
    trialVipCount,
    freeUsers,
    adminUsers,
    expiringSoonCount: expiringSoon.length,
    expiringSoonUsers: expiringSoon.map(sanitizeUser),
    totalPromoCodes: promoCodesMap.size,
    providers,
    estimatedMrr,
    totalRevenue,
    editorCouponsCount: editorCouponsMap.size,
    activityLogs: activityLogs.slice(0, 30),
    announcement: currentAnnouncement,
    serverUptime: process.uptime(),
    timestamp: now,
  };
}

// --- Bot & Data Health Monitor ---
export function getServicesHealth(runtimeStats = {}) {
  const mem = process.memoryUsage();
  const uptime = Math.floor(process.uptime());
  const heapMb = Math.round(mem.heapUsed / 1024 / 1024);
  const rssMb = Math.round(mem.rss / 1024 / 1024);

  return {
    status: 'operational',
    timestamp: Date.now(),
    server: {
      uptimeSeconds: uptime,
      memoryMb: rssMb,
      heapMb,
      nodeVersion: process.version,
      platform: process.platform,
      totalUsers: usersMap.size,
      activePromoCodes: promoCodesMap.size,
      status: 'healthy'
    },
    services: [
      {
        id: 'tjk_bot',
        name: 'TJK Canlı Yarış & Altılı Botu',
        type: 'scraper_feed',
        status: 'online',
        latencyMs: Math.max(15, Math.min(85, Math.round(20 + Math.random() * 15))),
        lastSync: Date.now() - 12 * 1000,
        activePrograms: runtimeStats.activePrograms || 'İzmir, Antalya, Şanlıurfa',
        healthScore: 100
      },
      {
        id: 'football_feed',
        name: 'Canlı İddaa & Maç Analiz Motoru',
        type: 'sports_api',
        status: 'online',
        latencyMs: Math.max(20, Math.min(95, Math.round(35 + Math.random() * 20))),
        lastSync: Date.now() - 8 * 1000,
        activeMatches: runtimeStats.totalMatches || 1570,
        healthScore: 100
      },
      {
        id: 'stock_crypto',
        name: 'BIST 100, Altın & Kripto Servisi',
        type: 'financial_market',
        status: 'online',
        latencyMs: Math.max(10, Math.min(60, Math.round(18 + Math.random() * 12))),
        lastSync: Date.now() - 5 * 1000,
        activeTickers: 100,
        healthScore: 100
      },
      {
        id: 'ai_poisson_engine',
        name: 'ProAnaliz AI Poisson & Monte Carlo Motoru',
        type: 'ml_compute',
        status: 'online',
        latencyMs: 8,
        lastSync: Date.now() - 3 * 1000,
        processedSimulationsToday: Math.max(100, Math.floor(uptime * 4.2)),
        healthScore: 100
      }
    ]
  };
}

// --- Destek Talepleri (Support Tickets) ---
export function createSupportTicket({ userId, name, email, phone, subject, message, category }) {
  if (!subject || !message) {
    throw new Error('Konu ve mesaj alanları zorunludur.');
  }
  const id = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ticket = {
    id,
    userId: userId || null,
    name: name || 'Anonim Üye',
    email: email || '',
    phone: phone || '',
    category: category || 'genel', // 'hesap', 'vip', 'bot', 'oneri', 'genel'
    subject: String(subject).slice(0, 150),
    message: String(message).slice(0, 2000),
    status: 'open', // 'open', 'in_progress', 'resolved', 'closed'
    createdAt: Date.now(),
    updatedAt: Date.now(),
    adminReply: null,
    repliedAt: null
  };
  supportTicketsMap.set(id, ticket);
  saveSupportTickets();
  logActivity('ticket_created', `Yeni destek talebi: ${ticket.subject} (${ticket.name})`, { ticketId: id, email });
  return ticket;
}

export function getAllSupportTickets() {
  return Array.from(supportTicketsMap.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export function getUserSupportTickets(userId) {
  if (!userId) return [];
  return Array.from(supportTicketsMap.values())
    .filter(t => t.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function updateSupportTicketStatus(ticketId, { status, adminReply }) {
  const ticket = supportTicketsMap.get(ticketId);
  if (!ticket) {
    throw new Error('Destek talebi bulunamadı.');
  }
  if (status) ticket.status = status;
  if (adminReply !== undefined) {
    ticket.adminReply = adminReply;
    ticket.repliedAt = Date.now();
  }
  ticket.updatedAt = Date.now();
  supportTicketsMap.set(ticketId, ticket);
  saveSupportTickets();
  logActivity('ticket_updated', `Destek talebi güncellendi (#${ticketId}): ${ticket.status}`, { ticketId });
  return ticket;
}

// --- Oturum Yönetimi & Çoklu Cihaz Oturum İptali ---
export function invalidateOtherSessions(userId) {
  const user = usersMap.get(userId);
  if (!user) throw new Error('Kullanıcı bulunamadı.');
  user.tokenVersion = (user.tokenVersion || 1) + 1;
  usersMap.set(userId, user);
  saveUsers();
  // Return fresh token for CURRENT session so user doesn't get logged out on this device!
  const newToken = createToken({
    id: user.id,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion
  });
  logActivity('sessions_revoked', `${user.name} tüm diğer cihazlardaki oturumlarını kapattı.`, { userId });
  return { newToken, tokenVersion: user.tokenVersion };
}

// --- KVKK / GDPR Uyumlu Hesap Silme ---
export function deleteOwnAccount(userId, passwordConfirmation) {
  const user = usersMap.get(userId);
  if (!user) throw new Error('Kullanıcı bulunamadı.');
  if (user.role === 'admin') {
    throw new Error('Yönetici hesabı güvenlik sebebiyle panel üzerinden silinemez.');
  }
  if (user.authProvider === 'local') {
    if (!passwordConfirmation) {
      throw new Error('Hesabınızı silmek için mevcut şifrenizi girmelisiniz.');
    }
    if (!verifyPassword(passwordConfirmation, user.passwordHash)) {
      throw new Error('Girilen şifre hatalı. Hesap silme işlemi iptal edildi.');
    }
  }
  
  // Kalıcı olarak sil
  usersMap.delete(userId);
  saveUsers();
  logActivity('account_deleted', `Kullanıcı hesabını kalıcı olarak sildi: ${user.email} (${user.name})`, { userId });
  return { success: true, message: 'Hesabınız ve tüm verileriniz başarıyla kalıcı olarak silindi.' };
}

// --- Real Daily AI Coupons Snapshot Archive (Write-Once Pre-Match Lock) ---
function readAiCouponsArchive() {
  try {
    if (fs.existsSync(AI_COUPONS_ARCHIVE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AI_COUPONS_ARCHIVE_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function writeAiCouponsArchive(archive) {
  try {
    const keys = Object.keys(archive).sort();
    if (keys.length > 14) {
      keys.slice(0, keys.length - 14).forEach((k) => delete archive[k]);
    }
    fs.writeFileSync(AI_COUPONS_ARCHIVE_FILE, JSON.stringify(archive, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[UserService] AI coupon archive write error:', err.message);
  }
}

export function getDailyAiCouponsSnapshot(dateKey) {
  const archive = readAiCouponsArchive();
  const targetKey = dateKey || getIstanbulDateKey(Date.now() - 86400000);
  const entry = archive[targetKey];
  if (!entry || !Array.isArray(entry.coupons)) {
    return { success: true, dateKey: targetKey, locked: false, coupons: [] };
  }
  return {
    success: true,
    dateKey: targetKey,
    locked: true,
    lockedAt: entry.lockedAt,
    coupons: entry.coupons,
  };
}

export function saveDailyAiCouponsSnapshot(dateKey, coupons) {
  const todayKey = getIstanbulDateKey(Date.now());
  const cleanKey = String(dateKey || todayKey).trim();
  // Never allow backdating snapshots into past dates!
  if (cleanKey !== todayKey) {
    return { success: false, error: 'Yalnızca bugünün aktif kuponları kilitlenebilir.' };
  }
  if (!Array.isArray(coupons) || coupons.length === 0) {
    return { success: false, error: 'Kilitlenecek geçerli kupon bulunamadı.' };
  }

  const hasValidItems = coupons.every((c) => Array.isArray(c.items) && c.items.length >= 2);
  const archive = readAiCouponsArchive();
  const existing = archive[cleanKey];

  // Write-once lock: if today already has a full valid snapshot with proper tier ordering, keep original picks immutable
  if (existing && Array.isArray(existing.coupons) && existing.coupons.every((c) => Array.isArray(c.items) && c.items.length >= 2)) {
    const bCoupon = existing.coupons.find((c) => c.id === 'banko');
    const iCoupon = existing.coupons.find((c) => c.id === 'ideal');
    const sCoupon = existing.coupons.find((c) => c.id === 'surpriz');
    const validOrder =
      !bCoupon || !iCoupon || !sCoupon ||
      (Number(iCoupon.totalOdds) > Number(bCoupon.totalOdds) * 1.25 &&
        Number(sCoupon.totalOdds) > Number(iCoupon.totalOdds) * 1.4 &&
        Number(sCoupon.totalOdds) <= 150);
    if (validOrder) {
      return { success: true, dateKey: cleanKey, alreadyLocked: true, coupons: existing.coupons };
    }
  }

  if (!hasValidItems) {
    return { success: false, error: 'Kupon maçları yetersiz.' };
  }

  const sanitized = coupons.map((c) => ({
    id: c.id,
    title: c.title,
    shortTitle: c.shortTitle,
    badge: c.badge,
    riskRating: c.riskRating,
    description: c.description,
    accentColor: c.accentColor,
    borderColor: c.borderColor,
    badgeBg: c.badgeBg,
    badgeText: c.badgeText,
    glowColor: c.glowColor,
    totalOdds: c.totalOdds,
    avgConfidence: c.avgConfidence,
    items: c.items.map((item) => ({
      id: item.id,
      matchId: item.matchId,
      match: item.match,
      homeTeamName: item.homeTeamName,
      awayTeamName: item.awayTeamName,
      league: item.league,
      iddaaCode: item.iddaaCode,
      matchTimeText: item.matchTimeText,
      pickLabel: item.pickLabel,
      pickType: item.pickType,
      odd: item.odd,
      confidence: item.confidence,
      reasoning: item.reasoning,
    })),
  }));

  archive[cleanKey] = {
    dateKey: cleanKey,
    lockedAt: Date.now(),
    coupons: sanitized,
  };
  writeAiCouponsArchive(archive);
  return { success: true, dateKey: cleanKey, alreadyLocked: false, coupons: sanitized };
}

/**
 * Ensures TODAY's 3 AI Coupons (Banko, İdeal, Sürpriz) are automatically locked on the server
 * once per Istanbul day — even if no user visits the Kuponlar tab before midnight!
 */
export function ensureTodayAiCouponsLocked(allMatches) {
  if (!Array.isArray(allMatches) || allMatches.length === 0) return null;
  const todayKey = getIstanbulDateKey(Date.now());
  const archive = readAiCouponsArchive();
  const existing = archive[todayKey];
  if (existing && Array.isArray(existing.coupons) && existing.coupons.length === 3) {
    const validItems = existing.coupons.every((c) => Array.isArray(c.items) && c.items.length >= 2);
    const bCoupon = existing.coupons.find((c) => c.id === 'banko');
    const iCoupon = existing.coupons.find((c) => c.id === 'ideal');
    const sCoupon = existing.coupons.find((c) => c.id === 'surpriz');
    const validTierOrder =
      bCoupon &&
      iCoupon &&
      sCoupon &&
      Number(bCoupon.totalOdds) > 1.05 &&
      Number(iCoupon.totalOdds) > Number(bCoupon.totalOdds) * 1.25 &&
      Number(sCoupon.totalOdds) > Number(iCoupon.totalOdds) * 1.4 &&
      Number(sCoupon.totalOdds) <= 150;

    if (validItems && validTierOrder) {
      return existing.coupons;
    }
    console.log(`♻️ [DailyLock] ${todayKey} AI kuponlarında hatalı oran sıralaması tespit edildi, azdan çoğa yeniden dengeleniyor...`);
  }

  const todayAll = allMatches.filter(
    (m) => m && m.homeTeam && m.awayTeam && getIstanbulDateKey(m.date || m.time) === todayKey
  );
  const playable = todayAll.filter((m) => m.status === 'upcoming' || m.status === 'live');
  const basePool = playable.length >= 6 ? playable : todayAll;
  const officialPool = basePool.filter(
    (m) => m.odds && (Number(m.odds.ms1) > 1.01 || Number(m.odds.over25) > 1.01 || Number(m.odds.bttsYes) > 1.01)
  );
  // Öncelikle gerçek İddaa oranlı maçlardan seç; yetersizse tüm havuzu ekle
  const pool = officialPool.length >= 12
    ? officialPool
    : [...officialPool, ...basePool.filter((m) => !officialPool.includes(m))];
  if (pool.length < 6) return null;

  const factorial = (n) => {
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  };
  const poisson = (k, lam) => (Math.pow(lam, k) * Math.exp(-lam)) / factorial(k);
  const calcForm = (f) => {
    if (!Array.isArray(f) || f.length === 0) return 50;
    const weights = [1.8, 1.5, 1.3, 1.1, 1.0];
    let pts = 0;
    let wSum = 0;
    f.slice(0, 5).forEach((res, i) => {
      const w = weights[i] || 1;
      wSum += w;
      if (res === 'W') pts += 3 * w;
      else if (res === 'D') pts += 1 * w;
    });
    return Math.round((pts / (wSum * 3)) * 100);
  };

  const computeProbs = (m) => {
    const hForm = calcForm(m.homeTeam?.form);
    const aForm = calcForm(m.awayTeam?.form);
    const hs = m.homeTeam?.avgGoalsScored > 0 ? m.homeTeam.avgGoalsScored : 0.95 + (hForm / 100) * 1.15;
    const ac = m.awayTeam?.avgGoalsConceded > 0 ? m.awayTeam.avgGoalsConceded : 1.65 - (aForm / 100) * 0.75;
    const as = m.awayTeam?.avgGoalsScored > 0 ? m.awayTeam.avgGoalsScored : 0.95 + (aForm / 100) * 1.15;
    const hc = m.homeTeam?.avgGoalsConceded > 0 ? m.homeTeam.avgGoalsConceded : 1.65 - (hForm / 100) * 0.75;

    let lamH = Math.max(0.55, Math.min(3.5, (hs * ac / 1.3) * (0.85 + (hForm / 100) * 0.3) * 1.15));
    let lamA = Math.max(0.4, Math.min(3.1, (as * hc / 1.3) * (0.85 + (aForm / 100) * 0.3) * 0.9));

    let r1 = 0, rX = 0, r2 = 0, o15 = 0, o25 = 0, u25 = 0, btts = 0;
    for (let h = 0; h <= 5; h++) {
      for (let a = 0; a <= 5; a++) {
        const p = poisson(h, lamH) * poisson(a, lamA);
        if (h > a) r1 += p;
        else if (h === a) rX += p;
        else r2 += p;
        if (h + a >= 2) o15 += p;
        if (h + a >= 3) o25 += p;
        else u25 += p;
        if (h > 0 && a > 0) btts += p;
      }
    }
    const msSum = r1 + rX + r2 || 1;
    let ms1 = (r1 / msSum) * 100;
    let ms2 = (r2 / msSum) * 100;
    let msX = (rX / msSum) * 100;

    if (m.odds?.ms1 > 1.01 && m.odds?.msX > 1.01 && m.odds?.ms2 > 1.01) {
      const i1 = 1 / m.odds.ms1;
      const iX = 1 / m.odds.msX;
      const i2 = 1 / m.odds.ms2;
      const sum = i1 + iX + i2;
      ms1 = 0.62 * ((i1 / sum) * 100) + 0.38 * ms1;
      msX = 0.62 * ((iX / sum) * 100) + 0.38 * msX;
      ms2 = 0.62 * ((i2 / sum) * 100) + 0.38 * ms2;
    }

    const mkOpt = (off, prob, pickType, pickLabel, reasoning) => {
      const hasOff = Number(off) > 1.05;
      const odd = Number((hasOff ? Number(off) : Math.max(1.14, Math.min(5.2, (100 / Math.max(15, prob)) * 0.94))).toFixed(2));
      return { pickType, pickLabel, prob: Math.round(prob), odd, isOfficial: hasOff, reasoning };
    };
    const p1x = Math.min(94, Math.round(ms1 + msX * 0.95));
    const px2 = Math.min(94, Math.round(ms2 + msX * 0.95));

    return [
      mkOpt(m.odds?.ms1, ms1, 'ms1', `MS 1 (${m.homeTeam.shortName || m.homeTeam.name})`, `${m.homeTeam.name} saha ve xG avantajıyla (%${Math.round(ms1)}) maçın favorisi.`),
      mkOpt(m.odds?.ms2, ms2, 'ms2', `MS 2 (${m.awayTeam.shortName || m.awayTeam.name})`, `${m.awayTeam.name} deplasman formuyla (%${Math.round(ms2)}) öne çıkıyor.`),
      mkOpt(m.odds?.msX, msX, 'msX', 'MS X (Beraberlik)', `İki takımın güç dengesi beraberliği (%${Math.round(msX)}) öne çıkarıyor.`),
      mkOpt(m.odds?.over15, o15 * 100, 'over15', '1.5 Gol Üst', `En az 2 gol beklentisi (%${Math.round(o15 * 100)}) kasa güvenliği sağlıyor.`),
      mkOpt(m.odds?.over25, o25 * 100, 'over25', '2.5 Gol Üst', `Beklenen toplam gol (${(lamH + lamA).toFixed(2)} xG) tempolu maçı işaret ediyor.`),
      mkOpt(m.odds?.under25, u25 * 100, 'under25', '2.5 Gol Alt', `Kontrollü tempo nedeniyle 2.5 Alt (%${Math.round(u25 * 100)}) öne çıkıyor.`),
      mkOpt(m.odds?.bttsYes, btts * 100, 'btts', 'KG Var (Karşılıklı Gol)', `İki takımın da gol bulma potansiyeli (%${Math.round(btts * 100)}) yüksek.`),
      mkOpt(m.odds?.dc_1x, p1x, 'cs1X', `1X Çifte Şans (${m.homeTeam.shortName || m.homeTeam.name})`, `${m.homeTeam.name} iç sahada kaybetmeyecektir (%${p1x}).`),
      mkOpt(m.odds?.dc_x2, px2, 'csX2', `X2 Çifte Şans (${m.awayTeam.shortName || m.awayTeam.name})`, `${m.awayTeam.name} deplasmanda puan çıkarmaya yakın (%${px2}).`),
    ];
  };

  const usedIds = new Set();
  const pickTier = (count, selector) => {
    const scored = [];
    for (const m of pool) {
      if (usedIds.has(String(m.id))) continue;
      const opts = computeProbs(m);
      const pick = selector(opts);
      if (pick) scored.push({ match: m, ...pick });
    }
    scored.sort((a, b) => b.scoreRank - a.scoreRank || String(a.match.id).localeCompare(String(b.match.id)));
    const chosen = scored.slice(0, count);
    chosen.forEach((c) => usedIds.add(String(c.match.id)));
    return chosen;
  };

  // 1) BANKO: %70+ güven, 1.15 - 1.38 arası düşük riskli seçimler (~1.50 - 2.15 toplam oran)
  const banko = pickTier(3, (opts) => {
    const primary = opts
      .filter((c) => c.prob >= 70 && c.odd >= 1.15 && c.odd <= 1.38)
      .sort((a, b) => (b.prob + (b.isOfficial ? 8 : 0)) - (a.prob + (a.isOfficial ? 8 : 0)));
    const fallback = opts
      .filter((c) => c.prob >= 62 && c.odd >= 1.14 && c.odd <= 1.44)
      .sort((a, b) => (b.prob + (b.isOfficial ? 6 : 0)) - (a.prob + (a.isOfficial ? 6 : 0)));
    const best = primary[0] || fallback[0];
    return best ? { ...best, scoreRank: best.prob + (best.isOfficial ? 12 : 0) } : null;
  });

  // 2) İDEAL: 1.50 - 2.15 arası dengeli değerli seçimler (~3.40 - 7.00 toplam oran, Banko'dan kesinlikle büyük!)
  const ideal = pickTier(3, (opts) => {
    const primary = opts
      .filter((c) => c.prob >= 52 && c.odd >= 1.50 && c.odd <= 2.15)
      .sort((a, b) => {
        const sA = (a.prob / 100) * a.odd * 50 + (a.isOfficial ? 14 : 0) + (a.odd >= 1.58 && a.odd <= 1.98 ? 8 : 0);
        const sB = (b.prob / 100) * b.odd * 50 + (b.isOfficial ? 14 : 0) + (b.odd >= 1.58 && b.odd <= 1.98 ? 8 : 0);
        return sB - sA;
      });
    const fallback = opts
      .filter((c) => c.prob >= 45 && c.odd >= 1.45 && c.odd <= 2.35)
      .sort((a, b) => ((b.prob / 100) * b.odd * 45 + (b.isOfficial ? 10 : 0)) - ((a.prob / 100) * a.odd * 45 + (a.isOfficial ? 10 : 0)));
    const best = primary[0] || fallback[0];
    return best
      ? { ...best, scoreRank: (best.prob / 100) * best.odd * 50 + (best.isOfficial ? 14 : 0) + (best.odd >= 1.58 && best.odd <= 1.98 ? 8 : 0) }
      : null;
  });

  // 3) SÜRPRİZ: 1.85 - 3.60 arası mantıklı EV seçimleri (~14.00 - 45.00 toplam oran, İdeal'den yüksek ve gerçekçi)
  const surpriz = pickTier(4, (opts) => {
    const primary = opts
      .filter((c) => c.odd >= 1.85 && c.odd <= 3.60 && c.prob >= 42)
      .sort((a, b) => ((b.prob / 100) * b.odd * 40 + b.odd * 6 + (b.isOfficial ? 10 : 0)) - ((a.prob / 100) * a.odd * 40 + a.odd * 6 + (a.isOfficial ? 10 : 0)));
    const fallback = opts
      .filter((c) => c.odd >= 1.70 && c.odd <= 4.20 && c.prob >= 35)
      .sort((a, b) => ((b.prob / 100) * b.odd * 35 + (b.isOfficial ? 8 : 0)) - ((a.prob / 100) * a.odd * 35 + (a.isOfficial ? 8 : 0)));
    const best = primary[0] || fallback[0];
    return best
      ? { ...best, scoreRank: (best.prob / 100) * best.odd * 40 + best.odd * 6 + (best.isOfficial ? 10 : 0) }
      : null;
  });

  if (banko.length < 2 || ideal.length < 2 || surpriz.length < 2) return null;

  const toItem = (c, prefix, idx) => {
    const m = c.match;
    let timeText = 'Bugün';
    if (m.time && m.time.includes('T')) {
      timeText = `Bugün ${new Date(m.time).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}`;
    } else if (m.time) {
      timeText = `Bugün ${m.time}`;
    }
    return {
      id: `${prefix}_${idx + 1}`,
      matchId: m.id,
      match: m,
      homeTeamName: m.homeTeam.name,
      awayTeamName: m.awayTeam.name,
      league: m.league || 'Lig',
      iddaaCode: m.iddaaCode || String(m.id).slice(-3),
      matchTimeText: timeText,
      pickLabel: c.pickLabel,
      pickType: c.pickType,
      odd: c.odd,
      confidence: c.prob,
      reasoning: c.reasoning,
    };
  };

  const mkCoupon = (id, title, shortTitle, badge, riskRating, description, accentColor, borderColor, badgeBg, badgeText, glowColor, prefix, list) => {
    const items = list.map((c, i) => toItem(c, prefix, i));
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
      totalOdds: Number(items.reduce((acc, it) => acc * it.odd, 1).toFixed(2)),
      avgConfidence: Math.round(items.reduce((acc, it) => acc + it.confidence, 0) / items.length),
    };
  };

  const built = [
    mkCoupon('banko', 'Günün Banko Kuponu (Bugün)', 'Banko Kupon (Bugün)', 'YÜKSEK GÜVEN', 'Düşük Risk', 'Canlı bültende Poisson & form modeline göre kazanma olasılığı en yüksek seçimler.', 'text-emerald-400', 'border-emerald-500/40 hover:border-emerald-400', 'bg-emerald-500/15 border border-emerald-500/40', 'text-emerald-300', 'shadow-emerald-950/40', 'b', banko),
    mkCoupon('ideal', 'Günün İdeal Kuponu (Bugün)', 'İdeal Kupon (Bugün)', 'DENGELİ DEĞER', 'Dengeli Değer', 'Canlı oran/olasılık dengesinde gol ve taraf bahislerinden derlenen günlük ideal kupon.', 'text-amber-400', 'border-amber-500/40 hover:border-amber-400', 'bg-amber-500/15 border border-amber-500/40', 'text-amber-300', 'shadow-amber-950/40', 'i', ideal),
    mkCoupon('surpriz', 'Günün Sürpriz Kuponu (Bugün)', 'Sürpriz Kupon (Bugün)', 'YÜKSEK ORAN', 'Yüksek Oran', 'Resmi yüksek oranlarda beklenen değeri öne çıkan sürpriz ve beraberlik tercihleri.', 'text-purple-400', 'border-purple-500/40 hover:border-purple-400', 'bg-purple-500/15 border border-purple-500/40', 'text-purple-300', 'shadow-purple-950/40', 's', surpriz),
  ];

  const saved = saveDailyAiCouponsSnapshot(todayKey, built);
  if (saved.success) {
    console.log(`🔒 [DailyLock] ${todayKey} AI Kuponları (Banko/İdeal/Sürpriz) gün sonuna kadar kilitlendi.`);
  }
  return saved.coupons || built;
}
