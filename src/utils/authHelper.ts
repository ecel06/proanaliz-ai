// src/utils/authHelper.ts
// Frontend authentication, VIP session management and Admin API

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  preferredInterest?: 'football' | 'horses' | 'stocks' | null;
  authProvider?: 'local' | 'google' | 'whatsapp_otp';
  role: 'admin' | 'user';
  isVip: boolean;
  vipPlan?: string | null;
  vipExpiresAt?: number | null;
  referralCode?: string;
  referralCount?: number;
  referredBy?: string | null;
  createdAt?: number;
  lastLoginAt?: number;
}

export interface EditorMatch {
  id: string;
  homeTeam: string;
  awayTeam: string;
  league: string;
  matchTime: string;
  matchDate: string;
  prediction: string;
  odds: number;
  confidence: number;
  reason?: string;
  matchIsoDate?: string;
  status?: 'pending' | 'live' | 'won' | 'lost';
  homeScore?: number;
  awayScore?: number;
  liveMinute?: string;
}

export interface EditorCoupon {
  id: string;
  title: string;
  subtitle: string;
  category: 'football' | 'horses' | 'stocks';
  confidence: number;
  totalOdds: number;
  isVipOnly: boolean;
  status: 'pending' | 'won' | 'lost' | 'archived';
  author: string;
  createdAt: number;
  targetDate?: string;
  dayBucket?: 'today' | 'yesterday' | 'older';
  systemSuggestion?: string;
  matches: EditorMatch[];
}

export interface SupportTicket {
  id: string;
  userId?: string | null;
  name: string;
  email: string;
  phone?: string;
  category: 'hesap' | 'vip' | 'bot' | 'oneri' | 'genel';
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  createdAt: number;
  updatedAt: number;
  adminReply?: string | null;
  repliedAt?: number | null;
}

const TOKEN_KEY = 'proanaliz_auth_token';
const USER_KEY = 'proanaliz_auth_user';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: User, rememberMe?: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    // When rememberMe is omitted (e.g. token refresh), preserve current storage mode
    const resolvedRemember =
      rememberMe !== undefined
        ? rememberMe
        : Boolean(localStorage.getItem(TOKEN_KEY) || !sessionStorage.getItem(TOKEN_KEY));

    if (resolvedRemember) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  } catch {}
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {}
}

export async function fetchCurrentUser(): Promise<User | null> {
  const token = getStoredToken();
  if (!token) return null;

  try {
    const res = await fetch('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    if (!res.ok) {
      // Never aggressively wipe stored user during background redeploys, cold starts, or transient errors
      return getStoredUser();
    }
    const data = await res.json();
    if (data.success && data.user) {
      saveAuthSession(token, data.user);
      return data.user;
    }
    return getStoredUser();
  } catch {
    return getStoredUser();
  }
}

export async function loginUserApi(email: string, password: string, rememberMe: boolean = true): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Giriş yapılamadı.' };
    }
    saveAuthSession(data.token, data.user, rememberMe);
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: 'Sunucuya bağlanırken bir hata oluştu.' };
  }
}

export async function registerUserApi(name: string, email: string, password: string, phone?: string, rememberMe: boolean = true, referredBy?: string): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    const finalReferredBy = referredBy || (typeof window !== 'undefined' ? localStorage.getItem('proanaliz_referred_by') || undefined : undefined);
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, phone, referredBy: finalReferredBy })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Kayıt işlemi başarısız.' };
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('proanaliz_referred_by');
    }
    saveAuthSession(data.token, data.user, rememberMe);
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: 'Sunucuya bağlanırken bir hata oluştu.' };
  }
}

export async function googleAuthApi(params: { email: string; name?: string; phone?: string; sub?: string }, rememberMe: boolean = true): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Google ile giriş başarısız.' };
    }
    saveAuthSession(data.token, data.user, rememberMe);
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: 'Sunucuya bağlanırken bir hata oluştu.' };
  }
}

export async function activateVipApi(planDays: number = 30, planName: string = 'Aylık VIP'): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Önce giriş yapmalısınız.' };

  try {
    const res = await fetch('/api/auth/vip-activate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ planDays, planName })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'VIP aktivasyonu başarısız.' };
    }
    if (data.token) {
      saveAuthSession(data.token, data.user);
    }
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: 'Bağlantı hatası oluştu.' };
  }
}

