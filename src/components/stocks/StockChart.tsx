// src/components/stocks/StockChart.tsx
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Magnet,
  Minus,
  MousePointer2,
  Pencil,
  Ruler,
  SlidersHorizontal,
  Square,
  Trash2,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import { StockChartRange } from '../../services/stockService';
import { StockCandle } from '../../types/stocks';
import { formatStockPrice } from '../../utils/stockAnalysisEngine';
import {
  applyMagnetSnap,
  buildSmoothBrushPath,
  ChartDrawing,
  ChartPoint,
  distanceToSegment,
  DRAWING_COLORS,
  DrawingTool,
  FIB_LEVELS,
  loadSymbolDrawings,
  saveSymbolDrawings,
  svgXToTimeAndIdx,
  svgYToPrice,
  timeToSvgX,
} from '../../utils/chartDrawingHelper';

interface StockChartProps {
  candles: StockCandle[];
  currency: string;
  symbol?: string;
  stopLoss?: number;
  tp1?: number;
  analystTarget?: number | null;
  range: StockChartRange;
  onChangeRange: (r: StockChartRange) => void;
  loading?: boolean;
}

function calcEMA(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return result;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let ema = sum / period;
  result[period - 1] = ema;
  const k = 2 / (period + 1);
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    result[i] = ema;
  }
  return result;
}

function calcBollingerSeries(values: number[], period = 20, mult = 2) {
  const upper: (number | null)[] = new Array(values.length).fill(null);
  const lower: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return { upper, lower };
  for (let i = period - 1; i < values.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += values[j];
    const mean = sum / period;
    let varSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = values[j] - mean;
      varSum += d * d;
    }
    const std = Math.sqrt(varSum / period);
    upper[i] = mean + mult * std;
    lower[i] = mean - mult * std;
  }
  return { upper, lower };
}

