// src/components/AdminModal.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldCheck,
  Users,
  Crown,
  Gift,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Server,
  MessageCircle,
  Lock,
  Layers,
  Sparkles,
  DollarSign,
  Radio,
  Plus,
  Clock,
  Send,
  Cpu,
  Megaphone,
  History,
  Save,
  Globe,
  LifeBuoy,
  Video,
  LayoutDashboard,
} from 'lucide-react';
import {
  User,
  EditorCoupon,
  SupportTicket,
  fetchAdminStatsApi,
  fetchAdminUsersApi,
  updateUserVipApi,
  updateUserRoleApi,
  updateUserDetailsApi,
  deleteUserApi,
  fetchAdminPromosApi,
  createPromoCodeApi,
  deletePromoCodeApi,
  fetchEditorCouponsApi,
  saveEditorCouponApi,
  deleteEditorCouponApi,
  triggerAutoCouponRolloverApi,
  fetchServicesHealthApi,
  fetchAnnouncementApi,
  saveAnnouncementApi,
  adminResetUserPasswordApi,
  updateOwnProfileApi,
  fetchAdminSupportTicketsApi,
  updateAdminSupportTicketApi,
} from '../utils/authHelper';
import { Match } from '../types';
import { getEditorMatchEvaluation } from '../utils/editorCouponHelper';
import {
  AdminConfirmDialog,
  AdminUserEditModal,
  AdminOwnPasswordModal,
  ConfirmDialogState,
} from './admin/AdminDialogs';
import { AdminOverviewTab } from './admin/AdminOverviewTab';
import { AdminUsersTab } from './admin/AdminUsersTab';