export async function redeemPromoCodeApi(code: string): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Önce giriş yapmalısınız.' };

  try {
    const res = await fetch('/api/auth/redeem-code', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ code })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Kod geçersiz.' };
    }
    if (data.token) {
      saveAuthSession(data.token, data.user);
    }
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: 'Bağlantı hatası oluştu.' };
  }
}

// --- 🛡️ Admin API Methods ---

export async function fetchAdminStatsApi(): Promise<{ success: boolean; stats?: any; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/stats', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'İstatistikler alınamadı.' };
  }
}

export async function fetchAdminUsersApi(): Promise<{ success: boolean; users?: User[]; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/users', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Kullanıcılar alınamadı.' };
  }
}

export async function updateUserVipApi(userId: string, planDays: number = 30, planName: string = 'Yönetici VIP'): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/users/${userId}/vip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ planDays, planName })
    });
    return await res.json();
  } catch {
    return { success: false, error: 'VIP güncellenemedi.' };
  }
}

export async function updateUserDetailsApi(userId: string, data: { name?: string; phone?: string; planDays?: number; planName?: string }): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/users/${userId}/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(data)
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Kullanıcı güncellenemedi.' };
  }
}

export async function updateUserRoleApi(userId: string, role: 'admin' | 'user'): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role })
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Rol güncellenemedi.' };
  }
}

export async function deleteUserApi(userId: string): Promise<{ success: boolean; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Kullanıcı silinemedi.' };
  }
}

export interface PendingVerificationCode {
  id: string;
  type: 'otp' | 'reset';
  target: string;
  name?: string;
  email?: string;
  phone?: string | null;
  code: string;
  createdAt: number;
  expiresAt: number;
}

export async function createAdminUserApi(payload: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  planDays?: number;
  planName?: string;
  role?: 'admin' | 'user';
}): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Kullanıcı oluşturulamadı.' };
  }
}

export async function fetchAdminPendingCodesApi(): Promise<{
  success: boolean;
  codes?: PendingVerificationCode[];
  error?: string;
}> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/pending-codes', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, codes: [] };
  }
}

export async function fetchAdminPromosApi(): Promise<{ success: boolean; promos?: any[]; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/promos', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Promosyon kodları alınamadı.' };
  }
}

export async function createPromoCodeApi(code: string, days: number = 7, label: string = 'Özel Kampanya'): Promise<{ success: boolean; promo?: any; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/promos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code, days, label })
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Promosyon kodu oluşturulamadı.' };
  }
}

export async function deletePromoCodeApi(code: string): Promise<{ success: boolean; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/promos/${code}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Promosyon kodu silinemedi.' };
  }
}

// --- WhatsApp / SMS OTP Helpers ---
export async function requestOtpApi(phone: string): Promise<{ success: boolean; message?: string; code?: string; error?: string }> {
  try {
    const res = await fetch('/api/auth/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Doğrulama kodu gönderilemedi. Sunucu bağlantınızı kontrol edin.' };
  }
}

export async function verifyOtpApi(phone: string, code: string): Promise<{ success: boolean; user?: User; token?: string; isNew?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, code })
    });
    const data = await res.json();
    if (data.success && data.token && data.user) {
      saveAuthSession(data.token, data.user);
    }
    return data;
  } catch {
    return { success: false, error: 'Giriş doğrulanamadı.' };
  }
}

// --- User Preference Update (Onboarding) ---
export async function updateUserPreferenceApi(preference: 'football' | 'horses' | 'stocks'): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Giriş yapılmamış.' };
  try {
    const res = await fetch('/api/user/preference', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ preference })
    });
    const data = await res.json();
    if (data.success && data.user) {
      saveAuthSession(token, data.user);
    }
    return data;
  } catch {
    return { success: false, error: 'Tercih kaydedilemedi.' };
  }
}

