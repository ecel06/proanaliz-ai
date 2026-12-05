// src/utils/chartDrawingHelper.ts
// Coordinate mapping (time + price anchored), OHLC magnetic snapping, and local persistence for StockChart drawings

import { StockCandle } from '../types/stocks';

export type DrawingTool = 'cursor' | 'trend' | 'hline' | 'fib' | 'box' | 'ruler' | 'brush';

export interface ChartPoint {
  time: number; // Unix seconds matching StockCandle.time (extrapolated if outside bar bounds)
  price: number;
}

export interface ChartDrawing {
  id: string;
  tool: Exclude<DrawingTool, 'cursor'>;
  color: string;
  points: ChartPoint[];
  extendRight?: boolean;
  createdAt: number;
}

export const DRAWING_COLORS = [
  { id: 'emerald', hex: '#10b981', label: 'Zümrüt' },
  { id: 'amber', hex: '#fbbf24', label: 'Altın' },
  { id: 'cyan', hex: '#22d3ee', label: 'Camgöbeği' },
  { id: 'rose', hex: '#fb7185', label: 'Mercan' },
  { id: 'purple', hex: '#c084fc', label: 'Mor' },
  { id: 'slate', hex: '#f8fafc', label: 'Beyaz' },
] as const;

export const FIB_LEVELS = [
  { ratio: 0, label: '0%' },
  { ratio: 0.236, label: '23.6%' },
  { ratio: 0.382, label: '38.2%' },
  { ratio: 0.5, label: '50%' },
  { ratio: 0.618, label: '61.8%' },
  { ratio: 0.786, label: '78.6%' },
  { ratio: 1, label: '100%' },
] as const;

const STORAGE_KEY = 'proanaliz_chart_drawings_v1';

/**
 * Loads persisted drawings for a specific symbol (e.g. THYAO, GARAN, AAPL).
 */
export function loadSymbolDrawings(symbol: string): ChartDrawing[] {
  if (typeof window === 'undefined' || !symbol) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const key = symbol.toUpperCase().trim();
    const list = parsed?.[key];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/**
 * Persists drawings per symbol cleanly (retaining up to 40 symbols x 40 drawings).
 */
export function saveSymbolDrawings(symbol: string, drawings: ChartDrawing[]): void {
  if (typeof window === 'undefined' || !symbol) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const map: Record<string, ChartDrawing[]> = raw ? JSON.parse(raw) : {};
    const key = symbol.toUpperCase().trim();
    if (drawings.length === 0) {
      delete map[key];
    } else {
      map[key] = drawings.slice(-40);
    }
    const keys = Object.keys(map);
    if (keys.length > 40) {
      delete map[keys[0]];
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Converts a candle index slot to SVG X coordinate.
 */
export function indexToSvgX(idx: number, count: number, padL: number, plotW: number): number {
  return padL + ((idx + 0.5) / Math.max(1, count)) * plotW;
}

/**
 * Estimates average bar step in seconds for smooth extrapolation across ranges.
 */
function estimateStepSeconds(candles: StockCandle[]): number {
  if (candles.length < 2) return 86400;
  const span = candles[candles.length - 1].time - candles[0].time;
  const avg = span / Math.max(1, candles.length - 1);
  return avg > 0 ? avg : 86400;
}

/**
 * Maps a timestamp to SVG X coordinate cleanly across all timeframes (1A/3A/6A/1Y).
 */
export function timeToSvgX(
  time: number,
  candles: StockCandle[],
  padL: number,
  plotW: number
): number {
  const n = candles.length;
  if (n === 0) return padL;
  if (n === 1) return indexToSvgX(0, 1, padL, plotW);

  const step = estimateStepSeconds(candles);
  const firstT = candles[0].time;
  const lastT = candles[n - 1].time;

  if (time <= firstT) {
    const offsetBars = (time - firstT) / step;
    return indexToSvgX(offsetBars, n, padL, plotW);
  }
  if (time >= lastT) {
    const offsetBars = (time - lastT) / step;
    return indexToSvgX(n - 1 + offsetBars, n, padL, plotW);
  }

  // Binary search bracket for exact positioning regardless of weekend/holiday gaps
  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time <= time) lo = mid;
    else hi = mid;
  }
  const t0 = candles[lo].time;
  const t1 = candles[hi].time;
  const frac = t1 > t0 ? (time - t0) / (t1 - t0) : 0;
  return indexToSvgX(lo + frac, n, padL, plotW);
}

/**
 * Maps an SVG X coordinate back to timestamp + nearest candle index.
 */
export function svgXToTimeAndIdx(
  svgX: number,
  candles: StockCandle[],
  padL: number,
  plotW: number
): { time: number; idx: number } {
  const n = candles.length;
  if (n === 0) return { time: Math.floor(Date.now() / 1000), idx: 0 };

  const rawIdx = ((svgX - padL) / Math.max(1, plotW)) * n - 0.5;
  const clampedIdx = Math.max(0, Math.min(n - 1, Math.round(rawIdx)));
  const step = estimateStepSeconds(candles);

  if (rawIdx <= 0) {
    return {
      time: candles[0].time + rawIdx * step,
      idx: clampedIdx,
    };
  }
  if (rawIdx >= n - 1) {
    return {
      time: candles[n - 1].time + (rawIdx - (n - 1)) * step,
      idx: clampedIdx,
    };
  }

  const lo = Math.floor(rawIdx);
  const hi = Math.min(n - 1, lo + 1);
  const frac = rawIdx - lo;
  const interpTime = candles[lo].time + frac * (candles[hi].time - candles[lo].time);
  return { time: interpTime, idx: clampedIdx };
}

/**
 * Converts SVG Y coordinate to price.
 */
export function svgYToPrice(
  svgY: number,
  minP: number,
  maxP: number,
  padT: number,
  plotH: number
): number {
  const ratio = (svgY - padT) / Math.max(1, plotH);
  return maxP - ratio * Math.max(0.0001, maxP - minP);
}

/**
 * Snaps pointer coordinates softly to the nearest OHLC value of the nearest candle when magnet mode is ON.
 */
export function applyMagnetSnap(
  rawPrice: number,
  candleIdx: number,
  candles: StockCandle[],
  minP: number,
  maxP: number,
  enabled: boolean
): { price: number; time: number | null; snapped: boolean } {
  const candle = candles[candleIdx];
  if (!enabled || !candle) {
    return { price: rawPrice, time: null, snapped: false };
  }
  const threshold = Math.max(0.0001, (maxP - minP) * 0.045);
  const candidates = [candle.high, candle.low, candle.close, candle.open];
  let best = rawPrice;
  let bestDist = Infinity;
  for (const lvl of candidates) {
    const d = Math.abs(lvl - rawPrice);
    if (d < bestDist) {
      bestDist = d;
      best = lvl;
    }
  }
  if (bestDist <= threshold) {
    return { price: best, time: candle.time, snapped: true };
  }
  return { price: rawPrice, time: null, snapped: false };
}

/**
 * Builds a smooth quadratic Bezier SVG path through freehand points.
 */
export function buildSmoothBrushPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} l 0.1 0.1`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Shortest distance from point (px, py) to segment (x1, y1)-(x2, y2) for intuitive click selection.
 */
export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}
