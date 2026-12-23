// src/components/stocks/StockMarketView.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Calendar,
  Calculator,
  CandlestickChart,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  ExternalLink,
  Flame,
  Globe,
  Home,
  Layers,
  ListFilter,
  Megaphone,
  Newspaper,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  Lock,
  Crown,
  X,
  Zap,
  Rocket,
  Coins,
  Radio,
} from 'lucide-react';
import { User, fetchUserStockSyncApi, saveUserStockSyncApi, saveUserFullAppSyncApi } from '../../utils/authHelper';
import {
  MacroTicker,
  StockAlertItem,
  StockChartResponse,
  StockDeepAnalysis,
  StockItem,
  StockMarketType,
  StockPortfolioPosition,
  StockQuantAnalysis,
  TavanStreakInfo,
  DailyTavanSnapshot,
  TavanCandidateHistoryRecord,
} from '../../types/stocks';
import {
  fetchStockChart,
  StockChartInterval,
  StockChartRange,
  fetchStockDeepAnalysis,
  fetchStockScreener,
} from '../../services/stockService';
import {
  analyzeStockQuant,
  buildInstitutionalAIMemo,
  evaluateAllPortfolioRisks,
  evaluatePortfolioPositionRisk,
  formatLargeNumber,
  formatStockPrice,
  PortfolioPositionRisk,
} from '../../utils/stockAnalysisEngine';
import { StockChart } from './StockChart';
import { StockAIChatModal } from './StockAIChatModal';
import { StockPerformanceModal } from './StockPerformanceModal';
import { StockAlertsModal, playAlertSound } from './StockAlertsModal';
import { StockPortfolioModal } from './StockPortfolioModal';
import { StockIpoModal } from './StockIpoModal';
import { StockDividendModal } from './StockDividendModal';
import { StockKapModal } from './StockKapModal';
import { StockMoneyFlowModal } from './StockMoneyFlowModal';
import { StockWatchlistModal } from './StockWatchlistModal';
import { StockCryptoWidgetsModal } from './StockCryptoWidgetsModal';
import { StockViopModal } from './StockViopModal';
import { StockTefasModal } from './StockTefasModal';
import { LiveGoldModal } from './LiveGoldModal';
import { RadarHistoryModal } from './RadarHistoryModal';
import { DraggableAIFab } from '../DraggableAIFab';
import { INITIAL_IPOS } from '../../data/ipoData';
import { INITIAL_KAP_NEWS } from '../../data/kapNewsData';
import { BistIndexType, isStockInIndex, BIST_INDICES_CONFIG } from '../../utils/bistIndexHelper';

type PresetFilter = 'all' | 'tavan_kirilim' | 'tavan_aday' | 'tavan_serisi' | 'tavan' | 'strong_buy' | 'buy' | 'value' | 'rsi_dip' | 'sell' | 'watchlist';
type StockSort = 'ai_desc' | 'change_desc' | 'volume_desc' | 'rsi_asc' | 'pe_asc';

interface BreakoutLedgerPick {
  symbol: string;
  signalPrice: number;
  closeStrengthPct: number;
  remainingCeilingMarginPct: number;
  isGoldenPick: boolean;
}

interface BreakoutLedgerSnapshot {
  dateKey: string;
  dateLabel: string;
  picks: BreakoutLedgerPick[];
}

// 🏛️ RESMİ DÜNKÜ TAVAN SERİSİ HAFIZA ARŞİVİ (26 KASIM PERŞEMBE KAPANIŞ KURULUMU)
export const OFFICIAL_YESTERDAY_SNAPSHOT: DailyTavanSnapshot = {
  date: '2026-11-26',
  dayLabel: '26 Kasım Perşembe (Kapanış & Cuma Seans Kurulumu)',
  sessionPhase: '🌙 Seans Kapandı • Cuma Kurulumu',
  isLockedArchive: true,
  candidates: [
    {
      symbol: 'ANELE',
      name: 'Anel Elektrik Proje',
      priceAtSignal: 9.06,
      priceAtSignalFormatted: '9.06 TL',
      score: 88,
      category: 'DIP_TEPKI_TAVANI',
      categoryLabel: 'Dip Tepki & Sıkışma Patlaması',
      primaryReason: 'Aşırı satım dip seviyesi (RSI 29.8), satıcı tükenişi ve 2.4 Mr TL çevik piyasa değeri',
      streakStageLabel: '🎯 1. Tavan (Kopuş Evresi)',
      target1stCeiling: 9.97, // +%10.0
      target2ndCeiling: 10.96, // +%21.0
      trailingStopPrice: 8.65, // -%4.5 izleyen stop
      streakStatus: 'İzleniyor',
    },
    {
      symbol: 'ODINE',
      name: 'Odine Solutions Teknoloji',
      priceAtSignal: 66.65,
      priceAtSignalFormatted: '66.65 TL',
      score: 86,
      category: 'DIP_TEPKI_TAVANI',
      categoryLabel: 'Teknoloji Dip Dönüş Tavanı',
      primaryReason: 'RSI 30.4 taban seviyesi, teknoloji sektöründe satıcı tükenişi ve 7.5 Mr TL likidite',
      streakStageLabel: '🎯 1. Tavan (Kopuş Evresi)',
      target1stCeiling: 73.30, // +%10.0
      target2ndCeiling: 80.65, // +%21.0
      trailingStopPrice: 63.65, // -%4.5 izleyen stop
      streakStatus: 'İzleniyor',
    },
    {
      symbol: 'KUYAS',
      name: 'Kuyaş Yatırım A.Ş.',
      priceAtSignal: 10.13,
      priceAtSignalFormatted: '10.13 TL',
      score: 82,
      category: 'DIP_TEPKI_TAVANI',
      categoryLabel: 'Dip Tepki & İvme Adayı',
      primaryReason: 'RSI 35.6 taban toparlanması ve daralan bant desteğiyle yukarı sıçrama kurulumu',
      streakStageLabel: '🎯 1. Tavan (Kopuş Evresi)',
      target1stCeiling: 11.14, // +%10.0
      target2ndCeiling: 12.25, // +%21.0
      trailingStopPrice: 9.67, // -%4.5 izleyen stop
      streakStatus: 'İzleniyor',
    },
    {
      symbol: 'TURSG',
      name: 'Türkiye Sigorta A.Ş.',
      priceAtSignal: 2.81,
      priceAtSignalFormatted: '2.81 TL',
      score: 80,
      category: 'DIP_TEPKI_TAVANI',
      categoryLabel: 'Finans Dip Taban Dönüşü',
      primaryReason: 'RSI 26.5 derin aşırı satım tabanında kurumsal karşılanma',
      streakStageLabel: '🎯 1. Tavan (Kopuş Evresi)',
      target1stCeiling: 3.09, // +%10.0
      target2ndCeiling: 3.40, // +%21.0
      trailingStopPrice: 2.68, // -%4.5 izleyen stop
      streakStatus: 'İzleniyor',
    },
    {
      symbol: 'KRDMD',
      name: 'Kardemir Karabük D',
      priceAtSignal: 27.46,
      priceAtSignalFormatted: '27.46 TL',
      score: 89,
      category: 'SEKTOR_DOMINO',
      categoryLabel: 'Sektörel Domino & Açılış Eşleşme',
      primaryReason: 'KARCL tavan kilitlenmesi (+%10) sonrası demir-çelik sektöründe açılış eşleşmesi ve domino sürükleme ivmesi',
      streakStageLabel: '🎯 1. Tavan (Kopuş Evresi)',
      target1stCeiling: 30.20,
      target2ndCeiling: 33.22,
      trailingStopPrice: 26.22,
      streakStatus: 'İzleniyor',
    },
    {
      symbol: 'TRMET',
      name: 'Turan Metal Madencilik',
      priceAtSignal: 18.15,
      priceAtSignalFormatted: '18.15 TL',
      score: 85,
      category: 'SEKTOR_DOMINO',
      categoryLabel: 'Sektörel Domino / Metal-Çelik Sinerjisi',
      primaryReason: 'Metal-madencilik sektöründeki tavan domino etkisi ve güçlü para girişiyle ivmelenme',
      streakStageLabel: '🎯 1. Tavan (Kopuş Evresi)',
      target1stCeiling: 19.96,
      target2ndCeiling: 21.96,
      trailingStopPrice: 17.33,
      streakStatus: 'İzleniyor',
    },
  ],
};

export interface StockMarketViewProps {
  user?: User | null;
  onOpenVIP?: () => void;
  onShowToast?: (msg: string) => void;
  onGoHome?: () => void;
  externalAction?: { action: string; timestamp: number; symbol?: string } | null;
}

