// src/components/admin/AdminOverviewTab.tsx
import React from 'react';
import {
  Users,
  Crown,
  Sparkles,
  RefreshCw,
  Download,
  LifeBuoy,
  Clock,
  Send,
  History,
  ArrowRight,
  Cpu,
  Radio,
  DollarSign,
  Server,
  KeyRound,
  Copy,
} from 'lucide-react';
import { User, SupportTicket, PendingVerificationCode } from '../../utils/authHelper';

interface AdminOverviewTabProps {
  users: User[];
  stats: any;
  tickets: SupportTicket[];
  servicesHealth: any;
  pendingCodes: PendingVerificationCode[];
  loading: boolean;
  onNavigateTab: (tab: any) => void;
  onGenerateTodayCoupon: () => void;
  onRefreshBulletin?: () => void;
  onExportCsv: () => void;
  onOpenAdminAICoPilot?: () => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  users,
  stats,
  tickets,
  servicesHealth,
  pendingCodes,
  loading,
  onNavigateTab,
  onGenerateTodayCoupon,
  onRefreshBulletin,
  onExportCsv,
  onOpenAdminAICoPilot,
}) => {
  const totalUsers = stats?.totalUsers || users.length || 0;
  const vipUsers = stats?.vipUsers || users.filter((u) => u.isVip).length || 0;
  const paidVipCount = stats?.paidVipCount ?? vipUsers;
  const trialVipCount = stats?.trialVipCount ?? 0;
  const freeUsers = Math.max(0, totalUsers - vipUsers);
  const conversionPct = totalUsers > 0 ? Math.round((vipUsers / totalUsers) * 100) : 0;

  const providers = stats?.providers || {
    local: users.filter((u) => !u.authProvider || u.authProvider === 'local').length,
    google: users.filter((u) => u.authProvider === 'google').length,
    whatsapp_otp: users.filter((u) => u.authProvider === 'whatsapp_otp').length,
  };
  const providerTotal = Math.max(1, providers.local + providers.google + providers.whatsapp_otp);

  const openTicketsCount = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;
  const recentLogs = (stats?.activityLogs || []).slice(0, 5);
  const expiringUsers = (stats?.expiringSoonUsers || []).slice(0, 4);

  const avgHealth =
    servicesHealth?.services?.length > 0
      ? Math.round(
          servicesHealth.services.reduce((acc: number, s: any) => acc + (Number(s.healthScore) || 0), 0) /
            servicesHealth.services.length
        )
      : 100;

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 pr-1 text-xs text-slate-300">
      {/* Executive KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-2xl bg-slate-950/75 border border-slate-800/80">
          <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-400" />
            <span>Toplam Kayıtlı</span>
          </div>
          <div className="text-xl font-black text-white mt-0.5 font-mono">{totalUsers}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">{freeUsers} Standart Üye</div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/75 border border-slate-800/80">
          <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span>Aktif VIP Dağılımı</span>
          </div>
          <div className="text-xl font-black text-amber-400 mt-0.5 font-mono">{vipUsers}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {paidVipCount} Ücretli • {trialVipCount} Deneme/Hediye
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/75 border border-slate-800/80">
          <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
            <span>Tahmini Aylık MRR</span>
          </div>
          <div className="text-xl font-black text-emerald-400 font-mono mt-0.5">
            ₺{(stats?.estimatedMrr || 0).toLocaleString('tr-TR')}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Yalnızca ücretli abonelikler</div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/75 border border-slate-800/80">
          <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-purple-400" />
            <span>Sistem Sağlığı</span>
          </div>
          <div className="text-xs font-mono font-bold text-emerald-400 mt-1.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>%{avgHealth} Çevrimiçi</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            RAM: {servicesHealth?.server?.memoryMb || 0} MB
          </div>
        </div>
      </div>

      {/* Pending OTP / Password Reset Codes Queue */}
      {pendingCodes && pendingCodes.length > 0 && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-slate-950/80 to-emerald-500/10 border border-amber-400/35 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-black text-white text-xs sm:text-sm">
                  Bekleyen OTP &amp; Şifre Sıfırlama Kodları ({pendingCodes.length})
                </h3>
                <p className="text-[10px] text-slate-400">
                  Harici SMS/SMTP bağlı değilken doğrulama isteyen üyelere tek tıkla WhatsApp üzerinden iletin.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {pendingCodes.map((item) => {
              const cleanPhone = item.phone ? item.phone.replace(/[^\d]/g, '') : '';
              const waNum = cleanPhone.startsWith('0') ? '90' + cleanPhone.slice(1) : cleanPhone;
              const minsLeft = Math.max(1, Math.ceil((item.expiresAt - Date.now()) / 60000));
              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                          item.type === 'otp'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-400/20 text-amber-300'
                        }`}
                      >
                        {item.type === 'otp' ? 'SMS OTP' : 'ŞİFRE'}
                      </span>
                      <span className="font-bold text-white text-xs truncate">
                        {item.name || item.target}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {item.target} • {minsLeft} dk kaldı
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-1 rounded-lg bg-slate-950 border border-amber-400/40 font-mono font-black text-amber-300 text-xs tracking-widest">
                      {item.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(item.code)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      title="Kodu Kopyala"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {waNum && (
                      <a
                        href={`https://wa.me/${waNum}?text=${encodeURIComponent(
                          `ProAnaliz AI doğrulama kodunuz: ${item.code} (${minsLeft} dakika geçerlidir)`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>İlet</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Action Launchpad */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950/90 via-slate-900/90 to-emerald-950/20 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Hızlı Yönetim Komutları</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Tek tıkla kupon yayınla, canlı bülteni yenile veya kritik CRM akışlarına geç.
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
            <Radio className="w-3 h-3 animate-pulse" />
            <span>Servis Skoru %{avgHealth}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onGenerateTodayCoupon}
            className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 hover:from-emerald-500/30 hover:to-teal-500/20 border border-emerald-500/40 text-left transition-all cursor-pointer disabled:opacity-50"
          >
            <Crown className="w-4 h-4 text-emerald-400 mb-1" />
            <div className="font-black text-white text-[11px]">AI Kupon Yayınla</div>
            <div className="text-[10px] text-emerald-300/80">Günün VIP kuponu</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('users')}
            className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition-all cursor-pointer"
          >
            <Users className="w-4 h-4 text-blue-400 mb-1" />
            <div className="font-black text-white text-[11px]">Üye CRM</div>
            <div className="text-[10px] text-slate-400">{totalUsers} kayıtlı üye</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('tickets')}
            className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition-all cursor-pointer"
          >
            <LifeBuoy className="w-4 h-4 text-rose-400 mb-1" />
            <div className="font-black text-white text-[11px]">Destek Masası</div>
            <div className="text-[10px] text-rose-300">
              {openTicketsCount > 0 ? `${openTicketsCount} açık talep` : 'Tüm talepler yanıtlandı'}
            </div>
          </button>

          {onRefreshBulletin && (
            <button
              type="button"
              onClick={onRefreshBulletin}
              className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-cyan-400 mb-1" />
              <div className="font-black text-white text-[11px]">Bülteni Yenile</div>
              <div className="text-[10px] text-slate-400">Canlı veri senkronu</div>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAdminAICoPilot || onExportCsv}
            className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-400/30 text-left transition-all cursor-pointer"
          >
            {onOpenAdminAICoPilot ? (
              <>
                <Cpu className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-black text-amber-300 text-[11px]">Admin AI Co-Pilot</div>
                <div className="text-[10px] text-slate-400">Gemini yönetici zekası</div>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 text-emerald-400 mb-1" />
                <div className="font-black text-white text-[11px]">CSV Dışa Aktar</div>
                <div className="text-[10px] text-slate-400">Excel üye listesi</div>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Membership Conversion + Auth Channels Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* VIP vs Free Conversion Breakdown */}
        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-black text-white text-xs uppercase tracking-wider">
              Üyelik Dağılımı &amp; VIP Dönüşüm
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 font-mono font-black text-[10px]">
              %{conversionPct} VIP
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500"
              style={{ width: `${conversionPct}%` }}
            />
            <div
              className="h-full bg-slate-700 transition-all duration-500"
              style={{ width: `${100 - conversionPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/20 flex items-center justify-between">
              <span className="text-amber-300 font-bold">VIP Üyeler</span>
              <span className="font-mono font-black text-white">{vipUsers}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 font-bold">Standart (Free)</span>
              <span className="font-mono font-black text-white">{freeUsers}</span>
            </div>
          </div>
        </div>

        {/* Auth Providers Breakdown */}
        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-black text-white text-xs uppercase tracking-wider">
              Giriş Kanalları Analizi
            </span>
            <span className="text-[10px] text-slate-400 font-mono">{totalUsers} hesap</span>
          </div>

          {[
            {
              label: 'E-Posta / Şifre',
              count: providers.local || 0,
              color: 'bg-blue-400',
            },
            {
              label: 'WhatsApp / SMS OTP',
              count: providers.whatsapp_otp || 0,
              color: 'bg-emerald-400',
            },
            {
              label: 'Google / Apple Hızlı',
              count: providers.google || 0,
              color: 'bg-amber-400',
            },
          ].map((row) => {
            const pct = Math.round((row.count / providerTotal) * 100);
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300 font-semibold">{row.label}</span>
                  <span className="font-mono text-white font-bold">
                    {row.count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Feed: Expiring VIP + Recent Audit Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-black text-white text-xs flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-rose-400" />
              <span>Süresi Yaklaşan VIP Üyeler</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('finance')}
              className="text-[10px] text-amber-400 hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
            >
              <span>Tümü</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {expiringUsers.length > 0 ? (
            <div className="space-y-2">
              {expiringUsers.map((u: any) => {
                const daysLeft = Math.max(1, Math.ceil((u.vipExpiresAt - Date.now()) / (24 * 3600 * 1000)));
                const cleanPhone = u.phone ? u.phone.replace(/[^\d]/g, '') : '';
                const waNum = cleanPhone.startsWith('0') ? '90' + cleanPhone.slice(1) : cleanPhone;
                return (
                  <div
                    key={u.id}
                    className="p-2.5 rounded-xl bg-slate-900 border border-rose-500/25 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{u.name}</div>
                      <div className="text-[10px] text-rose-400 font-bold">{daysLeft} gün kaldı</div>
                    </div>
                    {waNum ? (
                      <a
                        href={`https://wa.me/${waNum}?text=Merhaba%20${encodeURIComponent(u.name)}%2C%20ProAnaliz%20AI%20VIP%20%C3%BCyeli%C4%9Finiz%20${daysLeft}%20g%C3%BCn%20i%C3%A7inde%20bitiyor.`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] flex items-center gap-1 shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>Hatırlat</span>
                      </a>
                    ) : (
                      <span className="text-[10px] text-slate-500 truncate">{u.email}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-900/50 text-center text-slate-500 text-[11px]">
              3 gün içinde süresi dolacak acil VIP üye yok.
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-black text-white text-xs flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-blue-400" />
              <span>Son Sistem &amp; Üye Hareketleri</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('logs')}
              className="text-[10px] text-amber-400 hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
            >
              <span>Günlük</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {recentLogs.length > 0 ? (
            <div className="space-y-1.5">
              {recentLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[9px] font-bold shrink-0">
                      {log.type}
                    </span>
                    <span className="text-slate-200 text-[11px] truncate">{log.message}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono shrink-0">
                    {log.timestamp
                      ? new Date(log.timestamp).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-900/50 text-center text-slate-500 text-[11px]">
              Henüz aktivite kaydı yok.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