export async function fetchUserStockSyncApi(): Promise<{
  success: boolean;
  stockData?: {
    portfolio?: any[];
    alerts?: any[];
    watchlist?: string[];
    viopPortfolio?: any[];
    updatedAt?: number;
  };
}> {
  const token = getStoredToken();
  if (!token) return { success: false };
  try {
    const res = await fetch('/api/user/stocks-sync', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false };
  }
}

export async function saveUserStockSyncApi(payload: {
  portfolio?: any[];
  alerts?: any[];
  watchlist?: string[];
  viopPortfolio?: any[];
}): Promise<{ success: boolean; updatedAt?: number }> {
  const token = getStoredToken();
  if (!token) return { success: false };
  try {
    const res = await fetch('/api/user/stocks-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    const updatedAt = typeof data?.stockData?.updatedAt === 'number' ? data.stockData.updatedAt : undefined;
    if (updatedAt && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('proanaliz:cloud-stock-saved', { detail: { updatedAt } }));
    }
    return { success: Boolean(data?.success), updatedAt };
  } catch {
    return { success: false };
  }
}

export async function fetchUserFullAppSyncApi(): Promise<{
  success: boolean;
  appData?: {
    betslipItems?: any[];
    favorites?: string[];
    savedSlips?: any[];
    initialBankroll?: number | null;
    hrCoupons?: any[];
    breakoutLedger?: any[];
    activeTheme?: any;
    updatedAt?: number;
  };
}> {
  const token = getStoredToken();
  if (!token) return { success: false };
  try {
    const res = await fetch('/api/user/app-sync', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false };
  }
}

export async function saveUserFullAppSyncApi(payload: {
  betslipItems?: any[];
  favorites?: string[];
  savedSlips?: any[];
  initialBankroll?: number | null;
  hrCoupons?: any[];
  breakoutLedger?: any[];
  activeTheme?: any;
}): Promise<{ success: boolean; updatedAt?: number }> {
  const token = getStoredToken();
  if (!token) return { success: false };
  try {
    const res = await fetch('/api/user/app-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    const updatedAt = typeof data?.appData?.updatedAt === 'number' ? data.appData.updatedAt : undefined;
    if (updatedAt && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('proanaliz:cloud-app-saved', { detail: { updatedAt } }));
    }
    return { success: Boolean(data?.success), updatedAt };
  } catch {
    return { success: false };
  }
}

// --- Editor Curated Coupons API ---
export async function fetchEditorCouponsApi(): Promise<{ success: boolean; coupons?: EditorCoupon[]; error?: string }> {
  try {
    const res = await fetch(`/api/editor-coupons?_t=${Date.now()}`, { cache: 'no-store' });
    return await res.json();
  } catch {
    return { success: false, error: 'Yönetici kuponları alınamadı.' };
  }
}

export async function fetchDailyAiCouponsSnapshotApi(dateKey: string): Promise<{
  success: boolean;
  dateKey?: string;
  locked?: boolean;
  lockedAt?: number;
  coupons?: any[];
}> {
  try {
    const res = await fetch(`/api/ai-coupons?dateKey=${encodeURIComponent(dateKey)}&_t=${Date.now()}`, {
      cache: 'no-store',
    });
    return await res.json();
  } catch {
    return { success: false, locked: false, coupons: [] };
  }
}

export async function saveDailyAiCouponsSnapshotApi(dateKey: string, coupons: any[]): Promise<{
  success: boolean;
  locked?: boolean;
  alreadyLocked?: boolean;
  coupons?: any[];
}> {
  try {
    const res = await fetch('/api/ai-coupons/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dateKey, coupons }),
    });
    return await res.json();
  } catch {
    return { success: false };
  }
}

export async function saveEditorCouponApi(coupon: Partial<EditorCoupon>): Promise<{ success: boolean; coupon?: EditorCoupon; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/editor-coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(coupon)
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Kupon kaydedilemedi.' };
  }
}

export async function deleteEditorCouponApi(couponId: string): Promise<{ success: boolean; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/editor-coupons/${couponId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Kupon silinemedi.' };
  }
}

export async function triggerAutoCouponRolloverApi(): Promise<{ success: boolean; coupon?: EditorCoupon; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/rollover-coupons', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Otomatik kupon yenileme tetiklenemedi.' };
  }
}

