// src/components/AuthModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  Phone,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Crown,
  MessageCircle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Zap,
  Gift,
  Layers,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import {
  loginUserApi,
  registerUserApi,
  googleAuthApi,
  requestOtpApi,
  verifyOtpApi,
  requestPasswordResetApi,
  resetPasswordWithCodeApi,
  evaluatePasswordStrength,
  User,
} from '../utils/authHelper';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
  initialMode?: 'login' | 'register' | 'otp' | 'forgot';
}

interface OtpBoxesProps {
  value: string;
  onChange: (val: string) => void;
  accent?: 'emerald' | 'amber';
}

/** Interactive 6-digit segmented OTP input with auto-advance and paste support. */
const OtpBoxes: React.FC<OtpBoxesProps> = ({ value, onChange, accent = 'emerald' }) => {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const borderClasses =
    accent === 'amber'
      ? 'border-amber-400/40 focus:border-amber-400 text-amber-300'
      : 'border-emerald-500/40 focus:border-emerald-400 text-emerald-300';

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = digits.slice();
      next[index] = '';
      onChange(next.join(''));
      return;
    }
    if (cleaned.length > 1) {
      const merged = cleaned.slice(0, 6);
      onChange(merged);
      const focusIdx = Math.min(5, merged.length);
      inputsRef.current[focusIdx]?.focus();
      return;
    }
    const next = digits.slice();
    next[index] = cleaned;
    onChange(next.join(''));
    if (index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) {
      e.preventDefault();
      onChange(pasted);
      const focusIdx = Math.min(5, pasted.length - 1);
      inputsRef.current[Math.max(0, focusIdx)]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-6 gap-2">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={digit}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          aria-label={`Doğrulama kodu ${idx + 1}. hane`}
          className={`h-11 w-full rounded-xl bg-slate-950/90 border text-center font-mono text-lg font-black focus:outline-hidden transition-all shadow-inner ${borderClasses}`}
        />
      ))}
    </div>
  );
};

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'otp' | 'forgot'>(initialMode);
  const [socialProvider, setSocialProvider] = useState<'google' | 'apple' | null>(null);
  const [socialEmail, setSocialEmail] = useState('');
  const [socialName, setSocialName] = useState('');
  const [socialPhone, setSocialPhone] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // OTP State
  const [otpStep, setOtpStep] = useState<'request' | 'verify'>('request');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentNotice, setOtpSentNotice] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Forgot Password State
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPass, setShowForgotPass] = useState(false);
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);

  // Reset transient state & sync initialMode whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setSocialProvider(null);
      setError(null);
      setOtpSentNotice(null);
      setForgotNotice(null);
      try {
        const ref = localStorage.getItem('proanaliz_referred_by');
        if (ref) setReferralCode(ref);
      } catch {}
    }
  }, [isOpen, initialMode]);

  // Countdown for OTP resend
  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const switchMode = (next: 'login' | 'register' | 'otp' | 'forgot') => {
    setMode(next);
    setSocialProvider(null);
    setError(null);
    setOtpSentNotice(null);
    setForgotNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const cleanPass = password.trim();
      const cleanPhone = phone.trim();

      if (mode === 'login') {
        const res = await loginUserApi(cleanEmail, cleanPass, rememberMe);
        if (res.success && res.user) {
          onSuccess(res.user);
          onClose();
        } else {
          setError(res.error || 'Giriş yapılamadı. Bilgilerinizi kontrol ediniz.');
        }
      } else if (mode === 'register') {
        const res = await registerUserApi(
          name.trim(),
          cleanEmail,
          cleanPass,
          cleanPhone,
          rememberMe,
          referralCode.trim() || undefined
        );
        if (res.success && res.user) {
          onSuccess(res.user);
          onClose();
        } else {
          setError(res.error || 'Kayıt işlemi başarısız.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const openSocialFlow = (provider: 'google' | 'apple') => {
    setError(null);
    setSocialProvider(provider);
    setSocialEmail(email || '');
    setSocialName(name || '');
    setSocialPhone(phone || '');
  };

  const handleSocialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanEmail = socialEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }
    const derivedName =
      socialName.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());

    setLoading(true);
    try {
      const res = await googleAuthApi(
        {
          email: cleanEmail,
          name: derivedName,
          phone: socialPhone.trim(),
        },
        rememberMe
      );
      if (res.success && res.user) {
        onSuccess(res.user);
        onClose();
      } else {
        setError(res.error || `${socialProvider === 'apple' ? 'Apple' : 'Google'} ile giriş başarısız.`);
      }
    } finally {
      setLoading(false);
    }
  };

  const sendOtpCode = async () => {
    setError(null);
    if (!phone || phone.replace(/[^\d]/g, '').length < 10) {
      setError('Lütfen geçerli bir telefon numarası girin (Örn: 05XX XXX XX XX).');
      return;
    }
    setLoading(true);
    try {
      const res = await requestOtpApi(phone);
      if (res.success) {
        setOtpStep('verify');
        setOtpCooldown(45);
        if (res.code) {
          setOtpCode(res.code);
          setOtpSentNotice(`Doğrulama kodu oluşturuldu ve otomatik dolduruldu: ${res.code}`);
        } else {
          setOtpSentNotice('6 haneli doğrulama kodu telefonunuza iletildi.');
        }
      } else {
        setError(res.error || 'Kod gönderilemedi.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendOtpCode();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!otpCode || otpCode.length < 6) {
      setError('Lütfen 6 haneli doğrulama kodunu eksiksiz girin.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyOtpApi(phone, otpCode);
      if (res.success && res.user) {
        onSuccess(res.user);
        onClose();
      } else {
        setError(res.error || 'Doğrulama kodu hatalı.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotNotice(null);
    if (!forgotIdentifier.trim()) {
      setError('Lütfen kayıtlı e-posta adresinizi veya telefon numaranızı girin.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestPasswordResetApi(forgotIdentifier.trim());
      if (res.success) {
        setForgotStep('verify');
        if (res.code) {
          setForgotCode(res.code);
          setForgotNotice(`Güvenlik kodu oluşturuldu: ${res.code} (Otomatik dolduruldu)`);
        } else {
          setForgotNotice('Şifre sıfırlama kodunuz başarıyla iletildi.');
        }
      } else {
        setError(res.error || 'Şifre sıfırlama kodu gönderilemedi.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!forgotCode.trim() || forgotCode.trim().length < 6) {
      setError('Lütfen 6 haneli sıfırlama kodunu girin.');
      return;
    }
    if (!forgotNewPassword.trim() || forgotNewPassword.trim().length < 6) {
      setError('Yeni şifreniz en az 6 karakter olmalıdır.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setError('Girdiğiniz yeni şifreler birbiriyle uyuşmuyor.');
      return;
    }
    setLoading(true);
    try {
      const res = await resetPasswordWithCodeApi(
        forgotIdentifier.trim(),
        forgotCode.trim(),
        forgotNewPassword.trim()
      );
      if (res.success && res.user) {
        onSuccess(res.user);
        onClose();
      } else {
        setError(res.error || 'Şifre sıfırlanamadı.');
      }
    } finally {
      setLoading(false);
    }
  };

  const passwordsMatch =
    forgotConfirmPassword.length > 0 && forgotNewPassword === forgotConfirmPassword;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md animate-fade-in overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md md:max-w-3xl rounded-3xl p-[1.5px] bg-gradient-to-br from-emerald-500/40 via-slate-800 to-cyan-500/35 shadow-[0_24px_80px_rgba(0,0,0,0.65)] my-auto">
        <div className="relative rounded-[22.5px] bg-slate-900/95 backdrop-blur-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* Ambient Glows */}
          <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 bg-emerald-500/15 rounded-full blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl" />

          {/* Left Desktop Showcase Column (Matches ProAnaliz AI HUD Language) */}
          <div className="hidden md:flex md:col-span-5 flex-col justify-between p-6 bg-gradient-to-b from-slate-950/90 via-slate-950/80 to-emerald-950/35 border-r border-slate-800/80 relative overflow-hidden">
            <div className="space-y-5 relative z-10">
              <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-slate-900/90 border border-emerald-500/30 shadow-[0_0_24px_rgba(16,185,129,0.18)]">
                <Sparkles className="w-4 h-4 text-emerald-400 animate-ai-neon" />
                <span className="text-xs font-black tracking-wider uppercase bg-gradient-to-r from-white via-emerald-300 to-cyan-200 bg-clip-text text-transparent">
                  PROANALİZ AI
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="text-xl font-black text-white leading-snug">
                  {mode === 'register'
                    ? 'Quant Destekli Analiz Dünyasına Katıl'
                    : mode === 'otp'
                    ? 'Şifresiz Saniyeler İçinde Bağlan'
                    : mode === 'forgot'
                    ? 'Hesabını Güvenle Kurtar'
                    : 'Tek Terminalde Futbol, TJK ve Borsa'}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Tüm cihazlarında kuponların, BIST/Kripto portföyün ve kişiselleştirilmiş VIP sinyallerin anlık senkronize kalsın.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800/80">
                  <div className="p-1.5 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 shrink-0">
                    <Crown className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-amber-300">7 Gün Hediye VIP Erişimi</div>
                    <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                      Banko (%85+) kuponlar, TJK Altılı Robotu ve Borsa Quant AL sinyalleri.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800/80">
                  <div className="p-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
                    <Layers className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-emerald-300">Canlı Bulut Senkronizasyonu</div>
                    <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                      Kayıtlı kuponların, favori maçların ve BIST alarmların asla kaybolmaz.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800/80">
                  <div className="p-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 shrink-0">
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-cyan-300">Çoklu Giriş &amp; Hızlı OTP</div>
                    <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                      Telefon numaranla tek kullanımlık SMS/OTP kodu veya e-posta ile kesintisiz erişim.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-4 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
              <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>256-Bit Şifreli Oturum</span>
              </span>
              <span className="font-mono text-slate-500">18+ Sorumlu</span>
            </div>
          </div>

          {/* Right Interactive Form Column */}
          <div className="md:col-span-7 p-5 sm:p-7 relative z-10">
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Mobile/Form Header */}
            <div className="space-y-1.5 mb-4 pr-8">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/25 text-amber-300 text-[10px] font-bold">
                <Gift className="w-3 h-3 text-amber-400" />
                <span>Tüm yeni üyelere 7 Gün VIP Hediye!</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {socialProvider
                  ? socialProvider === 'google'
                    ? 'Google Hesabı ile Bağlan'
                    : 'Apple ID ile Bağlan'
                  : mode === 'forgot'
                  ? 'Şifremi Unuttum'
                  : mode === 'otp'
                  ? 'Şifresiz Hızlı Giriş'
                  : mode === 'login'
                  ? 'Tekrar Hoş Geldiniz'
                  : 'Yeni Hesap Oluştur'}
              </h2>
            </div>

            {/* Inline Social Provider Panel (No ugly window.prompt) */}
            {socialProvider ? (
              <form onSubmit={handleSocialSubmit} className="space-y-3">
                <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="w-6 h-6 rounded-lg bg-slate-800 flex items-center justify-center text-[11px] font-black">
                      {socialProvider === 'google' ? 'G' : ''}
                    </span>
                    <span>
                      {socialProvider === 'google' ? 'Google Hızlı Oturum' : 'Apple ID Hızlı Oturum'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSocialProvider(null);
                      setError(null);
                    }}
                    className="text-[11px] text-slate-400 hover:text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Geri</span>
                  </button>
                </div>

                {error && (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2 text-xs text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    {socialProvider === 'google' ? 'Google E-Posta Adresi' : 'Apple ID E-Posta Adresi'}
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="email"
                      required
                      autoFocus
                      placeholder={socialProvider === 'google' ? 'adiniz@gmail.com' : 'adiniz@icloud.com'}
                      value={socialEmail}
                      onChange={(e) => setSocialEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-emerald-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Ad Soyad <span className="text-slate-500 font-normal lowercase">(isteğe bağlı)</span>
                    </label>
                    <div className="relative">
                      <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                      <input
                        type="text"
                        placeholder="Örn: Ahmet Kaya"
                        value={socialName}
                        onChange={(e) => setSocialName(e.target.value)}
                        className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-emerald-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      WhatsApp <span className="text-slate-500 font-normal lowercase">(isteğe bağlı)</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                      <input
                        type="tel"
                        placeholder="05XX XXX XX XX"
                        value={socialPhone}
                        onChange={(e) => setSocialPhone(e.target.value)}
                        className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-emerald-500 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <span>
                    {loading
                      ? 'Hesap Bağlanıyor...'
                      : `${socialProvider === 'google' ? 'Google' : 'Apple'} ile Devam Et`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <>
                {/* 1-Click Social Triggers (Hidden in Forgot Mode) */}
                {mode !== 'forgot' && (
                  <div className="grid grid-cols-2 gap-2 mb-3.5">
                    <button
                      type="button"
                      onClick={() => openSocialFlow('google')}
                      disabled={loading}
                      className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                      <span>Google</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSocialFlow('apple')}
                      disabled={loading}
                      className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                    >
                      <svg className="w-4 h-4 fill-white" viewBox="0 0 170 170">
                        <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.67-7.81-11.96-14.34-5.78-8.8-10.4-18.72-13.88-29.77-3.48-11.05-5.22-21.94-5.22-32.66 0-14.24 3.48-26.08 10.44-35.53 6.96-9.45 15.65-14.28 26.08-14.49 4.35 0 9.16 1.16 14.42 3.48 5.26 2.32 8.94 3.53 11.04 3.64 1.74 0 5.66-1.32 11.75-3.96 6.09-2.64 11.41-3.85 15.96-3.64 12.06.65 21.62 4.95 28.68 12.92-10.44 6.32-15.55 15.02-15.33 26.11.22 8.8 3.53 16.14 9.92 22.02 6.39 5.88 14.13 9.24 23.23 10.08-2.39 7.28-5.35 14.89-8.88 22.84zM119.22 33.15c0-7.17 2.61-13.91 7.83-20.21 5.22-6.3 11.85-10.54 19.89-12.72.65 7.61-1.63 14.56-6.85 20.87-5.22 6.31-11.85 10.33-19.89 12.06-.33-.65-.65-1.52-.98-2.61z" />
                      </svg>
                      <span>Apple</span>
                    </button>
                  </div>
                )}

                {/* Segmented Mode Switcher */}
                {mode === 'forgot' ? (
                  <div className="flex items-center justify-between p-2 px-3 rounded-2xl bg-slate-950/80 border border-slate-800 mb-3.5 text-xs">
                    <span className="font-bold text-amber-300 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Şifre Sıfırlama Sihirbazı</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="text-slate-400 hover:text-white underline text-[11px] cursor-pointer font-bold"
                    >
                      ← Giriş Ekranına Dön
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950/85 border border-slate-800 rounded-2xl mb-3.5 text-xs">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className={`py-1.5 font-bold rounded-xl transition-all cursor-pointer ${
                        mode === 'login'
                          ? 'bg-slate-800 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Giriş Yap
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('otp')}
                      className={`py-1.5 font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        mode === 'otp'
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>SMS / OTP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className={`py-1.5 font-bold rounded-xl transition-all cursor-pointer ${
                        mode === 'register'
                          ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Kayıt Ol
                    </button>
                  </div>
                )}

                {/* Alerts */}
                {error && (
                  <div className="mb-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2 text-xs text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                {otpSentNotice && (
                  <div className="mb-3 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>{otpSentNotice}</span>
                  </div>
                )}

                {forgotNotice && (
                  <div className="mb-3 p-2.5 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center gap-2 text-xs text-amber-300 font-bold">
                    <Sparkles className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>{forgotNotice}</span>
                  </div>
                )}

                {/* MODE 1: OTP FAST LOGIN */}
                {mode === 'otp' && (
                  <div>
                    {otpStep === 'request' ? (
                      <form onSubmit={handleRequestOtp} className="space-y-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Cep Telefonu Numaranız
                          </label>
                          <div className="relative">
                            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              type="tel"
                              required
                              placeholder="05XX XXX XX XX"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs font-mono focus:outline-hidden focus:border-emerald-500 transition-colors"
                            />
                          </div>
                          <p className="text-[10px] text-slate-500 mt-1">
                            Telefonunuza 6 haneli tek kullanımlık doğrulama kodu üretilir. Şifre gerekmez.
                          </p>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          <span>{loading ? 'Kod Üretiliyor...' : 'Doğrulama Kodu Gönder'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} className="space-y-3">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              6 Haneli Güvenlik Kodu
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpStep('request');
                                setOtpSentNotice(null);
                              }}
                              className="text-[10px] text-emerald-400 hover:underline cursor-pointer font-bold"
                            >
                              Numarayı Değiştir
                            </button>
                          </div>
                          <OtpBoxes value={otpCode} onChange={setOtpCode} accent="emerald" />
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-0.5">
                          <span className="text-slate-500 font-mono">{phone}</span>
                          <button
                            type="button"
                            disabled={otpCooldown > 0 || loading}
                            onClick={sendOtpCode}
                            className="text-emerald-400 hover:text-emerald-300 disabled:text-slate-600 font-bold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>
                              {otpCooldown > 0 ? `Tekrar gönder (${otpCooldown}s)` : 'Kodu Tekrar Gönder'}
                            </span>
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={loading || otpCode.length < 6}
                          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
                        >
                          {loading ? 'Doğrulanıyor...' : 'Doğrula & Hızlı Giriş Yap'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* MODE 2 & 3: EMAIL / PASSWORD LOGIN & REGISTER */}
                {mode !== 'otp' && mode !== 'forgot' && (
                  <form onSubmit={handleSubmit} className="space-y-2.5">
                    {mode === 'register' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                          Adınız Soyadınız
                        </label>
                        <div className="relative">
                          <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                          <input
                            type="text"
                            required
                            placeholder="Örn: Ahmet Yılmaz"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-emerald-500 transition-colors"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        E-Posta Adresi
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type="email"
                          required
                          placeholder="ornek@gmail.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-emerald-500 transition-colors"
                        />
                      </div>
                    </div>

                    {mode === 'register' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Cep Telefonu <span className="text-[9px] text-emerald-400 lowercase">(opsiyonel)</span>
                          </label>
                          <div className="relative">
                            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              type="tel"
                              placeholder="05XX XXX XX XX"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-emerald-500 transition-colors"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Davet Kodu <span className="text-[9px] text-amber-400 lowercase">(+ekstra VIP)</span>
                          </label>
                          <div className="relative">
                            <Gift className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              type="text"
                              placeholder="Örn: pro123"
                              value={referralCode}
                              onChange={(e) => setReferralCode(e.target.value)}
                              className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs font-mono focus:outline-hidden focus:border-amber-400 transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Şifre
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          placeholder="En az 6 karakter"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full pl-10 pr-10 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-emerald-500 transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      {/* Password Strength Meter (Register Mode) */}
                      {mode === 'register' &&
                        password &&
                        (() => {
                          const strength = evaluatePasswordStrength(password);
                          return (
                            <div className="mt-2 p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                              <div className="flex items-center justify-between text-[10px] mb-1">
                                <span className="text-slate-400 font-semibold">Şifre Güvenliği:</span>
                                <span
                                  className={`font-black ${
                                    strength.score <= 1
                                      ? 'text-rose-400'
                                      : strength.score === 2
                                      ? 'text-amber-400'
                                      : 'text-emerald-400'
                                  }`}
                                >
                                  {strength.label}
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                <div className={`h-full transition-all duration-300 ${strength.color} ${strength.barWidth}`} />
                              </div>
                              {strength.hints.length > 0 && (
                                <div className="text-[10px] text-slate-500 mt-1">
                                  Öneri: {strength.hints.join(', ')}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                      {mode === 'login' && (
                        <div className="flex items-center justify-between pt-2">
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="w-3.5 h-3.5 rounded bg-slate-950 border-slate-700 text-emerald-500 focus:ring-0 cursor-pointer accent-emerald-500"
                            />
                            <span className="text-[11px] text-slate-400 hover:text-slate-200 transition-colors">
                              Beni Hatırla
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              switchMode('forgot');
                              setForgotStep('request');
                              setForgotIdentifier(email);
                            }}
                            className="text-[11px] text-amber-400 hover:text-amber-300 hover:underline cursor-pointer font-bold transition-colors"
                          >
                            Şifremi Unuttum
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/25 active:scale-[0.98] cursor-pointer mt-1.5 disabled:opacity-50"
                    >
                      {loading ? 'İşleniyor...' : mode === 'login' ? 'Giriş Yap' : 'Hesap Oluştur'}
                    </button>
                  </form>
                )}

                {/* MODE 4: FORGOT PASSWORD FLOW */}
                {mode === 'forgot' && (
                  <div>
                    {forgotStep === 'request' ? (
                      <form onSubmit={handleRequestReset} className="space-y-3.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Kayıtlı E-Posta veya Cep Telefonu
                          </label>
                          <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              type="text"
                              required
                              placeholder="ornek@gmail.com veya 05XX XXX XX XX"
                              value={forgotIdentifier}
                              onChange={(e) => setForgotIdentifier(e.target.value)}
                              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-amber-400 transition-colors"
                            />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">
                            Hesabınızı doğrulayıp 6 haneli tek kullanımlık sıfırlama kodu üreteceğiz.
                          </p>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-amber-400/20 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          <span>{loading ? 'İşleniyor...' : 'Sıfırlama Kodu Gönder'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleConfirmReset} className="space-y-3">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              6 Haneli Sıfırlama Kodu
                            </label>
                            <button
                              type="button"
                              onClick={() => setForgotStep('request')}
                              className="text-[10px] text-amber-400 hover:underline cursor-pointer font-bold"
                            >
                              Bilgiyi Değiştir
                            </button>
                          </div>
                          <OtpBoxes value={forgotCode} onChange={setForgotCode} accent="amber" />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Yeni Şifreniz (En az 6 karakter)
                          </label>
                          <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              type={showForgotPass ? 'text' : 'password'}
                              required
                              placeholder="Yeni şifreniz"
                              value={forgotNewPassword}
                              onChange={(e) => setForgotNewPassword(e.target.value)}
                              className="w-full pl-10 pr-10 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-amber-400 transition-colors"
                            />
                            <button
                              type="button"
                              onClick={() => setShowForgotPass(!showForgotPass)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                            >
                              {showForgotPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>

                          {forgotNewPassword &&
                            (() => {
                              const strength = evaluatePasswordStrength(forgotNewPassword);
                              return (
                                <div className="mt-2 p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                                  <div className="flex items-center justify-between text-[10px] mb-1">
                                    <span className="text-slate-400 font-semibold">Şifre Güvenliği:</span>
                                    <span
                                      className={`font-black ${
                                        strength.score <= 1
                                          ? 'text-rose-400'
                                          : strength.score === 2
                                          ? 'text-amber-400'
                                          : 'text-emerald-400'
                                      }`}
                                    >
                                      {strength.label}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div className={`h-full transition-all duration-300 ${strength.color} ${strength.barWidth}`} />
                                  </div>
                                </div>
                              );
                            })()}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              Yeni Şifre Tekrar
                            </label>
                            {forgotConfirmPassword && (
                              <span
                                className={`text-[10px] font-bold ${
                                  passwordsMatch ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {passwordsMatch ? '✓ Şifreler eşleşiyor' : 'Şifreler uyuşmuyor'}
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              type={showForgotPass ? 'text' : 'password'}
                              required
                              placeholder="Yeni şifrenizi tekrar girin"
                              value={forgotConfirmPassword}
                              onChange={(e) => setForgotConfirmPassword(e.target.value)}
                              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-hidden focus:border-amber-400 transition-colors"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
                        >
                          {loading ? 'Güncelleniyor...' : 'Şifreyi Kaydet & Oturum Aç'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {mode === 'login' && (
                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setEmail('admin@proanaliz.ai');
                        setPassword('Password123!');
                        setError(null);
                      }}
                      className="text-[11px] text-amber-400/90 hover:text-amber-300 underline underline-offset-4 cursor-pointer font-bold transition-colors inline-flex items-center gap-1"
                    >
                      <Crown className="w-3.5 h-3.5 text-amber-400" />
                      <span>Yönetici Hızlı Doldur (admin@proanaliz.ai)</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Footer */}
            <div className="mt-4 pt-3 border-t border-slate-800/70 text-center text-[10px] text-slate-500 space-y-1">
              <div className="flex items-center justify-center gap-1.5 text-rose-400 font-bold">
                <span>18+</span>
                <span>18 yaşından büyük olduğumu beyan ederim</span>
              </div>
              <div>
                Giriş veya kayıt olarak <span className="text-slate-400 underline">Kullanım Koşulları</span>,{' '}
                <span className="text-slate-400 underline">Sorumlu Oyun İlkeleri</span> ve{' '}
                <span className="text-slate-400 underline">Gizlilik Politikası</span>&apos;nı kabul etmiş sayılırsınız.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