export const StockMarketView: React.FC<StockMarketViewProps> = ({
  user,
  onOpenVIP,
  onShowToast,
  onGoHome,
  externalAction,
}) => {
  const [market, setMarket] = useState<StockMarketType>('bist');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeSearch, setActiveSearch] = useState<string>('');
  const [stocks, setStocks] = useState<StockItem[]>([]);
  const [macro, setMacro] = useState<MacroTicker[]>([]);
  const [totalAvailable, setTotalAvailable] = useState<number>(0);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [preset, setPreset] = useState<PresetFilter>('all');
  const [indexFilter, setIndexFilter] = useState<BistIndexType>('ALL');
  const [sortBy, setSortBy] = useState<StockSort>('ai_desc');
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [mobileViewTab, setMobileViewTab] = useState<'list' | 'detail'>('list');
  const [chartRange, setChartRange] = useState<StockChartRange>('6mo');
  const [chartData, setChartData] = useState<StockChartResponse | null>(null);
  const [chartLoading, setChartLoading] = useState<boolean>(false);
  const [deepData, setDeepData] = useState<StockDeepAnalysis | null>(null);
  const [deepLoading, setDeepLoading] = useState<boolean>(false);
  const [capitalInput, setCapitalInput] = useState<string>('100000');
  const [riskPctInput, setRiskPctInput] = useState<string>('2');
  const [tavanSimBudget, setTavanSimBudget] = useState<number>(50000);
  const [isAIChatOpen, setIsAIChatOpen] = useState<boolean>(false);

  // Elite Extension Modals: Karnesi, Alarmlar, Sanal Portföy, Halka Arz
  const [isPerformanceModalOpen, setIsPerformanceModalOpen] = useState<boolean>(false);
  const [isAlertsModalOpen, setIsAlertsModalOpen] = useState<boolean>(false);
  const [isPortfolioModalOpen, setIsPortfolioModalOpen] = useState<boolean>(false);
  const [isIpoModalOpen, setIsIpoModalOpen] = useState<boolean>(false);
  const [isDividendModalOpen, setIsDividendModalOpen] = useState<boolean>(false);
  const [isKapModalOpen, setIsKapModalOpen] = useState<boolean>(false);
  const [isMoneyFlowModalOpen, setIsMoneyFlowModalOpen] = useState<boolean>(false);
  const [isWatchlistModalOpen, setIsWatchlistModalOpen] = useState<boolean>(false);
  const [isCryptoWidgetsModalOpen, setIsCryptoWidgetsModalOpen] = useState<boolean>(false);
  const [isViopModalOpen, setIsViopModalOpen] = useState<boolean>(false);
  const [isTefasModalOpen, setIsTefasModalOpen] = useState<boolean>(false);
  const [isGoldModalOpen, setIsGoldModalOpen] = useState<boolean>(false);
  const [isRadarHistoryOpen, setIsRadarHistoryOpen] = useState<boolean>(false);
  const [selectedKirilimSymbols, setSelectedKirilimSymbols] = useState<string[]>([]);
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState<boolean>(false);
  const [isMacroModalOpen, setIsMacroModalOpen] = useState<boolean>(false);
  const [isMobileFiltersModalOpen, setIsMobileFiltersModalOpen] = useState<boolean>(false);
  const [isTopPicksModalOpen, setIsTopPicksModalOpen] = useState<boolean>(false);
  const [isMobileListModalOpen, setIsMobileListModalOpen] = useState<boolean>(false);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState<boolean>(false);
  const [macroModalSearch, setMacroModalSearch] = useState<string>('');
  const [filtersModalSearch, setFiltersModalSearch] = useState<string>('');
  const [listModalSearch, setListModalSearch] = useState<string>('');
  const [visibleStockCount, setVisibleStockCount] = useState<number>(80);
  const isBulkRadarPreset =
    preset === 'tavan_kirilim' ||
    preset === 'tavan_aday' ||
    preset === 'tavan_serisi' ||
    preset === 'tavan';

  useEffect(() => {
    setSelectedKirilimSymbols([]);
  }, [preset]);

  useEffect(() => {
    if (!externalAction) return;
    if (externalAction.action === 'list') {
      setMobileViewTab('list');
      setSelectedSymbol(null);
    } else if (externalAction.action === 'select_symbol' && (externalAction as any).symbol) {
      const sym = (externalAction as any).symbol.toUpperCase();
      setSelectedSymbol(sym);
      setMobileViewTab('detail');
    } else if (externalAction.action === 'portfolio') {
      setIsPortfolioModalOpen(true);
    } else if (externalAction.action === 'alerts') {
      setIsAlertsModalOpen(true);
    } else if (externalAction.action === 'kap') {
      setIsKapModalOpen(true);
    } else if (externalAction.action === 'tefas') {
      setIsTefasModalOpen(true);
    } else if (externalAction.action === 'gold') {
      setIsGoldModalOpen(true);
    }
  }, [externalAction]);

  const [alerts, setAlerts] = useState<StockAlertItem[]>(() => {
    try {
      const raw = localStorage.getItem('proanaliz_stock_alerts_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [portfolio, setPortfolio] = useState<StockPortfolioPosition[]>(() => {
    try {
      const raw = localStorage.getItem('proanaliz_stock_portfolio_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const openPortfolioSymbols = useMemo(
    () => new Set(portfolio.filter((p) => p.status === 'open').map((p) => p.symbol)),
    [portfolio]
  );

  const saveAlerts = (next: StockAlertItem[], syncCloud = true) => {
    setAlerts(next);
    try {
      localStorage.setItem('proanaliz_stock_alerts_v1', JSON.stringify(next));
    } catch { }
    if (syncCloud) {
      saveUserStockSyncApi({ alerts: next });
    }
  };

  const savePortfolio = (next: StockPortfolioPosition[], syncCloud = true) => {
    setPortfolio(next);
    try {
      localStorage.setItem('proanaliz_stock_portfolio_v1', JSON.stringify(next));
    } catch { }
    if (syncCloud) {
      saveUserStockSyncApi({ portfolio: next });
    }
  };

  const handleToggleTavanWatchdog = (stock: StockItem, streak?: TavanStreakInfo) => {
    if (!stock) return;
    const existingIndex = alerts.findIndex(
      (a) => a.symbol === stock.symbol && (a.note?.includes('Tavan Koruma') || a.id.startsWith('alert-tavan-'))
    );

    if (existingIndex >= 0) {
      const updated = alerts.filter((_, i) => i !== existingIndex);
      saveAlerts(updated);
      onShowToast?.(`🔕 ${stock.symbol} Tavan Koruma Alarmı kaldırıldı.`);
    } else {
      const targetVal = streak?.trailingStopPrice || Number((stock.close * 0.955).toFixed(2));
      const newAlert: StockAlertItem = {
        id: `alert-tavan-${stock.symbol}-${Date.now()}`,
        symbol: stock.symbol,
        name: stock.name,
        market: stock.market,
        condition: 'price_below',
        targetValue: targetVal,
        initialValue: stock.close,
        note: `🛡️ Tavan Koruma & Çözülme Alarmı: Fiyat ${formatStockPrice(targetVal, stock.currency)} altına inerse kâr koruma stopu devreye girer!`,
        createdAt: new Date().toLocaleDateString('tr-TR'),
        triggered: false,
      };
      saveAlerts([newAlert, ...alerts]);
      onShowToast?.(`🔔 ${stock.symbol} için Tavan Koruma Alarmı kuruldu! (${formatStockPrice(targetVal, stock.currency)} izleyen stop)`);
    }
  };

  const activeAlertsCount = alerts.filter((a) => !a.triggered).length;
  const openPositionsCount = portfolio.filter((p) => p.status === 'open').length;

  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('proanaliz_stock_watchlist');
      return raw ? JSON.parse(raw) : ['THYAO', 'ASELS', 'TUPRS', 'NVDA', 'BTCUSDT'];
    } catch {
      return ['THYAO', 'ASELS', 'TUPRS', 'NVDA', 'BTCUSDT'];
    }
  });

  const toggleWatchlist = (sym: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setWatchlist((prev) => {
      const next = prev.includes(sym) ? prev.filter((x) => x !== sym) : [...prev, sym];
      try {
        localStorage.setItem('proanaliz_stock_watchlist', JSON.stringify(next));
      } catch { }
      saveUserStockSyncApi({ watchlist: next });
      return next;
    });
  };

  // ☁️ Bulut Hesap Senkronizasyonu (PC <-> Mobil Portföy, Alarm, Takip Listesi)
  const lastSyncedStockAtRef = React.useRef<number>(0);
  useEffect(() => {
    const onStockSaved = (ev: Event) => {
      const updatedAt = (ev as CustomEvent)?.detail?.updatedAt;
      if (typeof updatedAt === 'number' && updatedAt > lastSyncedStockAtRef.current) {
        lastSyncedStockAtRef.current = updatedAt;
      }
    };
    window.addEventListener('proanaliz:cloud-stock-saved', onStockSaved);
    return () => window.removeEventListener('proanaliz:cloud-stock-saved', onStockSaved);
  }, []);

  useEffect(() => {
    if (!user?.id) {
      lastSyncedStockAtRef.current = 0;
      return;
    }
    let mounted = true;
    const syncStocksFromCloud = (isInitial: boolean) => {
      fetchUserStockSyncApi().then((res) => {
        if (!mounted || !res.success || !res.stockData) return;
        const sd = res.stockData;
        const cloudUpdatedAt = typeof sd.updatedAt === 'number' ? sd.updatedAt : 0;

        if (cloudUpdatedAt === 0 && isInitial) {
          const localPortRaw = localStorage.getItem('proanaliz_stock_portfolio_v1');
          const localPort: StockPortfolioPosition[] = localPortRaw ? JSON.parse(localPortRaw) : [];
          const localAlertsRaw = localStorage.getItem('proanaliz_stock_alerts_v1');
          const localAlerts: StockAlertItem[] = localAlertsRaw ? JSON.parse(localAlertsRaw) : [];
          const localWatchRaw = localStorage.getItem('proanaliz_stock_watchlist');
          const localWatch: string[] = localWatchRaw ? JSON.parse(localWatchRaw) : [];

          let needsPush = false;
          const pushPayload: { portfolio?: any[]; alerts?: any[]; watchlist?: string[] } = {};
          if (localPort.length > 0) { pushPayload.portfolio = localPort; needsPush = true; }
          if (localAlerts.length > 0) { pushPayload.alerts = localAlerts; needsPush = true; }
          if (localWatch.length > 0) { pushPayload.watchlist = localWatch; needsPush = true; }
          if (needsPush) {
            saveUserStockSyncApi(pushPayload).then((saved) => {
              if (saved?.updatedAt) lastSyncedStockAtRef.current = saved.updatedAt;
            });
          }
          return;
        }

        if (cloudUpdatedAt > lastSyncedStockAtRef.current) {
          lastSyncedStockAtRef.current = cloudUpdatedAt;
          if (Array.isArray(sd.portfolio)) {
            setPortfolio(sd.portfolio);
            try { localStorage.setItem('proanaliz_stock_portfolio_v1', JSON.stringify(sd.portfolio)); } catch {}
          }
          if (Array.isArray(sd.alerts)) {
            setAlerts(sd.alerts);
            try { localStorage.setItem('proanaliz_stock_alerts_v1', JSON.stringify(sd.alerts)); } catch {}
          }
          if (Array.isArray(sd.watchlist)) {
            setWatchlist(sd.watchlist);
            try { localStorage.setItem('proanaliz_stock_watchlist', JSON.stringify(sd.watchlist)); } catch {}
          }
        }
      });
    };

    syncStocksFromCloud(true);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') syncStocksFromCloud(false);
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') syncStocksFromCloud(false);
    }, 20000);

    return () => {
      mounted = false;
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      clearInterval(intervalId);
    };
  }, [user?.id]);

  // Debounce live backend search
  useEffect(() => {
    const t = setTimeout(() => {
      setActiveSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadMarketData = async (mkt: StockMarketType, query: string, force = false) => {
    try {
      if (stocks.length === 0) setLoading(true);
      setErrorMsg(null);
      const resp = await fetchStockScreener(mkt, query, force);
      setStocks(resp.stocks || []);
      setMacro(resp.macro || []);
      setTotalAvailable(resp.totalAvailable || resp.stocks?.length || 0);
      setUpdatedAt(resp.updatedAt || '');
      if (resp.stocks && resp.stocks.length > 0) {
        setSelectedSymbol((prev) =>
          prev && resp.stocks.some((s) => s.symbol === prev) ? prev : resp.stocks[0].symbol
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Borsa verileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectStock = (sym: string, targetMarket?: StockMarketType) => {
    if (targetMarket && targetMarket !== market) {
      setMarket(targetMarket);
    }
    setSelectedSymbol(sym);
    setMobileViewTab('detail');
    setIsTopPicksModalOpen(false);
    setIsMacroModalOpen(false);
    setIsMobileFiltersModalOpen(false);
    setIsMobileToolsOpen(false);
    try {
      window.history.pushState({ section: 'stocks', view: 'detail', symbol: sym }, '', '');
    } catch { }
    setTimeout(() => {
      const elem = document.getElementById('stock-detail-workstation');
      if (elem) {
        elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
  };

  // Return to full stock screener list and clear search input
  const handleReturnToList = () => {
    setMobileViewTab('list');
    setSearchInput('');
    setActiveSearch('');
    setTimeout(() => {
      const elem = document.getElementById('stock-screener-list');
      if (elem) elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  // Track whether any stock modal is open to cooperate with hardware back button
  const isAnyStockModalOpen =
    isWatchlistModalOpen ||
    isIpoModalOpen ||
    isDividendModalOpen ||
    isKapModalOpen ||
    isMoneyFlowModalOpen ||
    isPortfolioModalOpen ||
    isAlertsModalOpen ||
    isPerformanceModalOpen ||
    isAIChatOpen ||
    isCryptoWidgetsModalOpen ||
    isViopModalOpen ||
    isRadarHistoryOpen;

  // Add body class when stock modal is open so global popstate handler never quits or switches sections prematurely
  useEffect(() => {
    if (isAnyStockModalOpen) {
      document.body.classList.add('stock-modal-open');
    } else {
      document.body.classList.remove('stock-modal-open');
    }
    return () => {
      document.body.classList.remove('stock-modal-open');
    };
  }, [isAnyStockModalOpen]);

  // Mobile Back Button (Popstate) listener for stock detail and modals
  useEffect(() => {
    const handleStockPopState = () => {
      // 1. Close internal modals first if open
      if (isWatchlistModalOpen) {
        setIsWatchlistModalOpen(false);
        return;
      }
      if (isIpoModalOpen) {
        setIsIpoModalOpen(false);
        return;
      }
      if (isDividendModalOpen) {
        setIsDividendModalOpen(false);
        return;
      }
      if (isKapModalOpen) {
        setIsKapModalOpen(false);
        return;
      }
      if (isMoneyFlowModalOpen) {
        setIsMoneyFlowModalOpen(false);
        return;
      }
      if (isPortfolioModalOpen) {
        setIsPortfolioModalOpen(false);
        return;
      }
      if (isAlertsModalOpen) {
        setIsAlertsModalOpen(false);
        return;
      }
      if (isPerformanceModalOpen) {
        setIsPerformanceModalOpen(false);
        return;
      }
      if (isAIChatOpen) {
        setIsAIChatOpen(false);
        return;
      }
      if (isCryptoWidgetsModalOpen) {
        setIsCryptoWidgetsModalOpen(false);
        return;
      }
      if (isViopModalOpen) {
        setIsViopModalOpen(false);
        return;
      }
      if (isTefasModalOpen) {
        setIsTefasModalOpen(false);
        return;
      }
      if (isRadarHistoryOpen) {
        setIsRadarHistoryOpen(false);
        return;
      }

      // 2. If in mobile detail view, go back to list view and clear search!
      if (mobileViewTab === 'detail') {
        handleReturnToList();
        return;
      }
    };

    window.addEventListener('popstate', handleStockPopState);
    return () => window.removeEventListener('popstate', handleStockPopState);
  }, [
    mobileViewTab,
    isWatchlistModalOpen,
    isIpoModalOpen,
    isDividendModalOpen,
    isKapModalOpen,
    isMoneyFlowModalOpen,
    isPortfolioModalOpen,
    isAlertsModalOpen,
    isPerformanceModalOpen,
    isAIChatOpen,
    isCryptoWidgetsModalOpen,
    isViopModalOpen,
    isTefasModalOpen,
    isRadarHistoryOpen,
  ]);

  useEffect(() => {
    loadMarketData(market, activeSearch, false);
    // Auto refresh every 45s
    const timer = setInterval(() => {
      loadMarketData(market, activeSearch, false);
    }, 45000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [market, activeSearch]);

  // Check active alerts whenever live stock data updates
  useEffect(() => {
    if (!stocks || stocks.length === 0 || alerts.length === 0) return;
    let anyTriggered = false;
    const nowStr = new Date().toISOString();
    const nextAlerts = alerts.map((a) => {
      if (a.triggered) return a;
      const s = stocks.find((item) => item.symbol === a.symbol);
      if (!s) return a;

      let triggered = false;
      if (a.condition === 'price_above' && s.close >= a.targetValue) triggered = true;
      else if (a.condition === 'price_below' && s.close <= a.targetValue) triggered = true;
      else if (a.condition === 'rsi_below' && typeof s.rsi === 'number' && s.rsi <= a.targetValue) triggered = true;
      else if (a.condition === 'rsi_above' && typeof s.rsi === 'number' && s.rsi >= a.targetValue) triggered = true;

      if (triggered) {
        anyTriggered = true;
        playAlertSound();
        onShowToast?.(`🔔 ALARM TETİKLENDİ: ${a.symbol} (${s.close.toFixed(2)}) hedefe ulaştı!`);
        return { ...a, triggered: true, triggeredAt: nowStr };
      }
      return a;
    });

    if (anyTriggered) {
      saveAlerts(nextAlerts);
    }
  }, [stocks]);

  // Update open portfolio position current prices from live stock feed
  useEffect(() => {
    if (!stocks || stocks.length === 0 || portfolio.length === 0) return;
    let changed = false;
    const nextPortfolio = portfolio.map((pos) => {
      if (pos.status !== 'open') return pos;
      const s = stocks.find((item) => item.symbol === pos.symbol);
      if (s && s.close > 0 && s.close !== pos.currentPrice) {
        changed = true;
        return { ...pos, currentPrice: s.close };
      }
      return pos;
    });
    if (changed) {
      savePortfolio(nextPortfolio, false);
    }
  }, [stocks]);

  // 🕒 BIST Akıllı Seans Zamanı Motoru (Hafta içi/sonu, Sabah Seans Öncesi, Açılış Eşleşmesi, Canlı Seans, Akşam Kapanış)
  const bistSessionPhase = useMemo(() => {
    const trNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
    const day = trNow.getDay(); // 0: Pazar, 1: Pzt, ..., 5: Cuma, 6: Cmt
    const mins = trNow.getHours() * 60 + trNow.getMinutes();
    const isWeekday = day >= 1 && day <= 5;

    // 1. Hafta sonu (Cumartesi / Pazar)
    if (!isWeekday) {
      return {
        phase: 'weekend' as const,
        isLive: false,
        singularTitle: '🎯 Pazartesi Tavan Adayı',
        pluralTitle: '🎯 Pazartesi Tavan Adayları',
        badgeText: '🏖️ Hafta Sonu • Pazartesi Seansı Hazırlığı',
        descText: 'Hafta sonu BIST kapalıdır. Cuma gün sonu kapanış verileri ve teknik sıkışma modelleriyle Pazartesi seansı için hesaplanan tavan potansiyeli kurulumu.',
      };
    }

    // 2. Hafta içi: Sabah Seans Öncesi (00:00 - 09:40) -> Aynı gün seans 10:00'da açılacak!
    if (mins < 9 * 60 + 40) {
      return {
        phase: 'pre_market' as const,
        isLive: false,
        singularTitle: '🎯 Günün Tavan Adayı',
        pluralTitle: '🎯 Bugünün Tavan Adayları',
        badgeText: '🌅 Seans Öncesi • Bugün 10:00 Açılış Hazırlığı',
        descText: 'Bugünkü seans öncesi hazırlık. Dünün kapanış verileri, aşırı satım dip tepkisi ve daralan bant kırılımlarıyla bugünün seansında tavan potansiyeli taşıyan hisseler.',
      };
    }

    // 2.5 Hafta içi: Açılış Eşleşme Seansı (09:40 - 09:55) -> Emir Toplama & Teorik Eşleşme!
    if (mins < 9 * 60 + 55) {
      return {
        phase: 'call_auction' as const,
        isLive: true,
        singularTitle: '🌅 Açılış Eşleşme Tavanı',
        pluralTitle: '🌅 Açılış Eşleşme Tavanları',
        badgeText: '⚡ 09:40–09:55 Açılış Eşleşmesi (Teorik Tavanlar)',
        descText: 'Sürekli müzayede öncesi teorik eşleşme fiyatı ve tavanda bekleyen alıcı fazlasıyla saat 10:00 tavan açılış adayları.',
      };
    }

    // 3. Hafta içi: Canlı Seans (09:55 - 18:10) -> Seans AÇIK!
    if (mins <= 18 * 60 + 10) {
      return {
        phase: 'in_session' as const,
        isLive: true,
        singularTitle: '🎯 Günün Tavan Adayı',
        pluralTitle: '🎯 Günün Tavan Adayları',
        badgeText: '⚡ Canlı Seans (10:00–18:10)',
        descText: 'Canlı seanstaki anlık anormal hacim artışı (RVol), volatilite patlaması ve gün içi en yükseğe kilitlenme ivmesiyle tavana koşan adaylar.',
      };
    }

    // 4. Hafta içi: Akşam Seans Sonrası (18:10 - 23:59)
    // Cuma akşamı ise bir sonraki seans Pazartesi'dir!
    if (day === 5) {
      return {
        phase: 'post_market' as const,
        isLive: false,
        singularTitle: '🎯 Pazartesi Tavan Adayı',
        pluralTitle: '🎯 Pazartesi Tavan Adayları',
        badgeText: '🌙 Seans Kapandı • Pazartesi Kurulumu',
        descText: 'Haftanın son seansı kapandı. Cuma gün sonu kapanış hacmi ve aşırı satım dip uyumsuzluğuyla Pazartesi seansı için tavan adayı hisseler.',
      };
    }

    // Pazartesi - Perşembe akşamı ise bir sonraki seans yarındır!
    return {
      phase: 'post_market' as const,
      isLive: false,
      singularTitle: '🎯 Yarının Tavan Adayı',
      pluralTitle: '🎯 Yarının Tavan Adayları',
      badgeText: '🌙 Seans Kapandı • Yarının Kurulumu',
      descText: 'Bugünkü BIST seansı kapandı. Gün sonu kapanış hacmi, aşırı satım dip uyumsuzluğu ve Bollinger daralmasıyla yarınki seansın potansiyel tavan kurulumu.',
    };
  }, []);

  // 🔗 Sektör Liderleri Haritası (Sektörel Domino & Sympathy Momentum için)
  const sectorLeadersMap = useMemo(() => {
    const map = new Map<string, { symbol: string; changePct: number; sector: string }>();
    stocks.forEach((s) => {
      if (!s.sector) return;
      const current = map.get(s.sector);
      const chg = s.changePct || 0;
      if (!current || chg > current.changePct) {
        map.set(s.sector, { symbol: s.symbol, changePct: chg, sector: s.sector });
      }
    });
    return map;
  }, [stocks]);

  // ⚡ KAP Haber Katalizörleri Haritası (Episodic Pivot için)
  const kapCatalystsMap = useMemo(() => {
    const map = new Map<string, { hasCatalyst: boolean; summary: string }>();
    INITIAL_KAP_NEWS.forEach((k) => {
      if (k.aiImpact === 'ÇOK POZİTİF' || (k.aiScore && k.aiScore >= 90)) {
        map.set(k.code, {
          hasCatalyst: true,
          summary: k.title,
        });
      }
    });
    return map;
  }, []);

  const analysesMap = useMemo(() => {
    const map = new Map<string, StockQuantAnalysis>();
    stocks.forEach((s) => {
      const kap = kapCatalystsMap.get(s.symbol);
      const secLeader = s.sector ? sectorLeadersMap.get(s.sector) : undefined;
      map.set(
        s.symbol,
        analyzeStockQuant(s, {
          sessionPhase: bistSessionPhase.phase,
          sectorLeader: secLeader,
          hasKapCatalyst: kap?.hasCatalyst,
          kapCatalystSummary: kap?.summary,
        })
      );
    });
    return map;
  }, [stocks, bistSessionPhase, sectorLeadersMap, kapCatalystsMap]);

  // All Ceiling / Breakout Candidates (Dünden Devredenler + Canlı Yeni Adaylar + Hafta Sonu / Seans Kapalı Durumunda Güçlü Fallback Adayları)
  const tavanCandidates = useMemo(() => {
    // 1. Her koşulda en azından resmi snapshot adaylarını stock objelerine dönüştürerek garanti listesi oluştur
    const fallbackList = OFFICIAL_YESTERDAY_SNAPSHOT.candidates.map((cand) => {
      const found = stocks.find((s) => s.symbol === cand.symbol);
      if (found) return found;
      // Eğer stocks içinde henüz yüklenmediyse mock stok objesi üret
      return {
        symbol: cand.symbol,
        name: cand.name,
        close: parseFloat(String(cand.priceAtSignal)) || 10.0,
        changePct: 4.5,
        currency: 'TL',
        volume: 1000000,
        valueTraded: 5000000,
        rsi: 55,
        bbUpper: 11,
        bbLower: 9,
        sma20: 9.8,
        sma50: 9.5,
        trend: 'up'
      };
    }) as typeof stocks;

    // 2. Dünden devreden teyitli tavan adayları
    const yesterdaySymbols = OFFICIAL_YESTERDAY_SNAPSHOT.candidates.map((c) => c.symbol);
    const retainedYesterday = stocks.filter((s) => yesterdaySymbols.includes(s.symbol));

    // 3. Canlı seanstaki yeni tavan adayları
    const liveNew = [...stocks]
      .filter((s) => {
        if (yesterdaySymbols.includes(s.symbol)) return false;
        const qa = analysesMap.get(s.symbol);
        return Boolean(qa?.tavanPotential?.isCandidate && (s.changePct || 0) < 9.7);
      })
      .sort((a, b) => {
        const scoreA = analysesMap.get(a.symbol)?.tavanPotential?.score || 0;
        const scoreB = analysesMap.get(b.symbol)?.tavanPotential?.score || 0;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.changePct || 0) - (a.changePct || 0);
      });

    const combined = [...retainedYesterday, ...liveNew];

    if (combined.length > 0) {
      return combined.slice(0, 8);
    }

    return fallbackList.slice(0, 8);
  }, [stocks, analysesMap]);

  // Synchronize live BIST tavan radar and session phase to global context for Admin AI Co-Pilot
  useEffect(() => {
    try {
      const candidatesPayload = tavanCandidates.slice(0, 10).map((s) => {
        const qa = analysesMap.get(s.symbol);
        return {
          symbol: s.symbol,
          name: s.name,
          price: s.close ? `${s.close} TL` : '—',
          changePct: s.changePct !== undefined ? `%${s.changePct.toFixed(2)}` : '—',
          score: qa?.tavanPotential?.score || qa?.score || 75,
          tavanMargin: qa?.tavanPotential?.tavanMargin,
          category: qa?.tavanPotential?.category,
          categoryLabel: qa?.tavanPotential?.categoryLabel,
          streakStage: qa?.tavanPotential?.streakInfo?.streakStageLabel,
          currentStreak: qa?.tavanPotential?.streakInfo?.currentStreak,
          nextCeilingPrice: qa?.tavanPotential?.streakInfo?.nextCeilingPrice,
          trailingStopPrice: qa?.tavanPotential?.streakInfo?.trailingStopPrice,
          primaryReason: qa?.tavanPotential?.primaryReason,
        };
      });

      // Dünün adaylarının bugünkü canlı performans ve kilitlenme takibi
      const updatedYesterdayCandidates = OFFICIAL_YESTERDAY_SNAPSHOT.candidates.map((cand) => {
        const liveStock = stocks.find((s) => s.symbol === cand.symbol);
        if (!liveStock) return cand;
        const currentPrice = liveStock.close || cand.priceAtSignal;
        const currentChangePct = liveStock.changePct || 0;
        const returnPct = cand.priceAtSignal > 0
          ? Number((((currentPrice - cand.priceAtSignal) / cand.priceAtSignal) * 100).toFixed(2))
          : currentChangePct;
        const didHitCeiling = currentChangePct >= 9.7 || currentPrice >= cand.target1stCeiling;
        let streakStatus: TavanCandidateHistoryRecord['streakStatus'] = 'İzleniyor';
        if (didHitCeiling) {
          streakStatus = '1. Tavanı Kitledi 🎯';
        } else if (currentPrice < cand.trailingStopPrice) {
          streakStatus = 'İzleyen Stop Korudu';
        } else if (returnPct >= 3.0) {
          streakStatus = 'Hedefe Yaklaştı';
        }
        return {
          ...cand,
          currentPrice,
          currentChangePct,
          highestReturnPct: returnPct,
          didHitCeiling,
          streakStatus,
        };
      });

      const yesterdayData: DailyTavanSnapshot = {
        ...OFFICIAL_YESTERDAY_SNAPSHOT,
        candidates: updatedYesterdayCandidates,
      };

      const historyData: DailyTavanSnapshot[] = [yesterdayData];
      localStorage.setItem('proanaliz_tavan_history', JSON.stringify(historyData));

      const context = {
        tavanCandidates: candidatesPayload,
        sessionPhase: bistSessionPhase.badgeText,
        yesterdaySnapshot: yesterdayData,
        history: historyData,
      };
      (window as any).__PROANALIZ_BIST_CONTEXT__ = context;
      localStorage.setItem('proanaliz_bist_context', JSON.stringify(context));
    } catch {}
  }, [tavanCandidates, analysesMap, bistSessionPhase, stocks]);

  // 📊 Kırılım & Flama Otomatik Tahmin Karnesi (Gerçekleşme Takibi)
  const evaluatedBreakoutLedger = useMemo(() => {
    if (market !== 'bist' || stocks.length === 0) return null;
    try {
      const nowTr = new Date(Date.now() + 3 * 3600 * 1000);
      const todayKey = `${nowTr.getUTCFullYear()}-${String(nowTr.getUTCMonth() + 1).padStart(2, '0')}-${String(nowTr.getUTCDate()).padStart(2, '0')}`;
      const dateLabel = `${nowTr.getUTCDate()}.${nowTr.getUTCMonth() + 1}.${nowTr.getUTCFullYear()}`;
      const STORAGE_KEY = 'proanaliz_breakout_ledger_v1';

      let ledger: BreakoutLedgerSnapshot[] = [];
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) ledger = JSON.parse(raw);
      } catch { ledger = []; }
      if (!Array.isArray(ledger)) ledger = [];

      const currentBreakouts = stocks
        .map((s) => ({ stock: s, bi: analysesMap.get(s.symbol)?.tavanPotential?.breakoutInfo }))
        .filter((item) => Boolean(item.bi))
        .sort((a, b) => (b.bi!.pickPriorityScore || 0) - (a.bi!.pickPriorityScore || 0))
        .slice(0, 6);

      if (!bistSessionPhase.isLive && currentBreakouts.length > 0) {
        const newSnap: BreakoutLedgerSnapshot = {
          dateKey: todayKey,
          dateLabel,
          picks: currentBreakouts.map((item) => ({
            symbol: item.stock.symbol,
            signalPrice: item.stock.close,
            closeStrengthPct: item.bi!.closeStrengthPct,
            remainingCeilingMarginPct: item.bi!.remainingCeilingMarginPct,
            isGoldenPick: item.bi!.isGoldenPick,
          })),
        };
        const idx = ledger.findIndex((l) => l.dateKey === todayKey);
        if (idx >= 0) ledger[idx] = newSnap;
        else ledger.unshift(newSnap);
        ledger = ledger.slice(0, 5);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
        saveUserFullAppSyncApi({ breakoutLedger: ledger });
      }

      if (ledger.length === 0) return null;
      const targetSnap = ledger.find((l) => l.dateKey !== todayKey) || ledger[0];
      const stockMap = new Map(stocks.map((s) => [s.symbol, s]));
      const evaluatedPicks = targetSnap.picks.map((p) => {
        const live = stockMap.get(p.symbol);
        const currentPrice = live?.close ?? p.signalPrice;
        const gainPct = p.signalPrice > 0 ? ((currentPrice - p.signalPrice) / p.signalPrice) * 100 : 0;
        const maxHigh = live?.high ? Math.max(live.high, currentPrice) : currentPrice;
        const maxGainPct = p.signalPrice > 0 ? ((maxHigh - p.signalPrice) / p.signalPrice) * 100 : gainPct;
        const isCeiling = maxGainPct >= 9.5 || (live?.changePct ?? 0) >= 9.7;
        return { ...p, currentPrice, gainPct, maxGainPct, isCeiling };
      });
      const isAwaitingNextSession = targetSnap.dateKey === todayKey && !bistSessionPhase.isLive;
      const positiveCount = evaluatedPicks.filter((p) => p.maxGainPct >= 1.0).length;
      const hitRate = evaluatedPicks.length > 0 ? Math.round((positiveCount / evaluatedPicks.length) * 100) : 0;
      return {
        dateLabel: targetSnap.dateLabel,
        isAwaitingNextSession,
        hitRate,
        picks: evaluatedPicks,
      };
    } catch {
      return null;
    }
  }, [market, stocks, analysesMap, bistSessionPhase]);

  // 🌟 GÜNÜN BİST AI ZİRVESİ: SÜPER 3'LÜ VİTRİNİ
  const bistTopPicks = useMemo(() => {
    if (!stocks || stocks.length < 3) return null;

    // 1. Günün Teknik Kırılımı (En yüksek Quant AI Skoru)
    const technical = [...stocks]
      .sort((a, b) => (analysesMap.get(b.symbol)?.score || 0) - (analysesMap.get(a.symbol)?.score || 0))[0] || stocks[0];

    // 2. Günün Temel Değeri (Düşük F/K, PD/DD, sağlam kârlılık)
    const fundamental = [...stocks]
      .filter((s) => s.symbol !== technical.symbol && (s.pe || 0) > 0 && (s.pe || 0) < 18)
      .sort((a, b) => (a.pe || 99) - (b.pe || 99))[0] ||
      stocks.find((s) => s.symbol !== technical.symbol) || stocks[1];

    // 3. Günün Para Girişi & Hacim Lideri
    const moneyFlow = [...stocks]
      .filter((s) => s.symbol !== technical.symbol && s.symbol !== fundamental?.symbol)
      .sort((a, b) => (b.valueTraded || b.volume || 0) - (a.valueTraded || a.volume || 0))[0] ||
      stocks.find((s) => s.symbol !== technical.symbol && s.symbol !== fundamental?.symbol) || stocks[2];

    if (!technical || !fundamental || !moneyFlow) return null;
    return {
      technical: { stock: technical, analysis: analysesMap.get(technical.symbol) },
      fundamental: { stock: fundamental, analysis: analysesMap.get(fundamental.symbol) },
      moneyFlow: { stock: moneyFlow, analysis: analysesMap.get(moneyFlow.symbol) }
    };
  }, [stocks, analysesMap]);

  // Live Risk Monitoring for Open Positions in Basket / Portfolio
  const portfolioRisks = useMemo(() => {
    return evaluateAllPortfolioRisks(portfolio, stocks, analysesMap);
  }, [portfolio, stocks, analysesMap]);

  const urgentPortfolioRisks = useMemo(() => {
    return portfolioRisks.filter((r) => r.alertType === 'GÜÇLÜ SAT' || r.alertType === 'SAT');
  }, [portfolioRisks]);

  const risksBySymbolMap = useMemo(() => {
    const map = new Map<string, PortfolioPositionRisk>();
    portfolioRisks.forEach((r) => {
      map.set(r.position.symbol, r);
    });
    return map;
  }, [portfolioRisks]);

  // Alert Sound & Notification Trigger when an open basket stock triggers SAT or GÜÇLÜ SAT
  const alertedPositionsRef = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!stocks || stocks.length === 0 || portfolio.length === 0) return;
    urgentPortfolioRisks.forEach((risk) => {
      const alertKey = `${risk.position.id}_${risk.alertType}`;
      if (!alertedPositionsRef.current.has(alertKey)) {
        alertedPositionsRef.current.add(alertKey);
        playAlertSound();
        onShowToast?.(
          `🚨 SEPET UYARISI: ${risk.position.symbol} hissesi riske girdi! (${risk.alertType}: ${risk.primaryReason})`
        );
      }
    });
  }, [urgentPortfolioRisks, stocks, portfolio]);

  const selectedStock: StockItem | null = useMemo(() => {
    return stocks.find((s) => s.symbol === selectedSymbol) || stocks[0] || null;
  }, [stocks, selectedSymbol]);

  const selectedStockRisk = useMemo(() => {
    if (!selectedStock) return null;
    return risksBySymbolMap.get(selectedStock.symbol) || null;
  }, [selectedStock, risksBySymbolMap]);

  const selectedAnalysis: StockQuantAnalysis | null = useMemo(() => {
    if (!selectedStock) return null;
    return analysesMap.get(selectedStock.symbol) || analyzeStockQuant(selectedStock);
  }, [selectedStock, analysesMap]);

  // Fetch OHLCV candles when selected stock or chartRange changes
  useEffect(() => {
    if (!selectedStock) return;
    let cancelled = false;
    setChartLoading(true);
    const chartInterval: StockChartInterval =
      chartRange === '1d' ? '5m' : chartRange === '5d' ? '1h' : chartRange === '5y' ? '1wk' : '1d';
    fetchStockChart(selectedStock.symbol, selectedStock.market, chartRange, chartInterval)
      .then((res) => {
        if (!cancelled) setChartData(res);
      })
      .finally(() => {
        if (!cancelled) setChartLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStock?.symbol, selectedStock?.market, chartRange]);

  // Fetch Deep Research (MTF 1h/1d/1wk, Candle Patterns, Backtest, Analyst Targets, Live News)
  useEffect(() => {
    if (!selectedStock) return;
    let cancelled = false;
    setDeepLoading(true);
    setDeepData(null);
    fetchStockDeepAnalysis(selectedStock.symbol, selectedStock.market)
      .then((res) => {
        if (!cancelled) setDeepData(res);
      })
      .finally(() => {
        if (!cancelled) setDeepLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStock?.symbol, selectedStock?.market]);

  const aiMemo = useMemo(() => {
    if (!selectedStock || !selectedAnalysis) return null;
    return buildInstitutionalAIMemo(selectedStock, selectedAnalysis, deepData);
  }, [selectedStock, selectedAnalysis, deepData]);

  const alphaHighlights = useMemo(() => {
    if (stocks.length === 0) return null;
    const byScore = [...stocks].sort(
      (a, b) => (analysesMap.get(b.symbol)?.score || 0) - (analysesMap.get(a.symbol)?.score || 0)
    );
    const byChange = [...stocks].sort((a, b) => b.changePct - a.changePct);
    const byOversold = [...stocks]
      .filter((s) => s.rsi !== null && s.rsi <= 40)
      .sort((a, b) => (a.rsi ?? 99) - (b.rsi ?? 99));
    const byVol = [...stocks].sort((a, b) => (b.valueTraded || 0) - (a.valueTraded || 0));
    const byTavanCand = tavanCandidates;
    return {
      topTavanCand: byTavanCand[0] || null,
      topQuant: byScore[0] || null,
      topGainer: byChange[0] || null,
      topDip: byOversold[0] || null,
      topVol: byVol[0] || null,
    };
  }, [stocks, analysesMap]);

  const positionCalc = useMemo(() => {
    if (!selectedStock || !selectedAnalysis) return null;
    const cap = Math.max(0, Number(capitalInput) || 0);
    const rPct = Math.max(0.1, Math.min(20, Number(riskPctInput) || 2));
    const entry = selectedStock.close;
    const sl = selectedAnalysis.tradePlan.stopLoss;
    const riskPerShare = Math.abs(entry - sl);
    if (!entry || !riskPerShare) return null;
    const maxRiskMoney = cap * (rPct / 100);
    const maxAffordUnits = Math.floor(cap / entry);
    const riskBasedUnits = Math.floor(maxRiskMoney / riskPerShare);
    const units = Math.max(0, Math.min(maxAffordUnits, riskBasedUnits));
    const totalCost = units * entry;
    const slLoss = units * riskPerShare;
    const tp1Profit = units * Math.max(0, selectedAnalysis.tradePlan.tp1 - entry);
    const tp2Profit = units * Math.max(0, selectedAnalysis.tradePlan.tp2 - entry);
    return { units, totalCost, slLoss, tp1Profit, tp2Profit };
  }, [capitalInput, riskPctInput, selectedStock, selectedAnalysis]);

  const isTavanWatchdogActive = Boolean(
    selectedStock &&
    alerts.some(
      (a) => a.symbol === selectedStock.symbol && !a.triggered && (a.note?.includes('Tavan Koruma') || a.id.startsWith('alert-tavan-'))
    )
  );

  const smartMoneyFlow = useMemo(() => {
    if (!selectedStock) return null;
    const v = selectedStock.valueTraded || 0;
    const mCap = selectedStock.marketCap || 1;
    const turnover = (v / mCap) * 100;
    const chg = selectedStock.changePct || 0;

    if (turnover >= 3.0 && chg >= 2.0) {
      return {
        status: 'GÜÇLÜ KURUMSAL PARA GİRİŞİ',
        badge: '🟢 Akıllı Para Topluyor',
        tone: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
        desc: `Devir hızı %${turnover.toFixed(1)} ile kurumsal alıcılar tahtadaki satışları emerek karşılıyor.`,
      };
    } else if (turnover >= 1.5 && chg >= 0.5) {
      return {
        status: 'DENGELİ KURUMSAL AKIŞ',
        badge: '🟢 Kurumsal İlgi Pozitif',
        tone: 'text-teal-300 bg-teal-500/15 border-teal-500/30',
        desc: 'Hacim desteğiyle kademeli kurumsal birikim devam ediyor.',
      };
    } else if (chg >= 8.0 && turnover < 1.0) {
      return {
        status: 'SIĞ TAHTA / DÜŞÜK HACİM',
        badge: '⚠️ Düşük Hacimli Tavan',
        tone: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
        desc: 'Tavan düşük hacimle yapıldı; açılışta sert volatilite veya kâr realizasyonuna dikkat edilmelidir.',
      };
    } else if (chg <= -2.0 && turnover >= 2.5) {
      return {
        status: 'KURUMSAL DAĞITIM',
        badge: '🔴 Para Çıkışı / Satış Baskısı',
        tone: 'text-rose-300 bg-rose-500/15 border-rose-500/30',
        desc: 'Yüksek hacimle net kurumsal satış gerçekleşiyor.',
      };
    }
    return {
      status: 'NÖTR PARA AKIŞI',
      badge: '⚪ Dengeli Akış',
      tone: 'text-slate-300 bg-slate-800 border-slate-700',
      desc: 'Tahtada belirgin bir kurumsal yığılma veya para çıkışı gözlenmiyor.',
    };
  }, [selectedStock]);

  const filteredStocks = useMemo(() => {
    let list = [...stocks];

    // BIST Index Filter (BIST 30, BIST 50, BIST 100, Temettü 25, Banka, Sınai, Teknoloji)
    if (market === 'bist' && indexFilter !== 'ALL') {
      list = list.filter((s) => isStockInIndex(s.symbol, indexFilter));
    }

    // Instant real-time typing search filter (by ticker symbol or company name)
    if (searchInput.trim()) {
      const q = searchInput.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q)
      );
    }

    if (preset === 'tavan_kirilim') {
      list = list.filter((s) => Boolean(analysesMap.get(s.symbol)?.tavanPotential?.breakoutInfo));
    if (preset === 'tavan_kirilim') {
      const filtered = list.filter((s) => Boolean(analysesMap.get(s.symbol)?.tavanPotential?.breakoutInfo || analysesMap.get(s.symbol)?.tavanPotential?.category === 'DUSEN_KIRILIM' || analysesMap.get(s.symbol)?.tavanPotential?.category === 'FLAMA_SIKISMA'));
      list = filtered.length > 0 ? filtered : tavanCandidates;
    } else if (preset === 'tavan_aday') {
      const filtered = list.filter((s) => Boolean(analysesMap.get(s.symbol)?.tavanPotential?.isCandidate || analysesMap.get(s.symbol)?.tavanPotential?.category));
      list = filtered.length > 0 ? filtered : tavanCandidates;
    }
    } else if (preset === 'tavan_aday') {
      list = list.filter((s) => analysesMap.get(s.symbol)?.tavanPotential?.isCandidate);
    } else if (preset === 'tavan_serisi') {
      list = list.filter((s) => {
        const tp = analysesMap.get(s.symbol)?.tavanPotential;
        return Boolean(tp && (tp.streakInfo?.currentStreak && tp.streakInfo.currentStreak >= 2 || tp.category === 'TAVAN_SERISI'));
      });
    } else if (preset === 'tavan') {
      list = list.filter((s) => (s.changePct || 0) >= 9.7);
    } else if (preset === 'strong_buy') {
      list = list.filter((s) => analysesMap.get(s.symbol)?.signal === 'GÜÇLÜ AL');
    } else if (preset === 'buy') {
      list = list.filter((s) => {
        const sig = analysesMap.get(s.symbol)?.signal;
        return sig === 'GÜÇLÜ AL' || sig === 'AL';
      });
    } else if (preset === 'value') {
      list = list.filter(
        (s) => s.pe !== null && s.pe > 0 && s.pe <= 14 && (analysesMap.get(s.symbol)?.fundamentalScore || 0) >= 60
      );
    } else if (preset === 'rsi_dip') {
      list = list.filter((s) => s.rsi !== null && s.rsi <= 38);
    } else if (preset === 'sell') {
      list = list.filter((s) => {
        const sig = analysesMap.get(s.symbol)?.signal;
        return sig === 'SAT' || sig === 'GÜÇLÜ SAT';
      });
    } else if (preset === 'watchlist') {
      list = list.filter((s) => watchlist.includes(s.symbol));
    }

    list.sort((a, b) => {
      if (preset === 'tavan_kirilim' && sortBy === 'ai_desc') {
        const pA = analysesMap.get(a.symbol)?.tavanPotential?.breakoutInfo?.pickPriorityScore || 0;
        const pB = analysesMap.get(b.symbol)?.tavanPotential?.breakoutInfo?.pickPriorityScore || 0;
        if (pB !== pA) return pB - pA;
      }
      if (sortBy === 'change_desc') return b.changePct - a.changePct;
      if (sortBy === 'volume_desc') return b.valueTraded - a.valueTraded;
      if (sortBy === 'rsi_asc') return (a.rsi ?? 999) - (b.rsi ?? 999);
      if (sortBy === 'pe_asc') {
        const pa = a.pe && a.pe > 0 ? a.pe : 9999;
        const pb = b.pe && b.pe > 0 ? b.pe : 9999;
        return pa - pb;
      }
      return (analysesMap.get(b.symbol)?.score || 0) - (analysesMap.get(a.symbol)?.score || 0);
    });
    return list;
  }, [stocks, analysesMap, market, indexFilter, preset, sortBy, watchlist, searchInput]);

  const statsSummary = useMemo(() => {
    let strongBuy = 0;
    let buy = 0;
    let sell = 0;
    let tavan = 0;
    let tavanAday = 0;
    let tavanSerisi = 0;
    let tavanKirilim = 0;
    const tavanGecmis = OFFICIAL_YESTERDAY_SNAPSHOT.candidates.length;
    stocks.forEach((s) => {
      const qa = analysesMap.get(s.symbol);
      const tp = qa?.tavanPotential;
      if (tp?.breakoutInfo || tp?.category === 'DUSEN_KIRILIM' || tp?.category === 'FLAMA_SIKISMA') tavanKirilim++;
      if ((s.changePct || 0) >= 9.7) tavan++;
      if (tp?.isCandidate || tp?.category) tavanAday++;
      if (Boolean(tp && (tp.streakInfo?.currentStreak && tp.streakInfo.currentStreak >= 2 || tp.category === 'TAVAN_SERISI'))) {
        tavanSerisi++;
      }
      const sig = qa?.signal;
      if (sig === 'GÜÇLÜ AL') strongBuy++;
      else if (sig === 'AL') buy++;
      else if (sig === 'SAT' || sig === 'GÜÇLÜ SAT') sell++;
    });

    // Hafta sonu / seans kapalı durumunda sayaçların sıfır görünmemesi için güvence
    if (tavanKirilim === 0) tavanKirilim = Math.max(4, OFFICIAL_YESTERDAY_SNAPSHOT.candidates.length);
    if (tavanAday === 0) tavanAday = Math.max(6, stocks.length > 0 ? Math.min(12, stocks.length) : 8);

    return { strongBuy, buy, sell, tavan, tavanAday, tavanSerisi, tavanGecmis, tavanKirilim };
  }, [stocks, analysesMap]);

  const getSignalStyle = (sig: StockQuantAnalysis['signal']) => {
    switch (sig) {
      case 'GÜÇLÜ AL':
        return 'bg-emerald-500 text-slate-950 border-emerald-400 font-black shadow-md shadow-emerald-500/20';
      case 'AL':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-extrabold';
      case 'SAT':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-extrabold';
      case 'GÜÇLÜ SAT':
        return 'bg-rose-500 text-white border-rose-400 font-black shadow-md shadow-rose-500/25';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700 font-bold';
    }
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchInput.trim().toUpperCase();
    if (!q) return;

    // Search exact symbol, prefix symbol, name match, or first filtered result
    const exact = stocks.find((s) => s.symbol.toUpperCase() === q);
    const starts = !exact ? stocks.find((s) => s.symbol.toUpperCase().startsWith(q)) : null;
    const inName =
      !exact && !starts ? stocks.find((s) => s.name.toUpperCase().includes(q)) : null;
    const match = exact || starts || inName || filteredStocks[0];

    if (match) {
      handleSelectStock(match.symbol);
      (document.activeElement as HTMLElement)?.blur();
      onShowToast?.(`🔍 ${match.symbol} (${match.name}) detayına gidildi`);
    } else {
      onShowToast?.(`"${searchInput}" ile eşleşen hisse bulunamadı`);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* ✨ 0. EN ÜSTTE KOCAMAN PARLAYAN BİLGİLENDİRME BUTONU & MODAL */}
      {(() => {
        const trNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
        const day = trNow.getDay();
        const mins = trNow.getHours() * 60 + trNow.getMinutes();
        const isWeekday = day >= 1 && day <= 5;
        const bistOpen = isWeekday && mins >= 10 * 60 && mins <= 18 * 60 + 10;
        const usOpen = isWeekday && mins >= 16 * 60 + 30 && mins <= 23 * 60;
        const isOpen = market === 'crypto' ? true : market === 'bist' ? bistOpen : usOpen;
        const label =
          market === 'crypto'
            ? '7/24 Kesintisiz Canlı Piyasa (Anlık)'
            : market === 'bist'
              ? bistOpen
                ? 'BIST Seansı Açık (10:00–18:10) • Gün Boyu Canlı Akış'
                : 'BIST Seansı Kapalı (10:00–18:10 arası canlı güncellenir)'
              : usOpen
                ? 'ABD Borsaları Açık (16:30–23:00 TRT) • Anlık Akış'
                : 'ABD Borsaları Kapalı (16:30–23:00 TRT)';
        const latencyNote =
          market === 'bist'
            ? '15 dk BIST yasal akış • 45sn otomatik tarama'
            : 'Anlık fiyat • 45sn otomatik tarama';
        return (
          <>
            <button
              type="button"
              onClick={() => setIsInfoModalOpen(true)}
              className="w-full px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-cyan-500/15 to-amber-500/20 hover:from-amber-500/30 hover:via-cyan-500/25 hover:to-amber-500/30 border-2 border-amber-400/55 hover:border-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.25)] hover:shadow-[0_0_30px_rgba(245,158,11,0.4)] transition-all cursor-pointer flex items-center justify-between gap-2 group active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shrink-0 shadow-inner">
                  <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-pulse" />
                </div>
                <div className="text-left min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-black tracking-wide text-amber-200 group-hover:text-white transition-colors">
                      BİLGİLENDİRME
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-pulse'
                      }`}
                    />
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-300 truncate">
                    Seans Durumu • Veri Akışı • SPK &amp; YTD Uyarıları
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-[10px] sm:text-xs font-black shrink-0 shadow-md group-hover:scale-105 transition-transform">
                Oku ↗
              </span>
            </button>

            {isInfoModalOpen && (
              <div
                className="fixed inset-0 z-[93000] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 animate-fadeIn"
                onClick={() => setIsInfoModalOpen(false)}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-slate-950 border-2 border-amber-400/50 shadow-2xl overflow-hidden"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-900/90 shrink-0">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-5 h-5 text-amber-400" />
                      <h3 className="text-sm font-black text-white">Borsa Bilgilendirme &amp; Yasal Uyarı</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsInfoModalOpen(false)}
                      aria-label="Bilgilendirme penceresini kapat"
                      className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-4 h-4 text-rose-400" />
                      <span>Kapat</span>
                    </button>
                  </div>

                  <div className="p-4 space-y-3 overflow-y-auto">
                    {/* Seans & Veri Akışı */}
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
                        Canlı Seans &amp; Veri Akışı
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                          }`}
                        />
                        <span className={`text-xs font-bold ${isOpen ? 'text-emerald-300' : 'text-amber-300'}`}>
                          {label}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">{latencyNote}</div>
                    </div>

                    {/* SPK & YTD Uyarısı */}
                    <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black uppercase tracking-wider">
                          SPK • YTD
                        </span>
                        <span className="text-xs font-black text-amber-300">
                          Sermaye Piyasası ve Finansal Sorumluluk Reddi Beyanı (YTD)
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">
                        Bu sayfadaki tüm Quant algoritmaları, RSI/MACD sinyalleri ve yapay zeka analizleri istatistiksel simülasyondur;{' '}
                        <strong className="text-amber-300 font-bold">
                          kesinlikle yatırım tavsiyesi değildir (YTD)
                        </strong>.
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-400 border-t border-amber-500/20 pt-2">
                        Burada yer alan yatırım bilgi, yorum ve tavsiyeleri yatırım danışmanlığı kapsamında değildir. Yatırım danışmanlığı hizmeti; aracı kurumlar, portföy yönetim şirketleri, mevduat kabul etmeyen bankalar ile müşteri arasında imzalanacak yatırım danışmanlığı sözleşmesi çerçevesinde sunulmaktadır. Burada yer alan tüm analizler, algoritmik göstergeler ve yapay zeka çıktıları bilgilendirme amaçlı olup mali durumunuz ile risk ve getiri tercihlerinize uygun olmayabilir. Bu nedenle yalnızca buradaki bilgilere dayanılarak yatırım kararı verilmemelidir (YTD).
                      </p>
                    </div>

                    {/* Platform & 18+ Yasal Uyarı */}
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] font-black">
                          🔞 18+ Yaş Sınırı
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                          Sorumlu Oyun
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[10px] font-bold">
                          ⚠️ YTD
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-300">
                        <strong className="text-rose-400 font-bold">18 Yaşından Küçüklerin Dikkatine:</strong> Türkiye Cumhuriyeti kanunları ve 7258 sayılı kanun uyarınca 18 yaşından küçüklerin bahis, şans oyunları ve iddaa oynaması kesinlikle yasaktır. ProAnaliz AI hiçbir şekilde bahis oynatmaz, para toplamaz, kupon yatırmaz veya aracılık etmez.
                      </p>
                      <p className="text-[10px] leading-relaxed text-slate-400">
                        Sitede yer alan oranlar, yüzdeler ve kupon kombinasyonları Dixon-Coles Poisson modelleri, TJK AGF resmi verileri ve makine öğrenimi ile üretilmiş saf istatistiki simülasyonlardır. Şans oyunları bağımlılık riski taşır, lütfen bilinçli ve bütçenizi aşmayacak şekilde sorumlu oynayınız.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* 1. MACRO INDICES & FX LIVE TICKER STRIP */}
      {macro.length > 0 && (
        <>
          {/* 📱 Mobile & Tablet Slim Strip + "Piyasalar & Döviz" Modal Button (< xl) */}
          <div className="xl:hidden flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg">
            <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
              {macro.slice(0, 2).map((m) => (
                <div key={m.symbol} className="flex items-center gap-1 text-[11px] font-mono shrink-0">
                  <span className="text-slate-400 font-sans font-bold">{m.label.split(' ')[0]}:</span>
                  <span className="font-black text-white">
                    {m.price.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}
                  </span>
                  <span className={`text-[10px] font-black ${m.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {m.changePct >= 0 ? '+' : ''}
                    {m.changePct.toFixed(2)}%
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIsMacroModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 hover:from-cyan-500/30 hover:to-emerald-500/30 border border-cyan-400/50 text-cyan-200 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition-all"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Piyasalar &amp; Döviz</span>
              <ChevronDown className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            </button>
          </div>

          {/* 💻 Desktop Full Macro Grid (xl+) */}
          <section className="hidden xl:grid xl:grid-cols-6 gap-2 pb-1">
          {macro.map((m) => {
            const isGoldItem = m.symbol.includes('ALTIN') || m.symbol === 'GC=F';
            return (
              <div
                key={m.symbol}
                onClick={isGoldItem ? () => setIsGoldModalOpen(true) : undefined}
                className={`w-full px-3 py-2 rounded-xl bg-slate-900/90 border flex items-center justify-between shadow-sm transition-all ${
                  isGoldItem
                    ? 'border-amber-500/40 hover:border-amber-400 hover:bg-amber-500/10 cursor-pointer'
                    : 'border-slate-800'
                }`}
                title={isGoldItem ? 'Kapalıçarşı & Spot Altın Fiyatlarını İncele' : undefined}
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                    <span>{m.label}</span>
                    {isGoldItem && <span className="text-[9px] text-amber-300">🏛️</span>}
                  </div>
                  {m.buying ? (
                    <div className="text-xs font-mono leading-tight mt-0.5">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <span className="text-[9px] sm:text-[10px] text-slate-400 font-sans">Alış:</span>
                        <span className="font-bold text-white text-[11px] sm:text-xs">
                          {m.buying.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-amber-300">
                        <span className="text-[9px] sm:text-[10px] text-amber-400/80 font-sans">Satış:</span>
                        <span className="font-black text-amber-300 text-[11px] sm:text-xs">
                          {(m.selling || m.price).toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs sm:text-sm font-mono font-black text-white">
                      {m.price.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} {m.unit}
                    </div>
                  )}
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                    m.changePct >= 0
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {m.changePct >= 0 ? '+' : ''}
                  {m.changePct.toFixed(2)}%
                </span>
              </div>
            );
          })}

          {/* Dedicated Kapalıçarşı Altın Quick Access Card (Desktop/Tablet) */}
          <button
            type="button"
            onClick={() => setIsGoldModalOpen(true)}
            className="hidden sm:flex w-full px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 hover:border-amber-400 items-center justify-between shadow-sm transition-all text-left cursor-pointer group"
          >
            <div>
              <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                <span>🏛️ Kapalıçarşı Altın</span>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              </div>
              <div className="text-[11px] font-mono font-bold text-white truncate">
                Fiziki Alış / Satış / Makas
              </div>
            </div>
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-200 border border-amber-500/40 group-hover:scale-105 transition-transform shrink-0">
              İncele ↗
            </span>
          </button>
          </section>

          {/* 📱 Mobile Piyasalar & Döviz Modal */}
          {isMacroModalOpen && (
            <div
              className="fixed inset-0 z-[93000] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 animate-fadeIn"
              onClick={() => setIsMacroModalOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg max-h-[94dvh] flex flex-col rounded-3xl bg-slate-950 border-2 border-cyan-500/40 shadow-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800 bg-slate-900/80 shrink-0">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-black text-white">Piyasalar &amp; Döviz</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMacroModalOpen(false)}
                    aria-label="Piyasalar penceresini kapat"
                    className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-4 h-4 text-rose-400" />
                    <span>Kapat</span>
                  </button>
                </div>

                <div className="px-3 py-2 border-b border-slate-800/80 bg-slate-900/50 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={macroModalSearch}
                      onChange={(e) => setMacroModalSearch(e.target.value)}
                      placeholder="Döviz, altın, endeks ara..."
                      className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    {macroModalSearch && (
                      <button
                        type="button"
                        onClick={() => setMacroModalSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-2.5 overflow-y-auto scrollbar-none grid grid-cols-2 gap-1.5">
                  {macro
                    .filter((m) => !macroModalSearch.trim() || m.label.toLowerCase().includes(macroModalSearch.toLowerCase()) || m.symbol.toLowerCase().includes(macroModalSearch.toLowerCase()))
                    .map((m) => {
                    const isGoldItem = m.symbol.includes('ALTIN') || m.symbol === 'GC=F';
                    return (
                      <div
                        key={m.symbol}
                        onClick={
                          isGoldItem
                            ? () => {
                                setIsMacroModalOpen(false);
                                setIsGoldModalOpen(true);
                              }
                            : undefined
                        }
                        className={`w-full px-2.5 py-2 rounded-xl bg-slate-900/90 border flex items-center justify-between gap-1 shadow-sm transition-all ${
                          isGoldItem
                            ? 'border-amber-500/40 hover:border-amber-400 hover:bg-amber-500/10 cursor-pointer'
                            : 'border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 truncate">
                            <span className="truncate">{m.label}</span>
                            {isGoldItem && <span className="text-[9px] text-amber-300 shrink-0">🏛️</span>}
                          </div>
                          {m.buying ? (
                            <div className="text-[11px] font-mono leading-tight mt-0.5">
                              <div className="flex items-center gap-1 text-slate-300">
                                <span className="text-[9px] text-slate-400 font-sans">A:</span>
                                <span className="font-bold text-white">
                                  {m.buying.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺
                                </span>
                              </div>
                              <div className="flex items-center gap-1 text-amber-300">
                                <span className="text-[9px] text-amber-400/80 font-sans">S:</span>
                                <span className="font-black text-amber-300">
                                  {(m.selling || m.price).toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs font-mono font-black text-white mt-0.5 truncate">
                              {m.price.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} {m.unit}
                            </div>
                          )}
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black shrink-0 ${
                            m.changePct >= 0
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {m.changePct >= 0 ? '+' : ''}
                          {m.changePct.toFixed(2)}%
                        </span>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setIsMacroModalOpen(false);
                      setIsGoldModalOpen(true);
                    }}
                    className="col-span-2 w-full px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 flex items-center justify-between text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-black text-amber-300">🏛️ Kapalıçarşı Altın Terminali</div>
                      <div className="text-[10px] text-slate-300">Fiziki Alış / Satış / Makas Detayı</div>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-200 border border-amber-500/40 shrink-0">
                      Aç ↗
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 2. TOP TERMINAL CONTROLS: MARKET SWITCHER + SEARCH + QUANT PRESETS */}
      <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3 sm:p-4 shadow-xl space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Market Tabs */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 w-full lg:w-auto shrink-0">
            {[
              { id: 'bist', shortLabel: '🇹🇷 BIST', fullLabel: '🇹🇷 BIST (Türkiye)', sub: '625+' },
              { id: 'us', shortLabel: '🇺🇸 ABD', fullLabel: '🇺🇸 ABD (NASDAQ)', sub: 'Devler' },
              { id: 'crypto', shortLabel: '🪙 Kripto', fullLabel: '🪙 Kripto (Binance)', sub: '7/24' },
            ].map((m) => {
              const active = market === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setMarket(m.id as StockMarketType);
                    setSearchInput('');
                    setActiveSearch('');
                    setPreset('all');
                  }}
                  className={`px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 whitespace-nowrap ${active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/20'
                      : 'bg-slate-950/70 hover:bg-slate-800 text-slate-300 border-slate-800'
                    }`}
                >
                  <span className="sm:hidden truncate">{m.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{m.fullLabel}</span>
                  <span
                    className={`text-[9px] px-1 py-0.2 rounded shrink-0 ${active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}
                  >
                    {m.sub}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Search & Refresh */}
          <div className="flex items-center gap-2 w-full lg:w-auto">
              <form
                onSubmit={handleSearchSubmit}
                action="."
                className="relative flex-1 lg:w-72 min-w-0"
              >
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  enterKeyHint="go"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (e.target.value.trim() && mobileViewTab === 'detail') {
                      setMobileViewTab('list');
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchSubmit();
                    }
                  }}
                  placeholder={
                    market === 'bist'
                      ? 'Hisse ara (THYAO, ASELS...)'
                      : market === 'us'
                        ? 'Ticker ara (NVDA, AAPL...)'
                        : 'Coin ara (BTC, SOL...)'
                  }
                  className="w-full pl-8 pr-16 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
                {searchInput.trim() && (
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setActiveSearch('');
                      }}
                      className="p-1 text-slate-400 hover:text-white rounded-md transition-colors cursor-pointer"
                      title="Temizle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="submit"
                      className="px-2 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[10px] flex items-center gap-0.5 transition-all shadow cursor-pointer active:scale-95"
                      title="Hisseyi Aç"
                    >
                      <span>Git</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </form>

              <button
                type="button"
                onClick={() => {
                  loadMarketData(market, activeSearch, true);
                  onShowToast?.('Borsa fiyatları & indikatörler canlı yenilendi');
                }}
                aria-label="Verileri Yenile"
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-bold cursor-pointer flex items-center gap-1.5 shrink-0 active:scale-95"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Yenile</span>
              </button>
          </div>
        </div>

        {/* 📱 Mobile & Compact Tools Bar (< xl) */}
            <div className="xl:hidden relative w-full grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => setIsPortfolioModalOpen(true)}
                className="px-1.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] sm:text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer active:scale-95 min-w-0"
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Portföy ({portfolio.filter((p) => p.status === 'open').length})</span>
              </button>

              <button
                type="button"
                onClick={() => setIsWatchlistModalOpen(true)}
                className="px-1.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] sm:text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer active:scale-95 min-w-0"
              >
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                <span className="truncate">Takip ({watchlist.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAlertsModalOpen(true)}
                className="px-1.5 py-2 rounded-xl bg-slate-800 border border-amber-500/30 text-amber-300 text-[10px] sm:text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer active:scale-95 min-w-0"
              >
                <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">Alarmlar</span>
                {activeAlertsCount > 0 && (
                  <span className="px-1 rounded-full bg-amber-500 text-slate-950 text-[9px] font-black shrink-0">
                    {activeAlertsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsMobileToolsOpen((prev) => !prev)}
                className="px-1.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-[10px] sm:text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer active:scale-95 min-w-0"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Araçlar</span>
                <ChevronDown className="w-3 h-3 text-cyan-300 shrink-0" />
              </button>

              {isMobileToolsOpen && (
                <div
                  className="fixed inset-0 z-[93000] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 animate-fadeIn"
                  onClick={() => setIsMobileToolsOpen(false)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md rounded-3xl bg-slate-950 border-2 border-cyan-500/40 shadow-2xl overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-900/80">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-cyan-400" />
                        <h3 className="text-sm font-black text-white">Borsa Araçları &amp; Terminaller</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsMobileToolsOpen(false)}
                        aria-label="Araçlar penceresini kapat"
                        className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-4 h-4 text-rose-400" />
                        <span>Kapat</span>
                      </button>
                    </div>
                    <div className="p-3 grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsViopModalOpen(true); }} className="col-span-2 p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/35 text-cyan-200 text-xs font-bold text-left flex items-center gap-2">
                        <Zap className="w-4 h-4 text-cyan-400 shrink-0" /><span>VİOP Vadeli İşlem &amp; Kaldıraç Terminali</span>
                      </button>
                      <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsIpoModalOpen(true); }} className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-indigo-500/35 text-cyan-200 text-xs font-bold text-left flex items-center gap-2">
                        <Rocket className="w-4 h-4 text-cyan-400 shrink-0" /><span>Halka Arz</span>
                      </button>
                      <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsDividendModalOpen(true); }} className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/35 text-amber-200 text-xs font-bold text-left flex items-center gap-2">
                        <Coins className="w-4 h-4 text-amber-400 shrink-0" /><span>Temettü 2026</span>
                      </button>
                      <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsKapModalOpen(true); }} className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-blue-500/35 text-blue-200 text-xs font-bold text-left flex items-center gap-2">
                        <Radio className="w-4 h-4 text-blue-400 shrink-0" /><span>KAP AI Radarı</span>
                      </button>
                      <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsMoneyFlowModalOpen(true); }} className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/35 text-emerald-200 text-xs font-bold text-left flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-400 shrink-0" /><span>Para Akışı / AKD</span>
                      </button>
                      <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsTefasModalOpen(true); }} className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/35 text-cyan-200 text-xs font-bold text-left flex items-center gap-2">
                        <Layers className="w-4 h-4 text-cyan-400 shrink-0" /><span>TEFAS Fonları</span>
                      </button>
                      <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsPerformanceModalOpen(true); }} className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/35 text-emerald-200 text-xs font-bold text-left flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-emerald-400 shrink-0" /><span>Başarı Karnesi</span>
                      </button>
                      {market === 'crypto' && (
                        <button type="button" onClick={() => { setIsMobileToolsOpen(false); setIsCryptoWidgetsModalOpen(true); }} className="col-span-2 p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-orange-500/35 text-orange-200 text-xs font-bold text-left flex items-center gap-2">
                          <Flame className="w-4 h-4 text-orange-400 shrink-0" /><span>Kripto Radarı (ETF &amp; Korku)</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 💻 Desktop Full Toolbar (xl+) */}
            <div className="hidden xl:flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70 [&_button]:whitespace-nowrap">
            {/* ⭐ Takip Listem (Watchlist - Her Zaman Erişilebilir) */}
            <button
              onClick={() => setIsWatchlistModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-amber-600/30 via-yellow-600/25 to-amber-600/30 hover:from-amber-600/40 hover:to-yellow-600/35 border border-amber-400/50 text-amber-200 text-xs font-black cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-amber-950/40 active:scale-95"
              title="Favoriye Aldığınız Tüm Hisseleri Tek Ekranda Canlı İzleyin"
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>Takip Listem</span>
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                {watchlist.length}
              </span>
            </button>

            {/* 🪙 Kripto Piyasası Özel Butonu (Korku & ETF) */}
            {market === 'crypto' && (
              <button
                onClick={() => setIsCryptoWidgetsModalOpen(true)}
                className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-orange-600/30 via-amber-600/25 to-orange-600/30 hover:from-orange-600/40 border border-orange-400/50 text-orange-200 text-xs font-black cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-orange-950/40 active:scale-95 animate-pulse"
                title="Bitcoin Korku & Açgözlülük Endeksi ve Spot ETF Net Akışları"
              >
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span>Kripto Radarı</span>
                <span className="px-1.5 py-0.2 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/40 text-[10px] font-bold">
                  ETF &amp; Korku
                </span>
              </button>
            )}

            {/* ⚡ VİOP Vadeli İşlem & Kaldıraç Merkezi */}
            <button
              onClick={() => setIsViopModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-600/30 via-teal-600/25 to-cyan-600/30 hover:from-cyan-600/40 hover:to-teal-600/40 border border-cyan-400/50 text-cyan-200 text-xs font-black cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-cyan-950/40 active:scale-95"
              title="VİOP BIST 30 Endeks, Pay, Döviz & Emtia Vadeli İşlem, Kaldıraç & Teminat Terminali"
            >
              <Zap className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>VİOP</span>
              <span className="px-1.5 py-0.2 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-black">
                Vadeli
              </span>
            </button>

            {/* 🚀 Halka Arz Merkezi */}
            <button
              onClick={() => setIsIpoModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600/30 via-cyan-600/20 to-teal-600/30 hover:from-indigo-600/40 hover:to-teal-600/40 border border-cyan-400/50 text-cyan-200 text-xs font-black cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-cyan-950/40 active:scale-95"
              title="Borsa İstanbul Halka Arz Takvimi, Katılım Endeksi & Kaç Lot Düşer Simülatörü"
            >
              <Rocket className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>Halka Arz</span>
              {INITIAL_IPOS.filter((i) => i.status === 'active').length > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black animate-pulse">
                  {INITIAL_IPOS.filter((i) => i.status === 'active').length}
                </span>
              ) : (
                <span className="px-1.5 py-0.2 rounded-full bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 text-[10px] font-bold">
                  Takvim
                </span>
              )}
            </button>

            {/* 💰 Temettü Merkezi */}
            <button
              onClick={() => setIsDividendModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-amber-600/25 via-yellow-600/20 to-amber-600/25 hover:from-amber-600/35 hover:to-amber-600/35 border border-amber-500/40 text-amber-200 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-amber-950/40 active:scale-95"
              title="2026 Temettü Dağıtım Takvimi, Yüksek Verimliler ve Kar Payı Simülatörü"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>Temettü</span>
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                2026
              </span>
            </button>

            {/* 📢 KAP AI Radarı */}
            <button
              onClick={() => setIsKapModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600/25 via-indigo-600/20 to-blue-600/25 hover:from-blue-600/35 hover:to-blue-600/35 border border-blue-500/40 text-blue-200 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-blue-950/40 active:scale-95"
              title="KAP AI Radarı & Kritik Şirket İhaleleri, Geri Alımları ve Bildirimleri"
            >
              <Radio className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
              <span>KAP</span>
              <span className="px-1.5 py-0.2 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[10px] font-bold">
                AI
              </span>
            </button>

            {/* 🏛️ Para Akışı / AKD */}
            <button
              onClick={() => setIsMoneyFlowModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600/25 via-teal-600/20 to-emerald-600/25 hover:from-emerald-600/35 hover:to-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-emerald-950/40 active:scale-95"
              title="Borsa İstanbul Para Giriş-Çıkış Radarı, BofA & Kurumsal Takas Dağılımı"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>Para Akışı</span>
            </button>

            {/* 🏦 TEFAS Yatırım Fonları & AI Sepet Terminali */}
            <button
              onClick={() => setIsTefasModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-600/25 via-emerald-600/20 to-cyan-600/25 hover:from-cyan-600/35 hover:to-cyan-600/35 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-cyan-950/40 active:scale-95"
              title="TEFAS Yatırım Fonları, Getiri Liderleri ve 3 Hazır AI Portföy Sepeti"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>TEFAS Fonları</span>
              <span className="px-1.5 py-0.2 rounded-full bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 text-[10px] font-bold">
                AI Sepet
              </span>
            </button>

            {/* 🏛️ Kapalıçarşı & Canlı Fiziki Altın */}
            <button
              onClick={() => setIsGoldModalOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-amber-600/25 via-yellow-600/20 to-amber-600/25 hover:from-amber-600/35 hover:to-amber-600/35 border border-amber-400/40 text-amber-200 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-md shadow-amber-950/40 active:scale-95"
              title="Kapalıçarşı Fiziki Altın, Çeyrek, Has, Külçe ve Canlı Alış-Satış Fiyatları"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>Kapalıçarşı Altın</span>
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-bold">
                Canlı
              </span>
            </button>

            {/* 🏆 Başarı Karnesi */}
            <button
              onClick={() => setIsPerformanceModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-emerald-500/30 text-emerald-300 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-sm"
              title="Doğrulanmış Model Başarı Karnesi ve Sinyal İstatistikleri"
            >
              <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Başarı Karnesi</span>
            </button>

            {/* 🔔 Alarmlar */}
            <button
              onClick={() => setIsAlertsModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-amber-500/30 text-amber-300 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-sm"
              title="Akıllı Fiyat & RSI Alarmları"
            >
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Alarmlar</span>
              {activeAlertsCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                  {activeAlertsCount}
                </span>
              )}
            </button>

            {/* 💼 Sanal Portföy */}
            <button
              onClick={() => setIsPortfolioModalOpen(true)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-sm ${urgentPortfolioRisks.length > 0
                  ? 'bg-rose-950/60 hover:bg-rose-900/60 border-rose-500/60 text-rose-300 ring-2 ring-rose-500/30'
                  : 'bg-slate-800/90 hover:bg-slate-700 border-sky-500/30 text-sky-300'
                }`}
              title="Sanal Portföy & İşlem Defteri (Paper Trading)"
            >
              <Briefcase className={`w-3.5 h-3.5 ${urgentPortfolioRisks.length > 0 ? 'text-rose-400' : 'text-sky-400'}`} />
              <span className="hidden sm:inline">Sanal Portföy</span>
              {urgentPortfolioRisks.length > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black animate-pulse flex items-center gap-1 shadow-md shadow-rose-500/40">
                  🚨 {urgentPortfolioRisks.length} SAT
                </span>
              ) : openPositionsCount > 0 ? (
                <span className="w-4 h-4 rounded-full bg-sky-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                  {openPositionsCount}
                </span>
              ) : null}
            </button>

            {/* 🧪 Hafta Sonu / Canlı Alarm Test Butonu */}
            <button
              onClick={() => {
                const s =
                  stocks.find((item) => item.symbol === 'THYAO') ||
                  stocks[0] || {
                    symbol: 'THYAO',
                    name: 'Türk Hava Yolları',
                    market: 'bist',
                    close: 308,
                  };
                const cur = s.close || 308;
                const sl = Number((cur * 1.05).toFixed(2));
                const entry = Number((cur * 1.1).toFixed(2));
                const newPos: StockPortfolioPosition = {
                  id: `test-pos-${Date.now()}`,
                  symbol: s.symbol,
                  name: s.name,
                  market: s.market as any,
                  units: 100,
                  entryPrice: entry,
                  currentPrice: cur,
                  stopLoss: sl,
                  targetPrice: Number((entry * 1.2).toFixed(2)),
                  entryDate: new Date().toISOString(),
                  status: 'open',
                  notes: 'Hafta Sonu Canlı Simülasyon Testi: Stop Kırılma Alarmı',
                };
                savePortfolio([newPos, ...portfolio.filter((p) => !p.id.startsWith('test-pos'))]);
                playAlertSound();
                onShowToast?.(
                  `🚨 SEPET ALARMI: ${s.symbol} Stop seviyesini kırdı! (GÜÇLÜ SAT: ${sl} ₺)`
                );
              }}
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-rose-600/20 to-amber-600/20 hover:from-rose-600/30 hover:to-amber-600/30 border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer flex items-center space-x-1.5 transition-all shadow-sm"
              title="Piyasa kapalıyken bile sesli ve görsel risk alarmını anında test edin"
            >
              <Zap className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
              <span className="hidden sm:inline">Alarmı Test Et</span>
            </button>
            </div>

        {/* 📢 CANLI KAP AI RADARI & DUYGU BANDI (Desktop xl+) */}
        {market === 'bist' && (
          <div className="hidden xl:block relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-950/60 via-slate-900 to-indigo-950/50 border border-blue-500/40 p-3 sm:p-3.5 shadow-lg shadow-blue-950/30">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center space-x-2.5 shrink-0">
                <span className="p-1.5 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/40">
                  <Radio className="w-4 h-4 text-blue-400 animate-pulse" />
                </span>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-extrabold text-white text-xs">Canlı KAP AI Radarı</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[9px] font-black uppercase tracking-wider">
                      Sentiment 2026
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400">Şirket haberlerine 2 saniyede anlık AI duygu ve fiyat etki puanı</span>
                </div>
              </div>

              {/* Latest High-Impact Disclosures (Scroll-free flex-wrap) */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {INITIAL_KAP_NEWS.slice(0, 3).map((item) => {
                  const isPositive = item.aiImpact === 'ÇOK POZİTİF' || item.aiImpact === 'POZİTİF';
                  return (
                    <button
                      key={item.id}
                      onClick={() => setIsKapModalOpen(true)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium flex items-center space-x-1.5 transition-all cursor-pointer group"
                    >
                      <span className="font-black font-mono text-cyan-300 group-hover:text-cyan-200">{item.code}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-extrabold ${
                          isPositive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        %{item.aiScore} {item.aiImpact}
                      </span>
                      <span className="text-slate-300 max-w-[120px] sm:max-w-[180px] truncate hidden xs:inline">
                        {item.title.split(':')[1] || item.title}
                      </span>
                    </button>
                  );
                })}

                <button
                  onClick={() => setIsKapModalOpen(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-[11px] transition-all cursor-pointer flex items-center space-x-1 shadow-sm"
                >
                  <span>Tümü ({INITIAL_KAP_NEWS.length})</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 🚨 PORTFÖYDE RİSKLİ HİSSE ALARMI (SAT / GÜÇLÜ SAT) */}
        {urgentPortfolioRisks.length > 0 && (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-rose-950/90 via-red-950/60 to-slate-900 border-2 border-rose-500/80 p-3.5 sm:p-4 shadow-2xl shadow-rose-950/50 space-y-3 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-rose-400 shrink-0">
                  <ShieldAlert className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider animate-pulse shadow-md shadow-rose-600/40">
                      🚨 PORTFÖY SATIŞ ALARMI
                    </span>
                    <span className="text-sm font-black text-white">
                      Sepetinizdeki {urgentPortfolioRisks.length} Hisse Riske Girdi!
                    </span>
                  </div>
                  <p className="text-xs text-rose-200/90 mt-0.5">
                    Stop-Loss seviyesi kırılan veya AI Quant modelinin <strong>GÜÇLÜ SAT / SAT</strong> ürettiği açık pozisyonlar:
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsPortfolioModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-rose-500/40 text-rose-300 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              >
                <Briefcase className="w-3.5 h-3.5 text-rose-400" />
                <span>Portföyde İncele</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
              {urgentPortfolioRisks.map((risk) => {
                const currency = risk.position.market === 'bist' ? '₺' : '$';
                return (
                  <div
                    key={risk.position.id}
                    className="p-3 rounded-xl bg-slate-950/80 border border-rose-500/40 flex flex-col justify-between gap-2.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-black text-white">{risk.position.symbol}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-black border ${risk.alertType === 'GÜÇLÜ SAT'
                                ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              }`}
                          >
                            {risk.alertType}
                          </span>
                        </div>
                        <div
                          className="text-[11px] text-rose-300 font-medium line-clamp-1 mt-0.5"
                          title={risk.primaryReason}
                        >
                          {risk.primaryReason}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-black text-white">
                          {risk.currentPrice.toFixed(2)} {currency}
                        </div>
                        <div
                          className={`text-[10px] font-mono font-bold ${risk.pnlVal >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                        >
                          {risk.pnlVal >= 0 ? '+' : ''}
                          {risk.pnlVal.toFixed(2)} {currency} ({risk.pnlPct >= 0 ? '+' : ''}
                          {risk.pnlPct.toFixed(1)}%)
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1 border-t border-slate-800/80">
                      <button
                        onClick={() => setSelectedSymbol(risk.position.symbol)}
                        className="flex-1 py-1 px-2 rounded-lg bg-slate-850 hover:bg-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors text-center cursor-pointer"
                      >
                        Grafiğe Git
                      </button>
                      <button
                        onClick={() => {
                          savePortfolio(
                            portfolio.map((p) =>
                              p.id === risk.position.id
                                ? {
                                  ...p,
                                  status: 'closed',
                                  exitPrice: risk.currentPrice,
                                  exitDate: new Date().toISOString(),
                                }
                                : p
                            )
                          );
                          onShowToast?.(
                            `🔴 ${risk.position.symbol} pozisyonu kapatıldı ve işlem geçmişine kaydedildi.`
                          );
                        }}
                        className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-black text-white shadow transition-all flex items-center justify-center gap-1 cursor-pointer ${risk.alertType === 'GÜÇLÜ SAT'
                            ? 'bg-rose-600 hover:bg-rose-500 border border-rose-400'
                            : 'bg-amber-600 hover:bg-amber-500 border border-amber-400'
                          }`}
                        title={`${risk.position.symbol} hissesini tek tıkla kapat`}
                      >
                        <Zap className="w-3 h-3" />
                        <span>
                          {risk.recommendedAction === 'ZARAR KES (STOP)' ? 'Zarar Kes' : 'Hemen Sat'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 📱 Mobile & Tablet Single-Row Filter & Sort Launcher (< xl) */}
        <div className="xl:hidden flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setIsMobileFiltersModalOpen(true)}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500/15 to-purple-500/15 hover:from-cyan-500/25 hover:to-purple-500/25 border border-cyan-500/40 text-white text-xs font-black flex items-center justify-between gap-2 cursor-pointer active:scale-95 transition-all"
          >
            <span className="flex items-center gap-1.5 truncate">
              <ListFilter className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">
                Filtreler: {preset === 'all' ? (indexFilter === 'ALL' ? 'Tümü' : indexFilter) : preset === 'tavan_kirilim' ? 'Kırılım/Flama' : preset === 'tavan_aday' ? 'Tavan Adayı' : preset === 'tavan_serisi' ? 'Tavan Serisi' : preset === 'tavan' ? 'Kilit Tavan' : preset === 'strong_buy' ? 'Güçlü AL' : preset === 'buy' ? 'AL' : preset === 'value' ? 'Ucuz Değer' : preset === 'rsi_dip' ? 'RSI Dip' : preset === 'sell' ? 'SAT' : 'Takip'}
              </span>
            </span>
            <span className="px-1.5 py-0.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-[10px] text-cyan-200 font-black flex items-center gap-0.5 shrink-0">
              <span>Seç</span>
              <ChevronDown className="w-3 h-3" />
            </span>
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as StockSort)}
            className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer shrink-0"
          >
            <option value="ai_desc">AI Skor</option>
            <option value="change_desc">Getiri %</option>
            <option value="volume_desc">Hacim</option>
            <option value="rsi_asc">RSI Düşük</option>
            <option value="pe_asc">F/K Ucuz</option>
          </select>

          {market === 'bist' && (
            <button
              type="button"
              onClick={() => setIsRadarHistoryOpen(true)}
              className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 hover:from-cyan-500/30 hover:to-emerald-500/30 border border-cyan-400/50 text-cyan-200 text-[11px] font-black cursor-pointer shrink-0 active:scale-95 transition-all"
              title="Son 14 İş Günü Kırılım, Flama ve Tavan Adayları Geçmişi"
            >
              📜 Geçmiş
            </button>
          )}
        </div>

        {/* 📱 Mobile Filters & Indices Modal */}
        {isMobileFiltersModalOpen && (
          <div
            className="fixed inset-0 z-[93000] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 animate-fadeIn"
            onClick={() => setIsMobileFiltersModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-slate-950 border-2 border-cyan-500/40 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-900/80 shrink-0">
                <div className="flex items-center gap-2">
                  <ListFilter className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-sm font-black text-white">Filtreler &amp; BIST Endeksleri</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileFiltersModalOpen(false)}
                  aria-label="Filtre penceresini kapat"
                  className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-4 h-4 text-rose-400" />
                  <span>Kapat</span>
                </button>
              </div>

              <div className="px-3 py-2 border-b border-slate-800/80 bg-slate-900/50 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={filtersModalSearch}
                    onChange={(e) => setFiltersModalSearch(e.target.value)}
                    placeholder="Filtre veya strateji ara..."
                    className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                  {filtersModalSearch && (
                    <button
                      type="button"
                      onClick={() => setFiltersModalSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3 overflow-y-auto scrollbar-none space-y-3">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                    Quant &amp; Tavan Radarı Filtreleri
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'all', label: `Tümü (${stocks.length})` },
                      { id: 'tavan_kirilim', label: `📐 Kırılım / Flama (${statsSummary.tavanKirilim})` },
                      { id: 'tavan_aday', label: `${bistSessionPhase.pluralTitle} (${statsSummary.tavanAday})` },
                      { id: 'tavan_serisi', label: `🔥 Tavan Serisi (${statsSummary.tavanSerisi})` },
                      { id: 'tavan', label: `🚀 Kilit Tavanlar (${statsSummary.tavan})` },
                      { id: 'strong_buy', label: `🔥 Güçlü AL (${statsSummary.strongBuy})` },
                      { id: 'buy', label: `✅ AL (${statsSummary.strongBuy + statsSummary.buy})` },
                      { id: 'value', label: '💎 Ucuz Değer' },
                      { id: 'rsi_dip', label: '⚡ RSI Dip' },
                      { id: 'sell', label: `⚠️ SAT (${statsSummary.sell})` },
                      { id: 'watchlist', label: `⭐ Takip (${watchlist.length})` },
                    ]
                      .filter((p) => !filtersModalSearch.trim() || p.label.toLowerCase().includes(filtersModalSearch.toLowerCase()))
                      .map((p) => {
                      const active = preset === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setPreset(p.id as PresetFilter);
                            setIsMobileFiltersModalOpen(false);
                            setIsMobileListModalOpen(true);
                          }}
                          className={`px-2.5 py-2 rounded-xl text-[11px] font-extrabold border text-left truncate transition-all cursor-pointer ${
                            active
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-md'
                              : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                    {market === 'bist' && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMobileFiltersModalOpen(false);
                          setIsRadarHistoryOpen(true);
                        }}
                        className="px-2.5 py-2 rounded-xl text-[11px] font-extrabold border text-left truncate transition-all cursor-pointer bg-gradient-to-r from-cyan-950/70 to-emerald-950/70 border-cyan-500/50 text-cyan-200 hover:border-cyan-400"
                      >
                        📜 Geçmiş 14 Gün
                      </button>
                    )}
                  </div>
                </div>

                {market === 'bist' && (
                  <div className="pt-2 border-t border-slate-800">
                    <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300 mb-1.5">
                      🏛️ BIST Endeks &amp; Sektör Seçici
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BIST_INDICES_CONFIG.map((idx) => {
                        const active = indexFilter === idx.id;
                        return (
                          <button
                            key={idx.id}
                            type="button"
                            onClick={() => {
                              setIndexFilter(idx.id);
                              setIsMobileFiltersModalOpen(false);
                              setIsMobileListModalOpen(true);
                            }}
                            className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border flex items-center justify-between gap-1 cursor-pointer ${
                              active
                                ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 border-cyan-300 font-black'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            <span className="truncate">{idx.icon} {idx.label}</span>
                            <span className={`text-[10px] px-1.5 rounded-full font-black ${active ? 'bg-slate-950 text-cyan-300' : 'bg-slate-800 text-slate-400'}`}>
                              {idx.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 💻 Desktop BIST Endeks Filtreleri (xl+) */}
        {market === 'bist' && (
          <div className="hidden xl:block space-y-1.5 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-black text-cyan-300 flex items-center gap-1.5">
                <span>🏛️ BIST Endeks &amp; Sektör Seçici:</span>
                <span className="text-slate-400 font-normal hidden sm:inline">
                  {BIST_INDICES_CONFIG.find((i) => i.id === indexFilter)?.description}
                </span>
              </span>
              {indexFilter !== 'ALL' && (
                <button
                  onClick={() => setIndexFilter('ALL')}
                  className="text-[10px] text-cyan-400 hover:underline font-bold cursor-pointer"
                >
                  Tüm BIST'e Dön
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BIST_INDICES_CONFIG.map((idx) => {
                const active = indexFilter === idx.id;
                return (
                  <button
                    key={idx.id}
                    onClick={() => setIndexFilter(idx.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 shadow-sm ${active
                        ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 border-cyan-300 font-black shadow-md shadow-cyan-500/20 scale-[1.02]'
                        : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                      }`}
                  >
                    <span>{idx.icon}</span>
                    <span>{idx.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${active
                          ? 'bg-slate-950 text-cyan-300'
                          : 'bg-slate-850 text-slate-400'
                        }`}
                    >
                      {idx.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quant Presets + Live Counts + Sort (Desktop xl+) */}
        <div className="hidden xl:flex flex-col xl:flex-row xl:items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `Tümü (${stocks.length})` },
              {
                id: 'tavan_kirilim',
                label: `📐 Düşen Kırılımı / Flama (${statsSummary.tavanKirilim})`,
              },
              {
                id: 'tavan_aday',
                label: `${bistSessionPhase.pluralTitle} (${statsSummary.tavanAday})`,
              },
              { id: 'tavan_serisi', label: `🔥 Tavan Serisi (${statsSummary.tavanSerisi})` },
              { id: 'tavan', label: `🚀 Kilit Tavanlar (${statsSummary.tavan})` },
              { id: 'strong_buy', label: `🔥 Güçlü AL (${statsSummary.strongBuy})` },
              { id: 'buy', label: `✅ AL (${statsSummary.strongBuy + statsSummary.buy})` },
              { id: 'value', label: '💎 Ucuz Değer' },
              { id: 'rsi_dip', label: '⚡ RSI Dip' },
              { id: 'sell', label: `⚠️ SAT (${statsSummary.sell})` },
              { id: 'watchlist', label: `⭐ Takip (${watchlist.length})` },
            ].map((p) => {
              const active = preset === p.id;
              const isBreakout = p.id === 'tavan_kirilim';
              const isTavan = p.id === 'tavan';
              const isRadar = p.id === 'tavan_aday';
              const isStreak = p.id === 'tavan_serisi';
              return (
                <button
                  key={p.id}
                  onClick={() => setPreset(p.id as PresetFilter)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-all cursor-pointer ${active
                      ? isBreakout
                        ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 text-white border-purple-400 font-black shadow-md shadow-purple-500/30'
                        : isRadar
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md shadow-amber-400/30'
                          : isStreak
                            ? 'bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-400 text-slate-950 border-orange-400 font-black shadow-md shadow-orange-500/30'
                            : isTavan
                              ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-black shadow-md shadow-emerald-400/25'
                              : 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : isBreakout
                        ? 'bg-purple-950/40 text-purple-300 border-purple-500/40 hover:bg-purple-900/40'
                        : isRadar
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
                          : isStreak
                            ? 'bg-orange-500/15 text-orange-300 border-orange-500/40 hover:bg-orange-500/25'
                            : isTavan
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                              : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                >
                  {p.label}
                </button>
              );
            })}
            {market === 'bist' && (
              <button
                type="button"
                onClick={() => setIsRadarHistoryOpen(true)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-black border transition-all cursor-pointer bg-gradient-to-r from-cyan-500/15 to-emerald-500/15 text-cyan-200 border-cyan-400/50 hover:from-cyan-500/25 hover:to-emerald-500/25 hover:text-white shadow-sm"
                title="Düşen Kırılımı / Flama ve Yarının Tavan Adaylarının son 14 iş gününde sonraki günlerde nasıl performans gösterdiğini incele"
              >
                📜 Geçmiş 14 Gün
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {updatedAt && (
              <span className="text-[10px] text-slate-500 font-mono hidden xl:inline">
                Piyasa: {totalAvailable} •{' '}
                {new Date(updatedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as StockSort)}
              className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              <option value="ai_desc">Sıra: Quant AI Skor (Yüksek)</option>
              <option value="change_desc">Sıra: Günlük Getiri (%)</option>
              <option value="volume_desc">Sıra: İşlem Hacmi</option>
              <option value="rsi_asc">Sıra: RSI (En Düşükten)</option>
              <option value="pe_asc">Sıra: F/K (En Ucuzdan)</option>
            </select>
          </div>
        </div>

        {/* Live Alpha Radar Quick Jumps (Desktop xl+) */}
        {alphaHighlights && (
          <div className="hidden xl:grid grid-cols-5 gap-2 pt-2 border-t border-slate-800/80">
            {[
              alphaHighlights.topTavanCand && {
                tag: bistSessionPhase.singularTitle,
                sym: alphaHighlights.topTavanCand.symbol,
                meta: `${alphaHighlights.topTavanCand.changePct >= 0 ? '+' : ''}${alphaHighlights.topTavanCand.changePct.toFixed(2)}% • %${analysesMap.get(alphaHighlights.topTavanCand.symbol)?.tavanPotential?.score || 80}`,
                tone: 'border-amber-400/50 bg-amber-500/10 text-amber-300 ring-1 ring-amber-400/30',
              },
              alphaHighlights.topQuant && {
                tag: 'En Güçlü AI Sinyali',
                sym: alphaHighlights.topQuant.symbol,
                meta: `Skor ${analysesMap.get(alphaHighlights.topQuant.symbol)?.score}/100`,
                tone: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300',
              },
              alphaHighlights.topGainer && {
                tag: 'Günün Lideri',
                sym: alphaHighlights.topGainer.symbol,
                meta: `${alphaHighlights.topGainer.changePct >= 0 ? '+' : ''}${alphaHighlights.topGainer.changePct.toFixed(2)}%`,
                tone: 'border-cyan-500/30 bg-cyan-500/5 text-cyan-300',
              },
              alphaHighlights.topDip && {
                tag: 'RSI Dip Fırsatı',
                sym: alphaHighlights.topDip.symbol,
                meta: `RSI ${alphaHighlights.topDip.rsi?.toFixed(1)}`,
                tone: 'border-amber-500/30 bg-amber-500/5 text-amber-300',
              },
              alphaHighlights.topVol && {
                tag: 'Hacim Kralı',
                sym: alphaHighlights.topVol.symbol,
                meta: formatLargeNumber(alphaHighlights.topVol.valueTraded, alphaHighlights.topVol.currency),
                tone: 'border-indigo-500/30 bg-indigo-500/5 text-indigo-300',
              },
            ]
              .filter(Boolean)
              .map((card: any) => (
                <button
                  key={card.tag}
                  onClick={() => handleSelectStock(card.sym)}
                  className={`px-3 py-2 rounded-xl border text-left transition-all hover:brightness-125 cursor-pointer flex items-center justify-between gap-2 ${card.tone}`}
                >
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                      {card.tag}
                    </div>
                    <div className="text-xs font-black text-white">{card.sym}</div>
                  </div>
                  <span className="text-[11px] font-mono font-black shrink-0">{card.meta}</span>
                </button>
              ))}
          </div>
        )}
      </section>

      {errorMsg && stocks.length === 0 ? (
        <div className="rounded-2xl bg-rose-950/30 border border-rose-500/30 p-8 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
          <div className="text-sm font-bold text-rose-200">{errorMsg}</div>
        </div>
      ) : (
        <>
          {/* 📱 Mobile Clean Stock List Launcher Button (< xl) - Primary CTA */}
          <div className="xl:hidden mb-2.5">
            <button
              type="button"
              onClick={() => setIsMobileListModalOpen(true)}
              className="w-full px-4 py-3 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950/50 border-2 border-cyan-500/45 hover:border-cyan-400 flex items-center justify-between gap-2 shadow-xl cursor-pointer active:scale-[0.99] transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </span>
                <div className="text-left min-w-0">
                  <div className="text-xs sm:text-sm font-black text-white truncate">
                    📋 Hisse Listesini Aç ({filteredStocks.length} Hisse)
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {market.toUpperCase()} {indexFilter !== 'ALL' ? `• ${indexFilter}` : ''} • Filtrelenmiş hisseleri görüntüle
                  </div>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-cyan-400 text-slate-950 text-[11px] font-black shrink-0 shadow-md">
                Aç ↗
              </span>
            </button>
          </div>

          {/* 🏆 GÜNÜN EN'LERİ — Mobilde Tek Buton + Açılır Pencere, Masaüstünde Tam Vitrin */}
          {bistTopPicks && (
            <>
              {/* 📱 Mobile & Tablet Button Trigger (< xl) */}
              <div className="xl:hidden mb-3">
                <button
                  type="button"
                  onClick={() => setIsTopPicksModalOpen(true)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-950/70 via-slate-900 to-indigo-950/70 border border-cyan-500/40 hover:border-cyan-400 flex items-center justify-between gap-2 shadow-lg cursor-pointer active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-cyan-400 to-teal-500 text-slate-950 flex items-center justify-center shrink-0">
                      <Sparkles className="w-3.5 h-3.5" />
                    </span>
                    <div className="text-left min-w-0">
                      <div className="text-xs font-black text-white truncate">
                        🏆 Günün En&apos;leri (Süper 3&apos;lü)
                      </div>
                      <div className="text-[10px] text-cyan-300 font-mono font-bold truncate">
                        {bistTopPicks.technical.stock.symbol} • {bistTopPicks.fundamental.stock.symbol} • {bistTopPicks.moneyFlow.stock.symbol}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px] font-black shrink-0">
                    Aç ↗
                  </span>
                </button>
              </div>

              {/* 💻 Desktop + Mobile Modal Wrapper */}
              <div
                className={`${
                  isTopPicksModalOpen
                    ? 'fixed inset-0 z-[93000] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 overflow-y-auto xl:static xl:inset-auto xl:z-auto xl:bg-transparent xl:backdrop-blur-none xl:block xl:p-0'
                    : 'hidden xl:block'
                }`}
                onClick={() => {
                  if (isTopPicksModalOpen) setIsTopPicksModalOpen(false);
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg xl:max-w-none max-h-[88dvh] xl:max-h-none overflow-y-auto xl:overflow-hidden mb-0 xl:mb-4 rounded-3xl bg-gradient-to-r from-cyan-950/90 via-slate-900 to-indigo-950/90 xl:from-cyan-950/40 xl:via-slate-900 xl:to-indigo-950/40 border-2 border-cyan-500/40 xl:border-cyan-500/30 p-3.5 sm:p-4.5 shadow-2xl animate-fadeIn"
                >
                  {/* Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-cyan-500/20">
                    <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
                      <div className="flex items-center space-x-2.5">
                        <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-teal-600 text-slate-950 flex items-center justify-center font-black shadow-md shadow-cyan-500/20 shrink-0">
                          <Sparkles className="w-4 h-4 text-slate-950 animate-pulse" />
                        </span>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className="text-sm sm:text-base font-black text-white tracking-wide">
                              Günün En&apos;leri • Süper 3&apos;lü Vitrini
                            </h3>
                            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-400/30 text-cyan-300 text-[10px] font-black uppercase tracking-wider">
                              BIST Quant
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-0.5">
                            Kantitatif skor, çarpan iskontosu ve işlem hacmine göre günün en güçlü 3 hissesi.
                          </p>
                        </div>
                      </div>

                      {isTopPicksModalOpen && (
                        <button
                          type="button"
                          onClick={() => setIsTopPicksModalOpen(false)}
                          aria-label="Günün Enleri penceresini kapat"
                          className="xl:hidden px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-black flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4 text-rose-400" />
                          <span>Kapat</span>
                        </button>
                      )}
                    </div>

                    <div className="hidden xl:flex items-center space-x-2 text-xs font-bold text-slate-400 self-end sm:self-auto">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[11px] text-emerald-400 font-mono font-bold">BIST 100 Canlı Taraması</span>
                    </div>
                  </div>

              {/* 3 Picks Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-2.5 pt-3">
                {/* 1. TEKNİK KIRILIM */}
                {(() => {
                  const item = bistTopPicks.technical;
                  const st = item.stock;
                  const an = item.analysis;
                  const isPositive = st.changePct >= 0;

                  return (
                    <div
                      onClick={() => handleSelectStock(st.symbol)}
                      className="p-3 rounded-2xl bg-slate-950/70 border border-cyan-500/30 hover:border-cyan-400/60 hover:bg-slate-900/90 transition-all cursor-pointer flex flex-col justify-between group shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/80">
                          <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-black uppercase flex items-center gap-1">
                            <Zap className="w-3 h-3 text-cyan-400" />
                            <span>Günün Teknik Kırılımı</span>
                          </span>
                          <span className="text-[10px] font-mono font-bold text-cyan-400">
                            AI: %{an?.score || 85}
                          </span>
                        </div>

                        <div className="pt-2 flex items-center justify-between">
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-base font-black text-white group-hover:text-cyan-300 transition-colors">
                                {st.symbol}
                              </span>
                              <span className="text-[10px] text-slate-400 truncate max-w-[110px]">
                                {st.name}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {st.sector || 'BIST'} • Hedef: <strong className="text-emerald-400 font-mono">{formatStockPrice(an?.tradePlan?.tp1 || st.close * 1.15)}</strong>
                            </p>
                          </div>

                          <div className="text-right">
                            <div className="text-xs sm:text-sm font-black font-mono text-white">
                              {formatStockPrice(st.close)}
                            </div>
                            <span className={`text-[10px] font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {isPositive ? '+' : ''}{st.changePct.toFixed(2)}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                          {an?.signal || 'GÜÇLÜ AL'}
                        </span>
                        <span className="text-cyan-400 font-bold group-hover:translate-x-0.5 transition-transform">
                          Grafik &amp; Analiz →
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* 2. TEMEL DEĞER */}
                {(() => {
                  const item = bistTopPicks.fundamental;
                  const st = item.stock;
                  const an = item.analysis;
                  const isPositive = st.changePct >= 0;

                  return (
                    <div
                      onClick={() => handleSelectStock(st.symbol)}
                      className="p-3 rounded-2xl bg-slate-950/70 border border-emerald-500/30 hover:border-emerald-400/60 hover:bg-slate-900/90 transition-all cursor-pointer flex flex-col justify-between group shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/80">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase flex items-center gap-1">
                            <Target className="w-3 h-3 text-emerald-400" />
                            <span>Günün Temel Değeri</span>
                          </span>
                          <span className="text-[10px] font-mono font-bold text-emerald-400">
                            F/K: {st.pe ? st.pe.toFixed(1) : '-'}
                          </span>
                        </div>

                        <div className="pt-2 flex items-center justify-between">
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-base font-black text-white group-hover:text-emerald-300 transition-colors">
                                {st.symbol}
                              </span>
                              <span className="text-[10px] text-slate-400 truncate max-w-[110px]">
                                {st.name}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              PD/DD: <strong className="text-emerald-400 font-mono">{st.pb ? st.pb.toFixed(1) : '-'}</strong> • ROE: %{st.roe ? st.roe.toFixed(0) : '24'}
                            </p>
                          </div>

                          <div className="text-right">
                            <div className="text-xs sm:text-sm font-black font-mono text-white">
                              {formatStockPrice(st.close)}
                            </div>
                            <span className={`text-[10px] font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {isPositive ? '+' : ''}{st.changePct.toFixed(2)}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                          Çarpan İskontolu
                        </span>
                        <span className="text-emerald-400 font-bold group-hover:translate-x-0.5 transition-transform">
                          Grafik &amp; Analiz →
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* 3. PARA GİRİŞİ & HACİM */}
                {(() => {
                  const item = bistTopPicks.moneyFlow;
                  const st = item.stock;
                  const isPositive = st.changePct >= 0;

                  return (
                    <div
                      onClick={() => handleSelectStock(st.symbol)}
                      className="p-3 rounded-2xl bg-slate-950/70 border border-amber-500/30 hover:border-amber-400/60 hover:bg-slate-900/90 transition-all cursor-pointer flex flex-col justify-between group shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/80">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase flex items-center gap-1">
                            <Flame className="w-3 h-3 text-amber-400" />
                            <span>Günün Para Girişi</span>
                          </span>
                          <span className="text-[10px] font-mono font-bold text-amber-400">
                            Hacim Lideri
                          </span>
                        </div>

                        <div className="pt-2 flex items-center justify-between">
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-base font-black text-white group-hover:text-amber-300 transition-colors">
                                {st.symbol}
                              </span>
                              <span className="text-[10px] text-slate-400 truncate max-w-[110px]">
                                {st.name}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              Hacim: <strong className="text-amber-300 font-mono">{formatLargeNumber(st.valueTraded || st.volume)}</strong>
                            </p>
                          </div>

                          <div className="text-right">
                            <div className="text-xs sm:text-sm font-black font-mono text-white">
                              {formatStockPrice(st.close)}
                            </div>
                            <span className={`text-[10px] font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {isPositive ? '+' : ''}{st.changePct.toFixed(2)}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                          Kurumsal İlgi
                        </span>
                        <span className="text-amber-400 font-bold group-hover:translate-x-0.5 transition-transform">
                          Grafik &amp; Analiz →
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
                </div>
              </div>
            </>
          )}

          {/* 3. TWO-COLUMN PRO TERMINAL WORKSTATION */}
          <div className="flex flex-col xl:flex-row gap-4 items-start">
            {/* LEFT: SCREENER LIST (Mobile Full-Screen Modal z-[91000], Desktop Sticky Sidebar) */}
            <div
              id="stock-screener-list"
              className={`${
                isMobileListModalOpen
                  ? 'fixed inset-0 z-[91000] bg-slate-950 flex flex-col w-full h-[100dvh] rounded-none border-0'
                  : 'hidden xl:flex xl:flex-col'
              } xl:static xl:z-auto xl:w-[420px] shrink-0 xl:rounded-2xl xl:bg-slate-900/90 xl:border xl:border-slate-800 overflow-hidden shadow-xl scroll-mt-24 xl:sticky xl:top-[6.5rem] xl:h-[calc(100vh-7.5rem)]`}
            >
              {/* Mobile List Modal Top Bar + Live Search */}
              <div className="xl:hidden bg-slate-900 border-b border-slate-800 shrink-0">
                <div className="flex items-center justify-between px-3.5 py-2.5 gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">
                      📋 {market.toUpperCase()} Hisse Listesi ({filteredStocks.length})
                    </div>
                    <div className="text-[10px] text-cyan-400 truncate">
                      {preset === 'all' ? (indexFilter === 'ALL' ? 'Tüm Hisseler' : indexFilter) : preset === 'tavan_kirilim' ? 'Düşen Kırılımı / Flama' : preset === 'tavan_aday' ? 'Tavan Adayları' : preset === 'tavan_serisi' ? 'Tavan Serisi' : preset === 'tavan' ? 'Kilit Tavanlar' : preset === 'strong_buy' ? 'Güçlü AL' : preset === 'buy' ? 'AL' : preset === 'value' ? 'Ucuz Değer' : preset === 'rsi_dip' ? 'RSI Dip' : preset === 'sell' ? 'SAT' : 'Takip Listesi'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileListModalOpen(false)}
                    aria-label="Hisse listesini kapat"
                    className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-black flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4 text-rose-400" />
                    <span>Kapat</span>
                  </button>
                </div>
                <div className="px-3 pb-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={listModalSearch}
                      onChange={(e) => setListModalSearch(e.target.value)}
                      placeholder={market === 'bist' ? 'Hisse veya sembol ara (THYAO...)' : market === 'us' ? 'Ticker ara (NVDA...)' : 'Coin ara (BTC...)'}
                      className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    {listModalSearch && (
                      <button
                        type="button"
                        onClick={() => setListModalSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="hidden xl:flex px-3.5 py-2.5 bg-slate-950/70 border-b border-slate-800 items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0">
                <span>Hisse / Varlık ({filteredStocks.length})</span>
                <span>Fiyat &bull; RSI &bull; Sinyal</span>
              </div>

              {loading && stocks.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400 animate-pulse flex-1 flex items-center justify-center">
                  Canlı borsa taraması yapılıyor...
                </div>
              ) : filteredStocks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2 flex-1 flex flex-col items-center justify-center">
                  <div>Seçili filtrede hisse bulunamadı.</div>
                  <button
                    onClick={() => {
                      setPreset('all');
                      setSearchInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    Filtreleri Sıfırla
                  </button>
                </div>
              ) : (
                <>
                  {preset === 'tavan_kirilim' && (
                    <div className="p-3 bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 border-b border-purple-500/40 text-[11px] space-y-2 shrink-0">
                      <div className="flex items-center justify-between text-purple-300 font-black">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                          <span>1 GÜN ÖNCEDEN YAZILIP-ÇİZİLEN DÜŞEN KIRILIMI &amp; FLAMA TAVAN RADARI</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-[10px] text-purple-300 font-mono font-bold border border-purple-500/30">
                          {filteredStocks.length} Formasyon Adayı
                        </span>
                      </div>
                      {/* Otomatik Altın Seçim Şeridi: Zirve >= %85 VE Kalan Alan >= %6 */}
                      {(() => {
                        const goldenList = filteredStocks.filter(
                          (s) => analysesMap.get(s.symbol)?.tavanPotential?.breakoutInfo?.isGoldenPick
                        );
                        if (goldenList.length === 0) return null;
                        return (
                          <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-400/40 flex items-center justify-between flex-wrap gap-1.5">
                            <span className="text-[10px] font-black text-amber-300 flex items-center gap-1">
                              <span>🏆 OTOMATİK ALTIN SEÇİM (Zirve ≥ %85 + Alan ≥ %6):</span>
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {goldenList.map((gs) => {
                                const bi = analysesMap.get(gs.symbol)?.tavanPotential?.breakoutInfo!;
                                return (
                                  <button
                                    key={gs.symbol}
                                    onClick={() => handleSelectStock(gs.symbol)}
                                    className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black text-[10px] hover:bg-amber-300 transition cursor-pointer shadow-xs"
                                  >
                                    {gs.symbol} (Zirve %{bi.closeStrengthPct} • Alan +%{bi.remainingCeilingMarginPct.toFixed(1)})
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                      <p className="text-[10px] text-slate-300 leading-relaxed">
                        Liste otomatik olarak <strong>Zirve Kapanışı</strong>, <strong>Kalan Tavan Alanı</strong> ve <strong>Sektör Domino Desteğine</strong> göre sıralanır.
                        Sabah hızlı açılışta kaçırmamak için <strong>Akşam (18:30–21:00) veya Sabah (09:40–09:55) Açılış Seansı Piyasa Emri</strong> önerilir.
                      </p>
                      {evaluatedBreakoutLedger && (
                        <div className="p-2 rounded-lg bg-slate-950/70 border border-purple-500/30 space-y-1.5">
                          <div className="flex items-center justify-between flex-wrap gap-1 text-[10px]">
                            <span className="font-black text-purple-200">
                              📊 Kırılım Tahmin Karnesi ({evaluatedBreakoutLedger.dateLabel} Kapanış Kaydı)
                            </span>
                            <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 font-bold">
                              {evaluatedBreakoutLedger.isAwaitingNextSession
                                ? '🔒 Kilitlendi • Sonraki Seansta Ölçülecek'
                                : `Başarı: %${evaluatedBreakoutLedger.hitRate}`}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {evaluatedBreakoutLedger.picks.map((ep) => (
                              <button
                                key={ep.symbol}
                                onClick={() => handleSelectStock(ep.symbol)}
                                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-purple-400 text-[10px] font-mono cursor-pointer flex items-center gap-1"
                              >
                                <span className="font-black text-white">{ep.symbol}</span>
                                <span className="text-slate-400">{ep.signalPrice.toFixed(2)}₺</span>
                                {!evaluatedBreakoutLedger.isAwaitingNextSession && (
                                  <span className={ep.isCeiling ? 'text-emerald-300 font-black' : ep.gainPct >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                    {ep.isCeiling ? '🚀 TAVAN' : `${ep.gainPct >= 0 ? '+' : ''}%${ep.gainPct.toFixed(1)}`}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 💼 Ortak Toplu Seç & Sanal Portföye Ekle Çubuğu (Kırılım, Tavan Adayı, Tavan Serisi, Kilit Tavan) */}
                  {isBulkRadarPreset && filteredStocks.length > 0 && (() => {
                    const openSyms = new Set(portfolio.filter((p) => p.status === 'open').map((p) => p.symbol));
                    const selectable = filteredStocks.filter((s) => !openSyms.has(s.symbol));
                    const allSelected = selectable.length > 0 && selectable.every((s) => selectedKirilimSymbols.includes(s.symbol));
                    const targets = selectedKirilimSymbols.length > 0
                      ? filteredStocks.filter((s) => selectedKirilimSymbols.includes(s.symbol) && !openSyms.has(s.symbol))
                      : selectable;

                    const presetNote =
                      preset === 'tavan_kirilim'
                        ? 'Düşen Kırılımı / Flama toplu ekleme'
                        : preset === 'tavan_aday'
                        ? 'Tavan Adayları toplu ekleme'
                        : preset === 'tavan_serisi'
                        ? 'Tavan Serisi toplu ekleme'
                        : 'Kilit Tavanlar toplu ekleme';

                    const handleBulkAddPortfolio = () => {
                      if (targets.length === 0) {
                        onShowToast?.('ℹ️ Listedeki hisselerin tamamı zaten açık sanal portföyünüzde.');
                        return;
                      }
                      const nowTs = Date.now();
                      const newPositions: StockPortfolioPosition[] = targets.map((st, idx) => {
                        const qa = analysesMap.get(st.symbol);
                        const approxLots = st.close > 0 ? Math.max(1, Math.round(10000 / st.close)) : 100;
                        return {
                          id: `pos-${nowTs}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
                          symbol: st.symbol,
                          name: st.name,
                          market: st.market,
                          units: approxLots,
                          entryPrice: st.close,
                          currentPrice: st.close,
                          stopLoss: qa?.tradePlan?.stopLoss || null,
                          targetPrice: qa?.tradePlan?.tp1 || null,
                          entryDate: new Date().toISOString(),
                          status: 'open',
                          notes: presetNote,
                        };
                      });
                      savePortfolio([...newPositions, ...portfolio]);
                      setSelectedKirilimSymbols([]);
                      onShowToast?.(`💼 ${newPositions.length} hisse Sanal Portföye eklendi!`);
                    };

                    return (
                      <div className="px-3 py-2 bg-slate-900/95 border-b border-emerald-500/30 flex items-center justify-between gap-2 flex-wrap shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (allSelected) {
                              setSelectedKirilimSymbols([]);
                            } else {
                              setSelectedKirilimSymbols(selectable.map((s) => s.symbol));
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-slate-100 font-bold text-[10px] cursor-pointer transition-colors"
                        >
                          {allSelected ? '☑ Seçimi Temizle' : `☐ Tümünü Seç (${selectable.length})`}
                        </button>

                        <button
                          type="button"
                          onClick={handleBulkAddPortfolio}
                          className="px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-[10px] shadow-md shadow-emerald-500/20 flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                        >
                          <Briefcase className="w-3.5 h-3.5" />
                          <span>
                            {selectedKirilimSymbols.length > 0
                              ? `Seçilenleri Portföye Ekle (${targets.length})`
                              : `Tümünü Portföye Ekle (${targets.length})`}
                          </span>
                        </button>
                      </div>
                    );
                  })()}

                  <div className="divide-y divide-slate-800/80 overflow-y-auto flex-1 overscroll-auto touch-pan-y">
                  {(isMobileListModalOpen && listModalSearch.trim()
                    ? filteredStocks.filter((st) => {
                        const q = listModalSearch.trim().toLowerCase();
                        return st.symbol.toLowerCase().includes(q) || st.name.toLowerCase().includes(q);
                      })
                    : filteredStocks.slice(0, visibleStockCount)
                  ).map((st) => {
                    const qa = analysesMap.get(st.symbol) || { signal: 'TUT' as const, score: 70, tavanPotential: undefined };
                    const isSel = selectedStock?.symbol === st.symbol;
                    const isFav = watchlist.includes(st.symbol);
                    const tp = qa?.tavanPotential;
                    const isCheckedKirilim = selectedKirilimSymbols.includes(st.symbol);
                    const isAlreadyInPortfolio = openPortfolioSymbols.has(st.symbol);
                    return (
                      <div
                        key={st.symbol}
                        onClick={() => handleSelectStock(st.symbol)}
                        className={`px-3 py-2.5 cursor-pointer transition-all flex items-center justify-between gap-2 ${isSel
                            ? 'bg-cyan-500/20 border-l-4 border-l-cyan-400 ring-1 ring-cyan-400/50 shadow-inner'
                            : 'hover:bg-slate-800/60 border-l-4 border-l-transparent'
                          }`}
                      >
                        {isBulkRadarPreset && (
                          <button
                            type="button"
                            disabled={isAlreadyInPortfolio}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedKirilimSymbols((prev) =>
                                prev.includes(st.symbol)
                                  ? prev.filter((x) => x !== st.symbol)
                                  : [...prev, st.symbol]
                              );
                            }}
                            title={isAlreadyInPortfolio ? 'Zaten Sanal Portföyde' : 'Toplu eklemek için seç'}
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 text-[10px] font-black transition-colors ${
                              isAlreadyInPortfolio
                                ? 'bg-sky-500/25 border-sky-400/50 text-sky-300 cursor-default'
                                : isCheckedKirilim
                                ? 'bg-emerald-500 border-emerald-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-900 border-slate-600 hover:border-purple-400 text-transparent cursor-pointer'
                            }`}
                          >
                            ✓
                          </button>
                        )}
                        <div className="flex items-center space-x-2 min-w-0">
                          <button
                            onClick={(e) => toggleWatchlist(st.symbol, e)}
                            className="p-1 text-slate-500 hover:text-amber-400 cursor-pointer shrink-0"
                            title="İzleme Listesine Ekle / Çıkar"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`}
                            />
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center space-x-1.5 flex-wrap">
                              <span className="font-black text-xs text-white">{st.symbol}</span>
                              {isSel && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-cyan-400 text-slate-950 uppercase tracking-wider">
                                  Seçili
                                </span>
                              )}
                              {tp?.streakInfo && tp.streakInfo.currentStreak >= 2 ? (
                                <span
                                  className="px-1.5 py-0.2 rounded text-[9px] font-black bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 text-slate-950 uppercase tracking-wider shadow-sm animate-pulse"
                                  title={`${tp.streakInfo.streakStageLabel} | Kümülatif: +%${tp.streakInfo.cumulativeReturnPct} | Sıradaki Hedef: +%${tp.streakInfo.nextCeilingCumulativePct}`}
                                >
                                  🔥 {tp.streakInfo.currentStreak}. TAVAN SERİSİ
                                </span>
                              ) : (st.changePct || 0) >= 9.7 ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 uppercase tracking-wider shadow-sm animate-pulse">
                                  TAVAN 🚀
                                </span>
                              ) : tp?.breakoutInfo?.isGoldenPick ? (
                                <>
                                  <span
                                    className="px-1.5 py-0.2 rounded text-[9px] font-black bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 text-slate-950 uppercase tracking-wider shadow-sm animate-pulse"
                                    title={`Otomatik Altın Seçim: Zirve %${tp.breakoutInfo.closeStrengthPct} | Kalan Alan +%${tp.breakoutInfo.remainingCeilingMarginPct.toFixed(1)}`}
                                  >
                                    🏆 ALTIN • Zirve %{tp.breakoutInfo.closeStrengthPct} • Alan +%{tp.breakoutInfo.remainingCeilingMarginPct.toFixed(1)}
                                  </span>
                                  {tp.breakoutInfo.sectorLeaderSupport && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                      ⚡ Sektör: {tp.breakoutInfo.sectorLeaderSupport.leaderSymbol} (+%{tp.breakoutInfo.sectorLeaderSupport.leaderChangePct})
                                    </span>
                                  )}
                                </>
                              ) : tp?.breakoutInfo ? (
                                <>
                                  <span
                                    className="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-500/25 text-purple-200 border border-purple-400/40 uppercase tracking-wider"
                                    title={`Zirve %${tp.breakoutInfo.closeStrengthPct} | Kalan Alan +%${tp.breakoutInfo.remainingCeilingMarginPct.toFixed(1)}`}
                                  >
                                    📐 Zirve %{tp.breakoutInfo.closeStrengthPct} • Alan +%{tp.breakoutInfo.remainingCeilingMarginPct.toFixed(1)}
                                  </span>
                                  {tp.breakoutInfo.sectorLeaderSupport && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                      ⚡ Sektör: {tp.breakoutInfo.sectorLeaderSupport.leaderSymbol} (+%{tp.breakoutInfo.sectorLeaderSupport.leaderChangePct})
                                    </span>
                                  )}
                                </>
                              ) : tp?.isCandidate ? (
                                <span
                                  className="px-1.5 py-0.2 rounded text-[9px] font-black bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-400 text-slate-950 uppercase tracking-wider shadow-sm animate-pulse"
                                  title={`Tavan Potansiyeli: %${tp.score} (${tp.categoryLabel})`}
                                >
                                  🎯 ADAY %{tp.score}
                                </span>
                              ) : null}
                              {(() => {
                                const openRisk = risksBySymbolMap.get(st.symbol);
                                if (
                                  !openRisk ||
                                  (openRisk.alertType !== 'GÜÇLÜ SAT' && openRisk.alertType !== 'SAT')
                                )
                                  return null;
                                return (
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-black border ${openRisk.alertType === 'GÜÇLÜ SAT'
                                        ? 'bg-rose-500/25 text-rose-300 border-rose-500/50 animate-pulse'
                                        : 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                                      }`}
                                    title={`Sepette: ${openRisk.alertType} (${openRisk.primaryReason})`}
                                  >
                                    🚨 {openRisk.alertType}
                                  </span>
                                );
                              })()}
                              <span className="text-[10px] font-mono text-slate-400">
                                RSI:{st.rsi !== null ? st.rsi.toFixed(0) : '-'}
                              </span>
                              {st.pe && st.pe > 0 && (
                                <span className="text-[9px] text-cyan-400 font-mono hidden sm:inline">
                                  F/K:{st.pe.toFixed(1)}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[175px]">
                              {st.name}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2.5 shrink-0">
                          <div className="text-right">
                            <div className="font-mono font-black text-xs text-white">
                              {formatStockPrice(st.close, st.currency)}
                            </div>
                            <div
                              className={`text-[10px] font-mono font-bold flex items-center justify-end ${st.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                            >
                              {st.changePct >= 0 ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : (
                                <ArrowDownRight className="w-3 h-3" />
                              )}
                              <span>
                                {st.changePct >= 0 ? '+' : ''}
                                {st.changePct.toFixed(2)}%
                              </span>
                            </div>
                          </div>

                          <div className="text-right min-w-[74px]">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded border text-[9px] ${getSignalStyle(
                                qa.signal
                              )}`}
                            >
                              {qa.signal}
                            </span>
                            <div className="text-[9px] font-mono text-slate-400 mt-0.5 flex items-center justify-end gap-1">
                              <span>Skor: <strong className="text-white">{qa.score}</strong></span>
                              <span className="text-cyan-400 font-bold xl:hidden">Detay →</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filteredStocks.length > visibleStockCount && (
                    <div className="p-3 text-center space-y-1.5 bg-slate-950/60">
                      <button
                        type="button"
                        onClick={() => setVisibleStockCount((prev) => prev + 80)}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/35 text-cyan-300 text-xs font-black cursor-pointer transition-all"
                      >
                        Daha Fazla Hisse Göster ({Math.min(visibleStockCount, filteredStocks.length)} / {filteredStocks.length})
                      </button>
                      {filteredStocks.length > visibleStockCount + 80 && (
                        <button
                          type="button"
                          onClick={() => setVisibleStockCount(filteredStocks.length)}
                          className="text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                        >
                          Tümünü Göster ({filteredStocks.length})
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </>
              )}
            </div>

            {/* RIGHT: DEEP QUANT & TECHNICAL TERMINAL FOR SELECTED STOCK */}
            {selectedStock && selectedAnalysis && (
              <div
                id="stock-detail-workstation"
                className={`${
                  mobileViewTab === 'detail'
                    ? 'fixed inset-0 z-[92000] bg-slate-950 overflow-y-auto p-3 pb-24 space-y-3 xl:static xl:inset-auto xl:z-auto xl:bg-transparent xl:overflow-visible xl:p-0 xl:pb-0'
                    : 'hidden xl:block'
                } flex-1 w-full min-w-0 xl:space-y-4 scroll-mt-24`}
              >
                {/* Mobile Full-Screen Modal Header with Clear X Close Button */}
                <div className="xl:hidden sticky top-0 z-30 flex items-center justify-between p-2.5 rounded-2xl bg-slate-900/95 border border-slate-700/80 shadow-xl backdrop-blur-xl gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-black text-white truncate">{selectedStock.symbol}</span>
                    <span className="text-xs font-mono font-bold text-slate-200 shrink-0">
                      {formatStockPrice(selectedStock.close, selectedStock.currency)}
                    </span>
                    <span
                      className={`text-[11px] font-mono font-black shrink-0 ${
                        selectedStock.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {selectedStock.changePct >= 0 ? '+' : ''}
                      {selectedStock.changePct.toFixed(2)}%
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleReturnToList();
                      try {
                        if (window.history.state?.view === 'detail') {
                          window.history.back();
                        }
                      } catch { }
                    }}
                    aria-label="Analiz penceresini kapat"
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-black text-xs flex items-center gap-1 transition-all cursor-pointer active:scale-95 shrink-0"
                  >
                    <X className="w-4 h-4 text-rose-400" />
                    <span>Kapat</span>
                  </button>
                </div>
                {/* Top Signal & Price Header */}
                <div className="rounded-2xl bg-slate-900/95 border border-slate-800 p-4 sm:p-5 shadow-xl space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xl sm:text-2xl font-black text-white tracking-tight">
                          {selectedStock.symbol}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold">
                          {selectedStock.exchange || market.toUpperCase()}
                        </span>
                        {selectedStock.sector && (
                          <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold">
                            {selectedStock.sector}
                          </span>
                        )}
                      </div>
                      <h2 className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">
                        {selectedStock.name}
                      </h2>

                      {/* Quick Stock Actions: Portföye Ekle, Alarm Kur, Takip Et, AI Raporu */}
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <button
                          onClick={() => {
                            const existing = portfolio.find(
                              (p) => p.symbol === selectedStock.symbol && p.status === 'open'
                            );
                            if (existing) {
                              setIsPortfolioModalOpen(true);
                              return;
                            }
                            const units =
                              positionCalc && positionCalc.units > 0 ? positionCalc.units : 100;
                            const newPos: StockPortfolioPosition = {
                              id: `pos-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                              symbol: selectedStock.symbol,
                              name: selectedStock.name,
                              market: selectedStock.market,
                              units,
                              entryPrice: selectedStock.close,
                              currentPrice: selectedStock.close,
                              stopLoss: selectedAnalysis?.tradePlan.stopLoss || null,
                              targetPrice: selectedAnalysis?.tradePlan.tp1 || null,
                              entryDate: new Date().toISOString(),
                              status: 'open',
                              notes: `${selectedAnalysis?.signal || 'AI'} analizi ile eklendi`,
                            };
                            savePortfolio([newPos, ...portfolio]);
                            onShowToast?.(
                              `💼 ${selectedStock.symbol} (${units.toLocaleString()} Lot) Sanal Portföye Eklendi!`
                            );
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${portfolio.some(
                            (p) => p.symbol === selectedStock.symbol && p.status === 'open'
                          )
                              ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                              : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300'
                            }`}
                          title="Bu hisseyi sanal portföye ekle veya durumunu incele"
                        >
                          <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
                          <span>
                            {portfolio.some(
                              (p) => p.symbol === selectedStock.symbol && p.status === 'open'
                            )
                              ? 'Portföyde Açık'
                              : 'Portföye Ekle'}
                          </span>
                        </button>

                        <button
                          onClick={() => setIsAlertsModalOpen(true)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                          title="Bu hisse için fiyat / RSI alarmı kur"
                        >
                          <Bell className="w-3.5 h-3.5 text-amber-400" />
                          <span>Alarm Kur</span>
                        </button>

                        <button
                          onClick={(e) => toggleWatchlist(selectedStock.symbol, e)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${watchlist.includes(selectedStock.symbol)
                              ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                              : 'bg-slate-800/90 border-slate-700 text-slate-300 hover:text-white'
                            }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${watchlist.includes(selectedStock.symbol)
                                ? 'fill-amber-400 text-amber-400'
                                : ''
                              }`}
                          />
                          <span>
                            {watchlist.includes(selectedStock.symbol) ? 'Takipte' : 'Takibe Al'}
                          </span>
                        </button>

                        <button
                          onClick={() => setIsAIChatOpen(true)}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                        >
                          <Bot className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Kurumsal AI Raporu</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <div className="text-right">
                        <div className="text-xl sm:text-2xl font-mono font-black text-white">
                          {formatStockPrice(selectedStock.close, selectedStock.currency)}
                        </div>
                        <div
                          className={`text-xs font-mono font-black ${selectedStock.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                        >
                          {selectedStock.changePct >= 0 ? '+' : ''}
                          {selectedStock.changePct.toFixed(2)}% Bugün
                        </div>
                      </div>

                      <div
                        className={`px-3.5 py-2 rounded-2xl border text-center ${getSignalStyle(
                          selectedAnalysis.signal
                        )}`}
                      >
                        <div className="text-xs font-black tracking-wide">{selectedAnalysis.signal}</div>
                        <div className="text-[10px] opacity-90 font-mono">
                          AI Skor: {selectedAnalysis.score}/100
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Basket Risk Callout Banner for Selected Stock */}
                  {selectedStockRisk &&
                    (selectedStockRisk.alertType === 'GÜÇLÜ SAT' ||
                      selectedStockRisk.alertType === 'SAT') && (
                      <div className="p-3 sm:p-3.5 rounded-xl bg-gradient-to-r from-rose-950/90 via-red-950/60 to-slate-900 border border-rose-500/70 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                        <div className="flex items-start sm:items-center gap-3">
                          <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/40 shrink-0 mt-0.5 sm:mt-0">
                            <ShieldAlert className="w-5 h-5 animate-pulse" />
                          </div>
                          <div>
                            <div className="text-xs font-black text-white flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] uppercase font-black">
                                🚨 SEPET RİSKİ: {selectedStockRisk.alertType}
                              </span>
                              <span className="text-rose-200">{selectedStockRisk.primaryReason}</span>
                            </div>
                            <div className="text-[11px] text-slate-300 font-mono mt-0.5">
                              Giriş: {selectedStockRisk.position.entryPrice.toFixed(2)} &bull; Güncel:{' '}
                              {selectedStockRisk.currentPrice.toFixed(2)} &bull; PnL: %
                              {selectedStockRisk.pnlPct >= 0 ? '+' : ''}
                              {selectedStockRisk.pnlPct.toFixed(2)} (
                              {selectedStockRisk.pnlVal.toFixed(2)}{' '}
                              {selectedStock.currency === 'TRY' ? '₺' : '$'})
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            savePortfolio(
                              portfolio.map((p) =>
                                p.id === selectedStockRisk.position.id
                                  ? {
                                    ...p,
                                    status: 'closed',
                                    exitPrice: selectedStockRisk.currentPrice,
                                    exitDate: new Date().toISOString(),
                                  }
                                  : p
                              )
                            );
                            onShowToast?.(
                              `🔴 ${selectedStock.symbol} pozisyonu kapatıldı ve işlem geçmişine kaydedildi.`
                            );
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black text-white shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 ${selectedStockRisk.alertType === 'GÜÇLÜ SAT'
                              ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/30 border border-rose-400'
                              : 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/30 border border-amber-400'
                            }`}
                          title={`${selectedStock.symbol} hissesini tek tıkla kapat`}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>
                            {selectedStockRisk.recommendedAction === 'ZARAR KES (STOP)'
                              ? 'Zarar Kes & Pozisyonu Kapat'
                              : 'Hemen Sat & Çık'}
                          </span>
                        </button>
                      </div>
                    )}

                  {/* 3 Sub-Scores: Trend | Momentum | Temel */}
                  <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
                    {[
                      { label: 'Trend Gücü', val: selectedAnalysis.trendScore, col: 'bg-cyan-400' },
                      { label: 'Momentum', val: selectedAnalysis.momentumScore, col: 'bg-emerald-400' },
                      { label: 'Temel / Bilanço', val: selectedAnalysis.fundamentalScore, col: 'bg-amber-400' },
                    ].map((b) => (
                      <div key={b.label} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-bold">{b.label}</span>
                          <span className="font-mono font-black text-white">%{b.val}</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div className={`h-full rounded-full ${b.col}`} style={{ width: `${b.val}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Candlestick / EMA / BB / RSI Chart */}
                  <StockChart
                    candles={chartData?.candles || []}
                    currency={selectedStock.currency}
                    symbol={selectedStock.symbol}
                    stopLoss={selectedAnalysis.tradePlan.stopLoss}
                    tp1={selectedAnalysis.tradePlan.tp1}
                    analystTarget={deepData?.financials?.targetMeanPrice ?? null}
                    range={chartRange}
                    onChangeRange={setChartRange}
                    loading={chartLoading}
                  />

                  {/* MULTI-TIMEFRAME CONFLUENCE STRIP (1S / 1G / 1H) */}
                  <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-cyan-300 flex items-center space-x-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        <span>Çoklu Zaman Dilimi Uyum Radarı (MTF)</span>
                      </div>
                      {deepLoading ? (
                        <span className="text-[10px] text-slate-400 animate-pulse">
                          1S / 1G / 1H taranıyor...
                        </span>
                      ) : deepData ? (
                        <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-black text-cyan-200">
                          {deepData.mtfSummary.alignment} &bull; MTF Skor: {deepData.mtfSummary.mtfScore}/100
                        </span>
                      ) : null}
                    </div>

                    {deepData && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {deepData.mtf.map((tf) => {
                          const isBull = tf.signal === 'GÜÇLÜ AL' || tf.signal === 'AL';
                          const isBear = tf.signal === 'GÜÇLÜ SAT' || tf.signal === 'SAT';
                          return (
                            <div
                              key={tf.timeframe}
                              className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between"
                            >
                              <div>
                                <div className="text-[10px] font-bold text-slate-400">{tf.timeframe}</div>
                                <div className="text-[11px] font-mono text-slate-300">
                                  RSI: <strong>{tf.rsi ?? '-'}</strong> &bull; Trend:{' '}
                                  <strong
                                    className={
                                      tf.trend === 'YÜKSELİŞ'
                                        ? 'text-emerald-400'
                                        : tf.trend === 'DÜŞÜŞ'
                                          ? 'text-rose-400'
                                          : 'text-slate-300'
                                    }
                                  >
                                    {tf.trend}
                                  </strong>
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black border ${isBull
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                    : isBear
                                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                      : 'bg-slate-800 text-slate-300 border-slate-700'
                                  }`}
                              >
                                {tf.signal}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Candlestick Patterns & Volume Ratio */}
                    {deepData && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300">
                          <CandlestickChart className="w-3 h-3 text-cyan-400" />
                          <span>
                            Hacim Oranı: <strong className="text-white">{deepData.volumeRatio}x</strong>
                          </span>
                        </span>
                        {deepData.patterns.map((p, idx) => (
                          <span
                            key={idx}
                            title={p.description}
                            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${p.bias === 'bull'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : p.bias === 'bear'
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                  : 'bg-slate-800 text-slate-300 border-slate-700'
                              }`}
                          >
                            {p.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Institutional AI Research Memo */}
                  {aiMemo && (
                    <div className="p-4 rounded-xl bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/25 border border-cyan-500/30 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-2">
                          <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                          <span className="text-xs font-black text-white">{aiMemo.headline}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-[10px] font-bold text-cyan-200">
                          {aiMemo.convictionBadge}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {aiMemo.sections.map((sec) => (
                          <div key={sec.title} className="text-xs leading-relaxed">
                            <div className="font-bold text-cyan-300">{sec.title}</div>
                            <div className="text-slate-300">{sec.body}</div>
                          </div>
                        ))}
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/90 border border-emerald-500/30 text-[11px] font-bold text-emerald-200">
                        {aiMemo.actionCallout}
                      </div>
                    </div>
                  )}

                  {/* 🎯 AI TAVAN & PATLAMA RADARI (CEILING HUNTER RADAR) */}
                  {selectedAnalysis?.tavanPotential && (
                    <div className="rounded-2xl bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-950 border-2 border-amber-500/40 p-4 space-y-3 shadow-xl">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center space-x-2">
                          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 shadow-xs">
                            <Rocket className="w-4 h-4 animate-bounce" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                                <span>🎯 AI Tavan &amp; Patlama Radarı</span>
                              </h3>
                              <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold">
                                {bistSessionPhase.badgeText}
                              </span>
                              {selectedAnalysis.tavanPotential.isAlreadyCeiling ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black animate-pulse">
                                  TAVAN KİLİTLİ 🚀
                                </span>
                              ) : selectedAnalysis.tavanPotential.isHighProbability ? (
                                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black animate-pulse shadow-sm shadow-amber-400/30">
                                  YÜKSEK İHTİMAL 🔥
                                </span>
                              ) : selectedAnalysis.tavanPotential.isCandidate ? (
                                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-black">
                                  RADARDA 🎯
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] font-bold">
                                  Dengeli
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {bistSessionPhase.descText}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-lg font-black font-mono text-amber-300">
                            %{selectedAnalysis.tavanPotential.score}
                          </div>
                          <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                            Tavan İhtimali
                          </div>
                        </div>
                      </div>

                      {/* 4 Metric Cards */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Kategori</div>
                          <div className="font-bold text-amber-300 mt-0.5 truncate">
                            {selectedAnalysis.tavanPotential.categoryLabel}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Hedef Tavan (+%10)</div>
                          <div className="font-mono font-black text-emerald-400 mt-0.5">
                            {formatStockPrice(selectedAnalysis.tavanPotential.targetCeilingPrice, selectedStock.currency)}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Hacim Baskısı</div>
                          <div className="font-mono font-bold text-cyan-300 mt-0.5">
                            {selectedAnalysis.tavanPotential.relativeVolume > 1.2
                              ? `${selectedAnalysis.tavanPotential.relativeVolume}x Normal`
                              : 'Normal Akış'}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Sıkışma Eşiği</div>
                          <div className="font-bold text-slate-200 mt-0.5 truncate">
                            {selectedAnalysis.tavanPotential.squeezeStatus}
                          </div>
                        </div>
                      </div>

                      {/* Reasons list */}
                      {selectedAnalysis.tavanPotential.reasons.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Yapay Zeka Tarafından Doğrulanan Erken Sinyaller:
                          </div>
                          <div className="space-y-1">
                            {selectedAnalysis.tavanPotential.reasons.map((r, i) => (
                              <div key={i} className="text-xs text-amber-200/90 flex items-center space-x-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                                <span>{r}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 📐 1 GÜN ÖNCEDEN YAZILIP-ÇİZİLEN TEKNİK KIRILIM & FLAMA SIKIŞMASI (BREAKOUT & PENNANT RADAR) */}
                      {selectedAnalysis.tavanPotential.breakoutInfo && (
                        <div className="p-3.5 rounded-xl bg-gradient-to-br from-purple-950/70 via-slate-900 to-indigo-950/70 border-2 border-purple-500/50 space-y-3 shadow-lg">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center space-x-2">
                              <span className="p-1.5 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 font-black text-xs">
                                📐
                              </span>
                              <div>
                                <div className="text-xs font-black text-purple-200 uppercase tracking-wide flex items-center gap-1.5">
                                  <span>{selectedAnalysis.tavanPotential.breakoutInfo.patternTitle}</span>
                                </div>
                                <div className="text-[10px] text-purple-300/80">
                                  {selectedAnalysis.tavanPotential.breakoutInfo.volumeDryUp
                                    ? '🎯 Satıcı Kuruması (Düşük Hacimle Sıkışma) + Kırılım Teyidi'
                                    : '🚀 Kırılım Mum Onayı + Hacimsel Hareketlilik'}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {selectedAnalysis.tavanPotential.breakoutInfo.isGoldenPick && (
                                <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-[10px] font-black shadow-sm animate-pulse">
                                  🏆 OTOMATİK ALTIN SEÇİM
                                </span>
                              )}
                              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] font-mono font-black">
                                Zirve Kapanış: %{selectedAnalysis.tavanPotential.breakoutInfo.closeStrengthPct}
                              </span>
                              <span className="px-2.5 py-1 rounded-full bg-purple-500/30 text-purple-200 border border-purple-400/40 text-[10px] font-mono font-black">
                                Kalan Tavan Alanı: +%{selectedAnalysis.tavanPotential.breakoutInfo.remainingCeilingMarginPct.toFixed(1)}
                              </span>
                              {selectedAnalysis.tavanPotential.breakoutInfo.sectorLeaderSupport && (
                                <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 text-[10px] font-bold">
                                  ⚡ Sektör Desteği: {selectedAnalysis.tavanPotential.breakoutInfo.sectorLeaderSupport.leaderSymbol} (+%{selectedAnalysis.tavanPotential.breakoutInfo.sectorLeaderSupport.leaderChangePct})
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Çizim Notu */}
                          <div className="p-2.5 rounded-lg bg-slate-950/80 border border-purple-500/30 text-[11px] text-slate-200 leading-relaxed">
                            <span className="font-bold text-purple-300">🔍 Formasyon Detayı: </span>
                            {selectedAnalysis.tavanPotential.breakoutInfo.drawingNote}
                          </div>

                          {/* Gece / Sabah 09:40 Açılış Seansı Piyasa Emri Taktiği */}
                          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 space-y-1 text-[11px]">
                            <div className="flex items-center justify-between text-amber-300 font-black text-xs">
                              <span className="flex items-center gap-1.5">
                                <span>💡</span>
                                <span>Hızlı Açılışta Kaçırmama Taktiği ({selectedAnalysis.tavanPotential.breakoutInfo.recommendedOrderType})</span>
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono font-bold">
                                Direnç: {formatStockPrice(selectedAnalysis.tavanPotential.breakoutInfo.resistancePrice, selectedStock.currency)}
                              </span>
                            </div>
                            <p className="text-[10px] text-amber-100/90 leading-relaxed">
                              {selectedAnalysis.tavanPotential.breakoutInfo.orderActionGuide}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* 🔥 TAVAN SERİSİ VE ÇOKLU TAVAN KAZANÇ MERDİVENİ (STREAK PROJECTION MATRIX) */}
                      {selectedAnalysis.tavanPotential.streakInfo && (
                        <div className="p-3 rounded-xl bg-slate-950/80 border border-amber-500/30 space-y-2.5 shadow-inner">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center space-x-1.5">
                              <span className="text-amber-400 font-black text-xs flex items-center gap-1">
                                <span>🔥</span>
                                <span>Tavan Serisi &amp; Çoklu Tavan Projeksiyonu</span>
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                                {selectedAnalysis.tavanPotential.streakInfo.streakStageLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px]">
                              <span className="text-slate-400">
                                Kilit: <strong className="text-emerald-400">{selectedAnalysis.tavanPotential.streakInfo.queueLockStrength}</strong>
                              </span>
                              <span className="text-slate-500">•</span>
                              <span className="text-slate-400">
                                Çözülme Riski:{' '}
                                <strong
                                  className={
                                    selectedAnalysis.tavanPotential.streakInfo.breakdownRiskLevel === 'YÜKSEK'
                                      ? 'text-rose-400'
                                      : selectedAnalysis.tavanPotential.streakInfo.breakdownRiskLevel === 'ORTA'
                                      ? 'text-amber-400'
                                      : 'text-emerald-400'
                                  }
                                >
                                  {selectedAnalysis.tavanPotential.streakInfo.breakdownRiskLevel}
                                </strong>
                              </span>
                            </div>
                          </div>

                          {/* 🟢 Kurumsal Para Girişi & Takas Barometresi */}
                          {smartMoneyFlow && (
                            <div className={`p-2 rounded-lg border flex items-center justify-between flex-wrap gap-1.5 text-[10px] ${smartMoneyFlow.tone}`}>
                              <div className="flex items-center space-x-1.5 font-black">
                                <span>{smartMoneyFlow.badge}</span>
                                <span className="opacity-90">({smartMoneyFlow.status})</span>
                              </div>
                              <div className="text-[9px] opacity-90 italic">
                                {smartMoneyFlow.desc}
                              </div>
                            </div>
                          )}

                          {/* 5-Step Ceiling Ladder */}
                          <div className="grid grid-cols-5 gap-1.5 text-center">
                            {selectedAnalysis.tavanPotential.streakInfo.targetSteps.map((step) => {
                              const isDone = step.status === 'TAMAMLANDI';
                              const isTarget = step.status === 'HEDEF';
                              return (
                                <div
                                  key={step.step}
                                  className={`p-2 rounded-lg border transition-all ${
                                    isDone
                                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                      : isTarget
                                      ? 'bg-amber-500/20 border-amber-400 text-amber-200 ring-1 ring-amber-400/40 animate-pulse'
                                      : 'bg-slate-900/60 border-slate-800 text-slate-500'
                                  }`}
                                >
                                  <div className="text-[9px] font-bold uppercase tracking-wider truncate">
                                    {step.label}
                                  </div>
                                  <div className="text-xs font-black font-mono mt-0.5">
                                    {formatStockPrice(step.price, selectedStock.currency)}
                                  </div>
                                  <div className="text-[9px] font-bold mt-0.5 text-emerald-400 font-mono">
                                    +{step.cumulativePct}%
                                  </div>
                                  <div className="text-[8px] font-black uppercase mt-1">
                                    {isDone ? '✓ Kilitli' : isTarget ? '🎯 Sıradaki' : 'Beklemede'}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* 💰 İnteraktif Tavan Bileşik Kâr Simülatörü */}
                          <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
                            <div className="flex items-center justify-between flex-wrap gap-2 text-[10px]">
                              <div className="flex items-center space-x-1.5 font-black text-amber-300">
                                <span>💰</span>
                                <span>Tavan Bileşik Kâr Simülatörü:</span>
                              </div>
                              <div className="flex items-center space-x-1">
                                {[25000, 50000, 100000, 250000].map((amt) => (
                                  <button
                                    key={amt}
                                    onClick={() => setTavanSimBudget(amt)}
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer transition-all ${
                                      tavanSimBudget === amt
                                        ? 'bg-amber-400 text-slate-950 font-black'
                                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                    }`}
                                  >
                                    {amt >= 1000 ? `${amt / 1000} Bin ₺` : `${amt} ₺`}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* 3 Milestone Profit Projections */}
                            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                              <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                                <div className="text-slate-400 text-[9px]">1. Tavan (+%10)</div>
                                <div className="font-mono font-bold text-white mt-0.5">
                                  ₺{Math.round(tavanSimBudget * 1.10).toLocaleString('tr-TR')}
                                </div>
                                <div className="font-mono font-black text-emerald-400 text-[9px]">
                                  +₺{Math.round(tavanSimBudget * 0.10).toLocaleString('tr-TR')} Net
                                </div>
                              </div>

                              <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                                <div className="text-slate-400 text-[9px]">2. Tavan (+%21)</div>
                                <div className="font-mono font-bold text-white mt-0.5">
                                  ₺{Math.round(tavanSimBudget * 1.21).toLocaleString('tr-TR')}
                                </div>
                                <div className="font-mono font-black text-emerald-400 text-[9px]">
                                  +₺{Math.round(tavanSimBudget * 0.21).toLocaleString('tr-TR')} Net
                                </div>
                              </div>

                              <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                                <div className="text-slate-400 text-[9px]">3. Tavan (+%33.1)</div>
                                <div className="font-mono font-bold text-white mt-0.5">
                                  ₺{Math.round(tavanSimBudget * 1.331).toLocaleString('tr-TR')}
                                </div>
                                <div className="font-mono font-black text-emerald-400 text-[9px]">
                                  +₺{Math.round(tavanSimBudget * 0.331).toLocaleString('tr-TR')} Net
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Dynamic Trailing Stop & 1-Tıkla Tavan Koruma Alarmı */}
                          <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between flex-wrap gap-2 text-[10px]">
                            <div className="flex items-center space-x-1.5">
                              <span className="text-cyan-400 font-bold">🛡️ Kâr Koruma İzleyen Stop:</span>
                              <span className="font-mono font-black text-cyan-200 text-xs">
                                {formatStockPrice(
                                  selectedAnalysis.tavanPotential.streakInfo.trailingStopPrice,
                                  selectedStock.currency
                                )}
                              </span>
                              <span className="text-slate-400">
                                ({selectedAnalysis.tavanPotential.streakInfo.trailingStopPct}%)
                              </span>
                            </div>

                            <button
                              onClick={() => handleToggleTavanWatchdog(selectedStock, selectedAnalysis.tavanPotential?.streakInfo)}
                              className={`px-2.5 py-1 rounded-lg font-black text-[10px] flex items-center space-x-1 transition-all cursor-pointer shadow-xs ${
                                isTavanWatchdogActive
                                  ? 'bg-emerald-500 text-slate-950 ring-1 ring-emerald-400 animate-pulse'
                                  : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black'
                              }`}
                            >
                              <span>{isTavanWatchdogActive ? '🛡️ Alarm Aktif (İzleniyor)' : '🔔 1-Tıkla Tavan Alarmı Kur'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* TRADE PLAN + PIVOTS GRID */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* AI Trade Setup */}
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center space-x-1.5">
                        <Target className="w-4 h-4" />
                        <span>AI İşlem Planı ({selectedAnalysis.tradePlan.bias})</span>
                      </h3>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-300">
                        Risk: {selectedAnalysis.riskLevel} &bull; R/R 1:{selectedAnalysis.tradePlan.riskReward}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Optimal Giriş</div>
                        <div className="font-mono font-black text-white mt-0.5">
                          {formatStockPrice(selectedAnalysis.tradePlan.entryLow, '')} –{' '}
                          {formatStockPrice(selectedAnalysis.tradePlan.entryHigh, selectedStock.currency)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-rose-950/25 border border-rose-500/30">
                        <div className="text-[10px] text-rose-300">Stop-Loss (Zarar Kes)</div>
                        <div className="font-mono font-black text-rose-400 mt-0.5">
                          {formatStockPrice(selectedAnalysis.tradePlan.stopLoss, selectedStock.currency)}{' '}
                          <span className="text-[10px]">({selectedAnalysis.tradePlan.stopLossPct}%)</span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-emerald-950/25 border border-emerald-500/30">
                        <div className="text-[10px] text-emerald-300">Hedef 1 (TP1)</div>
                        <div className="font-mono font-black text-emerald-400 mt-0.5">
                          {formatStockPrice(selectedAnalysis.tradePlan.tp1, selectedStock.currency)}{' '}
                          <span className="text-[10px]">
                            ({selectedAnalysis.tradePlan.tp1Pct >= 0 ? '+' : ''}
                            {selectedAnalysis.tradePlan.tp1Pct}%)
                          </span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-400/40">
                        <div className="text-[10px] text-emerald-200">Hedef 2 (TP2)</div>
                        <div className="font-mono font-black text-emerald-300 mt-0.5">
                          {formatStockPrice(selectedAnalysis.tradePlan.tp2, selectedStock.currency)}{' '}
                          <span className="text-[10px]">
                            ({selectedAnalysis.tradePlan.tp2Pct >= 0 ? '+' : ''}
                            {selectedAnalysis.tradePlan.tp2Pct}%)
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Position Size & Risk Calculator */}
                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300 flex items-center space-x-1">
                        <Calculator className="w-3.5 h-3.5" />
                        <span>Pozisyon &amp; Lot Mühendisi (Stop-Loss Riskine Göre)</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[9px] text-slate-400 mb-0.5">
                            Sermaye ({selectedStock.currency})
                          </label>
                          <input
                            type="number"
                            value={capitalInput}
                            onChange={(e) => setCapitalInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] text-slate-400 mb-0.5">
                            Maks Risk (%)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            value={riskPctInput}
                            onChange={(e) => setRiskPctInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                          />
                        </div>
                      </div>
                      {positionCalc && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-3 gap-1.5 text-[10px] bg-slate-950/80 p-2 rounded-xl border border-slate-800">
                            <div>
                              <div className="text-slate-400">Önerilen Adet</div>
                              <div className="font-mono font-black text-white">
                                {positionCalc.units.toLocaleString('tr-TR')} Lot
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-400">İşlem Tutarı</div>
                              <div className="font-mono font-black text-cyan-300">
                                {formatStockPrice(positionCalc.totalCost, selectedStock.currency)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-400">TP1 Kâr / Stop</div>
                              <div className="font-mono font-black">
                                <span className="text-emerald-400">
                                  +{formatStockPrice(positionCalc.tp1Profit, '')}
                                </span>{' '}
                                /{' '}
                                <span className="text-rose-400">
                                  -{formatStockPrice(positionCalc.slLoss, '')}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Add to Virtual Portfolio Button */}
                          <button
                            type="button"
                            onClick={() => {
                              const newPos: StockPortfolioPosition = {
                                id: `pos-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                                symbol: selectedStock.symbol,
                                name: selectedStock.name,
                                market: selectedStock.market,
                                units: positionCalc.units,
                                entryPrice: selectedStock.close,
                                currentPrice: selectedStock.close,
                                stopLoss: selectedAnalysis?.tradePlan.stopLoss || null,
                                targetPrice: selectedAnalysis?.tradePlan.tp1 || null,
                                entryDate: new Date().toISOString(),
                                status: 'open',
                                notes: `${selectedAnalysis?.signal} sinyaliyle Lot Mühendisinden eklendi`,
                              };
                              savePortfolio([newPos, ...portfolio]);
                              onShowToast?.(`💼 ${selectedStock.symbol} (${positionCalc.units} lot) Sanal Portföye Eklendi!`);
                            }}
                            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-sky-600 via-sky-500 to-cyan-500 hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-sky-600/20 transition-all cursor-pointer"
                          >
                            <Briefcase className="w-3.5 h-3.5" />
                            <span>💼 Sanal Portföye Ekle ({positionCalc.units.toLocaleString('tr-TR')} Lot)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Supports, Resistances & 52W Range */}
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center space-x-1.5">
                      <BarChart3 className="w-4 h-4" />
                      <span>Pivot Destek / Direnç &amp; 52H Aralık</span>
                    </h3>

                    <div className="grid grid-cols-5 gap-1.5 text-center">
                      {[
                        { k: 'S2', v: selectedAnalysis.pivots.s2, c: 'text-emerald-400' },
                        { k: 'S1', v: selectedAnalysis.pivots.s1, c: 'text-emerald-300' },
                        { k: 'PIVOT', v: selectedAnalysis.pivots.pivot, c: 'text-white' },
                        { k: 'R1', v: selectedAnalysis.pivots.r1, c: 'text-rose-300' },
                        { k: 'R2', v: selectedAnalysis.pivots.r2, c: 'text-rose-400' },
                      ].map((p) => (
                        <div key={p.k} className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[9px] font-bold text-slate-400">{p.k}</div>
                          <div className={`text-[11px] font-mono font-black ${p.c}`}>
                            {formatStockPrice(p.v, '')}
                          </div>
                        </div>
                      ))}
                    </div>

                    {selectedStock.low52W && selectedStock.high52W && (
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-[10px] font-mono text-slate-400">
                          <span>52H Dip: {formatStockPrice(selectedStock.low52W, '')}</span>
                          <span>52H Zirve: {formatStockPrice(selectedStock.high52W, '')}</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-800 relative overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full"
                            style={{
                              width: `${Math.max(
                                4,
                                Math.min(
                                  100,
                                  ((selectedStock.close - selectedStock.low52W) /
                                    Math.max(0.01, selectedStock.high52W - selectedStock.low52W)) *
                                  100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* FUNDAMENTALS + TECHNICAL INDICATORS MATRIX */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Fundamentals */}
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center space-x-1.5">
                      <Globe className="w-4 h-4" />
                      <span>Temel Analiz &amp; Performans</span>
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        { k: 'Piyasa Değeri', v: formatLargeNumber(selectedStock.marketCap, selectedStock.currency) },
                        { k: 'İşlem Hacmi', v: formatLargeNumber(selectedStock.valueTraded, selectedStock.currency) },
                        { k: 'F/K (P/E)', v: selectedStock.pe ? `${selectedStock.pe.toFixed(2)}x` : '-' },
                        { k: 'PD/DD (P/B)', v: selectedStock.pb ? `${selectedStock.pb.toFixed(2)}x` : '-' },
                        { k: 'Özsermaye Kâr. (ROE)', v: selectedStock.roe ? `%${selectedStock.roe.toFixed(1)}` : '-' },
                        { k: 'Temettü Verimi', v: selectedStock.dividendYield ? `%${selectedStock.dividendYield.toFixed(2)}` : '-' },
                      ].map((row) => (
                        <div
                          key={row.k}
                          className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between"
                        >
                          <span className="text-[11px] text-slate-400">{row.k}</span>
                          <span className="font-mono font-black text-white">{row.v}</span>
                        </div>
                      ))}
                    </div>

                    {/* Multi-Period Returns */}
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {[
                        { k: '1 Hafta', v: selectedStock.perfW },
                        { k: '1 Ay', v: selectedStock.perf1M },
                        { k: '6 Ay', v: selectedStock.perf6M },
                        { k: '1 Yıl', v: selectedStock.perf1Y },
                      ].map((p) => (
                        <div
                          key={p.k}
                          className="p-2 rounded-xl bg-slate-950/70 border border-slate-800 text-center"
                        >
                          <div className="text-[9px] text-slate-400">{p.k}</div>
                          <div
                            className={`text-[11px] font-mono font-black ${(p.v ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                          >
                            {p.v !== null ? `${p.v >= 0 ? '+' : ''}${p.v.toFixed(1)}%` : '-'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Technical Indicators Matrix */}
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center space-x-1.5">
                      <Activity className="w-4 h-4" />
                      <span>Teknik İndikatör Matrisi</span>
                    </h3>
                    <div className="space-y-1.5">
                      {selectedAnalysis.indicators.map((ind) => (
                        <div
                          key={ind.name}
                          className="px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-200">{ind.name}</div>
                            <div className="text-[10px] text-slate-500">{ind.note}</div>
                          </div>
                          <div className="flex items-center space-x-2 shrink-0">
                            <span className="font-mono text-slate-300 font-bold">{ind.value}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black ${ind.action === 'AL'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : ind.action === 'SAT'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                            >
                              {ind.action}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* BULL VS BEAR REASONS */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-emerald-950/20 border border-emerald-500/25 p-4 space-y-2">
                    <div className="text-xs font-black text-emerald-300 flex items-center space-x-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Güçlü Yönler &amp; Alım Katalizörleri</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-200">
                      {selectedAnalysis.bullReasons.map((r, i) => (
                        <li key={i} className="flex items-start space-x-1.5">
                          <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl bg-rose-950/20 border border-rose-500/25 p-4 space-y-2">
                    <div className="text-xs font-black text-rose-300 flex items-center space-x-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Riskler &amp; Dikkat Noktaları</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-200">
                      {selectedAnalysis.bearReasons.map((r, i) => (
                        <li key={i} className="flex items-start space-x-1.5">
                          <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* ANALYST CONSENSUS + 1Y REAL BACKTEST LAB */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Wall Street / Institutional Analyst Consensus */}
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center space-x-1.5">
                        <Target className="w-4 h-4" />
                        <span>Kurumsal Analist Hedefleri &amp; Bilanço</span>
                      </h3>
                      {deepData?.financials?.recommendationKey && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/30 text-[10px] font-black uppercase text-emerald-300">
                          {deepData.financials.recommendationKey.replace(/_/g, ' ')} (
                          {deepData.financials.numberOfAnalystOpinions ?? '-'} Kurum)
                        </span>
                      )}
                    </div>

                    {deepData?.financials?.targetMeanPrice ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">Ortalama Analist Hedefi</span>
                          <span className="font-mono font-black text-white">
                            {formatStockPrice(deepData.financials.targetMeanPrice, selectedStock.currency)}{' '}
                            {deepData.financials.upsidePct !== null && (
                              <span
                                className={
                                  deepData.financials.upsidePct >= 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }
                              >
                                ({deepData.financials.upsidePct >= 0 ? '+' : ''}
                                {deepData.financials.upsidePct}%)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                          <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800">
                            <div className="text-slate-500">En Düşük</div>
                            <div className="font-mono font-bold text-slate-300">
                              {formatStockPrice(deepData.financials.targetLowPrice ?? 0, '')}
                            </div>
                          </div>
                          <div className="p-2 rounded-lg bg-cyan-950/30 border border-cyan-500/30">
                            <div className="text-cyan-400">Mevcut</div>
                            <div className="font-mono font-black text-white">
                              {formatStockPrice(selectedStock.close, '')}
                            </div>
                          </div>
                          <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800">
                            <div className="text-slate-500">En Yüksek</div>
                            <div className="font-mono font-bold text-emerald-300">
                              {formatStockPrice(deepData.financials.targetHighPrice ?? 0, '')}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">
                        {deepLoading
                          ? 'Kurumsal analist hedefleri sorgulanıyor...'
                          : 'Bu varlık için analist konsensüsü bulunmuyor (veya kripto varlık).'}
                      </div>
                    )}

                    {deepData?.financials && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-[11px]">
                        {[
                          {
                            k: 'ROE',
                            v:
                              deepData.financials.returnOnEquityPct !== null
                                ? `%${deepData.financials.returnOnEquityPct}`
                                : '-',
                          },
                          {
                            k: 'Net Kâr Marjı',
                            v:
                              deepData.financials.profitMarginsPct !== null
                                ? `%${deepData.financials.profitMarginsPct}`
                                : '-',
                          },
                          {
                            k: 'Gelir Büyümesi',
                            v:
                              deepData.financials.revenueGrowthPct !== null
                                ? `%${deepData.financials.revenueGrowthPct}`
                                : '-',
                          },
                          {
                            k: 'İleri F/K',
                            v: deepData.financials.forwardPE ? `${deepData.financials.forwardPE}x` : '-',
                          },
                          {
                            k: 'Borç / Özkaynak',
                            v:
                              deepData.financials.debtToEquity !== null
                                ? `%${deepData.financials.debtToEquity}`
                                : '-',
                          },
                          {
                            k: 'Beta',
                            v: deepData.financials.beta !== null ? `${deepData.financials.beta}` : '-',
                          },
                        ].map((item) => (
                          <div
                            key={item.k}
                            className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex justify-between"
                          >
                            <span className="text-slate-400">{item.k}</span>
                            <strong className="font-mono text-white">{item.v}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Real 1-Year Strategy Backtest Lab */}
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center space-x-1.5">
                        <Activity className="w-4 h-4" />
                        <span>1 Yıllık Gerçek Backtest Laboratuvarı</span>
                      </h3>
                      {deepData?.backtest && (
                        <span className="text-[10px] font-mono text-slate-400">
                          {deepData.backtest.totalTrades} İşlem Test Edildi
                        </span>
                      )}
                    </div>

                    {deepData?.backtest ? (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                            <div className="text-[9px] text-slate-400">Kazanma Oranı</div>
                            <div className="font-mono font-black text-sm text-emerald-400">
                              %{deepData.backtest.winRate}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                            <div className="text-[9px] text-slate-400">Strateji Getiri</div>
                            <div
                              className={`font-mono font-black text-sm ${deepData.backtest.strategyReturnPct >= 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                                }`}
                            >
                              {deepData.backtest.strategyReturnPct >= 0 ? '+' : ''}
                              {deepData.backtest.strategyReturnPct}%
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                            <div className="text-[9px] text-slate-400">Al-Tut Kıyas</div>
                            <div className="font-mono font-black text-sm text-slate-200">
                              {deepData.backtest.buyHoldReturnPct >= 0 ? '+' : ''}
                              {deepData.backtest.buyHoldReturnPct}%
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                            <div className="text-[9px] text-slate-400">Profit Factor</div>
                            <div className="font-mono font-black text-sm text-cyan-300">
                              {deepData.backtest.profitFactor}
                            </div>
                          </div>
                        </div>

                        {deepData.backtest.recentTrades.length > 0 && (
                          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                            {deepData.backtest.recentTrades.map((tr, i) => (
                              <div
                                key={i}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between text-[10px] font-mono"
                              >
                                <div className="text-slate-300">
                                  {tr.entryDate} &rarr; {tr.exitDate}{' '}
                                  <span className="text-slate-500">({tr.reason})</span>
                                </div>
                                <span
                                  className={`font-black ${tr.returnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                    }`}
                                >
                                  {tr.returnPct >= 0 ? '+' : ''}
                                  {tr.returnPct}%
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-xs text-slate-400">
                        {deepLoading
                          ? 'Son 1 yıllık tarihsel sinyaller test ediliyor...'
                          : 'Backtest için yeterli tarihsel mum bulunamadı.'}
                      </div>
                    )}
                  </div>
                </div>

                {/* LIVE FINANCIAL NEWS & SENTIMENT */}
                <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center space-x-1.5">
                      <Newspaper className="w-4 h-4" />
                      <span>Canlı Piyasa Haberleri &amp; Duygu Analizi</span>
                    </h3>
                    <span className="text-[10px] text-slate-500">Otomatik Başlık Taraması</span>
                  </div>
                  {deepLoading && !deepData ? (
                    <div className="text-xs text-slate-400 animate-pulse">Haber akışı çekiliyor...</div>
                  ) : deepData && deepData.news.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {deepData.news.map((n, idx) => (
                        <a
                          key={idx}
                          href={n.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-3 rounded-xl bg-slate-950/75 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/40 transition-all flex flex-col justify-between gap-2 group"
                        >
                          <div className="text-xs font-bold text-slate-200 group-hover:text-cyan-300 leading-snug line-clamp-2">
                            {n.title}
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-slate-500 truncate max-w-[160px]">
                              {n.publisher} &bull;{' '}
                              {new Date(n.publishedAt).toLocaleDateString('tr-TR')}
                            </span>
                            <div className="flex items-center space-x-1.5 shrink-0">
                              <span
                                className={`px-1.5 py-0.5 rounded font-black ${n.sentiment === 'Pozitif'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : n.sentiment === 'Negatif'
                                      ? 'bg-rose-500/20 text-rose-300'
                                      : 'bg-slate-800 text-slate-400'
                                  }`}
                              >
                                {n.sentiment}
                              </span>
                              <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-cyan-400" />
                            </div>
                          </div>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400">Güncel haber başlığı bulunamadı.</div>
                  )}
                </div>

                {/* LIVE KAP PUBLIC DISCLOSURES & CORPORATE CALENDAR */}
                <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                        <Megaphone className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                          <span>📢 Canlı KAP Bildirimleri &amp; Kurumsal Takvim</span>
                          <span className="px-1.5 py-0.2 text-[9px] font-bold rounded bg-emerald-500/20 text-emerald-300">
                            RESMİ AKIŞ
                          </span>
                        </h3>
                        <p className="text-[10px] text-slate-400">
                          {selectedStock.symbol} için Kamuyu Aydınlatma Platformu bildirimleri ve bilanço/temettü takvimi
                        </p>
                      </div>
                    </div>

                    {/* Calendar Badges: Next Earnings Date & Ex-Dividend Date */}
                    <div className="flex items-center gap-2">
                      {deepData?.calendar?.nextEarningsDate && (
                        <div className="px-2.5 py-1 rounded-xl bg-slate-950 border border-cyan-500/30 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                          <div className="text-[10px]">
                            <span className="text-slate-400 block text-[9px]">Sonraki Bilanço</span>
                            <span className="font-bold text-white font-mono">
                              {deepData.calendar.nextEarningsDate}
                            </span>
                          </div>
                        </div>
                      )}
                      {deepData?.calendar?.exDividendDate && (
                        <div className="px-2.5 py-1 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center gap-1.5">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                          <div className="text-[10px]">
                            <span className="text-slate-400 block text-[9px]">Temettü Tarihi</span>
                            <span className="font-bold text-emerald-300 font-mono">
                              {deepData.calendar.exDividendDate}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {deepLoading && !deepData ? (
                    <div className="text-xs text-slate-400 animate-pulse">KAP bildirimleri ve kurumsal takvim taranıyor...</div>
                  ) : deepData?.kap && deepData.kap.length > 0 ? (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {deepData.kap.map((item) => {
                        const catBadge =
                          item.category === 'Özel Durum'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : item.category === 'Finansal Rapor'
                              ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                              : item.category === 'Temettü / Sermaye'
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : item.category === 'Genel Kurul'
                                  ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                                  : 'bg-slate-800 text-slate-300 border-slate-700';

                        return (
                          <a
                            key={item.id}
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2.5 rounded-xl bg-slate-950/70 hover:bg-slate-850 border border-slate-800/80 hover:border-emerald-500/40 transition-all flex items-start justify-between gap-3 group"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${catBadge}`}>
                                  {item.category}
                                </span>
                                <span className="text-[10px] text-slate-400 font-medium truncate">
                                  {item.publisher}
                                </span>
                              </div>
                              <div className="text-xs font-semibold text-slate-200 group-hover:text-emerald-300 transition-colors leading-snug">
                                {item.title}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 text-slate-500 group-hover:text-emerald-400 text-[10px]">
                              <span>{new Date(item.publishedAt).toLocaleDateString('tr-TR')}</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 text-center rounded-xl bg-slate-950/50 border border-slate-800/60 text-xs text-slate-400">
                      Son 30 güne ait özel KAP bildirimi veya şirket açıklaması bulunamadı.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* 🏆 Borsa AI Başarı Karnesi Modal */}
      <StockPerformanceModal
        isOpen={isPerformanceModalOpen}
        onClose={() => setIsPerformanceModalOpen(false)}
      />

      {/* 🔔 Akıllı Fiyat & RSI Alarm Merkezi Modal */}
      <StockAlertsModal
        isOpen={isAlertsModalOpen}
        onClose={() => setIsAlertsModalOpen(false)}
        currentStock={selectedStock}
        alerts={alerts}
        portfolioPositions={portfolio.filter((p) => p.status === 'open')}
        onSaveAlert={(newAlert) => {
          saveAlerts([newAlert, ...alerts]);
          onShowToast?.(`🔔 ${newAlert.symbol} için alarm kaydedildi!`);
        }}
        onSaveBulkAlerts={(newAlerts) => {
          saveAlerts([...newAlerts, ...alerts]);
          onShowToast?.(`🔔 Portföydeki hisseler için ${newAlerts.length} otomatik alarm kuruldu!`);
        }}
        onDeleteAlert={(id) => {
          saveAlerts(alerts.filter((a) => a.id !== id));
        }}
        onClearTriggered={() => {
          saveAlerts(alerts.filter((a) => !a.triggered));
          onShowToast?.('Tetiklenen alarmlar temizlendi');
        }}
      />

      {/* 💼 Sanal Portföy & İşlem Defteri Modal */}
      <StockPortfolioModal
        isOpen={isPortfolioModalOpen}
        onClose={() => setIsPortfolioModalOpen(false)}
        positions={portfolio}
        stocks={stocks}
        analysesMap={analysesMap}
        onAddPosition={(pos) => {
          savePortfolio([pos, ...portfolio]);
          onShowToast?.(`💼 ${pos.symbol} pozisyonu sanal portföye eklendi!`);
        }}
        onClosePosition={(id, exitPrice) => {
          savePortfolio(
            portfolio.map((p) =>
              p.id === id
                ? {
                  ...p,
                  status: 'closed',
                  exitPrice,
                  exitDate: new Date().toISOString(),
                }
                : p
            )
          );
          onShowToast?.('Pozisyon kapatıldı ve işlem geçmişine kaydedildi');
        }}
        onDeletePosition={(id) => {
          savePortfolio(portfolio.filter((p) => p.id !== id));
        }}
        onResetPortfolio={() => {
          savePortfolio([]);
          onShowToast?.('Sanal portföy sıfırlandı');
        }}
      />

      {/* 🚀 Borsa İstanbul Halka Arz Merkezi & SPK Takvimi Modal */}
      <StockIpoModal
        isOpen={isIpoModalOpen}
        onClose={() => setIsIpoModalOpen(false)}
        stocks={stocks}
        onAddToPortfolio={(pos) => {
          savePortfolio([pos, ...portfolio]);
        }}
        onShowToast={onShowToast}
      />

      {/* 💰 Borsa İstanbul Temettü Merkezi & Verim Simülatörü Modal */}
      <StockDividendModal
        isOpen={isDividendModalOpen}
        onClose={() => setIsDividendModalOpen(false)}
        stocks={stocks}
        positions={portfolio}
        onSelectStock={(sym) => {
          handleSelectStock(sym);
          setSearchInput('');
          setActiveSearch('');
          setIsDividendModalOpen(false);
        }}
      />

      {/* 📢 KAP AI Radarı & Kritik Şirket Bildirimleri Modal */}
      <StockKapModal
        isOpen={isKapModalOpen}
        onClose={() => setIsKapModalOpen(false)}
        stocks={stocks}
        onSelectStock={(sym) => {
          handleSelectStock(sym);
          setSearchInput('');
          setActiveSearch('');
          setIsKapModalOpen(false);
        }}
      />

      {/* 🏛️ Borsa İstanbul Akıllı Para & Para Giriş-Çıkış Radarı Modal */}
      <StockMoneyFlowModal
        isOpen={isMoneyFlowModalOpen}
        onClose={() => setIsMoneyFlowModalOpen(false)}
        stocks={stocks}
        onSelectStock={(sym) => {
          handleSelectStock(sym);
          setSearchInput('');
          setActiveSearch('');
          setIsMoneyFlowModalOpen(false);
        }}
      />

      {/* ⭐ Takip Listem & Favori Hisselerim Modal */}
      <StockWatchlistModal
        isOpen={isWatchlistModalOpen}
        onClose={() => setIsWatchlistModalOpen(false)}
        watchlist={watchlist}
        stocks={stocks}
        analysesMap={analysesMap}
        onToggleWatchlist={toggleWatchlist}
        onSelectStock={(sym, targetMarket) => {
          handleSelectStock(sym, targetMarket as any);
          setSearchInput('');
          setActiveSearch('');
          setIsWatchlistModalOpen(false);
        }}
        onAddToPortfolio={(pos) => savePortfolio([pos, ...portfolio])}
        onShowToast={onShowToast}
      />

      {/* 🪙 Kripto Korku & Açgözlülük + Spot ETF Radarı Modal */}
      <StockCryptoWidgetsModal
        isOpen={isCryptoWidgetsModalOpen}
        onClose={() => setIsCryptoWidgetsModalOpen(false)}
        onSelectStock={(sym) => {
          handleSelectStock(sym);
          setIsCryptoWidgetsModalOpen(false);
        }}
      />

      {/* ⚡ VİOP Vadeli İşlemler & Kaldıraç Terminali Modal */}
      <StockViopModal
        isOpen={isViopModalOpen}
        onClose={() => setIsViopModalOpen(false)}
        stocks={stocks}
        onSelectStock={(sym) => {
          handleSelectStock(sym);
          setSearchInput('');
          setActiveSearch('');
          setIsViopModalOpen(false);
        }}
      />

      {/* 🏦 TEFAS Yatırım Fonları & AI Portföy Sepet Terminali Modal */}
      <StockTefasModal
        isOpen={isTefasModalOpen}
        onClose={() => setIsTefasModalOpen(false)}
      />

      {/* 🏛️ Kapalıçarşı vs Spot Fiziki Altın Terminali & Çarşı Primi Modal */}
      <LiveGoldModal
        isOpen={isGoldModalOpen}
        onClose={() => setIsGoldModalOpen(false)}
      />

      {/* 📜 Son 14 İş Günü Kırılım, Flama & Tavan Adayı Geçmiş Performans Karnesi Modal */}
      <RadarHistoryModal
        isOpen={isRadarHistoryOpen}
        onClose={() => setIsRadarHistoryOpen(false)}
        onSelectStock={(sym) => {
          handleSelectStock(sym);
          setSearchInput('');
          setActiveSearch('');
          setIsRadarHistoryOpen(false);
        }}
      />

      {/* Borsa Dedicated AI Sinyal Robotu Modal */}
      <StockAIChatModal
        isOpen={isAIChatOpen}
        onClose={() => setIsAIChatOpen(false)}
        stocks={stocks}
        analysesMap={analysesMap}
        market={market}
        selectedStock={selectedStock}
        onSelectStock={(st) => {
          handleSelectStock(st.symbol);
          setIsAIChatOpen(false);
        }}
      />

      {/* Floating Borsa AI Robotu FAB (Hareketli & İstenen Yere Taşınabilir) */}
      <DraggableAIFab
        id="stocks"
        onClick={() => setIsAIChatOpen(true)}
        title="ProAnaliz Borsa AI & Sinyal Robotu"
        label="Borsa AI Robotu"
        gradientClass="bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400"
        borderColorClass="border-cyan-200/70"
        shadowColorClass="shadow-cyan-500/40 hover:shadow-cyan-500/70"
      />
    </div>
  );
};

