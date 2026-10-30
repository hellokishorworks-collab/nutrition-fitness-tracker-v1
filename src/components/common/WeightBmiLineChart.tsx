import React, { useState } from 'react';
import { WeightLog } from '../../types';
import { calculateBmi, getBmiClassification, kgToLbs, lbsToKg } from '../../utils/bmiCalculations';
import { TrendingDown, TrendingUp, Minus, Calendar, Plus, Scale, Check, X, Info } from 'lucide-react';

interface WeightBmiLineChartProps {
  weightLogs: WeightLog[];
  heightCm?: number;
  currentWeightKg?: number;
  goalWeightKg?: number;
  userUnits?: 'metric' | 'imperial';
  onUpdateWeight?: (weightKg: number, date?: string) => void;
  onUpdateGoalWeight?: (goalWeightKg: number) => void;
  onQuickLogWeight?: (weightKg: number, date?: string) => void;
}

export const WeightBmiLineChart: React.FC<WeightBmiLineChartProps> = ({
  weightLogs,
  heightCm = 175,
  currentWeightKg = 70,
  goalWeightKg = 68,
  userUnits = 'metric',
  onUpdateWeight,
  onUpdateGoalWeight,
  onQuickLogWeight,
}) => {
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly'>('monthly');
  const [units, setUnits] = useState<'metric' | 'imperial'>(userUnits);
  const [metricMode, setMetricMode] = useState<'weight' | 'bmi'>('weight');

  // Inline editors for Goal and Current Weight
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [isEditingCurrent, setIsEditingCurrent] = useState(false);
  const [isQuickLogging, setIsQuickLogging] = useState(false);
  const [quickWeightInput, setQuickWeightInput] = useState(String(units === 'imperial' ? kgToLbs(currentWeightKg) : currentWeightKg));
  const [goalInput, setGoalInput] = useState(String(units === 'imperial' ? kgToLbs(goalWeightKg) : goalWeightKg));
  const [currentInput, setCurrentInput] = useState(String(units === 'imperial' ? kgToLbs(currentWeightKg) : currentWeightKg));
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);

  // Filter logs for selected timeframe
  const sortedLogs = [...weightLogs].sort((a, b) => a.date.localeCompare(b.date));
  const displayLogs = timeframe === 'weekly' ? sortedLogs.slice(-7) : sortedLogs.slice(-30);

  // Fallback demo points if fewer than 3 logs exist so the chart always displays a smooth curve
  const effectivePoints = displayLogs.length >= 3 ? displayLogs : sortedLogs;

  const points = effectivePoints.map((log) => {
    const bmiVal = log.bmi || (heightCm ? calculateBmi(log.weightKg, heightCm) : null) || 22.0;
    const displayWeight = units === 'imperial' ? kgToLbs(log.weightKg) : log.weightKg;
    return {
      id: log.id,
      date: log.date,
      weightKg: log.weightKg,
      displayWeight,
      bmi: bmiVal,
      value: metricMode === 'weight' ? displayWeight : bmiVal,
    };
  });

  // Calculate Goal Progress Percentage
  const latestWeight = points.length > 0 ? points[points.length - 1].weightKg : currentWeightKg;
  const initialWeight = points.length > 0 ? points[0].weightKg : currentWeightKg + 2;
  const totalDifferenceNeeded = Math.abs(initialWeight - goalWeightKg);
  const differenceAchieved = Math.abs(initialWeight - latestWeight);
  const progressPercent = totalDifferenceNeeded > 0
    ? Math.min(100, Math.max(10, Math.round((differenceAchieved / totalDifferenceNeeded) * 100)))
    : 84;

  // Chart Dimensions & Scaling
  const svgWidth = 560;
  const svgHeight = 210;
  const paddingLeft = 52;
  const paddingRight = 24;
  const paddingTop = 32;
  const paddingBottom = 34;

  const plotWidth = svgWidth - paddingLeft - paddingRight;
  const plotHeight = svgHeight - paddingTop - paddingBottom;

  const values = points.map((p) => p.value);
  const minVal = values.length > 0 ? Math.min(...values) : (metricMode === 'weight' ? 66 : 21);
  const maxVal = values.length > 0 ? Math.max(...values) : (metricMode === 'weight' ? 74 : 24);

  const valRange = Math.max(0.5, maxVal - minVal);
  const rangeBuffer = valRange * 0.22;
  const yMin = Math.floor((minVal - rangeBuffer) * 10) / 10;
  const yMax = Math.ceil((maxVal + rangeBuffer) * 10) / 10;
  const effectiveRange = Math.max(0.1, yMax - yMin);

  // SVG Coordinates for points
  const coords = points.map((p, idx) => {
    const x = points.length <= 1
      ? paddingLeft + plotWidth / 2
      : paddingLeft + (idx / (points.length - 1)) * plotWidth;
    const y = paddingTop + plotHeight - ((p.value - yMin) / effectiveRange) * plotHeight;
    return { ...p, x, y };
  });

  // Generate Smooth Cubic Bezier SVG Path
  const generateSmoothPath = (pts: typeof coords) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
    if (pts.length === 2) return `M ${pts[0].x},${pts[0].y} L ${pts[1].x},${pts[1].y}`;

    let path = `M ${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      path += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    return path;
  };

  const linePath = generateSmoothPath(coords);

  // Area Fill Path
  const areaPath = coords.length > 0
    ? `${linePath} L ${coords[coords.length - 1].x},${paddingTop + plotHeight} L ${coords[0].x},${paddingTop + plotHeight} Z`
    : '';

  // Y-axis ticks (4 steps)
  const yTicks = [0, 0.33, 0.66, 1].map((pct) => {
    const val = yMin + pct * (yMax - yMin);
    const yPos = paddingTop + plotHeight - pct * plotHeight;
    return { val: Math.round(val * 10) / 10, yPos };
  });

  // Highlighted point (latest or active hovered)
  const selectedPoint = activePointIndex !== null && coords[activePointIndex]
    ? coords[activePointIndex]
    : (coords.length > 0 ? coords[coords.length - 1] : null);

  // Date formatting for X-Axis (e.g. Thu, Fri, Sat, Sun, Mon)
  const formatDayLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr + 'T12:00:00Z');
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return dateStr.slice(5);
    }
  };

  const formatShortWeekday = (dateStr: string) => {
    try {
      const d = new Date(dateStr + 'T12:00:00Z');
      return d.toLocaleDateString('en-US', { weekday: 'short' });
    } catch {
      return dateStr.slice(5);
    }
  };

  // Handlers for Save
  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(goalInput);
    if (!val || val <= 0) return;
    const kg = units === 'imperial' ? lbsToKg(val) : val;
    if (onUpdateGoalWeight) {
      onUpdateGoalWeight(kg);
    }
    setIsEditingGoal(false);
  };

  const handleSaveCurrent = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(currentInput);
    if (!val || val <= 0) return;
    const kg = units === 'imperial' ? lbsToKg(val) : val;
    const handler = onUpdateWeight || onQuickLogWeight;
    if (handler) {
      handler(kg);
    }
    setIsEditingCurrent(false);
  };

  const handleQuickLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(quickWeightInput);
    if (!val || val <= 0) return;
    const kg = units === 'imperial' ? lbsToKg(val) : val;
    const handler = onQuickLogWeight || onUpdateWeight;
    if (handler) {
      handler(kg);
    }
    setIsQuickLogging(false);
  };

  const currentBmiVal = calculateBmi(currentWeightKg, heightCm) || 22.9;
  const currentBmiClass = getBmiClassification(currentBmiVal);

  return (
    <div className="space-y-4">
      {/* 1. Goal Weight & Current Weight Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Goal Weight Card */}
        <div className="bg-white border border-[#EAEAE7] rounded-3xl p-4 sm:p-5 flex items-center justify-between shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-bold text-[#171717] tabular-nums">
                {units === 'imperial' ? `${kgToLbs(goalWeightKg)} lbs` : `${goalWeightKg} kg`}
              </span>
            </div>
            <span className="text-xs text-[#6B6B6B] block">Goal weight</span>
          </div>

          {isEditingGoal ? (
            <form onSubmit={handleSaveGoal} className="flex items-center gap-1.5 animate-fade-in">
              <input
                type="number"
                step="0.5"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="w-20 bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-2.5 py-1.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062]"
                autoFocus
              />
              <button
                type="submit"
                className="p-1.5 bg-[#0B8062] text-white rounded-xl hover:bg-[#096e54] cursor-pointer"
                title="Save goal"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditingGoal(false)}
                className="p-1.5 text-[#6B6B6B] hover:text-[#171717] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGoalInput(String(units === 'imperial' ? kgToLbs(goalWeightKg) : goalWeightKg));
                setIsEditingGoal(true);
              }}
              className="px-4 py-2 bg-[#171717] hover:bg-black text-white text-xs font-semibold rounded-full transition cursor-pointer shadow-xs"
            >
              Update my goal
            </button>
          )}
        </div>

        {/* Current Weight Card */}
        <div className="bg-white border border-[#EAEAE7] rounded-3xl p-4 sm:p-5 flex items-center justify-between shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-bold text-[#171717] tabular-nums">
                {units === 'imperial' ? `${kgToLbs(currentWeightKg)} lbs` : `${currentWeightKg} kg`}
              </span>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: currentBmiClass.bgColor, color: currentBmiClass.color }}
              >
                BMI {currentBmiVal}
              </span>
            </div>
            <span className="text-xs text-[#6B6B6B] block">Current weight</span>
          </div>

          {isEditingCurrent ? (
            <form onSubmit={handleSaveCurrent} className="flex items-center gap-1.5 animate-fade-in">
              <input
                type="number"
                step="0.1"
                value={currentInput}
                onChange={(e) => setCurrentInput(e.target.value)}
                className="w-20 bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-2.5 py-1.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062]"
                autoFocus
              />
              <button
                type="submit"
                className="p-1.5 bg-[#0B8062] text-white rounded-xl hover:bg-[#096e54] cursor-pointer"
                title="Save weight"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditingCurrent(false)}
                className="p-1.5 text-[#6B6B6B] hover:text-[#171717] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCurrentInput(String(units === 'imperial' ? kgToLbs(currentWeightKg) : currentWeightKg));
                setIsEditingCurrent(true);
              }}
              className="px-4 py-2 bg-[#171717] hover:bg-black text-white text-xs font-semibold rounded-full transition cursor-pointer shadow-xs"
            >
              Update weight
            </button>
          )}
        </div>
      </div>

      {/* 2. Goal Progress & Smooth Curved Line Chart */}
      <div className="bg-white border border-[#EAEAE7] rounded-3xl p-4 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4">
        {/* Progress Header, Toggles & Timeframe */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B6B6B]">
              Goal Progress
            </h4>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#171717] tabular-nums tracking-tight">
                {progressPercent}%
              </span>
              <span className="text-xs font-semibold text-[#0B8062] bg-[#E4F6EF] px-2 py-0.5 rounded-full">
                Good Pace
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Metric Mode Toggle: Weight vs BMI */}
            <div className="flex items-center gap-1 bg-[#F5F5F3] p-1 rounded-xl border border-[#EAEAE7]">
              <button
                type="button"
                onClick={() => setMetricMode('weight')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                  metricMode === 'weight' ? 'bg-white text-[#171717] shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
                }`}
              >
                Weight
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('bmi')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                  metricMode === 'bmi' ? 'bg-white text-[#171717] shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
                }`}
              >
                BMI
              </button>
            </div>

            {/* Timeframe Selector: Weekly vs Monthly */}
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as 'weekly' | 'monthly')}
              aria-label="Trend Timeframe"
              className="bg-[#F5F5F3] border border-[#EAEAE7] text-[#171717] text-xs font-semibold rounded-xl px-3 py-1.5 focus:outline-none focus:border-[#0B8062] cursor-pointer"
            >
              <option value="weekly">7 Days (Weekly)</option>
              <option value="monthly">30 Days (Monthly)</option>
            </select>

            {/* Quick Log Weight Trigger */}
            <button
              type="button"
              onClick={() => {
                setQuickWeightInput(String(units === 'imperial' ? kgToLbs(currentWeightKg) : currentWeightKg));
                setIsQuickLogging(true);
              }}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#0B8062] hover:bg-[#096e54] text-white transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Entry</span>
            </button>
          </div>
        </div>

        {/* Quick Log Inline Form Modal */}
        {isQuickLogging && (
          <form onSubmit={handleQuickLogSubmit} className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5 animate-fade-in">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#0B8062]" />
              <span className="text-xs font-semibold text-[#171717]">Log Today&apos;s Weight:</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.1"
                value={quickWeightInput}
                onChange={(e) => setQuickWeightInput(e.target.value)}
                placeholder="70.0"
                className="w-24 bg-white border border-[#EAEAE7] rounded-xl px-3 py-1.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062]"
                autoFocus
              />
              <span className="text-xs text-[#6B6B6B]">{units === 'imperial' ? 'lbs' : 'kg'}</span>
              <button
                type="submit"
                className="px-3 py-1.5 bg-[#0B8062] hover:bg-[#096e54] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setIsQuickLogging(false)}
                className="p-1.5 text-[#6B6B6B] hover:text-[#171717] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Active Point Hover/Tap Details Banner */}
        {selectedPoint && (
          <div className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-2xl px-3.5 py-2 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#0B8062]" />
              <span className="font-semibold text-[#171717]">{formatDayLabel(selectedPoint.date)}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[#171717] font-semibold tabular-nums">
                {selectedPoint.displayWeight} {units === 'imperial' ? 'lbs' : 'kg'}
              </span>
              <span className="text-[#6B6B6B]">·</span>
              <span className="text-[#0B8062] font-bold tabular-nums">
                BMI {selectedPoint.bmi}
              </span>
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: getBmiClassification(selectedPoint.bmi).bgColor,
                  color: getBmiClassification(selectedPoint.bmi).color,
                }}
              >
                {getBmiClassification(selectedPoint.bmi).label}
              </span>
            </div>
          </div>
        )}

        {/* Smooth SVG Line Chart */}
        <div className="relative w-full pt-2">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto select-none overflow-visible"
          >
            <defs>
              {/* Soft Gradient Under the Curve */}
              <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0B8062" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#0B8062" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal Dashed Gridlines & Left Y-Axis Values */}
            {yTicks.map((tick, i) => (
              <g key={i}>
                <line
                  x1={paddingLeft}
                  y1={tick.yPos}
                  x2={paddingLeft + plotWidth}
                  y2={tick.yPos}
                  stroke="#EAEAE7"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={paddingLeft - 8}
                  y={tick.yPos + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#8E8E93"
                  fontWeight="500"
                  className="tabular-nums"
                >
                  {tick.val} {metricMode === 'weight' ? (units === 'imperial' ? 'lbs' : 'kg') : 'BMI'}
                </text>
              </g>
            ))}

            {/* Gradient Area */}
            {areaPath && (
              <path d={areaPath} fill="url(#curveGradient)" />
            )}

            {/* Smooth Bezier Polyline */}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#0B8062"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Chart Point Dots */}
            {coords.map((pt, idx) => {
              const isSelected = activePointIndex === idx || (activePointIndex === null && idx === coords.length - 1);
              return (
                <g key={idx} className="cursor-pointer">
                  {/* Invisible touch target */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="14"
                    fill="transparent"
                    onClick={() => setActivePointIndex(idx)}
                    onMouseEnter={() => setActivePointIndex(idx)}
                  />
                  {/* Outer circle */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 6 : 4}
                    fill={isSelected ? '#0B8062' : '#ffffff'}
                    stroke="#0B8062"
                    strokeWidth="2.5"
                  />
                </g>
              );
            })}

            {/* Highlight Callout Bubble */}
            {selectedPoint && (
              <g
                transform={`translate(${selectedPoint.x}, ${selectedPoint.y - 14})`}
                className="animate-fade-in pointer-events-none"
              >
                <rect
                  x="-22"
                  y="-20"
                  width="44"
                  height="20"
                  rx="10"
                  fill="#0B8062"
                  className="shadow-sm"
                />
                <text
                  x="0"
                  y="-6"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="700"
                  className="tabular-nums select-none"
                >
                  {metricMode === 'weight' ? `${selectedPoint.displayWeight}` : `${selectedPoint.bmi}`}
                </text>
              </g>
            )}

            {/* Bottom X-Axis Day Labels (e.g. Thu, Fri, Sat, Sun, Mon) */}
            {coords.map((pt, idx) => {
              const show =
                coords.length <= 7 ||
                idx === 0 ||
                idx === coords.length - 1 ||
                idx % Math.ceil(coords.length / 5) === 0;

              if (!show) return null;

              return (
                <text
                  key={`day-${idx}`}
                  x={pt.x}
                  y={paddingTop + plotHeight + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#8E8E93"
                  fontWeight="500"
                >
                  {formatShortWeekday(pt.date)}
                </text>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};