function calcRSISeries(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

const TOOL_BUTTONS: Array<{
  id: DrawingTool;
  label: string;
  hint: string;
  icon: React.ReactNode;
}> = [
  { id: 'cursor', label: 'İmleç', hint: 'Mumları incele veya çizim seç', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
  { id: 'trend', label: 'Trend', hint: 'Sürükle veya 2 noktaya dokun', icon: <TrendingUp className="w-3.5 h-3.5" /> },
  { id: 'hline', label: 'Yatay', hint: 'Tek tıkla destek/direnç ekle', icon: <Minus className="w-3.5 h-3.5" /> },
  { id: 'fib', label: 'Fibo', hint: 'Dip-tepe arası Fibonacci çek', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
  { id: 'box', label: 'Bölge', hint: 'Talep/arz fiyat bandı çiz', icon: <Square className="w-3.5 h-3.5" /> },
  { id: 'ruler', label: 'Ölçüm', hint: 'Fiyat % ve mum sayısı ölç', icon: <Ruler className="w-3.5 h-3.5" /> },
  { id: 'brush', label: 'Kalem', hint: 'Serbest grafik işaretlemesi', icon: <Pencil className="w-3.5 h-3.5" /> },
];

function fmtAxisPrice(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 100) return v.toFixed(1);
  if (Math.abs(v) >= 1) return v.toFixed(2);
  return v.toPrecision(3);
}

export const StockChart: React.FC<StockChartProps> = ({
  candles,
  currency,
  symbol = 'DEFAULT',
  stopLoss,
  tp1,
  analystTarget,
  range,
  onChangeRange,
  loading = false,
}) => {
  const [chartType, setChartType] = useState<'candle' | 'area'>('candle');
  const [showEma, setShowEma] = useState<boolean>(true);
  const [showBB, setShowBB] = useState<boolean>(false);
  const [showRSI, setShowRSI] = useState<boolean>(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverSvgPos, setHoverSvgPos] = useState<{ x: number; y: number; price: number; snapped: boolean } | null>(null);

  // Drawing Studio State
  const [activeTool, setActiveTool] = useState<DrawingTool>('cursor');
  const [activeColor, setActiveColor] = useState<string>(DRAWING_COLORS[1].hex);
  const [magnetEnabled, setMagnetEnabled] = useState<boolean>(true);
  const [extendTrend, setExtendTrend] = useState<boolean>(false);
  const [showDrawings, setShowDrawings] = useState<boolean>(true);
  const [drawings, setDrawings] = useState<ChartDrawing[]>(() => loadSymbolDrawings(symbol));
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [draftDrawing, setDraftDrawing] = useState<ChartDrawing | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointerDownSvgRef = useRef<{ x: number; y: number } | null>(null);
  const isTwoTapPendingRef = useRef<boolean>(false);
  const isDraggingBrushRef = useRef<boolean>(false);

  const rawUid = useId().replace(/:/g, '');
  const clipPlotId = `chart_plot_clip_${rawUid}`;
  const glowFilterId = `chart_draw_glow_${rawUid}`;

  // Hydrate drawings whenever active stock symbol changes
  useEffect(() => {
    setDrawings(loadSymbolDrawings(symbol));
    setSelectedDrawingId(null);
    setDraftDrawing(null);
    isTwoTapPendingRef.current = false;
  }, [symbol]);

  // Persist symbol drawings automatically
  useEffect(() => {
    saveSymbolDrawings(symbol, drawings);
  }, [symbol, drawings]);

  // Keyboard shortcuts (Esc to cancel/cursor, Ctrl+Z undo, Delete/Backspace selected)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === 'Escape') {
        if (draftDrawing) {
          setDraftDrawing(null);
          isTwoTapPendingRef.current = false;
        } else if (selectedDrawingId) {
          setSelectedDrawingId(null);
        } else if (activeTool !== 'cursor') {
          setActiveTool('cursor');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (drawings.length > 0) {
          e.preventDefault();
          setDrawings((prev) => prev.slice(0, -1));
          setSelectedDrawingId(null);
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDrawingId) {
        e.preventDefault();
        setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawingId));
        setSelectedDrawingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, draftDrawing, selectedDrawingId, drawings.length]);

  const visibleCandles = useMemo(() => {
    if (!candles || candles.length === 0) return [];
    return candles.slice(-110);
  }, [candles]);

  const closesAll = useMemo(() => candles.map((c) => c.close), [candles]);
  const ema20All = useMemo(() => calcEMA(closesAll, 20).slice(-110), [closesAll]);
  const ema50All = useMemo(() => calcEMA(closesAll, 50).slice(-110), [closesAll]);
  const bbAll = useMemo(() => {
    const { upper, lower } = calcBollingerSeries(closesAll, 20, 2);
    return { upper: upper.slice(-110), lower: lower.slice(-110) };
  }, [closesAll]);
  const rsiAll = useMemo(() => calcRSISeries(closesAll, 14).slice(-110), [closesAll]);

  const W = 760;
  const RSI_H = showRSI ? 76 : 0;
  const H = 310 + RSI_H;
  const VOL_H = 52;
  const PAD_L = 12;
  const PAD_R = 64;
  const PAD_T = 16;
  const PAD_B = 62 + RSI_H;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const { minP, maxP, maxVol } = useMemo(() => {
    if (visibleCandles.length === 0) return { minP: 0, maxP: 100, maxVol: 1 };
    let lo = Infinity;
    let hi = -Infinity;
    let mv = 1;
    visibleCandles.forEach((c, i) => {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
      if (c.volume > mv) mv = c.volume;
      if (showEma && ema20All[i]) {
        lo = Math.min(lo, ema20All[i]!);
        hi = Math.max(hi, ema20All[i]!);
      }
      if (showEma && ema50All[i]) {
        lo = Math.min(lo, ema50All[i]!);
        hi = Math.max(hi, ema50All[i]!);
      }
      if (showBB && bbAll.lower[i] && bbAll.upper[i]) {
        lo = Math.min(lo, bbAll.lower[i]!);
        hi = Math.max(hi, bbAll.upper[i]!);
      }
    });
    if (stopLoss && stopLoss > lo * 0.85 && stopLoss < hi * 1.15) lo = Math.min(lo, stopLoss);
    if (tp1 && tp1 > lo * 0.85 && tp1 < hi * 1.15) hi = Math.max(hi, tp1);
    const pad = (hi - lo) * 0.06 || hi * 0.02 || 1;
    return { minP: lo - pad, maxP: hi + pad, maxVol: mv };
  }, [visibleCandles, showEma, showBB, ema20All, ema50All, bbAll, stopLoss, tp1]);

  const toX = (idx: number) =>
    PAD_L + ((idx + 0.5) / Math.max(1, visibleCandles.length)) * plotW;
  const toY = (price: number) =>
    PAD_T + ((maxP - price) / Math.max(0.0001, maxP - minP)) * plotH;

  const rsiTop = H - RSI_H + 10;
  const rsiPlotH = Math.max(1, RSI_H - 18);
  const toRsiY = (val: number) => rsiTop + ((100 - val) / 100) * rsiPlotH;

  const areaPath = useMemo(() => {
    if (visibleCandles.length === 0) return '';
    return visibleCandles
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(c.close).toFixed(1)}`)
      .join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleCandles, minP, maxP]);

  const buildSeriesPath = (series: (number | null)[], yFn: (v: number) => number) => {
    let path = '';
    series.forEach((val, i) => {
      if (val === null) return;
      const cmd = path === '' ? 'M' : 'L';
      path += `${cmd} ${toX(i).toFixed(1)} ${yFn(val).toFixed(1)} `;
    });
    return path.trim();
  };

  const getSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const rawX = ((clientX - rect.left) / rect.width) * W;
    const rawY = ((clientY - rect.top) / rect.height) * H;
    const clampedX = Math.max(PAD_L, Math.min(W - PAD_R, rawX));
    const clampedY = Math.max(PAD_T, Math.min(PAD_T + plotH, rawY));
    return { x: clampedX, y: clampedY, insidePlot: rawX >= PAD_L && rawX <= W - PAD_R && rawY >= PAD_T && rawY <= PAD_T + plotH };
  };

  const resolveChartPoint = (svgX: number, svgY: number, snapOverride?: boolean): { point: ChartPoint; idx: number; snapped: boolean; dispY: number; dispX: number } => {
    const { time, idx } = svgXToTimeAndIdx(svgX, visibleCandles, PAD_L, plotW);
    const rawPrice = svgYToPrice(svgY, minP, maxP, PAD_T, plotH);
    const allowSnap = snapOverride !== undefined ? snapOverride : (magnetEnabled && activeTool !== 'brush' && activeTool !== 'cursor');
    const snap = applyMagnetSnap(rawPrice, idx, visibleCandles, minP, maxP, allowSnap);
    const finalTime = snap.snapped && snap.time !== null ? snap.time : time;
    const finalPrice = snap.price;
    return {
      point: { time: finalTime, price: finalPrice },
      idx,
      snapped: snap.snapped,
      dispX: timeToSvgX(finalTime, visibleCandles, PAD_L, plotW),
      dispY: toY(finalPrice),
    };
  };

  const findHitDrawingId = (svgX: number, svgY: number): string | null => {
    if (!showDrawings) return null;
    for (let i = drawings.length - 1; i >= 0; i--) {
      const d = drawings[i];
      if (d.tool === 'hline' && d.points[0]) {
        const y = toY(d.points[0].price);
        if (Math.abs(svgY - y) <= 8) return d.id;
      } else if ((d.tool === 'trend' || d.tool === 'ruler') && d.points.length >= 2) {
        const x1 = timeToSvgX(d.points[0].time, visibleCandles, PAD_L, plotW);
        const y1 = toY(d.points[0].price);
        const x2 = timeToSvgX(d.points[1].time, visibleCandles, PAD_L, plotW);
        const y2 = toY(d.points[1].price);
        if (distanceToSegment(svgX, svgY, x1, y1, x2, y2) <= 9) return d.id;
      } else if (d.tool === 'box' && d.points.length >= 2) {
        const x1 = timeToSvgX(d.points[0].time, visibleCandles, PAD_L, plotW);
        const y1 = toY(d.points[0].price);
        const x2 = timeToSvgX(d.points[1].time, visibleCandles, PAD_L, plotW);
        const y2 = toY(d.points[1].price);
        const minX = Math.min(x1, x2) - 5;
        const maxX = Math.max(x1, x2) + 5;
        const minY = Math.min(y1, y2) - 5;
        const maxY = Math.max(y1, y2) + 5;
        if (svgX >= minX && svgX <= maxX && svgY >= minY && svgY <= maxY) return d.id;
      } else if (d.tool === 'fib' && d.points.length >= 2) {
        const x1 = timeToSvgX(d.points[0].time, visibleCandles, PAD_L, plotW);
        const x2 = timeToSvgX(d.points[1].time, visibleCandles, PAD_L, plotW);
        const p1 = d.points[0].price;
        const p2 = d.points[1].price;
        const leftX = Math.min(x1, x2);
        const rightX = Math.max(x1, x2);
        if (svgX >= leftX - 8 && svgX <= rightX + 8) {
          for (const lvl of FIB_LEVELS) {
            const ly = toY(p1 + (p2 - p1) * lvl.ratio);
            if (Math.abs(svgY - ly) <= 6) return d.id;
          }
        }
      } else if (d.tool === 'brush' && d.points.length >= 2) {
        for (let k = 1; k < d.points.length; k++) {
          const x1 = timeToSvgX(d.points[k - 1].time, visibleCandles, PAD_L, plotW);
          const y1 = toY(d.points[k - 1].price);
          const x2 = timeToSvgX(d.points[k].time, visibleCandles, PAD_L, plotW);
          const y2 = toY(d.points[k].price);
          if (distanceToSegment(svgX, svgY, x1, y1, x2, y2) <= 9) return d.id;
        }
      }
    }
    return null;
  };

  const commitDrawing = (d: ChartDrawing) => {
    setDrawings((prev) => [...prev, d]);
    setSelectedDrawingId(d.id);
    setShowDrawings(true);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (visibleCandles.length === 0) return;
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

    const resolved = resolveChartPoint(coords.x, coords.y);
    setHoverIdx(resolved.idx);
    setHoverSvgPos({ x: resolved.dispX, y: resolved.dispY, price: resolved.point.price, snapped: resolved.snapped });

    if (activeTool === 'cursor') {
      const hitId = findHitDrawingId(coords.x, coords.y);
      setSelectedDrawingId(hitId);
      return;
    }

    if (activeTool === 'hline') {
      commitDrawing({
        id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tool: 'hline',
        color: activeColor,
        points: [resolved.point],
        createdAt: Date.now(),
      });
      return;
    }

    if (activeTool === 'brush') {
      isDraggingBrushRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      setDraftDrawing({
        id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tool: 'brush',
        color: activeColor,
        points: [resolved.point],
        createdAt: Date.now(),
      });
      return;
    }

    // 2-point tools: trend, fib, box, ruler (supports both drag AND 2-tap placement)
    if (draftDrawing && isTwoTapPendingRef.current && draftDrawing.tool === activeTool) {
      const completed: ChartDrawing = {
        ...draftDrawing,
        points: [draftDrawing.points[0], resolved.point],
      };
      commitDrawing(completed);
      setDraftDrawing(null);
      isTwoTapPendingRef.current = false;
      pointerDownSvgRef.current = null;
      return;
    }

    pointerDownSvgRef.current = { x: coords.x, y: coords.y };
    isTwoTapPendingRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    setDraftDrawing({
      id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tool: activeTool,
      color: activeColor,
      points: [resolved.point, resolved.point],
      extendRight: activeTool === 'trend' ? extendTrend : undefined,
      createdAt: Date.now(),
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (visibleCandles.length === 0) return;
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

    const resolved = resolveChartPoint(coords.x, coords.y);
    setHoverIdx(resolved.idx);
    setHoverSvgPos({ x: resolved.dispX, y: resolved.dispY, price: resolved.point.price, snapped: resolved.snapped });

    if (activeTool === 'brush' && isDraggingBrushRef.current && draftDrawing) {
      const prevPts = draftDrawing.points;
      const last = prevPts[prevPts.length - 1];
      if (last) {
        const lx = timeToSvgX(last.time, visibleCandles, PAD_L, plotW);
        const ly = toY(last.price);
        if (Math.hypot(resolved.dispX - lx, resolved.dispY - ly) >= 3) {
          setDraftDrawing({
            ...draftDrawing,
            points: [...prevPts, resolved.point],
          });
        }
      }
      return;
    }

    if (draftDrawing && draftDrawing.tool !== 'hline' && draftDrawing.tool !== 'brush') {
      setDraftDrawing((prev) =>
        prev ? { ...prev, points: [prev.points[0], resolved.point] } : null
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    if (activeTool === 'brush' && isDraggingBrushRef.current) {
      isDraggingBrushRef.current = false;
      if (draftDrawing && draftDrawing.points.length >= 2) {
        commitDrawing(draftDrawing);
      }
      setDraftDrawing(null);
      return;
    }

    if (draftDrawing && draftDrawing.tool !== 'hline' && draftDrawing.tool !== 'brush' && !isTwoTapPendingRef.current) {
      const startSvg = pointerDownSvgRef.current;
      const coords = getSvgCoords(e.clientX, e.clientY);
      const dragDist = startSvg && coords ? Math.hypot(coords.x - startSvg.x, coords.y - startSvg.y) : 0;

      if (dragDist >= 10 && coords) {
        const resolved = resolveChartPoint(coords.x, coords.y);
        commitDrawing({
          ...draftDrawing,
          points: [draftDrawing.points[0], resolved.point],
        });
        setDraftDrawing(null);
        pointerDownSvgRef.current = null;
      } else {
        // User tapped rather than dragged -> seamlessly transition to 2-tap placement
        isTwoTapPendingRef.current = true;
      }
    }
  };

  const activeIdx =
    hoverIdx !== null && visibleCandles[hoverIdx] ? hoverIdx : visibleCandles.length - 1;
  const activeCandle = visibleCandles[activeIdx];
  const activeRsi = rsiAll[activeIdx];
  const candleWidth = Math.max(2, Math.min(8, (plotW / Math.max(1, visibleCandles.length)) * 0.65));

  const selectedDrawing = drawings.find((d) => d.id === selectedDrawingId) || null;
  const activeToolMeta = TOOL_BUTTONS.find((t) => t.id === activeTool) || TOOL_BUTTONS[0];

  const handleSelectColor = (hex: string) => {
    setActiveColor(hex);
    if (selectedDrawingId) {
      setDrawings((prev) => prev.map((d) => (d.id === selectedDrawingId ? { ...d, color: hex } : d)));
    }
  };

  const handleToggleExtendSelected = () => {
    if (selectedDrawing && selectedDrawing.tool === 'trend') {
      setDrawings((prev) =>
        prev.map((d) => (d.id === selectedDrawing.id ? { ...d, extendRight: !d.extendRight } : d))
      );
    } else {
      setExtendTrend((v) => !v);
    }
  };

  const renderDrawing = (d: ChartDrawing, isDraft = false) => {
    const isSelected = !isDraft && d.id === selectedDrawingId;
    const strokeOpacity = isDraft ? 0.85 : 0.96;

    if (d.tool === 'hline' && d.points[0]) {
      const y = toY(d.points[0].price);
      if (y < PAD_T - 2 || y > PAD_T + plotH + 2) return null;
      return (
        <g key={d.id} opacity={strokeOpacity} filter={isSelected ? `url(#${glowFilterId})` : undefined}>
          <line
            x1={PAD_L}
            y1={y}
            x2={W - PAD_R}
            y2={y}
            stroke={d.color}
            strokeWidth={isSelected ? 2.2 : 1.5}
            strokeDasharray={isDraft ? '4 3' : '6 3'}
          />
          {isSelected && (
            <circle cx={PAD_L + plotW * 0.5} cy={y} r="4.5" fill={d.color} stroke="#020617" strokeWidth="1.5" />
          )}
          <g transform={`translate(${W - PAD_R + 3}, ${y - 8})`}>
            <rect width="58" height="16" rx="4" fill={d.color} />
            <text
              x="29"
              y="11.5"
              textAnchor="middle"
              fill="#020617"
              fontSize="9.5"
              fontWeight="800"
              fontFamily="monospace"
            >
              {fmtAxisPrice(d.points[0].price)}
            </text>
          </g>
        </g>
      );
    }

    if (d.tool === 'trend' && d.points.length >= 2) {
      const x1 = timeToSvgX(d.points[0].time, visibleCandles, PAD_L, plotW);
      const y1 = toY(d.points[0].price);
      const x2 = timeToSvgX(d.points[1].time, visibleCandles, PAD_L, plotW);
      const y2 = toY(d.points[1].price);

      let extX = x2;
      let extY = y2;
      if (d.extendRight && Math.abs(x2 - x1) > 1) {
        const slope = (y2 - y1) / (x2 - x1);
        extX = x2 >= x1 ? W - PAD_R : PAD_L;
        extY = y1 + slope * (extX - x1);
      }

      const pctDiff = d.points[0].price > 0 ? ((d.points[1].price - d.points[0].price) / d.points[0].price) * 100 : 0;
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2 - 8;

      return (
        <g key={d.id} opacity={strokeOpacity} filter={isSelected ? `url(#${glowFilterId})` : undefined}>
          <g clipPath={`url(#${clipPlotId})`}>
            <line
              x1={x1}
              y1={y1}
              x2={extX}
              y2={extY}
              stroke={d.color}
              strokeWidth={isSelected ? 2.6 : 2}
              strokeDasharray={isDraft ? '5 3' : undefined}
              strokeLinecap="round"
            />
            {(isDraft || isSelected) && Math.hypot(x2 - x1, y2 - y1) > 22 && (
              <g transform={`translate(${midX - 24}, ${Math.max(PAD_T + 2, midY - 12)})`}>
                <rect width="48" height="15" rx="4" fill="rgba(2,6,23,0.88)" stroke={d.color} strokeWidth="0.9" />
                <text x="24" y="10.5" textAnchor="middle" fill={d.color} fontSize="8.5" fontWeight="800" fontFamily="monospace">
                  {pctDiff >= 0 ? '+' : ''}{pctDiff.toFixed(1)}%
                </text>
              </g>
            )}
            <circle cx={x1} cy={y1} r={isSelected ? 4.5 : 3.2} fill={d.color} stroke="#020617" strokeWidth="1.4" />
            <circle cx={x2} cy={y2} r={isSelected ? 4.5 : 3.2} fill={d.color} stroke="#020617" strokeWidth="1.4" />
          </g>
        </g>
      );
    }

    if (d.tool === 'box' && d.points.length >= 2) {
      const x1 = timeToSvgX(d.points[0].time, visibleCandles, PAD_L, plotW);
      const y1 = toY(d.points[0].price);
      const x2 = timeToSvgX(d.points[1].time, visibleCandles, PAD_L, plotW);
      const y2 = toY(d.points[1].price);
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.max(4, Math.abs(x2 - x1));
      const rh = Math.max(4, Math.abs(y2 - y1));
      const hiP = Math.max(d.points[0].price, d.points[1].price);
      const loP = Math.min(d.points[0].price, d.points[1].price);
      const spreadPct = loP > 0 ? ((hiP - loP) / loP) * 100 : 0;

      return (
        <g key={d.id} opacity={strokeOpacity} filter={isSelected ? `url(#${glowFilterId})` : undefined}>
          <g clipPath={`url(#${clipPlotId})`}>
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              rx="3"
              fill={d.color}
              fillOpacity={isSelected ? 0.22 : 0.14}
              stroke={d.color}
              strokeWidth={isSelected ? 2 : 1.3}
              strokeDasharray={isDraft ? '4 3' : undefined}
            />
            {rw > 42 && (
              <text
                x={rx + 5}
                y={Math.max(PAD_T + 11, ry + 11)}
                fill={d.color}
                fontSize="8.5"
                fontWeight="800"
                fontFamily="monospace"
              >
                {fmtAxisPrice(loP)}–{fmtAxisPrice(hiP)} (%{spreadPct.toFixed(1)})
              </text>
            )}
            {(isDraft || isSelected) && (
              <>
                <circle cx={x1} cy={y1} r="4" fill={d.color} stroke="#020617" strokeWidth="1.2" />
                <circle cx={x2} cy={y2} r="4" fill={d.color} stroke="#020617" strokeWidth="1.2" />
              </>
            )}
          </g>
        </g>
      );
    }

    if (d.tool === 'ruler' && d.points.length >= 2) {
      const x1 = timeToSvgX(d.points[0].time, visibleCandles, PAD_L, plotW);
      const y1 = toY(d.points[0].price);
      const x2 = timeToSvgX(d.points[1].time, visibleCandles, PAD_L, plotW);
      const y2 = toY(d.points[1].price);
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.max(4, Math.abs(x2 - x1));
      const rh = Math.max(4, Math.abs(y2 - y1));

      const diff = d.points[1].price - d.points[0].price;
      const pct = d.points[0].price > 0 ? (diff / d.points[0].price) * 100 : 0;
      const isUp = diff >= 0;
      const fillTone = isUp ? '#10b981' : '#f43f5e';
      const idxA = svgXToTimeAndIdx(x1, visibleCandles, PAD_L, plotW).idx;
      const idxB = svgXToTimeAndIdx(x2, visibleCandles, PAD_L, plotW).idx;
      const barCount = Math.abs(idxB - idxA);
      const days = Math.max(0, Math.round(Math.abs(d.points[1].time - d.points[0].time) / 86400));

      const badgeW = 132;
      const badgeX = Math.max(PAD_L + 4, Math.min(W - PAD_R - badgeW - 4, rx + rw / 2 - badgeW / 2));
      const badgeY = Math.max(PAD_T + 4, ry + rh / 2 - 14);

      return (
        <g key={d.id} opacity={strokeOpacity}>
          <g clipPath={`url(#${clipPlotId})`}>
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              fill={fillTone}
              fillOpacity="0.13"
              stroke={fillTone}
              strokeWidth={isSelected ? 1.8 : 1.2}
              strokeDasharray="4 2"
            />
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={fillTone} strokeWidth="1.5" />
            <circle cx={x1} cy={y1} r="3.5" fill={fillTone} stroke="#020617" strokeWidth="1.2" />
            <circle cx={x2} cy={y2} r="3.5" fill={fillTone} stroke="#020617" strokeWidth="1.2" />
            <g transform={`translate(${badgeX}, ${badgeY})`}>
              <rect width={badgeW} height="28" rx="6" fill="rgba(2,6,23,0.92)" stroke={fillTone} strokeWidth="1.1" />
              <text x={badgeW / 2} y="12" textAnchor="middle" fill={fillTone} fontSize="9.5" fontWeight="900" fontFamily="monospace">
                {isUp ? '+' : ''}{fmtAxisPrice(diff)} ({isUp ? '+' : ''}{pct.toFixed(2)}%)
              </text>
              <text x={badgeW / 2} y="23" textAnchor="middle" fill="#cbd5e1" fontSize="8" fontFamily="monospace">
                {barCount} mum • {days} gün
              </text>
            </g>
          </g>
        </g>
      );
    }

    if (d.tool === 'fib' && d.points.length >= 2) {
      const x1 = timeToSvgX(d.points[0].time, visibleCandles, PAD_L, plotW);
      const x2 = timeToSvgX(d.points[1].time, visibleCandles, PAD_L, plotW);
      const leftX = Math.min(x1, x2);
      const rightX = Math.max(leftX + 36, Math.max(x1, x2));
      const p1 = d.points[0].price;
      const p2 = d.points[1].price;
      const y382 = toY(p1 + (p2 - p1) * 0.382);
      const y618 = toY(p1 + (p2 - p1) * 0.618);

      return (
        <g key={d.id} opacity={strokeOpacity}>
          <g clipPath={`url(#${clipPlotId})`}>
            {/* Subtle Golden Pocket shading between 38.2% & 61.8% */}
            <rect
              x={leftX}
              y={Math.min(y382, y618)}
              width={rightX - leftX}
              height={Math.abs(y618 - y382)}
              fill="#fbbf24"
              fillOpacity="0.1"
            />
            {FIB_LEVELS.map((lvl) => {
              const lvlPrice = p1 + (p2 - p1) * lvl.ratio;
              const y = toY(lvlPrice);
              const isGolden = lvl.ratio === 0.618 || lvl.ratio === 0.5;
              const col = isGolden ? '#fbbf24' : d.color;
              return (
                <g key={lvl.ratio}>
                  <line
                    x1={leftX}
                    y1={y}
                    x2={rightX}
                    y2={y}
                    stroke={col}
                    strokeWidth={isGolden ? 1.5 : 1}
                    strokeDasharray={lvl.ratio === 0 || lvl.ratio === 1 ? undefined : '4 2'}
                    opacity={isGolden ? 0.95 : 0.78}
                  />
                  <text
                    x={leftX + 4}
                    y={y - 3}
                    fill={col}
                    fontSize="8.5"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    {lvl.label} ({fmtAxisPrice(lvlPrice)})
                  </text>
                </g>
              );
            })}
            <circle cx={x1} cy={toY(p1)} r="3.5" fill={d.color} stroke="#020617" strokeWidth="1.2" />
            <circle cx={x2} cy={toY(p2)} r="3.5" fill={d.color} stroke="#020617" strokeWidth="1.2" />
          </g>
        </g>
      );
    }

    if (d.tool === 'brush' && d.points.length >= 2) {
      const svgPts = d.points.map((pt) => ({
        x: timeToSvgX(pt.time, visibleCandles, PAD_L, plotW),
        y: toY(pt.price),
      }));
      const pathD = buildSmoothBrushPath(svgPts);
      return (
        <g key={d.id} opacity={strokeOpacity} clipPath={`url(#${clipPlotId})`} filter={isSelected ? `url(#${glowFilterId})` : undefined}>
          <path
            d={pathD}
            fill="none"
            stroke={d.color}
            strokeWidth={isSelected ? 3.2 : 2.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    return null;
  };

  return (
    <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-3 sm:p-4 space-y-2.5">
      {/* Toolbar Row 1: Range & Indicators */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-1">
          {(['1d', '5d', '1mo', '3mo', '6mo', '1y', '5y'] as const).map((r) => (
            <button
              key={r}
              onClick={() => onChangeRange(r)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                range === r
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {r === '1d'
                ? '1G'
                : r === '5d'
                ? '1H'
                : r === '1mo'
                ? '1A'
                : r === '3mo'
                ? '3A'
                : r === '6mo'
                ? '6A'
                : r === '1y'
                ? '1Y'
                : '5Y'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setShowEma((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
              showEma
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/40'
                : 'bg-slate-900 text-slate-500 border-slate-800'
            }`}
          >
            EMA 20/50
          </button>
          <button
            onClick={() => setShowBB((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
              showBB
                ? 'bg-purple-500/15 text-purple-300 border-purple-400/40'
                : 'bg-slate-900 text-slate-500 border-slate-800'
            }`}
          >
            Bollinger (20,2)
          </button>
          <button
            onClick={() => setShowRSI((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
              showRSI
                ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                : 'bg-slate-900 text-slate-500 border-slate-800'
            }`}
          >
            RSI (14)
          </button>
          <button
            onClick={() => setChartType((t) => (t === 'candle' ? 'area' : 'candle'))}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-[10px] font-bold cursor-pointer"
          >
            {chartType === 'candle' ? 'Mum Grafik' : 'Çizgi Grafik'}
          </button>
        </div>
      </div>

      {/* Toolbar Row 2: Interactive Drawing Studio */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-slate-900/90 border border-slate-800/90 backdrop-blur-md">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full pb-0.5 sm:pb-0">
          {TOOL_BUTTONS.map((tool) => {
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  setActiveTool(tool.id);
                  setDraftDrawing(null);
                  isTwoTapPendingRef.current = false;
                  if (tool.id !== 'cursor') {
                    setSelectedDrawingId(null);
                    setShowDrawings(true);
                  }
                }}
                title={tool.hint}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer shrink-0 active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-500 to-cyan-400 text-slate-950 shadow-md shadow-emerald-500/25'
                    : 'bg-slate-950/75 hover:bg-slate-800 text-slate-300 border border-slate-800'
                }`}
              >
                {tool.icon}
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Color Swatches & Smart Utilities */}
        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
            {DRAWING_COLORS.map((c) => {
              const selectedHex = selectedDrawing ? selectedDrawing.color : activeColor;
              const isColorActive = selectedHex.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectColor(c.hex)}
                  title={`Renk: ${c.label}`}
                  className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                    isColorActive ? 'scale-125 ring-2 ring-white ring-offset-1 ring-offset-slate-950' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMagnetEnabled((m) => !m)}
            title="Mum uçlarına (OHLC) otomatik mıknatısla"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
              magnetEnabled
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/40'
                : 'bg-slate-950/75 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Magnet className="w-3 h-3" />
            <span className="hidden sm:inline">Mıknatıs</span>
          </button>

          {(activeTool === 'trend' || selectedDrawing?.tool === 'trend') && (
            <button
              type="button"
              onClick={handleToggleExtendSelected}
              title="Trend çizgisini sağa doğru uzat"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
                (selectedDrawing?.tool === 'trend' ? selectedDrawing.extendRight : extendTrend)
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                  : 'bg-slate-950/75 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              <ArrowRight className="w-3 h-3" />
              <span>Uzat</span>
            </button>
          )}

          {drawings.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShowDrawings((v) => !v)}
                title={showDrawings ? 'Çizimleri gizle (temiz görünüm)' : 'Çizimleri göster'}
                className="p-1.5 rounded-lg bg-slate-950/75 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
              >
                {showDrawings ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawings((prev) => prev.slice(0, -1));
                  setSelectedDrawingId(null);
                }}
                title="Son çizimi geri al (Ctrl+Z)"
                className="p-1.5 rounded-lg bg-slate-950/75 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedDrawingId) {
                    setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawingId));
                    setSelectedDrawingId(null);
                  } else {
                    setDrawings([]);
                    setSelectedDrawingId(null);
                  }
                }}
                title={selectedDrawingId ? 'Seçili çizimi sil' : 'Tüm çizimleri temizle'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 text-[10px] font-bold cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{selectedDrawingId ? 'Seçiliyi Sil' : `Temizle (${drawings.length})`}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* OHLCV Live Readout + Active Drawing Hint */}
      {activeCandle && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-300 bg-slate-900/70 px-3 py-1.5 rounded-xl border border-slate-800/80">
          <span className="text-slate-400">
            {range === '1d' || range === '5d'
              ? new Date(activeCandle.time * 1000).toLocaleString('tr-TR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : new Date(activeCandle.time * 1000).toLocaleDateString('tr-TR')}
          </span>
          <span>
            A: <strong className="text-white">{formatStockPrice(activeCandle.open, '')}</strong>
          </span>
          <span>
            Y: <strong className="text-emerald-400">{formatStockPrice(activeCandle.high, '')}</strong>
          </span>
          <span>
            D: <strong className="text-rose-400">{formatStockPrice(activeCandle.low, '')}</strong>
          </span>
          <span>
            K: <strong className="text-amber-300">{formatStockPrice(activeCandle.close, currency)}</strong>
          </span>
          <span className="text-slate-400">
            Hacim: <strong className="text-slate-200">{(activeCandle.volume / 1e6).toFixed(2)}M</strong>
          </span>
          {showRSI && activeRsi !== null && activeRsi !== undefined && (
            <span className="text-amber-300">
              RSI: <strong>{activeRsi.toFixed(1)}</strong>
            </span>
          )}
          <span className="ml-auto font-sans text-[10px] text-slate-400 flex items-center gap-2">
            {activeTool !== 'cursor' ? (
              <span className="text-emerald-300 font-semibold">
                {draftDrawing && isTwoTapPendingRef.current ? 'Bitiş noktasını seçmek için grafiğe dokunun' : activeToolMeta.hint}
              </span>
            ) : selectedDrawing ? (
              <span className="text-amber-300 font-semibold">
                Çizim seçili • Rengini değiştirebilir veya silebilirsiniz
              </span>
            ) : showEma ? (
              <span className="hidden sm:inline">
                <span className="text-cyan-400">━ EMA20</span> &nbsp;{' '}
                <span className="text-amber-400">━ EMA50</span>
              </span>
            ) : null}
          </span>
        </div>
      )}

      {/* Chart SVG */}
      {loading ? (
        <div className="h-[260px] flex items-center justify-center text-xs text-slate-400 animate-pulse">
          Tarihsel fiyat mumları yükleniyor...
        </div>
      ) : visibleCandles.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-xs text-slate-500">
          Bu sembol için grafik verisi bulunamadı.
        </div>
      ) : (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full h-auto select-none overflow-visible ${activeTool === 'cursor' ? 'cursor-crosshair' : 'cursor-cell'}`}
          style={{ touchAction: activeTool === 'cursor' ? 'pan-y' : 'none' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            setHoverIdx(null);
            setHoverSvgPos(null);
          }}
        >
          <defs>
            <clipPath id={clipPlotId}>
              <rect x={PAD_L} y={PAD_T} width={plotW} height={plotH} />
            </clipPath>
            <filter id={glowFilterId} x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="0" stdDeviation="2.2" floodColor="#10b981" floodOpacity="0.65" />
            </filter>
          </defs>

          {/* Horizontal Price Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const pVal = maxP - t * (maxP - minP);
            const yPos = PAD_T + t * plotH;
            return (
              <g key={t}>
                <line
                  x1={PAD_L}
                  y1={yPos}
                  x2={W - PAD_R}
                  y2={yPos}
                  stroke="#1e293b"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={W - PAD_R + 6}
                  y={yPos + 3}
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {fmtAxisPrice(pVal)}
                </text>
              </g>
            );
          })}
          {/* X-Axis Date/Time Labels */}
          {visibleCandles.length > 0 && [0, 0.25, 0.5, 0.75, 1].map((t) => {
            const idx = Math.floor(t * (visibleCandles.length - 1));
            const c = visibleCandles[idx];
            if (!c) return null;
            const xPos = toX(idx);
            const dateStr = range === '1d' || range === '5d'
              ? new Date(c.time * 1000).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
              : new Date(c.time * 1000).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' });
            return (
              <g key={`x_lbl_${idx}`}>
                <line x1={xPos} y1={PAD_T} x2={xPos} y2={PAD_T + plotH} stroke="#1e293b" strokeDasharray="3 3" opacity="0.3" />
                <text
                  x={xPos}
                  y={PAD_T + plotH + 14}
                  fill="#64748b"
                  fontSize="9"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {dateStr}
                </text>
              </g>
            );
          })}


          {/* Analyst Target Guide */}
          {analystTarget && analystTarget >= minP && analystTarget <= maxP && (
            <g>
              <line
                x1={PAD_L}
                y1={toY(analystTarget)}
                x2={W - PAD_R}
                y2={toY(analystTarget)}
                stroke="#38bdf8"
                strokeDasharray="2 3"
                strokeWidth="1.2"
              />
              <text
                x={W - PAD_R - 95}
                y={toY(analystTarget) - 4}
                fill="#7dd3fc"
                fontSize="9"
                fontWeight="bold"
              >
                Analist: {formatStockPrice(analystTarget, '')}
              </text>
            </g>
          )}

          {/* AI Target & Stop-Loss Guide Lines */}
          {tp1 && tp1 >= minP && tp1 <= maxP && (
            <g>
              <line
                x1={PAD_L}
                y1={toY(tp1)}
                x2={W - PAD_R}
                y2={toY(tp1)}
                stroke="#10b981"
                strokeDasharray="5 3"
                strokeWidth="1.2"
              />
              <text x={PAD_L + 4} y={toY(tp1) - 4} fill="#34d399" fontSize="9" fontWeight="bold">
                TP1: {formatStockPrice(tp1, '')}
              </text>
            </g>
          )}
          {stopLoss && stopLoss >= minP && stopLoss <= maxP && (
            <g>
              <line
                x1={PAD_L}
                y1={toY(stopLoss)}
                x2={W - PAD_R}
                y2={toY(stopLoss)}
                stroke="#f43f5e"
                strokeDasharray="5 3"
                strokeWidth="1.2"
              />
              <text x={PAD_L + 4} y={toY(stopLoss) + 11} fill="#fb7185" fontSize="9" fontWeight="bold">
                SL: {formatStockPrice(stopLoss, '')}
              </text>
            </g>
          )}

          {/* Bollinger Bands Overlay */}
          {showBB && (
            <>
              <path
                d={buildSeriesPath(bbAll.upper, toY)}
                fill="none"
                stroke="#a855f7"
                strokeDasharray="3 2"
                strokeWidth="1.1"
                opacity="0.75"
              />
              <path
                d={buildSeriesPath(bbAll.lower, toY)}
                fill="none"
                stroke="#a855f7"
                strokeDasharray="3 2"
                strokeWidth="1.1"
                opacity="0.75"
              />
            </>
          )}

          {/* Candles or Area */}
          {chartType === 'area' ? (
            <path d={areaPath} fill="none" stroke="#10b981" strokeWidth="2.2" />
          ) : (
            visibleCandles.map((c, i) => {
              const cx = toX(i);
              const isGreen = c.close >= c.open;
              const col = isGreen ? '#10b981' : '#f43f5e';
              const topBody = toY(Math.max(c.open, c.close));
              const botBody = toY(Math.min(c.open, c.close));
              const bodyH = Math.max(1.5, botBody - topBody);
              return (
                <g key={c.time}>
                  <line x1={cx} y1={toY(c.high)} x2={cx} y2={toY(c.low)} stroke={col} strokeWidth="1.2" />
                  <rect
                    x={cx - candleWidth / 2}
                    y={topBody}
                    width={candleWidth}
                    height={bodyH}
                    fill={col}
                    rx="0.8"
                  />
                </g>
              );
            })
          )}

          {/* EMA Overlays */}
          {showEma && (
            <>
              <path d={buildSeriesPath(ema20All, toY)} fill="none" stroke="#22d3ee" strokeWidth="1.4" opacity="0.9" />
              <path d={buildSeriesPath(ema50All, toY)} fill="none" stroke="#fbbf24" strokeWidth="1.4" opacity="0.9" />
            </>
          )}

          {/* User Saved Drawings + Active Draft */}
          {showDrawings && drawings.map((d) => renderDrawing(d, false))}
          {draftDrawing && renderDrawing(draftDrawing, true)}

          {/* Volume Sub-chart */}
          {visibleCandles.map((c, i) => {
            const cx = toX(i);
            const vh = (c.volume / Math.max(1, maxVol)) * VOL_H;
            const isGreen = c.close >= c.open;
            const volBottom = H - RSI_H - 4;
            return (
              <rect
                key={`v_${c.time}`}
                x={cx - candleWidth / 2}
                y={volBottom - vh}
                width={candleWidth}
                height={Math.max(1, vh)}
                fill={isGreen ? 'rgba(16,185,129,0.45)' : 'rgba(244,63,94,0.45)'}
              />
            );
          })}

          {/* RSI(14) Oscillator Panel */}
          {showRSI && (
            <g>
              <line x1={PAD_L} y1={rsiTop - 2} x2={W - PAD_R} y2={rsiTop - 2} stroke="#1e293b" strokeWidth="1" />
              <rect
                x={PAD_L}
                y={toRsiY(70)}
                width={plotW}
                height={toRsiY(30) - toRsiY(70)}
                fill="rgba(148,163,184,0.05)"
              />
              {[70, 50, 30].map((lvl) => (
                <g key={lvl}>
                  <line
                    x1={PAD_L}
                    y1={toRsiY(lvl)}
                    x2={W - PAD_R}
                    y2={toRsiY(lvl)}
                    stroke={lvl === 70 ? '#f43f5e44' : lvl === 30 ? '#10b98144' : '#334155'}
                    strokeDasharray="2 3"
                    strokeWidth="1"
                  />
                  <text x={W - PAD_R + 6} y={toRsiY(lvl) + 3} fill="#64748b" fontSize="9" fontFamily="monospace">
                    {lvl}
                  </text>
                </g>
              ))}
              <path
                d={buildSeriesPath(rsiAll, toRsiY)}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.4"
              />
              <text x={PAD_L + 4} y={rsiTop + 10} fill="#fbbf24" fontSize="9" fontWeight="bold">
                RSI(14)
              </text>
            </g>
          )}

          {/* Full 2D Crosshair + Live Axis Price Tag + Magnet Snap Indicator */}
          {hoverSvgPos && (
            <g pointerEvents="none">
              <line
                x1={hoverSvgPos.x}
                y1={PAD_T}
                x2={hoverSvgPos.x}
                y2={H - 4}
                stroke="#64748b"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <line
                x1={PAD_L}
                y1={hoverSvgPos.y}
                x2={W - PAD_R}
                y2={hoverSvgPos.y}
                stroke="#64748b"
                strokeDasharray="2 2"
              {hoverIdx !== null && visibleCandles[hoverIdx] && (
                <g transform={`translate(${hoverSvgPos.x - 30}, ${H - RSI_H - 22})`}>
                  <rect width="60" height="15" rx="4" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
                  <text
                    x="30"
                    y="11"
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="8.5"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    {range === '1d' || range === '5d'
                      ? new Date(visibleCandles[hoverIdx].time * 1000).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : new Date(visibleCandles[hoverIdx].time * 1000).toLocaleDateString('tr-TR', {
                          day: '2-digit',
                          month: '2-digit',
                        })}
                  </text>
                </g>
              )}

                strokeWidth="1"
              />
              {hoverSvgPos.snapped && activeTool !== 'cursor' && (
                <circle
                  cx={hoverSvgPos.x}
                  cy={hoverSvgPos.y}
                  r="5.5"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="1.6"
                />
              )}
              <g transform={`translate(${W - PAD_R + 3}, ${hoverSvgPos.y - 8})`}>
                <rect width="58" height="16" rx="4" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
                <text
                  x="29"
                  y="11.5"
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="9.5"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {fmtAxisPrice(hoverSvgPos.price)}
                </text>
              </g>
            </g>
          )}
        </svg>
      )}
    </div>
  );
};
