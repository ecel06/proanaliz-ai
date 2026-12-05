// src/components/admin/AdminDialogs.tsx
import React, { useState, useEffect } from 'react';
import {
  X,
  AlertTriangle,
  UserCog,
  Lock,
  Eye,
  EyeOff,
  Crown,
  Phone,
  User as UserIcon,
  ShieldCheck,
  Wand2,
  Ban,
  UserPlus,
  Mail,
} from 'lucide-react';
import { User, evaluatePasswordStrength } from '../../utils/authHelper';

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'warning';
  onConfirm: () => void | Promise<void>;
}

export const AdminConfirmDialog: React.FC<{
  state: ConfirmDialogState | null;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const [busy, setBusy] = useState(false);

  if (!state) return null;
  const isDanger = (state.variant || 'danger') === 'danger';

  const handleRun = async () => {
    setBusy(true);
    try {
      await state.onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700/80 p-5 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              isDanger
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                : 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h4 className="text-sm font-black text-white">{state.title}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">{state.message}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleRun}
            className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50 ${
              isDanger
                ? 'bg-rose-500 hover:bg-rose-400 text-white'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            {busy ? 'İşleniyor...' : state.confirmLabel || 'Onayla'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface UserEditModalProps {
  user: User | null;
  isCurrentUser: boolean;
  onClose: () => void;
  onSaveProfile: (userId: string, data: { name: string; phone: string }) => Promise<void>;
  onGrantOrRevokeVip: (userId: string, days: number, label: string) => Promise<void>;
  onResetPassword: (userId: string, newPassword: string) => Promise<void>;
  onToggleRole: (userId: string, currentRole: 'admin' | 'user') => Promise<void>;
}

export const AdminUserEditModal: React.FC<UserEditModalProps> = ({
  user,
  isCurrentUser,
  onClose,
  onSaveProfile,
  onGrantOrRevokeVip,
  onResetPassword,
  onToggleRole,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [customDays, setCustomDays] = useState(30);
  const [newPass, setNewPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setNewPass('');
      setCustomDays(30);
      setLocalError(null);
    }
  }, [user]);

  if (!user) return null;

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (name.trim().length < 2) {
      setLocalError('Ad soyad en az 2 karakter olmalıdır.');
      return;
    }
    setBusy(true);
    try {
      await onSaveProfile(user.id, { name: name.trim(), phone: phone.trim() });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (newPass.trim().length < 6) {
      setLocalError('Yeni şifre en az 6 karakter olmalıdır.');
      return;
    }
    setBusy(true);
    try {
      await onResetPassword(user.id, newPass.trim());
      setNewPass('');
    } finally {
      setBusy(false);
    }
  };

  const generateStrongPass = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#';
    let out = '';
    for (let i = 0; i < 10; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPass(out);
    setShowPass(true);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-700/80 p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 shrink-0">
              <UserCog className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-black text-white truncate">{user.name}</h4>
              <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {localError && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
            {localError}
          </div>
        )}

        {/* Profile Edit */}
        <form onSubmit={handleProfileSubmit} className="space-y-2.5 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-300">
            Üye Bilgilerini Güncelle
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-400 font-bold block mb-1">Ad Soyad</label>
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-hidden focus:border-amber-400"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 font-bold block mb-1">Telefon / WhatsApp</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input
                  type="tel"
                  placeholder="05XX XXX XX XX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-mono focus:outline-hidden focus:border-amber-400"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
            >
              Bilgileri Kaydet
            </button>
          </div>
        </form>

        {/* VIP Control Center */}
        <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-950/70 border border-amber-500/25">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              <span>VIP Üyelik Kontrolü</span>
            </span>
            <span className="text-[10px] text-slate-400">
              {user.isVip && user.vipExpiresAt
                ? `Bitiş: ${new Date(user.vipExpiresAt).toLocaleDateString('tr-TR')}`
                : user.isVip
                ? 'Süresiz VIP'
                : 'Standart (Free)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { days: 7, label: '7 Gün VIP' },
              { days: 30, label: 'Aylık VIP' },
              { days: 90, label: '3 Aylık VIP' },
              { days: 365, label: 'Yıllık VIP' },
            ].map((p) => (
              <button
                key={p.days}
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onGrantOrRevokeVip(user.id, p.days, p.label);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/35 text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                +{p.days} Gün
              </button>
            ))}

            {user.isVip && !isCurrentUser && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onGrantOrRevokeVip(user.id, 0, 'Free');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 text-[11px] font-bold cursor-pointer flex items-center gap-1 disabled:opacity-50"
              >
                <Ban className="w-3 h-3" />
                <span>VIP İptal (Free Yap)</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="number"
              min={1}
              max={1825}
              value={customDays}
              onChange={(e) => setCustomDays(Math.max(1, Number(e.target.value)))}
              className="w-24 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs font-mono"
            />
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onGrantOrRevokeVip(user.id, customDays, `${customDays} Gün Özel VIP`);
                } finally {
                  setBusy(false);
                }
              }}
              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
            >
              Özel Süre Ekle
            </button>
          </div>
        </div>

        {/* Password Reset & Role Toggle */}
        <form onSubmit={handlePasswordSubmit} className="space-y-2.5 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Şifre Sıfırla &amp; Yetki</span>
            </span>
            <button
              type="button"
              onClick={generateStrongPass}
              className="text-[10px] text-cyan-300 hover:text-cyan-200 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Wand2 className="w-3 h-3" />
              <span>Güçlü Şifre Üret</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type={showPass ? 'text' : 'password'}
                placeholder="Yeni şifre (min 6 karakter)"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full pl-3 pr-9 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-mono focus:outline-hidden focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={busy || newPass.trim().length < 6}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
            >
              Şifreyi Ata
            </button>
          </div>

          {!isCurrentUser && (
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Mevcut Rol: <strong className="text-white uppercase">{user.role}</strong>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onToggleRole(user.id, user.role);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <ShieldCheck className={`w-3.5 h-3.5 ${user.role === 'admin' ? 'text-rose-400' : 'text-emerald-400'}`} />
                <span>{user.role === 'admin' ? 'Admin Yetkisini Kaldır' : 'Yönetici (Admin) Yap'}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

interface AdminOwnPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<boolean>;
}

export const AdminOwnPasswordModal: React.FC<AdminOwnPasswordModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const strength = evaluatePasswordStrength(newPassword);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentPassword.trim()) {
      setError('Lütfen mevcut yönetici şifrenizi girin.');
      return;
    }
    if (newPassword.trim().length < 6) {
      setError('Yeni şifreniz en az 6 karakter olmalıdır.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Yeni şifreler birbiriyle eşleşmiyor.');
      return;
    }
    setBusy(true);
    try {
      const ok = await onSubmit(currentPassword.trim(), newPassword.trim());
      if (ok) onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700/80 p-5 sm:p-6 shadow-2xl space-y-3.5"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2 text-amber-300 font-black text-sm">
            <Lock className="w-4 h-4" />
            <span>Yönetici Şifremi Değiştir</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
            {error}
          </div>
        )}

        <div>
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
            Mevcut Şifre
          </label>
          <input
            type={showAll ? 'text' : 'password'}
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-hidden focus:border-amber-400"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-bold uppercase text-slate-400">Yeni Şifre</label>
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {showAll ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span>{showAll ? 'Gizle' : 'Göster'}</span>
            </button>
          </div>
          <input
            type={showAll ? 'text' : 'password'}
            required
            placeholder="En az 6 karakter"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-hidden focus:border-amber-400"
          />
          {newPassword && (
            <div className="mt-1.5">
              <div className="flex justify-between text-[10px] mb-1">
                <span className="text-slate-500">Güçlülük</span>
                <span className="font-bold text-slate-300">{strength.label}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-full transition-all ${strength.color} ${strength.barWidth}`} />
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
            Yeni Şifre Tekrar
          </label>
          <input
            type={showAll ? 'text' : 'password'}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-hidden focus:border-amber-400"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface AdminCreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    planDays?: number;
    planName?: string;
    role?: 'admin' | 'user';
  }) => Promise<boolean>;
}

export const AdminCreateUserModal: React.FC<AdminCreateUserModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [planDays, setPlanDays] = useState(30);
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setPlanDays(30);
      setRole('user');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#';
    let out = '';
    for (let i = 0; i < 10; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    setPassword(out);
    setShowPass(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Ad soyad en az 2 karakter olmalıdır.');
      return;
    }
    if (!email.includes('@') || !email.includes('.')) {
      setError('Geçerli bir e-posta adresi giriniz.');
      return;
    }
    if (password.trim().length < 6) {
      setError('Şifre en az 6 karakter olmalıdır.');
      return;
    }
    const planLabel =
      planDays <= 0
        ? undefined
        : planDays === 7
        ? 'Haftalık VIP'
        : planDays === 30
        ? 'Aylık VIP'
        : planDays === 365
        ? 'Yıllık VIP'
        : `${planDays} Gün VIP`;

    setBusy(true);
    try {
      const ok = await onCreate({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
        phone: phone.trim() || undefined,
        planDays,
        planName: planLabel,
        role,
      });
      if (ok) onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700/80 p-5 sm:p-6 shadow-2xl space-y-3 my-auto"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
          <div className="flex items-center gap-2 text-emerald-300 font-black text-sm">
            <UserPlus className="w-4 h-4" />
            <span>Yeni Üye / VIP Hesap Oluştur</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Ad Soyad</label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <input
                type="text"
                required
                placeholder="Ahmet Yılmaz"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-hidden focus:border-emerald-400"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Telefon</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <input
                type="tel"
                placeholder="05XX XXX XX XX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-hidden focus:border-emerald-400"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">E-Posta</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              type="email"
              required
              placeholder="uye@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-hidden focus:border-emerald-400"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-bold uppercase text-slate-400">Başlangıç Şifresi</label>
            <button
              type="button"
              onClick={generatePassword}
              className="text-[10px] text-cyan-300 hover:text-cyan-200 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Wand2 className="w-3 h-3" />
              <span>Şifre Üret</span>
            </button>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              type={showPass ? 'text' : 'password'}
              required
              placeholder="En az 6 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-8 pr-9 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-hidden focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Üyelik Paketi</label>
            <select
              value={planDays}
              onChange={(e) => setPlanDays(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs cursor-pointer"
            >
              <option value={0}>Free (Ücretsiz)</option>
              <option value={7}>7 Gün VIP</option>
              <option value={30}>30 Gün (Aylık VIP)</option>
              <option value={90}>90 Gün (3 Aylık VIP)</option>
              <option value={365}>365 Gün (Yıllık VIP)</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Rol</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'user' | 'admin')}
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs cursor-pointer"
            >
              <option value="user">Standart Üye</option>
              <option value="admin">Yönetici (Admin)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Oluşturuluyor...' : 'Üyeyi Oluştur'}
          </button>
        </div>
      </form>
    </div>
  );
};