// --- Services Health API ---
export async function fetchServicesHealthApi(): Promise<{ success: boolean; health?: any; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/services-health', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Sistem sağlık verisi alınamadı.' };
  }
}

// --- Member Profile Update API ---
export async function updateOwnProfileApi(data: { name?: string; phone?: string; currentPassword?: string; newPassword?: string }): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Giriş yapılmamış.' };
  try {
    const res = await fetch('/api/user/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    if (result.success && result.user) {
      saveAuthSession(token, result.user);
    }
    return result;
  } catch {
    return { success: false, error: 'Profil güncellenemedi.' };
  }
}

// --- Site-Wide Announcement API ---
export interface DynamicAnnouncementItem {
  text: string;
  variant?: 'gold' | 'emerald' | 'rose' | 'blue';
  actionSection?: 'football' | 'horseRacing' | 'stocks';
  actionTab?: string;
}

export interface SiteAnnouncement {
  enabled: boolean;
  mode?: 'auto' | 'manual';
  text: string;
  variant: 'gold' | 'emerald' | 'rose' | 'blue';
  link?: string;
  items?: DynamicAnnouncementItem[];
  updatedAt?: number;
}

export async function fetchAnnouncementApi(): Promise<{ success: boolean; announcement?: SiteAnnouncement; error?: string }> {
  try {
    const res = await fetch('/api/announcement');
    return await res.json();
  } catch {
    return { success: false, error: 'Duyuru alınamadı.' };
  }
}

export async function saveAnnouncementApi(announcement: SiteAnnouncement): Promise<{ success: boolean; announcement?: SiteAnnouncement; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch('/api/admin/announcement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(announcement)
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Duyuru kaydedilemedi.' };
  }
}

// --- Password Reset & Forgot Password APIs ---
export async function requestPasswordResetApi(identifier: string): Promise<{
  success: boolean;
  message?: string;
  code?: string;
  email?: string;
  phone?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier })
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Sunucuya ulaşılamadı. Lütfen tekrar deneyin.' };
  }
}

export async function resetPasswordWithCodeApi(
  identifier: string,
  code: string,
  newPassword: string
): Promise<{
  success: boolean;
  message?: string;
  user?: User;
  token?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, code, newPassword })
    });
    const result = await res.json();
    if (result.success && result.token && result.user) {
      saveAuthSession(result.token, result.user);
    }
    return result;
  } catch {
    return { success: false, error: 'Şifre sıfırlanamadı.' };
  }
}

export async function adminResetUserPasswordApi(
  targetUserId: string,
  newPassword: string
): Promise<{ success: boolean; message?: string; user?: User; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/users/${targetUserId}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ newPassword })
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Şifre güncellenemedi.' };
  }
}

// --- Session Management & Multi-Device Logout ---
export async function invalidateOtherSessionsApi(): Promise<{ success: boolean; message?: string; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Giriş yapılmamış.' };
  try {
    const res = await fetch('/api/user/invalidate-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (data.success && data.newToken) {
      const user = getStoredUser();
      if (user) saveAuthSession(data.newToken, user);
    }
    return data;
  } catch {
    return { success: false, error: 'Oturumlar kapatılamadı.' };
  }
}

// --- KVKK/GDPR Self-Service Account Deletion ---
export async function deleteOwnAccountApi(password?: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Giriş yapılmamış.' };
  try {
    const res = await fetch('/api/user/delete-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password })
    });
    const data = await res.json();
    if (data.success) {
      clearAuthSession();
    }
    return data;
  } catch {
    return { success: false, error: 'Hesap silme işlemi gerçekleştirilemedi.' };
  }
}

