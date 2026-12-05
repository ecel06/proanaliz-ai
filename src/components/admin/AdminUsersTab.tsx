// src/components/admin/AdminUsersTab.tsx
import React, { useState, useMemo } from 'react';
import {
  Search,
  Download,
  MessageCircle,
  UserCog,
  Trash2,
  ShieldCheck,
  Gift,
  Clock,
  UserPlus,
} from 'lucide-react';
import { User } from '../../utils/authHelper';

type UserFilter = 'all' | 'vip' | 'free' | 'admin' | 'expiring';
type UserSort = 'newest' | 'vip_expiry' | 'name';

interface AdminUsersTabProps {
  users: User[];
  currentUserId: string;
  onExportCsv: () => void;
  onOpenCreateModal: () => void;
  onGiveVip: (userId: string, days: number, label: string) => void;
  onOpenEditModal: (user: User) => void;
  onRequestDeleteUser: (user: User) => void;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  users,
  currentUserId,
  onExportCsv,
  onOpenCreateModal,
  onGiveVip,
  onOpenEditModal,
  onRequestDeleteUser,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [sortBy, setSortBy] = useState<UserSort>('newest');

  const now = Date.now();

  const counts = useMemo(() => {
    const vip = users.filter((u) => u.isVip).length;
    const free = users.length - vip;
    const admin = users.filter((u) => u.role === 'admin').length;
    const expiring = users.filter(
      (u) => u.isVip && u.vipExpiresAt && u.vipExpiresAt > now && u.vipExpiresAt - now <= 3 * 24 * 3600 * 1000
    ).length;
    return { all: users.length, vip, free, admin, expiring };
  }, [users, now]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = users.filter((u) => {
      if (filter === 'vip' && !u.isVip) return false;
      if (filter === 'free' && u.isVip) return false;
      if (filter === 'admin' && u.role !== 'admin') return false;
      if (
        filter === 'expiring' &&
        !(u.isVip && u.vipExpiresAt && u.vipExpiresAt > now && u.vipExpiresAt - now <= 3 * 24 * 3600 * 1000)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        (u.referralCode && u.referralCode.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '', 'tr');
      if (sortBy === 'vip_expiry') {
        const aExp = a.isVip ? a.vipExpiresAt || Number.MAX_SAFE_INTEGER : 0;
        const bExp = b.isVip ? b.vipExpiresAt || Number.MAX_SAFE_INTEGER : 0;
        return bExp - aExp;
      }
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [users, searchQuery, filter, sortBy, now]);

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Toolbar: Search, Sort & CSV Export */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-2.5 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="İsim, e-posta, telefon veya davet kodu ile ara..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-white placeholder-slate-500 text-xs focus:outline-hidden focus:border-amber-400"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as UserSort)}
            className="px-2.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-slate-200 text-xs font-bold cursor-pointer focus:outline-hidden focus:border-amber-400"
          >
            <option value="newest">En Yeni Üye</option>
            <option value="vip_expiry">VIP Süresine Göre</option>
            <option value="name">Ada Göre (A-Z)</option>
          </select>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Yeni Üye</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 border border-slate-700"
            title="Tüm kullanıcıları telefonlarıyla CSV (Excel) olarak indir"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">CSV İndir</span>
          </button>
        </div>
      </div>

      {/* Segment Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 mb-2 border-b border-slate-800/80 shrink-0">
        {[
          { id: 'all' as UserFilter, label: `Tümü (${counts.all})` },
          { id: 'vip' as UserFilter, label: `👑 VIP (${counts.vip})` },
          { id: 'free' as UserFilter, label: `Free (${counts.free})` },
          { id: 'admin' as UserFilter, label: `Admin (${counts.admin})` },
          { id: 'expiring' as UserFilter, label: `⏳ Bitecek (${counts.expiring})` },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
              filter === chip.id
                ? 'bg-amber-400 text-slate-950 font-black shadow'
                : 'bg-slate-800/80 text-slate-400 hover:text-white'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Users List */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pr-1">
        {filteredUsers.length === 0 ? (
          <div className="text-center py-10 text-slate-500 text-xs rounded-2xl bg-slate-950/40 border border-slate-800/60">
            Seçili filtre veya arama kriterine uygun üye bulunamadı.
          </div>
        ) : (
          filteredUsers.map((u) => {
            const isCurrent = u.id === currentUserId;
            const cleanPhone = u.phone ? u.phone.replace(/[^\d]/g, '') : '';
            const waNumber = cleanPhone.startsWith('0') ? '90' + cleanPhone.slice(1) : cleanPhone;
            const daysLeft =
              u.isVip && u.vipExpiresAt
                ? Math.max(0, Math.ceil((u.vipExpiresAt - now) / (24 * 3600 * 1000)))
                : null;

            return (
              <div
                key={u.id}
                className={`p-3 rounded-2xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  isCurrent
                    ? 'bg-amber-500/10 border-amber-400/40'
                    : 'bg-slate-950/65 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                {/* Left Identity & Meta */}
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                      u.isVip
                        ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-md shadow-amber-400/20'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {u.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-white text-xs truncate">{u.name}</span>
                      {u.role === 'admin' && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/30 inline-flex items-center gap-0.5">
                          <ShieldCheck className="w-2.5 h-2.5" />
                          ADMİN
                        </span>
                      )}
                      {u.authProvider === 'google' && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                          Google/Sosyal
                        </span>
                      )}
                      {u.authProvider === 'whatsapp_otp' && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          OTP
                        </span>
                      )}
                      {u.isVip ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-400/20 text-amber-300 border border-amber-400/30">
                          👑 {u.vipPlan || 'VIP'}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400">
                          Free
                        </span>
                      )}
                      {(u.referralCount || 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30 inline-flex items-center gap-0.5">
                          <Gift className="w-2.5 h-2.5" />
                          {u.referralCount} Davet
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400 truncate">{u.email}</div>

                    <div className="flex items-center flex-wrap gap-2 pt-0.5 text-[10px]">
                      {u.phone ? (
                        <>
                          <span className="font-mono text-emerald-400 font-bold">{u.phone}</span>
                          <a
                            href={`https://wa.me/${waNumber}?text=Merhaba%20${encodeURIComponent(u.name)}%2C%20ProAnaliz%20AI%20destek%20ekibinden%20yaz%C4%B1yorum.`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 font-bold border border-emerald-500/30 transition-colors"
                          >
                            <MessageCircle className="w-2.5 h-2.5" />
                            <span>WhatsApp</span>
                          </a>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenEditModal(u)}
                          className="text-slate-500 hover:text-amber-300 underline cursor-pointer"
                        >
                          + Telefon Ekle
                        </button>
                      )}

                      {daysLeft !== null && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            daysLeft <= 3 ? 'text-rose-400' : 'text-slate-400'
                          }`}
                        >
                          <Clock className="w-2.5 h-2.5" />
                          {daysLeft} gün kaldı
                        </span>
                      )}

                      {u.lastLoginAt && (
                        <span className="text-slate-500">
                          Son giriş: {new Date(u.lastLoginAt).toLocaleDateString('tr-TR')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Action Strip */}
                <div className="flex items-center gap-1.5 self-end lg:self-center shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onGiveVip(u.id, 7, '7 Gün Hediye VIP')}
                    className="px-2 py-1 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 border border-amber-400/25 text-[10px] font-bold transition-colors cursor-pointer"
                  >
                    +7G
                  </button>
                  <button
                    type="button"
                    onClick={() => onGiveVip(u.id, 30, 'Aylık VIP')}
                    className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-[10px] font-black transition-colors cursor-pointer"
                  >
                    +30G
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenEditModal(u)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-amber-400/50 text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                    title="Üye Bilgisi, VIP Süresi, Şifre & Rol Yönetimi"
                  >
                    <UserCog className="w-3.5 h-3.5 text-amber-400" />
                    <span>Düzenle</span>
                  </button>

                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => onRequestDeleteUser(u)}
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-colors cursor-pointer"
                      title="Kullanıcıyı Sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
