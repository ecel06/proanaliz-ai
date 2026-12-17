// src/services/stockService.ts
import {
  RadarHistoryResponse,
  StockChartResponse,
  StockDeepAnalysis,
  StockMarketType,
  StockScreenerResponse,
} from '../types/stocks';

export async function fetchStockScreener(
  market: StockMarketType,
  search = '',
  force = false
): Promise<StockScreenerResponse> {
  const params = new URLSearchParams({ market });
  if (search.trim()) params.set('search', search.trim());
  if (force) params.set('force', '1');
  const res = await fetch(`/api/stocks/screener?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Borsa tarama verisi alınamadı (HTTP ${res.status})`);
  }
  return res.json();
}

export type StockChartRange = '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y' | '5y';
export type StockChartInterval = '5m' | '15m' | '1h' | '1d' | '1wk';

export async function fetchStockChart(
  symbol: string,
  market: StockMarketType,
  range: StockChartRange = '6mo',
  interval: StockChartInterval = '1d'
): Promise<StockChartResponse | null> {
  try {
    const params = new URLSearchParams({ market, range, interval });
    const res = await fetch(`/api/stocks/chart/${encodeURIComponent(symbol)}?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.chart || null;
  } catch {
    return null;
  }
}

export async function fetchStockDeepAnalysis(
  symbol: string,
  market: StockMarketType
): Promise<StockDeepAnalysis | null> {
  try {
    const params = new URLSearchParams({ market });
    const res = await fetch(`/api/stocks/deep/${encodeURIComponent(symbol)}?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.deep || null;
  } catch {
    return null;
  }
}

export async function fetchBistRadarHistory(
  days = 14,
  force = false
): Promise<RadarHistoryResponse | null> {
  try {
    const params = new URLSearchParams({
      days: String(days),
      ...(force ? { force: '1' } : {}),
    });
    const res = await fetch(`/api/stocks/radar-history?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.success ? data : null;
  } catch {
    return null;
  }
}

