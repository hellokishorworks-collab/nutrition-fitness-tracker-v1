import React, { useEffect, useRef, useState } from 'react';
import { WaterLog, WaterUnit } from '../../types';
import { DateNavigator } from '../common/DateNavigator';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { WaterGlassVisual } from '../common/BotanicalArt';
import { VISUAL_ASSETS } from '../../config/assets';
import { Droplets, Plus, Trash2, ArrowLeft, Edit2, Settings, Info, X } from 'lucide-react';
import { convertWaterToMl, convertMlToUnit, WATER_UNIT_CONVERSIONS } from '../../utils/progressiveOverload';
import { getCurrentTimeString, NEPAL_TIMEZONE } from '../../utils/nepalTime';

interface WaterTrackerScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  timezone?: string;
  waterLogs: WaterLog[];
  waterTargetMl: number;
  onAddWater: (log: Omit<WaterLog, 'id' | 'userId'>) => void;
  onUpdateWaterLog: (log: WaterLog) => void;
  onDeleteWaterLog: (id: string) => void;
  onUpdateWaterTarget?: (newTargetMl: number) => void;
  onBack: () => void;
}

export const WaterTrackerScreen: React.FC<WaterTrackerScreenProps> = ({
  selectedDate,
  onSelectDate,
  timezone = NEPAL_TIMEZONE,
  waterLogs,
  waterTargetMl = 3000,
  onAddWater,
  onUpdateWaterLog,
  onDeleteWaterLog,
  onUpdateWaterTarget,
  onBack,
}) => {
  const [inputAmount, setInputAmount] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<WaterUnit>('ml');
  const [inputNotes, setInputNotes] = useState('');
  const [inputTime, setInputTime] = useState(() => getCurrentTimeString(timezone));

  // Edit entry modal state
  const [editingLog, setEditingLog] = useState<WaterLog | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editUnit, setEditUnit] = useState<WaterUnit>('ml');
  const [editTime, setEditTime] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const editDialogRef = useRef<HTMLDialogElement>(null);

  // Target customization state
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [customTargetInput, setCustomTargetInput] = useState(String(waterTargetMl));
  const [targetError, setTargetError] = useState<string | null>(null);
  const targetDialogRef = useRef<HTMLDialogElement>(null);

  // Delete confirmation state
  const [logPendingDelete, setLogPendingDelete] = useState<WaterLog | null>(null);

  useEffect(() => {
    const dialog = targetDialogRef.current;
    if (!dialog) return;
    if (isEditingTarget) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isEditingTarget]);

  useEffect(() => {
    const dialog = editDialogRef.current;
    if (!dialog) return;
    if (editingLog) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [editingLog]);

  const dayLogs = waterLogs
    .filter((w) => w.date === selectedDate)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const totalMl = dayLogs.reduce((acc, w) => acc + (w.amountMl || 0), 0);
  const percent = waterTargetMl > 0 ? Math.min(Math.round((totalMl / waterTargetMl) * 100), 150) : 0;

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(inputAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) return;

    const standardizedMl = convertWaterToMl(numericAmount, selectedUnit);
    onAddWater({
      date: selectedDate,
      amountMl: standardizedMl,
      reportedAmount: numericAmount,
      reportedUnit: selectedUnit,
      time: inputTime || getCurrentTimeString(timezone),
      notes: inputNotes.trim() || undefined,
    });

    setInputAmount('');
    setInputNotes('');
    setInputTime(getCurrentTimeString(timezone));
  };

  const handleQuickAdd = (presetAmount: number, presetUnit: WaterUnit, note?: string) => {
    const standardizedMl = convertWaterToMl(presetAmount, presetUnit);
    onAddWater({
      date: selectedDate,
      amountMl: standardizedMl,
      reportedAmount: presetAmount,
      reportedUnit: presetUnit,
      time: getCurrentTimeString(timezone),
      notes: note,
    });
  };

  const openEditModal = (log: WaterLog) => {
    setEditingLog(log);
    const reportedUnit = log.reportedUnit || 'ml';
    const reportedVal =
      log.reportedAmount !== undefined ? log.reportedAmount : convertMlToUnit(log.amountMl, reportedUnit);
    setEditAmount(String(reportedVal));
    setEditUnit(reportedUnit);
    setEditTime(log.time || '12:00');
    setEditNotes(log.notes || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;
    const numericAmount = parseFloat(editAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) return;

    const standardizedMl = convertWaterToMl(numericAmount, editUnit);
    onUpdateWaterLog({
      ...editingLog,
      amountMl: standardizedMl,
      reportedAmount: numericAmount,
      reportedUnit: editUnit,
      time: editTime || '12:00',
      notes: editNotes.trim() || undefined,
    });

    setEditingLog(null);
  };

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(customTargetInput, 10);
    if (isNaN(val) || val < 500 || val > 8000) {
      setTargetError('Please enter a daily target between 500 ml and 8,000 ml.');
      return;
    }
    setTargetError(null);
    if (onUpdateWaterTarget) {
      onUpdateWaterTarget(val);
    }
    setIsEditingTarget(false);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-safe-nav space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition cursor-pointer py-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Today</span>
        </button>
        <h1 className="font-serif-display text-lg font-bold text-ink">Hydration Tracker</h1>
        <button
          type="button"
          onClick={() => {
            setCustomTargetInput(String(waterTargetMl));
            setTargetError(null);
            setIsEditingTarget(true);
          }}
          className="flex items-center gap-1 text-xs text-accent-text hover:underline transition font-semibold cursor-pointer py-1.5"
          title="Adjust personal water target"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Target</span>
        </button>
      </div>

      <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} timezone={timezone} />

      {/* Main Water Progress Card with Chilled Glass Visual */}
      <div className="kio-card p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-2">
              <span
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--hydration-soft)', color: 'var(--hydration-blue)' }}
              >
                <Droplets className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Daily Fluid Intake
              </span>
            </div>

            {dayLogs.length === 0 ? (
              <div>
                <div className="text-2xl md:text-3xl font-extrabold text-ink-muted tabular-nums">
                  0 <span className="text-sm font-normal text-ink-muted">/ {waterTargetMl} ml</span>
                </div>
                <p className="text-xs text-ink-muted mt-1">
                  No fluid entries recorded for this date yet.
                </p>
              </div>
            ) : (
              <div>
                <div className="text-3xl md:text-4xl font-extrabold text-ink tabular-nums leading-none">
                  {totalMl}{' '}
                  <span className="text-sm font-normal text-ink-muted">/ {waterTargetMl} ml</span>
                </div>
                <p className="text-xs text-ink-muted mt-1.5 font-medium">
                  {totalMl >= waterTargetMl
                    ? 'Daily hydration target reached'
                    : `${waterTargetMl - totalMl} ml remaining to target (${Math.min(percent, 100)}%)`}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center shrink-0">
            <div className="relative flex items-center justify-center">
              <img
                src={VISUAL_ASSETS.hydration.waterGlass}
                alt="Chilled glass of water"
                loading="lazy"
                width={54}
                height={76}
                className="w-12 h-17 object-contain drop-shadow-xs hidden sm:block"
              />
              <div className="sm:hidden">
                <WaterGlassVisual percent={Math.min(percent, 100)} size="lg" />
              </div>
            </div>
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums mt-1"
              style={{ backgroundColor: 'var(--hydration-soft)', color: 'var(--hydration-blue)' }}
            >
              {Math.min(percent, 100)}%
            </span>
          </div>
        </div>

        <div
          className="w-full rounded-full h-2.5 mt-4 overflow-hidden"
          style={{ backgroundColor: 'var(--track-bg)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(percent, 100)}%`,
              backgroundColor: 'var(--hydration-blue)',
            }}
          />
        </div>
      </div>

      {/* Quick Add Presets */}
      <div className="kio-card rounded-2xl p-4 space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted block mb-3">
            Quick Hydration Presets
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { amount: 1, unit: 'glasses' as WaterUnit, title: '1 Glass', sub: '~250 ml', note: 'Household glass of water' },
              { amount: 1, unit: 'cups' as WaterUnit, title: '1 Cup', sub: '240 ml', note: 'Standard cup' },
              { amount: 500, unit: 'ml' as WaterUnit, title: '500 ml', sub: 'Small bottle', note: 'Small water bottle' },
              { amount: 1, unit: 'l' as WaterUnit, title: '1 Liter', sub: '1000 ml', note: 'Full sports bottle / jug' },
            ].map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => handleQuickAdd(preset.amount, preset.unit, preset.note)}
                className="flex flex-col items-center justify-center p-3 rounded-xl bg-subtle border border-line hover:border-accent active:scale-95 transition cursor-pointer"
              >
                <Plus className="w-4 h-4 text-accent-text mb-1" />
                <span className="text-xs font-semibold text-ink tabular-nums">{preset.title}</span>
                <span className="text-[10px] text-ink-muted">{preset.sub}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Input with Units Selector */}
        <form onSubmit={handleCustomSubmit} className="space-y-3 pt-3 border-t border-line">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
              Custom Amount &amp; Unit
            </span>
            <span className="text-[11px] text-ink-muted tabular-nums">
              Logged at {inputTime}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-4">
              <input
                type="number"
                step="any"
                min="0.1"
                max="5000"
                value={inputAmount}
                onChange={(e) => setInputAmount(e.target.value)}
                placeholder="Quantity (e.g. 350)"
                aria-label="Water quantity"
                className="w-full bg-subtle border border-line rounded-xl px-3.5 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card tabular-nums"
                required
              />
            </div>

            <div className="sm:col-span-4">
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value as WaterUnit)}
                aria-label="Water unit"
                className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card"
              >
                {Object.entries(WATER_UNIT_CONVERSIONS).map(([unitKey, info]) => (
                  <option key={unitKey} value={unitKey}>
                    {info.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4 flex gap-2">
              <input
                type="time"
                value={inputTime}
                onChange={(e) => setInputTime(e.target.value)}
                aria-label="Time logged"
                className="bg-subtle border border-line rounded-xl px-2.5 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card"
              />
              <button
                type="submit"
                disabled={!inputAmount}
                className="flex-1 px-4 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition cursor-pointer shadow-xs"
              >
                Log
              </button>
            </div>
          </div>

          <input
            type="text"
            value={inputNotes}
            onChange={(e) => setInputNotes(e.target.value)}
            placeholder="Optional notes (e.g. coconut water, electrolyte mix, post-walk)"
            className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card"
          />
        </form>
      </div>

      {/* Water Logs for the Date */}
      <div className="kio-card rounded-2xl p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
          Hydration Log ({dayLogs.length})
        </h2>

        {dayLogs.length === 0 ? (
          <div className="py-6 text-center">
            <Droplets className="w-7 h-7 text-ink-muted mx-auto mb-2 opacity-50" />
            <p className="text-xs text-ink font-medium">Not logged yet for this date.</p>
            <p className="text-[11px] text-ink-muted mt-1">
              Use the presets or custom form above to record fluid intake.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {dayLogs.map((log) => (
              <div
                key={log.id}
                className="bg-subtle border border-line rounded-xl p-3 flex items-center justify-between gap-2 group hover:border-accent/40 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-accent-soft flex items-center justify-center text-accent-text shrink-0">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-ink tabular-nums">
                        {log.amountMl} ml
                      </span>
                      {log.reportedUnit && log.reportedUnit !== 'ml' && log.reportedAmount && (
                        <span className="text-[10px] text-ink-muted bg-card px-1.5 py-0.5 rounded border border-line">
                          {log.reportedAmount} {log.reportedUnit}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-ink-muted block truncate">
                      {log.time}
                      {log.notes ? ` · ${log.notes}` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(log)}
                    className="p-2 text-ink-muted hover:text-accent-text rounded-lg hover:bg-card transition cursor-pointer"
                    aria-label={`Edit ${log.amountMl} ml water entry`}
                    title="Edit entry"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogPendingDelete(log)}
                    className="p-2 text-ink-muted hover:text-danger-text rounded-lg hover:bg-card transition cursor-pointer"
                    aria-label={`Delete ${log.amountMl} ml water entry`}
                    title="Delete entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Native Target Customization Dialog */}
      <dialog
        ref={targetDialogRef}
        aria-labelledby="water-target-title"
        onClose={() => setIsEditingTarget(false)}
        onClick={(e) => {
          const dialog = targetDialogRef.current;
          if (!dialog || e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const inside =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;
          if (!inside) setIsEditingTarget(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-card border border-line p-5 shadow-2xl text-left text-ink"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 id="water-target-title" className="text-sm font-semibold text-ink flex items-center gap-2">
              <Settings className="w-4 h-4 text-accent-text" />
              <span>Daily Hydration Target</span>
            </h3>
            <button
              type="button"
              onClick={() => setIsEditingTarget(false)}
              aria-label="Close target dialog"
              className="text-ink-muted hover:text-ink p-1.5 rounded-lg hover:bg-subtle cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-accent-soft border border-accent/25 rounded-xl p-3 text-[11px] text-ink leading-relaxed flex items-start gap-2">
            <Info className="w-4 h-4 text-accent-text shrink-0 mt-0.5" />
            <p>
              Fluid needs vary with body size, climate, humidity, and activity. While 2.5L–3.5L is a common reference range, choose a target that fits your routine and comfort.
            </p>
          </div>

          <form onSubmit={handleSaveTarget} className="space-y-4">
            <div>
              <label htmlFor="water-target-input" className="block text-xs font-semibold text-ink mb-1.5">
                Daily Water Target (ml)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="water-target-input"
                  type="number"
                  min="500"
                  max="8000"
                  step="50"
                  value={customTargetInput}
                  onChange={(e) => {
                    setCustomTargetInput(e.target.value);
                    setTargetError(null);
                  }}
                  className="flex-1 bg-subtle border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent focus:bg-card tabular-nums"
                />
                <span className="text-xs font-semibold text-ink-muted">ml</span>
              </div>
              {targetError && (
                <p className="text-[11px] text-danger-text mt-1.5 font-medium">{targetError}</p>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                {[2000, 2500, 3000, 3500].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => {
                      setCustomTargetInput(String(quick));
                      setTargetError(null);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-subtle hover:bg-elevated border border-line text-ink transition cursor-pointer"
                  >
                    {quick / 1000}L
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingTarget(false)}
                className="flex-1 py-2.5 rounded-xl bg-subtle hover:bg-elevated border border-line text-ink-muted hover:text-ink text-xs font-semibold transition cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition shadow-xs cursor-pointer min-h-[44px]"
              >
                Save Target
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Native Edit Entry Dialog */}
      <dialog
        ref={editDialogRef}
        aria-labelledby="water-edit-title"
        onClose={() => setEditingLog(null)}
        onClick={(e) => {
          const dialog = editDialogRef.current;
          if (!dialog || e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const inside =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;
          if (!inside) setEditingLog(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-card border border-line p-5 shadow-2xl text-left text-ink"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 id="water-edit-title" className="text-sm font-semibold text-ink flex items-center gap-2">
              <Edit2 className="w-4 h-4 text-accent-text" />
              <span>Edit Water Entry</span>
            </h3>
            <button
              type="button"
              onClick={() => setEditingLog(null)}
              aria-label="Close edit dialog"
              className="text-ink-muted hover:text-ink p-1.5 rounded-lg hover:bg-subtle cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Quantity &amp; Unit</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  max="5000"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card tabular-nums"
                  required
                />
                <select
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value as WaterUnit)}
                  className="bg-subtle border border-line rounded-xl px-2.5 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card"
                >
                  {Object.entries(WATER_UNIT_CONVERSIONS).map(([unitKey, info]) => (
                    <option key={unitKey} value={unitKey}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Logged Time</label>
              <input
                type="time"
                value={editTime}
                onChange={(e) => setEditTime(e.target.value)}
                className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Notes</label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Optional notes"
                className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLog(null)}
                className="flex-1 py-2.5 rounded-xl bg-subtle hover:bg-elevated border border-line text-ink-muted hover:text-ink text-xs font-semibold transition cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition shadow-xs cursor-pointer min-h-[44px]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Native Accessible Delete Confirmation */}
      <ConfirmDialog
        isOpen={logPendingDelete !== null}
        title="Delete water entry?"
        description={
          logPendingDelete
            ? `Remove ${logPendingDelete.amountMl} ml logged at ${logPendingDelete.time}?`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive
        onConfirm={() => {
          if (logPendingDelete) {
            onDeleteWaterLog(logPendingDelete.id);
          }
          setLogPendingDelete(null);
        }}
        onCancel={() => setLogPendingDelete(null)}
      />
    </div>
  );
};
