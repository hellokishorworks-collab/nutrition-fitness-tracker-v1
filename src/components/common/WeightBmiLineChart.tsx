import React, { useEffect, useState } from 'react';
import { WeightLog } from '../../types';
import {
  calculateBmi,
  calculateWeightGoalProgress,
  kgToLbs,
  lbsToKg,
} from '../../utils/bmiCalculations';
import { Calendar, Plus, Scale, Check, X } from 'lucide-react';

interface WeightBmiLineChartProps {
  weightLogs: WeightLog[];
  heightCm?: number;
  currentWeightKg?: number;
  goalWeightKg?: number;
  userUnits?: 'metric' | 'imperial';
  period?: '7_days' | '30_days';
  onUpdateWeight?: (weightKg: number, date?: string) => void;
  onUpdateGoalWeight?: (goalWeightKg: number) => void;
  onQuickLogWeight?: (weightKg: number, date?: string) => void;
}

export const WeightBmiLineChart: React.FC<WeightBmiLineChartProps> = ({
  weightLogs,
  heightCm,
  currentWeightKg,
  goalWeightKg,
  userUnits = 'metric',
  period = '30_days',
  onUpdateWeight,
  onUpdateGoalWeight,
  onQuickLogWeight,
}) => {
  const [units, setUnits] = useState<'metric' | 'imperial'>(userUnits);
  const [metricMode, setMetricMode] = useState<'weight' | 'bmi'>('weight');

  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [isQuickLogging, setIsQuickLogging] = useState(false);
  const [quickWeightInput, setQuickWeightInput] = useState('');
  const [goalInput, setGoalInput] = useState('');
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);

  useEffect(() => {
    setUnits(userUnits);
  }, [userUnits]);

  const sortedLogs = [...weightLogs].sort((a, b) => a.date.localeCompare(b.date));
  const displayLogs = period === '7_days' ? sortedLogs.slice(-7) : sortedLogs.slice(-30);

  const points = displayLogs.map((log) => {
    const bmiVal = log.bmi || (heightCm ? calculateBmi(log.weightKg, heightCm) : null);
    const displayWeight = units === 'imperial' ? kgToLbs(log.weightKg) : log.weightKg;
    return {
      id: log.id,
      date: log.date,
      weightKg: log.weightKg,
      displayWeight,
      bmi: bmiVal,
      value: metricMode === 'bmi' && bmiVal !== null ? bmiVal : displayWeight,
    };
  });

  const latestWeightKg =
    points.length > 0 ? points[points.length - 1].weightKg : currentWeightKg;
  const initialWeightKg = points.length > 0 ? points[0].weightKg : latestWeightKg;

  const goalProgress = calculateWeightGoalProgress(
    initialWeightKg,
    latestWeightKg,
    goalWeightKg
  );

  // Chart Dimensions
  const svgWidth = 560;
  const svgHeight = 205;
  const paddingLeft = 52;
  const paddingRight = 24;
  const paddingTop = 28;
  const paddingBottom = 34;
  const plotWidth = svgWidth - paddingLeft - paddingRight;
  const plotHeight = svgHeight - paddingTop - paddingBottom;

  const values = points.map((p) => p.value);
  const minVal = values.length > 0 ? Math.min(...values) : 60;
  const maxVal = values.length > 0 ? Math.max(...values) : 70;
  const valRange = Math.max(0.5, maxVal - minVal);
  const rangeBuffer = valRange * 0.22;
  const yMin = Math.floor((minVal - rangeBuffer) * 10) / 10;
  const yMax = Math.ceil((maxVal + rangeBuffer) * 10) / 10;
  const effectiveRange = Math.max(0.1, yMax - yMin);

  const coords = points.map((p, idx) => {
    const x =
      points.length <= 1
        ? paddingLeft + plotWidth / 2
        : paddingLeft + (idx / (points.length - 1)) * plotWidth;
    const y = paddingTop + plotHeight - ((p.value - yMin) / effectiveRange) * plotHeight;
    return { ...p, x, y };
  });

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
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x},${paddingTop + plotHeight} L ${coords[0].x},${paddingTop + plotHeight} Z`
      : '';

  const yTicks = [0, 0.33, 0.66, 1].map((pct) => {
    const val = yMin + pct * (yMax - yMin);
    const yPos = paddingTop + plotHeight - pct * plotHeight;
    return { val: Math.round(val * 10) / 10, yPos };
  });

  const selectedPoint =
    activePointIndex !== null && coords[activePointIndex]
      ? coords[activePointIndex]
      : coords.length > 0
      ? coords[coords.length - 1]
      : null;

  const formatDateLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr + 'T12:00:00Z');
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return dateStr.slice(5);
    }
  };

  const formatAxisLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr + 'T12:00:00Z');
      return period === '7_days'
        ? d.toLocaleDateString('en-US', { weekday: 'short' })
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return dateStr.slice(5);
    }
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(goalInput);
    if (!val || val <= 0) return;
    const kg = units === 'imperial' ? lbsToKg(val) : val;
    onUpdateGoalWeight?.(kg);
    setIsEditingGoal(false);
  };

  const handleQuickLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(quickWeightInput);
    if (!val || val <= 0) return;
    const kg = units === 'imperial' ? lbsToKg(val) : val;
    (onQuickLogWeight || onUpdateWeight)?.(kg);
    setIsQuickLogging(false);
  };

  const unitLabel = units === 'imperial' ? 'lbs' : 'kg';

  return (
    <div className="space-y-4">
      {/* Compact Weight & Target Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Latest Weight */}
        <div className="kio-card rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-ink-muted block">Latest Weight</span>
            <span className="text-xl font-bold text-ink tabular-nums">
              {latestWeightKg
                ? `${units === 'imperial' ? kgToLbs(latestWeightKg) : latestWeightKg} ${unitLabel}`
                : 'Not logged'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setQuickWeightInput(
                latestWeightKg
                  ? String(units === 'imperial' ? kgToLbs(latestWeightKg) : latestWeightKg)
                  : ''
              );
              setIsQuickLogging(true);
            }}
            className="flex items-center gap-1 px-3 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-xl transition cursor-pointer min-h-[38px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Weight</span>
          </button>
        </div>

        {/* Optional Target Weight */}
        <div className="kio-card rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-ink-muted block">Target Weight</span>
            <span className="text-xl font-bold text-ink tabular-nums">
              {goalWeightKg
                ? `${units === 'imperial' ? kgToLbs(goalWeightKg) : goalWeightKg} ${unitLabel}`
                : 'Not set'}
            </span>
          </div>

          {isEditingGoal ? (
            <form onSubmit={handleSaveGoal} className="flex items-center gap-1.5">
              <input
                type="number"
                step="0.5"
                min="25"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                aria-label={`Target weight in ${unitLabel}`}
                className="w-20 bg-subtle border border-line rounded-xl px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent"
                autoFocus
              />
              <button
                type="submit"
                className="p-2 bg-accent text-white rounded-xl hover:bg-accent-hover cursor-pointer"
                aria-label="Save target weight"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditingGoal(false)}
                className="p-2 text-ink-muted hover:text-ink cursor-pointer"
                aria-label="Cancel target weight edit"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGoalInput(
                  goalWeightKg
                    ? String(units === 'imperial' ? kgToLbs(goalWeightKg) : goalWeightKg)
                    : ''
                );
                setIsEditingGoal(true);
              }}
              className="px-3 py-2 bg-subtle hover:bg-elevated border border-line text-ink text-xs font-semibold rounded-xl transition cursor-pointer min-h-[38px]"
            >
              {goalWeightKg ? 'Edit Target' : 'Set Target'}
            </button>
          )}
        </div>
      </div>

      {/* Quick Log Form */}
      {isQuickLogging && (
        <form
          onSubmit={handleQuickLogSubmit}
          className="kio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2.5 animate-fade-in"
        >
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-accent-text" />
            <span className="text-xs font-semibold text-ink">Record Today&apos;s Weight</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              min="25"
              value={quickWeightInput}
              onChange={(e) => setQuickWeightInput(e.target.value)}
              placeholder={units === 'imperial' ? '150' : '68.0'}
              aria-label={`Weight in ${unitLabel}`}
              className="w-24 bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink tabular-nums focus:outline-none focus:border-accent"
              autoFocus
            />
            <span className="text-xs text-ink-muted">{unitLabel}</span>
            <button
              type="submit"
              className="px-3.5 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setIsQuickLogging(false)}
              className="p-2 text-ink-muted hover:text-ink cursor-pointer"
              aria-label="Close weight log form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Trend Card */}
      <div className="kio-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
              {period === '7_days' ? '7-Day Trend' : '30-Day Trend'}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
              <span className="text-2xl font-bold text-ink tabular-nums">
                {goalWeightKg && points.length >= 2 ? `${goalProgress.percent}%` : `${points.length} log${points.length === 1 ? '' : 's'}`}
              </span>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                  goalProgress.status === 'away'
                    ? 'bg-warn-soft text-warn-text'
                    : 'bg-accent-soft text-accent-text'
                }`}
              >
                {goalWeightKg && points.length >= 2 ? goalProgress.label : 'Honest trend log'}
              </span>
            </div>
          </div>

          {heightCm && (
            <div className="flex items-center gap-1 bg-subtle p-0.5 rounded-xl border border-line text-xs">
              <button
                type="button"
                onClick={() => setMetricMode('weight')}
                aria-pressed={metricMode === 'weight'}
                className={`px-3 py-1 font-semibold rounded-lg transition cursor-pointer ${
                  metricMode === 'weight' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Weight
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('bmi')}
                aria-pressed={metricMode === 'bmi'}
                className={`px-3 py-1 font-semibold rounded-lg transition cursor-pointer ${
                  metricMode === 'bmi' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                BMI
              </button>
            </div>
          )}
        </div>

        {/* Empty or Single-Point Honest State */}
        {points.length === 0 ? (
          <div className="bg-subtle rounded-xl p-6 text-center space-y-2">
            <Scale className="w-7 h-7 text-ink-muted mx-auto stroke-[1.5]" />
            <p className="text-xs font-semibold text-ink">No weight entries logged yet</p>
            <p className="text-[11px] text-ink-muted max-w-xs mx-auto">
              Log your weight once or twice a week to see your real trend line here.
            </p>
          </div>
        ) : (
          <>
            {selectedPoint && (
              <div className="bg-subtle border border-line rounded-xl px-3.5 py-2 flex items-center justify-between text-xs flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-accent-text" />
                  <span className="font-semibold text-ink">{formatDateLabel(selectedPoint.date)}</span>
                </div>
                <div className="flex items-center gap-2.5 tabular-nums">
                  <span className="text-ink font-semibold">
                    {selectedPoint.displayWeight} {unitLabel}
                  </span>
                  {selectedPoint.bmi !== null && (
                    <>
                      <span className="text-ink-muted">·</span>
                      <span className="text-accent-text font-semibold">BMI {selectedPoint.bmi}</span>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="relative w-full pt-1">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                role="img"
                aria-label={`${metricMode === 'weight' ? 'Weight' : 'BMI'} trend across ${points.length} logged entries`}
                className="w-full h-auto select-none overflow-visible"
              >
                <defs>
                  <linearGradient id="kioTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-text)" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="var(--accent-text)" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {yTicks.map((tick, i) => (
                  <g key={i}>
                    <line
                      x1={paddingLeft}
                      y1={tick.yPos}
                      x2={paddingLeft + plotWidth}
                      y2={tick.yPos}
                      stroke="var(--border-color)"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={paddingLeft - 8}
                      y={tick.yPos + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fill="var(--text-secondary)"
                      fontWeight="500"
                      className="tabular-nums"
                    >
                      {tick.val}
                    </text>
                  </g>
                ))}

                {areaPath && <path d={areaPath} fill="url(#kioTrendFill)" />}

                {linePath && points.length >= 2 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="var(--accent-text)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {coords.map((pt, idx) => {
                  const isSelected =
                    activePointIndex === idx ||
                    (activePointIndex === null && idx === coords.length - 1);
                  return (
                    <g
                      key={pt.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${formatDateLabel(pt.date)}: ${pt.displayWeight} ${unitLabel}`}
                      onClick={() => setActivePointIndex(idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActivePointIndex(idx);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="14"
                        fill="transparent"
                        onMouseEnter={() => setActivePointIndex(idx)}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 5.5 : 3.75}
                        fill={isSelected ? 'var(--accent-fill)' : 'var(--bg-card)'}
                        stroke="var(--accent-text)"
                        strokeWidth="2.25"
                      />
                    </g>
                  );
                })}

                {coords.map((pt, idx) => {
                  const show =
                    coords.length <= 6 ||
                    idx === 0 ||
                    idx === coords.length - 1 ||
                    idx % Math.ceil(coords.length / 4) === 0;
                  if (!show) return null;

                  return (
                    <text
                      key={`axis-${idx}`}
                      x={pt.x}
                      y={paddingTop + plotHeight + 20}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-secondary)"
                      fontWeight="500"
                    >
                      {formatAxisLabel(pt.date)}
                    </text>
                  );
                })}
              </svg>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