type AdminTab =
  | 'overview'
  | 'users'
  | 'tickets'
  | 'finance'
  | 'editor_coupons'
  | 'announcement'
  | 'logs'
  | 'system'
  | 'promos'
  | 'tiers';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onRefreshBulletin?: () => void;
  allMatches?: Match[];
  onOpenAdminAICoPilot?: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onRefreshBulletin,
  allMatches = [],
  onOpenAdminAICoPilot,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [promos, setPromos] = useState<any[]>([]);
  const [editorCoupons, setEditorCoupons] = useState<EditorCoupon[]>([]);
  const [servicesHealth, setServicesHealth] = useState<any>(null);
  const [actionMessage, setActionMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Dialog states (zero browser prompt/confirm/alert)
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isOwnPassOpen, setIsOwnPassOpen] = useState(false);

  // Support Tickets State
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all');
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);

  // Announcement CMS state
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementMode, setAnnouncementMode] = useState<'auto' | 'manual'>('auto');
  const [announcementVariant, setAnnouncementVariant] = useState<'gold' | 'emerald' | 'rose' | 'blue'>('gold');
  const [announcementLink, setAnnouncementLink] = useState('');
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);

  // New promo state
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoDays, setNewPromoDays] = useState(7);
  const [newPromoLabel, setNewPromoLabel] = useState('Yönetici Kampanyası');

  // Editor Coupon Form State
  const [isAddingCoupon, setIsAddingCoupon] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponTitle, setCouponTitle] = useState('👑 YÖNETİCİ ŞEREF KUPONU');
  const [couponSubtitle, setCouponSubtitle] = useState('Yönetici Masası Özel Tercihleri & AI Analizi');
  const [couponCategory, setCouponCategory] = useState<'football' | 'horses' | 'stocks'>('football');
  const [couponConfidence, setCouponConfidence] = useState(92);
  const [couponIsVipOnly, setCouponIsVipOnly] = useState(true);
  const [couponMatches, setCouponMatches] = useState<
    Array<{
      homeTeam: string;
      awayTeam: string;
      league: string;
      matchTime: string;
      matchDate: string;
      prediction: string;
      odds: number;
      confidence: number;
      reason: string;
    }>
  >([
    {
      homeTeam: 'Fransa',
      awayTeam: 'Türkiye',
      league: 'UEFA Uluslar Ligi',
      matchTime: '22:45',
      matchDate: 'Bugün',
      prediction: '2.5 ÜST & KG VAR',
      odds: 1.75,
      confidence: 93,
      reason: 'A Milli Takım hücum temposu ve Fransa ofansif gücü en az 3 golü işaret ediyor.',
    },
    {
      homeTeam: 'İspanya',
      awayTeam: 'İngiltere',
      league: 'UEFA Uluslar Ligi',
      matchTime: '22:45',
      matchDate: 'Bugün',
      prediction: 'MS 1X',
      odds: 1.44,
      confidence: 90,
      reason: 'İspanya saha avantajı ve pas organizasyonuyla galibiyete yakın.',
    },
  ]);

  useEffect(() => {
    if (isOpen && currentUser?.role === 'admin') {
      loadData();
    }
  }, [isOpen, currentUser]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, promosRes, couponsRes, healthRes, annRes, ticketsRes] = await Promise.all([
        fetchAdminStatsApi(),
        fetchAdminUsersApi(),
        fetchAdminPromosApi(),
        fetchEditorCouponsApi(),
        fetchServicesHealthApi(),
        fetchAnnouncementApi(),
        fetchAdminSupportTicketsApi(),
      ]);
      if (statsRes.success) setStats(statsRes.stats);
      if (usersRes.success && usersRes.users) {
        setUsers(usersRes.users);
        setEditingUser((prev) => (prev ? usersRes.users!.find((u) => u.id === prev.id) || null : null));
      }
      if (promosRes.success && promosRes.promos) setPromos(promosRes.promos);
      if (couponsRes.success && couponsRes.coupons) setEditorCoupons(couponsRes.coupons);
      if (healthRes.success && healthRes.health) setServicesHealth(healthRes.health);
      if (ticketsRes?.success && Array.isArray(ticketsRes.tickets)) setTickets(ticketsRes.tickets);
      if (annRes?.success && annRes.announcement) {
        setAnnouncementMode(annRes.announcement.mode || 'auto');
        setAnnouncementText(annRes.announcement.mode === 'manual' ? annRes.announcement.text || '' : '');
        setAnnouncementEnabled(Boolean(annRes.announcement.enabled));
        setAnnouncementVariant(annRes.announcement.variant || 'gold');
        setAnnouncementLink(annRes.announcement.link || '');
      }
    } finally {
      setLoading(false);
    }
  };

  const avgSystemHealth = useMemo(() => {
    const list = servicesHealth?.services;
    if (!Array.isArray(list) || list.length === 0) return null;
    return Math.round(list.reduce((sum: number, s: any) => sum + (Number(s.healthScore) || 0), 0) / list.length);
  }, [servicesHealth]);

  const previewTotalOdds = useMemo(() => {
    return couponMatches.reduce((acc, m) => acc * (Number(m.odds) || 1), 1).toFixed(2);
  }, [couponMatches]);

  if (!isOpen || currentUser?.role !== 'admin') return null;

  const showFeedback = (text: string, isError: boolean = false) => {
    setActionMessage({ text, isError });
    setTimeout(() => setActionMessage(null), 3800);
  };

  const handleUpdateTicketStatus = async (ticketId: string, status: string, reply?: string) => {
    setUpdatingTicketId(ticketId);
    try {
      const res = await updateAdminSupportTicketApi(ticketId, { status, adminReply: reply });
      if (res.success && res.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === ticketId ? res.ticket! : t)));
        showFeedback(`Destek talebi güncellendi (${status})`);
      } else {
        showFeedback(res.error || 'Talep güncellenemedi', true);
      }
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const handleSaveAnnouncement = async () => {
    setSavingAnnouncement(true);
    try {
      const effectiveMode: 'auto' | 'manual' =
        announcementMode === 'manual' && announcementText.trim().length > 0 ? 'manual' : 'auto';
      const res = await saveAnnouncementApi({
        enabled: announcementEnabled,
        mode: effectiveMode,
        text: effectiveMode === 'manual' ? announcementText : '',
        variant: announcementVariant,
        link: announcementLink,
      });
      if (res.success) {
        showFeedback('Site duyurusu kaydedildi ve yayına alındı.');
        loadData();
      } else {
        showFeedback(res.error || 'Duyuru kaydedilemedi', true);
      }
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleGiveVip = async (userId: string, days: number, planName: string) => {
    const res = await updateUserVipApi(userId, days, planName);
    if (res.success && res.user) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user! : u)));
      setEditingUser((prev) => (prev && prev.id === userId ? res.user! : prev));
      showFeedback(days <= 0 ? 'VIP yetkisi kaldırıldı (Free plana geçildi).' : `VIP tanımlandı (+${days} Gün).`);
      loadData();
    } else {
      showFeedback(res.error || 'VIP güncellenemedi', true);
    }
  };

  const handleSaveUserProfile = async (userId: string, data: { name: string; phone: string }) => {
    const res = await updateUserDetailsApi(userId, data);
    if (res.success && res.user) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user! : u)));
      setEditingUser(res.user);
      showFeedback('Üye profil bilgileri güncellendi.');
    } else {
      showFeedback(res.error || 'Profil güncellenemedi', true);
    }
  };

  const handleToggleRole = async (userId: string, currentRole: 'admin' | 'user') => {
    const nextRole = currentRole === 'admin' ? 'user' : 'admin';
    const res = await updateUserRoleApi(userId, nextRole);
    if (res.success && res.user) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user! : u)));
      setEditingUser((prev) => (prev && prev.id === userId ? res.user! : prev));
      showFeedback(`Kullanıcı rolü "${nextRole.toUpperCase()}" olarak değiştirildi.`);
      loadData();
    } else {
      showFeedback(res.error || 'Rol değiştirilemedi', true);
    }
  };

  const handleDeleteUserRequest = (targetUser: User) => {
    if (targetUser.id === currentUser.id) {
      showFeedback('Kendi yönetici hesabınızı silemezsiniz.', true);
      return;
    }
    setConfirmState({
      title: 'Kullanıcıyı Kalıcı Sil',
      message: `"${targetUser.name}" (${targetUser.email}) hesabını kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`,
      confirmLabel: 'Kalıcı Olarak Sil',
      variant: 'danger',
      onConfirm: async () => {
        const res = await deleteUserApi(targetUser.id);
        if (res.success) {
          setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
          showFeedback('Kullanıcı başarıyla silindi.');
          loadData();
        } else {
          showFeedback(res.error || 'Kullanıcı silinemedi', true);
        }
      },
    });
  };

  const handleResetUserPassword = async (userId: string, newPassword: string) => {
    const res = await adminResetUserPasswordApi(userId, newPassword);
    if (res.success) {
      showFeedback('Kullanıcı şifresi başarıyla güncellendi.');
      loadData();
    } else {
      showFeedback(res.error || 'Şifre güncellenemedi', true);
    }
  };

  const handleChangeOwnPasswordSubmit = async (currentPassword: string, newPassword: string) => {
    const res = await updateOwnProfileApi({ currentPassword, newPassword });
    if (res.success) {
      showFeedback('Yönetici şifreniz başarıyla güncellendi.');
      return true;
    }
    showFeedback(res.error || 'Yönetici şifresi güncellenemedi.', true);
    return false;
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoCode.trim()) return;
    const res = await createPromoCodeApi(newPromoCode, newPromoDays, newPromoLabel);
    if (res.success && res.promo) {
      setPromos((prev) => [res.promo, ...prev]);
      setNewPromoCode('');
      showFeedback(`"${res.promo.code}" hediye kodu oluşturuldu.`);
    } else {
      showFeedback(res.error || 'Promosyon kodu oluşturulamadı', true);
    }
  };

  const handleDeletePromoRequest = (code: string) => {
    setConfirmState({
      title: 'Promosyon Kodunu Sil',
      message: `"${code}" promosyon kodunu kaldırmak istediğinize emin misiniz?`,
      confirmLabel: 'Kodu Sil',
      variant: 'danger',
      onConfirm: async () => {
        const res = await deletePromoCodeApi(code);
        if (res.success) {
          setPromos((prev) => prev.filter((p) => p.code !== code));
          showFeedback(`"${code}" kodu silindi.`);
        } else {
          showFeedback(res.error || 'Kod silinemedi', true);
        }
      },
    });
  };

  const handleExportCsv = () => {
    if (users.length === 0) return;
    const headers = [
      'ID',
      'Ad Soyad',
      'E-Posta',
      'Telefon',
      'İlgi Alanı',
      'Giriş Yöntemi',
      'Rol',
      'VIP Durumu',
      'VIP Bitiş Tarihi',
    ];
    const rows = users.map((u) => [
      u.id,
      `"${u.name}"`,
      u.email,
      u.phone || '',
      u.preferredInterest || 'Genel',
      u.authProvider || 'local',
      u.role,
      u.isVip ? 'VIP' : 'Free',
      u.vipExpiresAt ? new Date(u.vipExpiresAt).toLocaleDateString('tr-TR') : '',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `proanaliz_kullanicilar_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showFeedback('Kullanıcı & Telefon listesi CSV olarak indirildi.');
  };

  const handleAddMatchRow = () => {
    setCouponMatches((prev) => [
      ...prev,
      {
        homeTeam: '',
        awayTeam: '',
        league: 'Süper Lig',
        matchTime: '20:00',
        matchDate: 'Bugün',
        prediction: 'MS 1',
        odds: 1.65,
        confidence: 88,
        reason: '',
      },
    ]);
  };

  const handleRemoveMatchRow = (index: number) => {
    if (couponMatches.length <= 1) {
      showFeedback('Kuponda en az 1 maç bulunmalıdır.', true);
      return;
    }
    setCouponMatches((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveEditorCoupon = async () => {
    if (!couponTitle.trim()) {
      showFeedback('Lütfen kupon başlığı girin.', true);
      return;
    }
    const invalid = couponMatches.some((m) => !m.homeTeam.trim() || !m.awayTeam.trim() || !m.prediction.trim());
    if (invalid) {
      showFeedback('Maçlardaki ev sahibi, deplasman ve tahmin alanlarını doldurunuz.', true);
      return;
    }

    const res = await saveEditorCouponApi({
      ...(editingCouponId ? { id: editingCouponId } : {}),
      title: couponTitle,
      subtitle: couponSubtitle,
      category: couponCategory,
      confidence: couponConfidence,
      isVipOnly: couponIsVipOnly,
      matches: couponMatches.map((m, i) => ({
        id: `m_ed_${Date.now()}_${i}`,
        ...m,
      })),
    });

    if (res.success && res.coupon) {
      setEditorCoupons((prev) => [res.coupon!, ...prev.filter((c) => c.id !== res.coupon!.id)]);
      setIsAddingCoupon(false);
      setEditingCouponId(null);
      showFeedback(editingCouponId ? 'Yönetici kuponu güncellendi.' : 'Yönetici kuponu yayına alındı.');
    } else {
      showFeedback(res.error || 'Kupon kaydedilemedi', true);
    }
  };

  const handleDeleteEditorCouponRequest = (c: EditorCoupon) => {
    setConfirmState({
      title: 'Kuponu Yayından Kaldır',
      message: `"${c.title}" başlıklı yönetici kuponunu silmek istediğinize emin misiniz?`,
      confirmLabel: 'Yayından Kaldır',
      variant: 'danger',
      onConfirm: async () => {
        const res = await deleteEditorCouponApi(c.id);
        if (res.success) {
          setEditorCoupons((prev) => prev.filter((item) => item.id !== c.id));
          showFeedback('Kupon yayından kaldırıldı.');
        } else {
          showFeedback(res.error || 'Kupon silinemedi', true);
        }
      },
    });
  };

  const handleGenerateTodayCoupon = async () => {
    setLoading(true);
    const autoRes = await triggerAutoCouponRolloverApi();
    if (autoRes.success && autoRes.coupon) {
      setLoading(false);
      setEditorCoupons((prev) => [autoRes.coupon!, ...prev.filter((c) => c.id !== autoRes.coupon!.id)]);
      showFeedback('Bugünün AI VIP Yönetici Kuponu oluşturuldu ve yayına alındı.');
      return;
    }

    const candidates = (allMatches || []).filter(
      (m) => m.status === 'upcoming' && m.odds && (m.odds.ms1 || m.odds.over25 || m.odds.bttsYes)
    );
    if (candidates.length === 0) {
      setLoading(false);
      showFeedback('Bültende uygun aktif maç bulunamadı.', true);
      return;
    }
    const selectedMatches = candidates.slice(0, 3).map((m, idx) => ({
      id: m.id,
      homeTeam: m.homeTeam.name,
      awayTeam: m.awayTeam.name,
      league: m.league || 'Lig',
      matchTime: m.time || '20:00',
      matchDate: 'Bugün',
      prediction: m.odds?.over25 && m.odds.over25 <= 1.65 ? '2.5 ÜST' : m.odds?.ms1 && m.odds.ms1 <= 1.6 ? 'MS 1' : '1X Çifte Şans',
      odds: m.odds?.over25 && m.odds.over25 <= 1.65 ? m.odds.over25 : m.odds?.ms1 && m.odds.ms1 <= 1.6 ? m.odds.ms1 : 1.35,
      confidence: 90 - idx * 2,
      reason: `${m.homeTeam.name} iç saha performansı ve istatistiksel üstünlüğüyle öne çıkıyor.`,
    }));

    const res = await saveEditorCouponApi({
      title: '👑 GÜNÜN YÖNETİCİ ŞEREF KUPONU',
      subtitle: 'Yönetici Masası & AI En Yüksek Güven Tercihleri',
      category: 'football',
      confidence: 93,
      isVipOnly: true,
      matches: selectedMatches,
    });
    setLoading(false);
    if (res.success && res.coupon) {
      setEditorCoupons((prev) => [res.coupon!, ...prev.filter((c) => c.id !== res.coupon!.id)]);
      showFeedback('Bugünün AI VIP Yönetici Kuponu yayına alındı.');
    } else {
      showFeedback(res.error || 'Kupon oluşturulamadı', true);
    }
  };

  const openTicketsCount = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;

  const navGroups: Array<{
    group: string;
    items: Array<{
      id: AdminTab;
      label: string;
      icon: React.ReactNode;
      badge?: string;
      badgeTone?: 'rose' | 'amber' | 'slate';
    }>;
  }> = [
    {
      group: 'Genel & CRM',
      items: [
        { id: 'overview', label: 'Kokpit Özeti', icon: <LayoutDashboard className="w-4 h-4" /> },
        {
          id: 'users',
          label: 'Kullanıcılar & CRM',
          icon: <Users className="w-4 h-4" />,
          badge: String(users.length),
          badgeTone: 'slate',
        },
        {
          id: 'tickets',
          label: 'Destek Masası',
          icon: <LifeBuoy className="w-4 h-4" />,
          badge: openTicketsCount > 0 ? `${openTicketsCount} Yeni` : String(tickets.length),
          badgeTone: openTicketsCount > 0 ? 'rose' : 'slate',
        },
      ],
    },
    {
      group: 'Gelir & İçerik',
      items: [
        {
          id: 'finance',
          label: 'Finans & Gelir',
          icon: <DollarSign className="w-4 h-4" />,
          badge: stats?.expiringSoonCount > 0 ? String(stats.expiringSoonCount) : undefined,
          badgeTone: 'rose',
        },
        {
          id: 'editor_coupons',
          label: 'Editör Kuponları',
          icon: <Crown className="w-4 h-4" />,
          badge: String(editorCoupons.length),
          badgeTone: 'amber',
        },
        {
          id: 'promos',
          label: 'Promosyon Kodları',
          icon: <Gift className="w-4 h-4" />,
          badge: String(promos.length),
          badgeTone: 'slate',
        },
        { id: 'announcement', label: 'Duyuru CMS', icon: <Megaphone className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Sistem & Güvenlik',
      items: [
        { id: 'system', label: 'Bot & Veri Sağlığı', icon: <Radio className="w-4 h-4" /> },
        {
          id: 'logs',
          label: 'Denetim Günlüğü',
          icon: <History className="w-4 h-4" />,
          badge: String(stats?.activityLogs?.length || 0),
          badgeTone: 'slate',
        },
        { id: 'tiers', label: 'Paket Kuralları', icon: <Layers className="w-4 h-4" /> },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in overflow-y-auto no-scrollbar"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-7xl h-[92vh] bg-slate-900/95 border border-slate-800/90 rounded-3xl p-4 sm:p-5 shadow-[0_25px_90px_rgba(0,0,0,0.75)] overflow-hidden my-auto flex flex-col">
        {/* Ambient Glows */}
        <div className="pointer-events-none absolute -top-32 -left-32 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-32 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl" />

        {/* Top Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 shrink-0 relative z-10 gap-3">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-gradient-to-br from-rose-500/20 to-amber-500/20 border border-rose-500/40 text-amber-400 shrink-0">
              <ShieldCheck className="w-5 h-5 text-rose-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-xl font-black text-white truncate">Yönetici (Admin) Kokpiti</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-black border border-rose-500/30">
                  KURUCU &amp; ADMİN
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                Finans &amp; Gelir, Yönetici Kuponları, Canlı Bot Sağlığı ve Üye CRM Yönetimi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenAdminAICoPilot && (
              <button
                onClick={() => {
                  onClose();
                  onOpenAdminAICoPilot();
                }}
                className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-amber-500/25 to-yellow-500/25 hover:from-amber-500/35 hover:to-yellow-500/35 text-amber-300 border border-amber-400/50 text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                title="Admin AI Co-Pilot (Gemini) Sohbetini Başlat"
              >
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Admin AI Co-Pilot</span>
              </button>
            )}
            <button
              onClick={() => setIsOwnPassOpen(true)}
              className="px-2.5 py-2 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
              title="Kendi Yönetici Şifrenizi Değiştirin"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">Şifremi Değiştir</span>
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Verileri Yenile"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              aria-label="Kapat"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action Feedback Toast */}
        {actionMessage && (
          <div
            className={`mt-2.5 p-2.5 rounded-xl text-xs font-bold text-center flex items-center justify-center gap-2 shrink-0 relative z-10 ${
              actionMessage.isError
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            }`}
          >
            {actionMessage.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{actionMessage.text}</span>
          </div>
        )}

        {/* Quick KPI Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-3 shrink-0 relative z-10">
          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800/80">
            <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-400" />
              <span>Toplam Kayıtlı</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-white mt-0.5 font-mono">
              {stats?.totalUsers || users.length || 0}
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800/80">
            <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span>Aktif VIP Üye</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-amber-400 mt-0.5 font-mono">
              {stats?.vipUsers || users.filter((u) => u.isVip).length || 0}
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800/80">
            <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tahmini Aylık MRR</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-emerald-400 font-mono mt-0.5">
              ₺{(stats?.estimatedMrr || 0).toLocaleString('tr-TR')}
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800/80">
            <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-purple-400" />
              <span>Sistem Sağlığı</span>
            </div>
            <div className="text-xs font-mono font-bold text-emerald-400 mt-1 flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  servicesHealth?.status === 'operational' || avgSystemHealth === null
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-amber-400'
                }`}
              />
              <span>
                {avgSystemHealth !== null
                  ? `%${avgSystemHealth} Çevrimiçi • ${servicesHealth?.server?.memoryMb || 0}MB`
                  : 'Kontrol Ediliyor...'}
              </span>
            </div>
          </div>
        </div>

        {/* Mobile Horizontal Pill Navigation */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 mb-2.5 border-b border-slate-800 shrink-0 relative z-10">
          {navGroups.flatMap((g) => g.items).map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`px-2.5 py-1.5 rounded-xl font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'bg-amber-400 text-slate-950 font-black shadow'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                    activeTab === item.id
                      ? 'bg-slate-950/20 text-slate-950'
                      : item.badgeTone === 'rose'
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Main Workspace Split: Desktop Left Sidebar + Content */}
        <div className="flex-1 min-h-0 flex gap-4 relative z-10 overflow-hidden">
          {/* Desktop Vertical Sidebar */}
          <aside className="hidden md:flex flex-col w-60 shrink-0 rounded-2xl bg-slate-950/65 border border-slate-800/80 p-3 overflow-y-auto no-scrollbar justify-between">
            <div className="space-y-4">
              {navGroups.map((group) => (
                <div key={group.group} className="space-y-1">
                  <div className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    {group.group}
                  </div>
                  {group.items.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                          isActive
                            ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/15'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900/90'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0 truncate">
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                              isActive
                                ? 'bg-slate-950/20 text-slate-950'
                                : item.badgeTone === 'rose'
                                ? 'bg-rose-500 text-white'
                                : item.badgeTone === 'amber'
                                ? 'bg-amber-400/20 text-amber-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="pt-3 mt-3 border-t border-slate-800/80">
              <a
                href="/video-ad.html"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full px-3 py-2 rounded-xl font-black text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-500/20 to-sky-500/20 border border-purple-500/40 text-purple-300 hover:text-white"
                title="Instagram Reels & TikTok 3D Reklam Stüdyosu (Yeni Sekmede Aç)"
              >
                <Video className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span className="truncate">3D Reklam Stüdyosu ↗</span>
              </a>
            </div>
          </aside>

          {/* Active Tab Workspace */}
          <div className="flex-1 min-w-0 flex flex-col min-h-0 overflow-hidden">
            {activeTab === 'overview' && (
              <AdminOverviewTab
                users={users}
                stats={stats}
                tickets={tickets}
                servicesHealth={servicesHealth}
                loading={loading}
                onNavigateTab={setActiveTab}
                onGenerateTodayCoupon={handleGenerateTodayCoupon}
                onRefreshBulletin={
                  onRefreshBulletin
                    ? () => {
                        onRefreshBulletin();
                        showFeedback('Bülten ve maç formları zorla yenileniyor...');
                      }
                    : undefined
                }
                onExportCsv={handleExportCsv}
                onOpenAdminAICoPilot={
                  onOpenAdminAICoPilot
                    ? () => {
                        onClose();
                        onOpenAdminAICoPilot();
                      }
                    : undefined
                }
              />
            )}

            {activeTab === 'users' && (
              <AdminUsersTab
                users={users}
                currentUserId={currentUser.id}
                onExportCsv={handleExportCsv}
                onGiveVip={handleGiveVip}
                onOpenEditModal={(u) => setEditingUser(u)}
                onRequestDeleteUser={handleDeleteUserRequest}
              />
            )}

            {/* SUPPORT TICKETS */}
            {activeTab === 'tickets' && (
              <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex items-center gap-1.5 mb-3 shrink-0 flex-wrap">
                  {[
                    { id: 'all' as const, label: `Tümü (${tickets.length})`, activeCls: 'bg-amber-400 text-slate-950 font-black' },
                    { id: 'open' as const, label: `Açık (${tickets.filter((t) => t.status === 'open').length})`, activeCls: 'bg-rose-500 text-white font-black' },
                    { id: 'in_progress' as const, label: `İnceleniyor (${tickets.filter((t) => t.status === 'in_progress').length})`, activeCls: 'bg-sky-500 text-white font-black' },
                    { id: 'resolved' as const, label: `Çözüldü (${tickets.filter((t) => t.status === 'resolved').length})`, activeCls: 'bg-emerald-500 text-slate-950 font-black' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setTicketFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        ticketFilter === f.id ? f.activeCls : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1 text-xs">
                  {(() => {
                    const filteredTickets = tickets.filter((t) => ticketFilter === 'all' || t.status === ticketFilter);
                    if (filteredTickets.length === 0) {
                      return (
                        <div className="p-8 text-center text-slate-500 rounded-2xl bg-slate-950/60 border border-slate-800">
                          Bu filtreye uygun destek talebi bulunamadı.
                        </div>
                      );
                    }
                    return filteredTickets.map((t) => {
                      const replyText = replyTextMap[t.id] ?? (t.adminReply || '');
                      return (
                        <div key={t.id} className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] text-slate-500">#{t.id}</span>
                              <span className="font-black text-white text-sm">{t.subject}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-amber-300 uppercase">
                                {t.category}
                              </span>
                            </div>
                            <select
                              value={t.status}
                              disabled={updatingTicketId === t.id}
                              onChange={(e) => handleUpdateTicketStatus(t.id, e.target.value, replyText)}
                              className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white cursor-pointer"
                            >
                              <option value="open">Açık (Yeni)</option>
                              <option value="in_progress">İnceleniyor</option>
                              <option value="resolved">Çözüldü</option>
                              <option value="closed">Kapatıldı</option>
                            </select>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/60 text-[11px]">
                            <div>
                              <span className="text-slate-500 block">Gönderen:</span>
                              <span className="font-bold text-slate-200">{t.name}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">E-Posta:</span>
                              <a href={`mailto:${t.email}`} className="text-amber-400 hover:underline">
                                {t.email}
                              </a>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Telefon / WhatsApp:</span>
                              {t.phone ? (
                                <a
                                  href={`https://wa.me/${t.phone.replace(/[^\d]/g, '')}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-emerald-400 hover:underline flex items-center gap-1 font-mono"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  <span>{t.phone}</span>
                                </a>
                              ) : (
                                <span className="text-slate-600">Belirtilmedi</span>
                              )}
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs leading-relaxed">
                            {t.message}
                          </div>

                          <div className="pt-2 space-y-2 border-t border-slate-800/80">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-amber-400 flex items-center gap-1">
                                <Send className="w-3 h-3" />
                                <span>Yönetici Cevabı</span>
                              </span>
                              {t.repliedAt && (
                                <span className="text-slate-500 text-[10px]">
                                  Son cevap: {new Date(t.repliedAt).toLocaleString('tr-TR')}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                placeholder="Kullanıcıya iletilecek yönetici yanıtı..."
                                value={replyText}
                                onChange={(e) => setReplyTextMap((prev) => ({ ...prev, [t.id]: e.target.value }))}
                                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:border-amber-400"
                              />
                              <button
                                type="button"
                                disabled={updatingTicketId === t.id || !replyText.trim()}
                                onClick={() =>
                                  handleUpdateTicketStatus(t.id, t.status === 'open' ? 'in_progress' : t.status, replyText)
                                }
                                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                {updatingTicketId === t.id ? 'Kaydediliyor...' : 'Cevabı Kaydet'}
                              </button>
                              {t.status !== 'resolved' && (
                                <button
                                  type="button"
                                  disabled={updatingTicketId === t.id}
                                  onClick={() => handleUpdateTicketStatus(t.id, 'resolved', replyText)}
                                  className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Çözüldü</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            {/* FINANCE & REVENUE */}
            {activeTab === 'finance' && (
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 pr-1 text-xs text-slate-300">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-500/15 to-slate-950 border border-emerald-500/30 space-y-1">
                    <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">Aylık Tahmini MRR</span>
                    <div className="text-2xl font-black text-white font-mono">
                      ₺{(stats?.estimatedMrr || 0).toLocaleString('tr-TR')}
                    </div>
                    <div className="text-[10px] text-slate-400">Aktif {stats?.vipUsers || 0} VIP aboneden üretilen düzenli ciro</div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/15 to-slate-950 border border-amber-500/30 space-y-1">
                    <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider">Tahmini Toplam Hacim</span>
                    <div className="text-2xl font-black text-amber-300 font-mono">
                      ₺{(stats?.totalRevenue || 0).toLocaleString('tr-TR')}
                    </div>
                    <div className="text-[10px] text-slate-400">Kullanıcı başına LTV tahmini ile kümülatif hacim</div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-blue-500/15 to-slate-950 border border-blue-500/30 space-y-1">
                    <span className="text-[10px] font-black uppercase text-blue-400 tracking-wider">VIP Dönüşüm Oranı</span>
                    <div className="text-2xl font-black text-blue-300 font-mono">
                      %{stats?.totalUsers ? Math.round(((stats?.vipUsers || 0) / stats.totalUsers) * 100) : 0}
                    </div>
                    <div className="text-[10px] text-slate-400">Toplam {stats?.totalUsers || 0} kayıtlı kullanıcı içindeki payı</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-rose-500/20 text-rose-400">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-black text-white text-xs sm:text-sm">3 Gün İçinde Süresi Bitecek VIP Üyeler</h3>
                        <p className="text-[10px] text-slate-400">Tek tıkla indirimli WhatsApp yenileme teklifi gönderin.</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                      {stats?.expiringSoonCount || 0} Üye
                    </span>
                  </div>

                  {stats?.expiringSoonUsers && stats.expiringSoonUsers.length > 0 ? (
                    <div className="space-y-2 pt-1">
                      {stats.expiringSoonUsers.map((u: any) => {
                        const cleanPhone = u.phone ? u.phone.replace(/[^\d]/g, '') : null;
                        const waNumber = cleanPhone?.startsWith('0') ? '90' + cleanPhone.slice(1) : cleanPhone || '';
                        const daysLeft = Math.max(1, Math.ceil((u.vipExpiresAt - Date.now()) / (24 * 3600 * 1000)));
                        return (
                          <div
                            key={u.id}
                            className="p-2.5 rounded-xl bg-slate-900 border border-rose-500/30 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-bold text-white text-xs">{u.name}</div>
                              <div className="text-[10px] text-slate-400">
                                {u.phone || u.email} • <span className="text-rose-400 font-bold">{daysLeft} gün kaldı</span>
                              </div>
                            </div>
                            {u.phone ? (
                              <a
                                href={`https://wa.me/${waNumber}?text=Merhaba%20${encodeURIComponent(u.name)}%2C%20ProAnaliz%20AI%20VIP%20%C3%BCyeli%C4%9Finiz%20${daysLeft}%20g%C3%BCn%20i%C3%A7inde%20sona%20eriyor.%20Bug%C3%BCne%20%C3%B6zel%20%2530%20yenileme%20f%C4%B1rsat%C4%B1n%C4%B1%20ka%C3%A7%C4%B1rmay%C4%B1n!`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] flex items-center gap-1"
                              >
                                <Send className="w-3 h-3" />
                                <span>WhatsApp Teklifi</span>
                              </a>
                            ) : (
                              <span className="text-[10px] text-slate-500 italic">Telefon yok</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-900/40 text-center text-slate-500 text-xs">
                      Şu an süresi bitmek üzere olan acil kullanıcı bulunmuyor.
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                  <h3 className="font-black text-amber-300 text-xs uppercase tracking-wider">Aktif VIP Fiyatlandırma Politikası</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Haftalık VIP:</div>
                      <div className="font-black text-white text-sm">350 ₺ / Hafta</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Aylık VIP (Popüler):</div>
                      <div className="font-black text-amber-400 text-sm">990 ₺ / Ay</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Sezonluk / Yıllık VIP:</div>
                      <div className="font-black text-emerald-400 text-sm">4.900 ₺ / Sezon</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* EDITOR CURATED COUPONS */}
            {activeTab === 'editor_coupons' && (
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1 text-xs text-slate-300">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
                  <div>
                    <h3 className="font-black text-white text-xs sm:text-sm flex items-center gap-2">
                      <Crown className="w-4 h-4 text-amber-400" />
                      <span>Yönetici &amp; Editör Özel Kuponları</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Buradaki kuponlar Kuponlar sekmesinin en başında altın rozetle sergilenir.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleGenerateTodayCoupon}
                      disabled={loading}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI Kupon Yayınla</span>
                    </button>

                    <button
                      onClick={() => {
                        if (isAddingCoupon) {
                          setIsAddingCoupon(false);
                          setEditingCouponId(null);
                        } else {
                          setEditingCouponId(null);
                          setIsAddingCoupon(true);
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isAddingCoupon ? 'İptal' : 'Yeni Kupon Ekle'}</span>
                    </button>
                  </div>
                </div>

                {isAddingCoupon && (
                  <div className="p-4 rounded-2xl bg-gradient-to-b from-amber-500/10 to-slate-950 border border-amber-400/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-amber-300 text-sm">
                        {editingCouponId ? 'Kuponu Düzenle (Üzerine Kaydet)' : 'Yeni Yönetici Kuponu Oluştur'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 font-mono font-black text-amber-300 text-[11px]">
                        Toplam Oran: {previewTotalOdds}x
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">Kupon Başlığı</label>
                        <input
                          type="text"
                          value={couponTitle}
                          onChange={(e) => setCouponTitle(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-hidden focus:border-amber-400"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">Alt Açıklama</label>
                        <input
                          type="text"
                          value={couponSubtitle}
                          onChange={(e) => setCouponSubtitle(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-hidden focus:border-amber-400"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">Güven (%)</label>
                        <input
                          type="number"
                          min="50"
                          max="99"
                          value={couponConfidence}
                          onChange={(e) => setCouponConfidence(Number(e.target.value))}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-hidden focus:border-amber-400"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">Kategori</label>
                        <select
                          value={couponCategory}
                          onChange={(e: any) => setCouponCategory(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-hidden focus:border-amber-400"
                        >
                          <option value="football">Futbol (İddaa)</option>
                          <option value="horses">At Yarışı (TJK)</option>
                          <option value="stocks">Borsa &amp; Kripto</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">Erişim</label>
                        <select
                          value={couponIsVipOnly ? 'vip' : 'free'}
                          onChange={(e) => setCouponIsVipOnly(e.target.value === 'vip')}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-hidden focus:border-amber-400"
                        >
                          <option value="vip">VIP Özel</option>
                          <option value="free">Herkese Açık</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-xs">Kupon Maçları ({couponMatches.length})</span>
                        <button
                          type="button"
                          onClick={handleAddMatchRow}
                          className="text-[11px] text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
                        >
                          + Maç Ekle
                        </button>
                      </div>

                      {couponMatches.map((m, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between pb-1 border-b border-slate-800/60 text-[11px]">
                            <span className="font-bold text-amber-400">Maç #{idx + 1}</span>
                            {allMatches && allMatches.length > 0 && (
                              <select
                                className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 text-[10px] font-bold cursor-pointer max-w-[240px] truncate"
                                onChange={(e) => {
                                  const found = allMatches.find((x) => String(x.id) === String(e.target.value));
                                  if (found) {
                                    setCouponMatches((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              homeTeam: found.homeTeam.name,
                                              awayTeam: found.awayTeam.name,
                                              league: found.league || 'Lig',
                                              matchTime: found.time || '20:00',
                                              matchDate: 'Bugün',
                                              prediction:
                                                found.odds?.over25 && found.odds.over25 <= 1.65
                                                  ? '2.5 ÜST'
                                                  : found.odds?.ms1 && found.odds.ms1 <= 1.65
                                                  ? 'MS 1'
                                                  : '1X Çifte Şans',
                                              odds: found.odds?.ms1 || found.odds?.over25 || 1.65,
                                              confidence: 90,
                                              reason: `${found.homeTeam.name} form analizi ve model olasılıklarıyla öne çıkıyor.`,
                                            }
                                          : item
                                      )
                                    );
                                  }
                                }}
                                defaultValue=""
                              >
                                <option value="" disabled>
                                  Bültenden Maç Seç...
                                </option>
                                {allMatches.slice(0, 100).map((match) => (
                                  <option key={match.id} value={match.id}>
                                    {match.time ? `[${match.time}] ` : ''}
                                    {match.homeTeam.name} vs {match.awayTeam.name} ({match.league || 'Lig'})
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            <input
                              type="text"
                              placeholder="Ev Sahibi"
                              value={m.homeTeam}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCouponMatches((prev) => prev.map((item, i) => (i === idx ? { ...item, homeTeam: val } : item)));
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs focus:border-amber-400"
                            />
                            <input
                              type="text"
                              placeholder="Deplasman"
                              value={m.awayTeam}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCouponMatches((prev) => prev.map((item, i) => (i === idx ? { ...item, awayTeam: val } : item)));
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs focus:border-amber-400"
                            />
                            <input
                              type="text"
                              placeholder="Tahmin (Örn: MS 1)"
                              value={m.prediction}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCouponMatches((prev) => prev.map((item, i) => (i === idx ? { ...item, prediction: val } : item)));
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs focus:border-amber-400"
                            />
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.05"
                                placeholder="Oran"
                                value={m.odds}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  setCouponMatches((prev) => prev.map((item, i) => (i === idx ? { ...item, odds: val } : item)));
                                }}
                                className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs focus:border-amber-400 font-mono"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveMatchRow(idx)}
                                className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                                title="Maçı Çıkar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingCoupon(false);
                          setEditingCouponId(null);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs cursor-pointer"
                      >
                        Vazgeç
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEditorCoupon}
                        className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shadow-lg shadow-amber-500/20"
                      >
                        {editingCouponId ? 'Değişiklikleri Kaydet' : 'Kuponu Yayına Al'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {editorCoupons.length === 0 ? (
                    <div className="text-center py-8 text-slate-500 text-xs">
                      Henüz yayında bir yönetici kuponu bulunmuyor.
                    </div>
                  ) : (
                    editorCoupons.map((c) => {
                      const evaluatedMatches = c.matches.map((m) => ({
                        match: m,
                        evaluation: getEditorMatchEvaluation(m, allMatches, new Date()),
                      }));
                      const hasLost = evaluatedMatches.some((x) => x.evaluation.pickStatus === 'lost');
                      const hasLive = evaluatedMatches.some((x) => x.evaluation.pickStatus === 'live');
                      const allWon =
                        evaluatedMatches.length > 0 && evaluatedMatches.every((x) => x.evaluation.pickStatus === 'won');

                      return (
                        <div key={c.id} className="p-3.5 rounded-2xl bg-slate-950/70 border border-amber-500/30 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-black text-white text-sm">{c.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[9px]">
                                  {c.isVipOnly ? 'VIP ÖZEL' : 'HERKESE AÇIK'}
                                </span>
                                {allWon ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black text-[9px] uppercase">
                                    TUTTU
                                  </span>
                                ) : hasLost ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black text-[9px] uppercase">
                                    YATTI
                                  </span>
                                ) : hasLive ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black text-[9px] uppercase animate-pulse flex items-center gap-1">
                                    <Radio className="w-2.5 h-2.5 text-rose-400" />
                                    CANLI
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 font-black text-[9px] uppercase">
                                    BEKLİYOR
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">{c.subtitle}</div>
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="text-right">
                                <div className="text-[10px] text-slate-400">Toplam Oran</div>
                                <div className="text-sm font-black text-amber-400 font-mono">{c.totalOdds}</div>
                              </div>
                              <button
                                onClick={() => {
                                  setEditingCouponId(c.id);
                                  setCouponTitle(c.title);
                                  setCouponSubtitle(c.subtitle || '');
                                  setCouponCategory(c.category || 'football');
                                  setCouponConfidence(c.confidence || 90);
                                  setCouponIsVipOnly(Boolean(c.isVipOnly));
                                  setCouponMatches(
                                    c.matches.map((m) => ({
                                      homeTeam: m.homeTeam,
                                      awayTeam: m.awayTeam,
                                      league: m.league,
                                      matchTime: m.matchTime,
                                      matchDate: m.matchDate || 'Bugün',
                                      prediction: m.prediction,
                                      odds: m.odds,
                                      confidence: m.confidence || 90,
                                      reason: m.reason || '',
                                    }))
                                  );
                                  setIsAddingCoupon(true);
                                  showFeedback('Kupon düzenleme formuna aktarıldı.');
                                }}
                                className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 cursor-pointer"
                                title="Kuponu Düzenle"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteEditorCouponRequest(c)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 cursor-pointer"
                                title="Yayından Kaldır"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                            {evaluatedMatches.map(({ match: m, evaluation }) => (
                              <div
                                key={m.id}
                                className="flex items-center justify-between text-xs py-1 border-b border-slate-800/50 last:border-0 gap-2"
                              >
                                <div>
                                  <div className="text-white font-medium">
                                    {m.homeTeam} - {m.awayTeam}
                                  </div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-2">
                                    <span>{m.league}</span>
                                    {evaluation.matchStatus === 'finished' ? (
                                      <span className="font-mono text-amber-300 font-bold">
                                        MS: {evaluation.homeScore} - {evaluation.awayScore}
                                      </span>
                                    ) : evaluation.matchStatus === 'live' ? (
                                      <span className="font-mono text-rose-400 font-bold animate-pulse">
                                        CANLI: {evaluation.homeScore} - {evaluation.awayScore} ({evaluation.liveMinute || 'Devam'})
                                      </span>
                                    ) : (
                                      <span className="text-slate-500">Başlamadı ({m.matchTime})</span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-amber-300 font-mono text-[11px]">{m.prediction}</span>
                                  <span className="font-mono text-emerald-400 font-bold">{m.odds}</span>
                                  {evaluation.pickStatus === 'won' ? (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-black text-[9px]">
                                      TUTTU
                                    </span>
                                  ) : evaluation.pickStatus === 'lost' ? (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/40 font-black text-[9px]">
                                      YATTI
                                    </span>
                                  ) : evaluation.pickStatus === 'live' && evaluation.liveTendency === 'winning' ? (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black text-[9px]">
                                      TUTUYOR
                                    </span>
                                  ) : evaluation.pickStatus === 'live' && evaluation.liveTendency === 'losing' ? (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black text-[9px]">
                                      ŞUAN TUTMUYOR
                                    </span>
                                  ) : evaluation.pickStatus === 'live' ? (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40 font-black text-[9px] animate-pulse">
                                      CANLI
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-bold text-[9px]">
                                      BEKLİYOR
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* SYSTEM HEALTH */}
            {activeTab === 'system' && (
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1 text-xs text-slate-300">
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                        <Radio className="w-4 h-4 animate-pulse" />
                      </div>
                      <div>
                        <h3 className="font-black text-white text-xs sm:text-sm">Canlı Botlar &amp; Veri Akışı Durumu</h3>
                        <p className="text-[10px] text-slate-400">Tüm dış veri kaynakları ve yapay zeka motorları izleniyor.</p>
                      </div>
                    </div>

                    {onRefreshBulletin && (
                      <button
                        onClick={() => {
                          onRefreshBulletin();
                          showFeedback('Bülten ve maç formları zorla yenileniyor...');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Zorla Senkronize Et</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {servicesHealth?.services?.map((s: any) => (
                      <div key={s.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                            <span className="font-black text-white text-xs">{s.name}</span>
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-black">
                            {s.latencyMs} ms
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-400 flex items-center justify-between">
                          <span>
                            Sağlık Skoru: <strong className="text-emerald-400">%{s.healthScore}</strong>
                          </span>
                          <span>Son Senk: {Math.round((Date.now() - s.lastSync) / 1000)} sn önce</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                  <h3 className="font-black text-purple-400 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Bulut Sunucu Metrikleri (Render Production)</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Uptime (Çalışma Süresi):</div>
                      <div className="font-bold text-white font-mono">
                        {Math.floor((servicesHealth?.server?.uptimeSeconds || 0) / 60)} Dakika
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Bellek (RAM) Tüketimi:</div>
                      <div className="font-bold text-emerald-400 font-mono">
                        {servicesHealth?.server?.memoryMb || 0} MB
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Node Çalışma Ortamı:</div>
                      <div className="font-bold text-blue-300 font-mono">
                        {servicesHealth?.server?.nodeVersion || 'v20.x'} ({servicesHealth?.server?.platform || 'linux'})
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PROMO CODES */}
            {activeTab === 'promos' && (
              <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <form
                  onSubmit={handleCreatePromo}
                  className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 mb-3 shrink-0 flex flex-col sm:flex-row items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder="Kod Adı (Örn: KRAL2026)"
                    value={newPromoCode}
                    onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                    className="w-full sm:w-1/3 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs font-mono uppercase focus:outline-hidden focus:border-amber-400"
                  />
                  <div className="flex items-center gap-1.5 w-full sm:w-1/4">
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={newPromoDays}
                      onChange={(e) => setNewPromoDays(Number(e.target.value))}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-hidden focus:border-amber-400"
                    />
                    <span className="text-[11px] text-slate-400 shrink-0">Gün VIP</span>
                  </div>
                  <input
                    type="text"
                    placeholder="Açıklama"
                    value={newPromoLabel}
                    onChange={(e) => setNewPromoLabel(e.target.value)}
                    className="w-full sm:flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-hidden focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={!newPromoCode.trim()}
                    className="w-full sm:w-auto px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    + Kod Ekle
                  </button>
                </form>

                <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pr-1">
                  {promos.map((p) => (
                    <div
                      key={p.code}
                      className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="px-2.5 py-1 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300 font-mono font-black text-xs">
                          {p.code}
                        </span>
                        <div>
                          <div className="font-bold text-white">{p.label}</div>
                          <div className="text-[10px] text-slate-400">Verilen Süre: {p.days} Gün Full VIP</div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeletePromoRequest(p.code)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-colors cursor-pointer"
                        title="Kodu Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* FREE VS VIP TIERS */}
            {activeTab === 'tiers' && (
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1 text-xs text-slate-300">
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <h3 className="font-black text-white text-sm flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400" />
                    <span>Free (Standart) vs. VIP Üyelik Kullanım Kuralları</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    VIP süresi dolan kullanıcıların hesabı silinmez; otomatik olarak Free (Ücretsiz) plana düşürülür.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-white text-xs uppercase tracking-wider">Free (Ücretsiz) Plan</span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-bold">Herkes Açık</span>
                      </div>
                      <ul className="space-y-1.5 text-[11px] text-slate-400">
                        <li>✓ Tüm liglerin canlı maç bülteni &amp; skorları</li>
                        <li>✓ Temel oranlar, form durumları &amp; puan tablosu</li>
                        <li>✓ <strong>1 Adet Kupon:</strong> Günün İdeal Kuponu açık</li>
                        <li>✓ TJK yarış bülteni ve at listeleri</li>
                        <li>✓ Canlı Döviz, Altın &amp; Borsa genel görünümü</li>
                        <li className="text-rose-400/80">✗ Banko (%85+) &amp; Sürpriz Kuponlar Kilitli</li>
                        <li className="text-rose-400/80">✗ TJK Altılı Robotu Hazır Kuponu Kilitli</li>
                        <li className="text-rose-400/80">✗ Borsa Quant &quot;GÜÇLÜ AL&quot; Sinyalleri Kilitli</li>
                      </ul>
                    </div>

                    <div className="p-3.5 rounded-xl bg-gradient-to-b from-amber-500/10 to-slate-900 border border-amber-400/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-amber-300 text-xs uppercase tracking-wider">👑 VIP Kulübü Üyesi</span>
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">Full Erişim</span>
                      </div>
                      <ul className="space-y-1.5 text-[11px] text-amber-100">
                        <li>★ <strong>Günün Banko Kuponu (%85+ Güvenilirlik)</strong></li>
                        <li>★ <strong>Yüksek Oranlı Sürpriz Kupon</strong></li>
                        <li>★ <strong>TJK Altılı Robotu:</strong> Günün Cazip Banko Tekleri</li>
                        <li>★ <strong>Borsa &amp; Kripto:</strong> Quant &quot;GÜÇLÜ AL&quot; Sinyalleri</li>
                        <li>★ <strong>Sınırsız AI Kupon &amp; Sohbet Robotu</strong></li>
                        <li>★ <strong>Anlık VIP Push Bildirimleri</strong></li>
                        <li className="text-emerald-400 font-bold">★ Reklamsız, öncelikli VIP terminal desteği</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ANNOUNCEMENT CMS */}
            {activeTab === 'announcement' && (
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 pr-1 text-xs text-slate-300">
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
                        <Megaphone className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-black text-white text-xs sm:text-sm">Site Genel Duyurusu &amp; Kayan Yazı CMS</h3>
                        <p className="text-[10px] text-slate-400">Tüm ziyaretçilerin üst bantta göreceği anlık bildirimi yönetin.</p>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700">
                      <input
                        type="checkbox"
                        checked={announcementEnabled}
                        onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                        className="w-4 h-4 rounded text-amber-400 focus:ring-amber-400 cursor-pointer"
                      />
                      <span className={`text-xs font-black ${announcementEnabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                        {announcementEnabled ? '🟢 CANLI YAYINDA' : '⚪ PASİF'}
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAnnouncementMode('auto')}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        announcementMode === 'auto'
                          ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200 ring-1 ring-emerald-400'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="font-black text-xs">Otomatik Dinamik Duyuru</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        Canlı maçlar ve günlük kuponlara göre otomatik güncellenir.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnnouncementMode('manual')}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        announcementMode === 'manual'
                          ? 'bg-amber-400/15 border-amber-400 text-amber-200 ring-1 ring-amber-400'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="font-black text-xs">Manuel Sabit Duyuru</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        Aşağıdaki özel metni tüm kullanıcılara sabit gösterir.
                      </div>
                    </button>
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold block mb-1.5">Duyuru Tema Rengi</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'gold' as const, label: 'Altın VIP', active: 'bg-amber-400/20 border-amber-400 text-amber-300 ring-1 ring-amber-400' },
                        { id: 'emerald' as const, label: 'Kazanç Yeşil', active: 'bg-emerald-500/20 border-emerald-400 text-emerald-300 ring-1 ring-emerald-400' },
                        { id: 'rose' as const, label: 'Önemli / Kırmızı', active: 'bg-rose-500/20 border-rose-400 text-rose-300 ring-1 ring-rose-400' },
                        { id: 'blue' as const, label: 'Bilgi Mavi', active: 'bg-blue-500/20 border-blue-400 text-blue-300 ring-1 ring-blue-400' },
                      ].map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setAnnouncementVariant(v.id)}
                          className={`p-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            announcementVariant === v.id
                              ? v.active
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold block mb-1">Duyuru Metni</label>
                    <textarea
                      rows={2}
                      placeholder="Örn: Günün Banko Kuponu & TJK Cazip Tekleri Eklendi!"
                      value={announcementText}
                      onChange={(e) => setAnnouncementText(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-hidden focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold block mb-1">
                      Tıklanabilir Yönlendirme Linki (Opsiyonel)
                    </label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                      <input
                        type="text"
                        placeholder="https://t.me/proanaliz veya kupon detay linki"
                        value={announcementLink}
                        onChange={(e) => setAnnouncementLink(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-hidden focus:border-amber-400 font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-800">
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Canlı Önizleme:</span>
                    <div
                      className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 shadow-lg ${
                        announcementVariant === 'gold'
                          ? 'bg-gradient-to-r from-amber-500/20 via-amber-400/20 to-amber-500/20 border-amber-400/40 text-amber-200'
                          : announcementVariant === 'emerald'
                          ? 'bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-emerald-500/20 border-emerald-400/40 text-emerald-200'
                          : announcementVariant === 'rose'
                          ? 'bg-gradient-to-r from-rose-500/20 via-pink-500/20 to-rose-500/20 border-rose-400/40 text-rose-200'
                          : 'bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-blue-500/20 border-blue-400/40 text-blue-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-white/20 text-white shrink-0">
                          DUYURU
                        </span>
                        <span className="truncate">
                          {announcementMode === 'auto'
                            ? 'Otomatik Canlı Duyuru: Canlı maçlar ve günlük kupon oranlarına göre otomatik döner.'
                            : announcementText || 'Duyuru metni buraya gelecek...'}
                        </span>
                      </div>
                      {announcementLink && <span className="text-[10px] underline font-black shrink-0">İncele →</span>}
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveAnnouncement}
                      disabled={savingAnnouncement}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs transition-all cursor-pointer shadow-lg shadow-amber-500/25 flex items-center gap-2 disabled:opacity-50"
                    >
                      <Save className={`w-4 h-4 ${savingAnnouncement ? 'animate-spin' : ''}`} />
                      <span>{savingAnnouncement ? 'Kaydediliyor...' : 'Duyuruyu Kaydet & Canlıya Al'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* AUDIT LOGS */}
            {activeTab === 'logs' && (
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1 text-xs text-slate-300">
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400">
                        <History className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-black text-white text-xs sm:text-sm">Canlı Aktivite Günlüğü &amp; Denetim İzi</h3>
                        <p className="text-[10px] text-slate-400">
                          Üye kayıtları, VIP işlemleri, kuponlar ve güvenlik olayları kronolojik listelenir.
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={loadData}
                      className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                      <span>Güncelle</span>
                    </button>
                  </div>

                  <div className="space-y-2 pt-1">
                    {stats?.activityLogs && stats.activityLogs.length > 0 ? (
                      stats.activityLogs.map((log: any) => {
                        const timeStr = log.timestamp
                          ? new Date(log.timestamp).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                          : '';
                        const dateStr = log.timestamp ? new Date(log.timestamp).toLocaleDateString('tr-TR') : '';

                        let badgeColor = 'bg-slate-800 text-slate-300';
                        if (log.type === 'REGISTER') badgeColor = 'bg-blue-500/20 text-blue-300 border border-blue-500/30';
                        else if (log.type === 'VIP_GRANT') badgeColor = 'bg-amber-400/20 text-amber-300 border border-amber-400/30';
                        else if (log.type === 'VIP_REVOKE') badgeColor = 'bg-rose-500/20 text-rose-300 border border-rose-500/30';
                        else if (log.type === 'COUPON_CREATED') badgeColor = 'bg-purple-500/20 text-purple-300 border border-purple-500/30';
                        else if (log.type === 'ANNOUNCEMENT_UPDATE') badgeColor = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
                        else if (log.type === 'USER_DELETE') badgeColor = 'bg-rose-500/20 text-rose-300 border border-rose-500/30';

                        return (
                          <div key={log.id} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${badgeColor}`}>
                                  {log.type}
                                </span>
                                <span className="font-bold text-white text-xs">{log.message}</span>
                              </div>
                              {log.meta && Object.keys(log.meta).length > 0 && (
                                <div className="text-[10px] text-slate-400 font-mono truncate">
                                  {JSON.stringify(log.meta)}
                                </div>
                              )}
                            </div>

                            <div className="text-right shrink-0 text-[10px] text-slate-500 font-mono">
                              <div>{timeStr}</div>
                              <div>{dateStr}</div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-6 text-center text-slate-500 text-xs">
                        Henüz kayıtlı bir denetim aktivitesi bulunmuyor.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* In-App Modal Overlays */}
      <AdminConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />

      <AdminUserEditModal
        user={editingUser}
        isCurrentUser={editingUser?.id === currentUser.id}
        onClose={() => setEditingUser(null)}
        onSaveProfile={handleSaveUserProfile}
        onGrantOrRevokeVip={handleGiveVip}
        onResetPassword={handleResetUserPassword}
        onToggleRole={(userId, role) => {
          if (userId === currentUser.id && role === 'admin') {
            setConfirmState({
              title: 'Admin Yetkisini Kaldır',
              message: 'Kendi yöneticilik yetkinizi kaldırmak istediğinize emin misiniz?',
              confirmLabel: 'Yetkiyi Kaldır',
              variant: 'warning',
              onConfirm: () => handleToggleRole(userId, role),
            });
            return Promise.resolve();
          }
          return handleToggleRole(userId, role);
        }}
      />

      <AdminOwnPasswordModal
        isOpen={isOwnPassOpen}
        onClose={() => setIsOwnPassOpen(false)}
        onSubmit={handleChangeOwnPasswordSubmit}
      />
    </div>
  );
};