// --- Destek Talepleri (Support Tickets) APIs ---
export async function submitSupportTicketApi(ticketData: {
  name: string;
  email: string;
  phone?: string;
  category: string;
  subject: string;
  message: string;
}): Promise<{ success: boolean; ticket?: SupportTicket; error?: string }> {
  const token = getStoredToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch('/api/support/ticket', {
      method: 'POST',
      headers,
      body: JSON.stringify(ticketData)
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Destek talebi iletilemedi. Lütfen tekrar deneyin.' };
  }
}

export async function fetchUserSupportTicketsApi(): Promise<{ success: boolean; tickets: SupportTicket[] }> {
  const token = getStoredToken();
  if (!token) return { success: true, tickets: [] };
  try {
    const res = await fetch('/api/user/support-tickets', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: true, tickets: [] };
  }
}

export async function fetchAdminSupportTicketsApi(): Promise<{ success: boolean; tickets: SupportTicket[] }> {
  const token = getStoredToken();
  if (!token) return { success: false, tickets: [] };
  try {
    const res = await fetch('/api/admin/support/tickets', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await res.json();
  } catch {
    return { success: false, tickets: [] };
  }
}

export async function updateAdminSupportTicketApi(
  ticketId: string,
  updates: { status?: string; adminReply?: string }
): Promise<{ success: boolean; ticket?: SupportTicket; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yetki yok.' };
  try {
    const res = await fetch(`/api/admin/support/tickets/${ticketId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(updates)
    });
    return await res.json();
  } catch {
    return { success: false, error: 'Talep güncellenemedi.' };
  }
}

// --- 👑 Admin AI Co-Pilot API ---
export async function callAdminAICoPilotApi(
  message: string,
  chatHistory: { sender: 'user' | 'assistant'; text: string }[] = [],
  customApiKey?: string,
  clientContext?: any
): Promise<{ success: boolean; reply?: string; modelUsed?: string; error?: string; hasApiKey?: boolean }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Yönetici oturumu bulunamadı. Lütfen giriş yapın.' };

  try {
    const res = await fetch('/api/admin/ai-copilot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        message,
        chatHistory,
        customApiKey,
        clientContext
      }),
      signal: AbortSignal.timeout(26000)
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return {
        success: false,
        error: res.status >= 500
          ? 'Sunucu yanıt süresi aşıldı veya geçici olarak meşgul. Lütfen 5 saniye sonra tekrar gönderin.'
          : 'Beklenmeyen sunucu yanıtı alındı. Lütfen tekrar deneyin.'
      };
    }
  } catch (err: any) {
    return { success: false, error: err.message || 'Sunucuya bağlanılamadı.' };
  }
}

export async function fetchAdminAICoPilotSync(): Promise<{
  success: boolean;
  geminiApiKey?: string;
  messages?: any[];
  error?: string;
}> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Oturum bulunamadı.' };

  try {
    const res = await fetch('/api/admin/ai-copilot/sync', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(8000),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveAdminAICoPilotSync(data: {
  geminiApiKey?: string;
  messages?: any[];
}): Promise<{ success: boolean; state?: any; error?: string }> {
  const token = getStoredToken();
  if (!token) return { success: false, error: 'Oturum bulunamadı.' };

  try {
    const res = await fetch('/api/admin/ai-copilot/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(8000),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// --- Şifre Güçlülüğü Hesaplayıcı ---
export function evaluatePasswordStrength(password: string): {
  score: number; // 0 to 4
  label: 'Çok Zayıf' | 'Zayıf' | 'Orta' | 'Güçlü' | 'Mükemmel';
  color: string;
  barWidth: string;
  hints: string[];
} {
  if (!password) {
    return { score: 0, label: 'Çok Zayıf', color: 'bg-slate-700', barWidth: 'w-0', hints: ['En az 6 karakter'] };
  }
  let score = 0;
  const hints: string[] = [];

  if (password.length >= 8) score += 1;
  else hints.push('En az 8 karakter');

  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  else hints.push('Büyük ve küçük harf');

  if (/[0-9]/.test(password)) score += 1;
  else hints.push('En az bir rakam');

  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  else hints.push('Özel karakter (!, @, # vb.)');

  if (score <= 1) return { score: 1, label: 'Zayıf', color: 'bg-rose-500', barWidth: 'w-1/4', hints };
  if (score === 2) return { score: 2, label: 'Orta', color: 'bg-amber-500', barWidth: 'w-2/4', hints };
  if (score === 3) return { score: 3, label: 'Güçlü', color: 'bg-emerald-500', barWidth: 'w-3/4', hints };
  return { score: 4, label: 'Mükemmel', color: 'bg-emerald-400', barWidth: 'w-full', hints: [] };
}
