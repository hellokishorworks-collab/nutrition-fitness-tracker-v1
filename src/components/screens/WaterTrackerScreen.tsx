import React, { useState } from 'react';
import { WaterLog, WaterUnit } from '../../types';
import { DateNavigator } from '../common/DateNavigator';
import { Droplets, Plus, Trash2, ArrowLeft, Check, Edit2, Settings, Info, X } from 'lucide-react';
import { convertWaterToMl, convertMlToUnit, WATER_UNIT_CONVERSIONS } from '../../utils/progressiveOverload';

interface WaterTrackerScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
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
  waterLogs,
  waterTargetMl = 3000,
  onAddWater,
  onUpdateWaterLog,
  onDeleteWaterLog,
  onUpdateWaterTarget,
  onBack,
}) => {
  // Input form state
  const [inputAmount, setInputAmount] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<WaterUnit>('ml');
  const [inputNotes, setInputNotes] = useState('');
  const [inputTime, setInputTime] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  // Edit entry modal state
  const [editingLog, setEditingLog] = useState<WaterLog | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editUnit, setEditUnit] = useState<WaterUnit>('ml');
  const [editTime, setEditTime] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Target customization state
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [customTargetInput, setCustomTargetInput] = useState(String(waterTargetMl));

  const dayLogs = waterLogs.filter((w) => w.date === selectedDate);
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
      time: inputTime || '12:00',
      notes: inputNotes.trim() || undefined,
    });

    setInputAmount('');
    setInputNotes('');
  };

  const handleQuickAdd = (presetAmount: number, presetUnit: WaterUnit, note?: string) => {
    const standardizedMl = convertWaterToMl(presetAmount, presetUnit);
    const d = new Date();
    const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

    onAddWater({
      date: selectedDate,
      amountMl: standardizedMl,
      reportedAmount: presetAmount,
      reportedUnit: presetUnit,
      time: timeStr,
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
    if (!isNaN(val) && val >= 500 && val <= 8000 && onUpdateWaterTarget) {
      onUpdateWaterTarget(val);
      setIsEditingTarget(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-[#777777] hover:text-[#171717] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Dashboard</span>
        </button>
        <span className="text-base font-semibold text-[#171717]">Hydration Tracker</span>
        <button
          onClick={() => {
            setCustomTargetInput(String(waterTargetMl));
            setIsEditingTarget(true);
          }}
          className="flex items-center gap-1 text-xs text-[#19B58A] hover:text-[#159a75] transition font-medium cursor-pointer"
          title="Adjust personal water target"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Target</span>
        </button>
      </div>

      <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} />

      {/* Target Customization Modal */}
      {isEditingTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-3">
              <h3 className="text-sm font-semibold text-[#171717] flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#19B58A]" />
                <span>Configure Daily Hydration Target</span>
              </h3>
              <button
                onClick={() => setIsEditingTarget(false)}
                className="text-[#777777] hover:text-[#171717] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scientific Educational Context */}
            <div className="bg-[#E4F6EF] border border-[#19B58A]/30 rounded-xl p-3 text-[11px] text-[#171717] leading-relaxed flex items-start gap-2">
              <Info className="w-4 h-4 text-[#19B58A] shrink-0 mt-0.5" />
              <p>
                Fluid needs vary according to body size, ambient climate, humidity, physical movement, and dietary salt. While 2.5L–3.5L is a common reference range, there is no universal number medically mandated for every individual. Set what aligns with your routine and comfort.
              </p>
            </div>

            <form onSubmit={handleSaveTarget} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                  Daily Water Target (ml)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="500"
                    max="8000"
                    step="50"
                    value={customTargetInput}
                    onChange={(e) => setCustomTargetInput(e.target.value)}
                    className="flex-1 bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3.5 py-2.5 text-sm text-[#171717] focus:outline-none focus:border-[#19B58A] tabular-nums"
                  />
                  <span className="text-xs font-semibold text-[#777777]">ml</span>
                </div>
                <div className="flex gap-2 mt-2">
                  {[2000, 2500, 3000, 3500].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => setCustomTargetInput(String(quick))}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#171717] transition cursor-pointer"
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
                  className="flex-1 py-2.5 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#777777] text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#19B58A] hover:bg-[#159a75] text-white text-xs font-semibold transition shadow-sm cursor-pointer"
                >
                  Save Target
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Main Water Progress Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#E4F6EF] flex items-center justify-center text-[#19B58A] mx-auto mb-3">
          <Droplets className="w-7 h-7" />
        </div>

        {dayLogs.length === 0 ? (
          <div>
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#F5F5F3] text-[#777777] mb-2 inline-block">
              Not Logged Today
            </span>
            <div className="text-2xl md:text-3xl font-bold text-[#777777] mt-1 tabular-nums">
              0 <span className="text-sm font-normal text-[#999999]">/ {waterTargetMl} ml</span>
            </div>
            <p className="text-xs text-[#999999] mt-1">
              No fluid entries recorded for this date.
            </p>
          </div>
        ) : (
          <div>
            <span className="text-3xl md:text-4xl font-bold text-[#171717] tabular-nums">
              {totalMl} <span className="text-sm font-normal text-[#777777]">/ {waterTargetMl} ml</span>
            </span>
            <p className="text-xs text-[#777777] mt-1 font-medium">
              {totalMl >= waterTargetMl
                ? 'Daily hydration target reached!'
                : `${waterTargetMl - totalMl} ml remaining to hit target`}
            </p>

            {/* Progress Bar */}
            <div className="w-full bg-[#EAEAE7] rounded-full h-2.5 mt-4 overflow-hidden">
              <div
                className="bg-[#19B58A] h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Quick Add Presets */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#777777] block mb-3">
          Quick Hydration Presets
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          <button
            onClick={() => handleQuickAdd(1, 'glasses', 'Household glass of water')}
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#F5F5F3] border border-[#EAEAE7] hover:border-[#19B58A] active:scale-95 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#19B58A] mb-1" />
            <span className="text-xs font-semibold text-[#171717] tabular-nums">1 Glass</span>
            <span className="text-[10px] text-[#777777]">~250 ml</span>
          </button>

          <button
            onClick={() => handleQuickAdd(1, 'cups', 'Standard cup')}
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#F5F5F3] border border-[#EAEAE7] hover:border-[#19B58A] active:scale-95 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#19B58A] mb-1" />
            <span className="text-xs font-semibold text-[#171717] tabular-nums">1 Cup</span>
            <span className="text-[10px] text-[#777777]">240 ml</span>
          </button>

          <button
            onClick={() => handleQuickAdd(500, 'ml', 'Small water bottle')}
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#F5F5F3] border border-[#EAEAE7] hover:border-[#19B58A] active:scale-95 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#19B58A] mb-1" />
            <span className="text-xs font-semibold text-[#171717] tabular-nums">500 ml</span>
            <span className="text-[10px] text-[#777777]">Small bottle</span>
          </button>

          <button
            onClick={() => handleQuickAdd(1, 'l', 'Full sports bottle / jug')}
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#F5F5F3] border border-[#EAEAE7] hover:border-[#19B58A] active:scale-95 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#19B58A] mb-1" />
            <span className="text-xs font-semibold text-[#171717] tabular-nums">1 Liter</span>
            <span className="text-[10px] text-[#777777]">1000 ml</span>
          </button>
        </div>

        {/* Custom Input with Units Selector */}
        <form onSubmit={handleCustomSubmit} className="space-y-3 pt-3 border-t border-[#EAEAE7]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#777777] uppercase tracking-wider">
              Custom Amount &amp; Unit
            </span>
            <span className="text-[11px] text-[#999999]">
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
                className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3.5 py-2 text-xs text-[#171717] placeholder-[#999999] focus:outline-none focus:border-[#19B58A] tabular-nums"
                required
              />
            </div>

            <div className="sm:col-span-4">
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value as WaterUnit)}
                className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#19B58A]"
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
                className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-2.5 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#19B58A]"
              />
              <button
                type="submit"
                disabled={!inputAmount}
                className="flex-1 px-4 py-2 bg-[#19B58A] hover:bg-[#159a75] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition cursor-pointer shadow-sm"
              >
                Log Water
              </button>
            </div>
          </div>

          <input
            type="text"
            value={inputNotes}
            onChange={(e) => setInputNotes(e.target.value)}
            placeholder="Optional notes (e.g. coconut water, electrolyte mix, post-walk)"
            className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-1.5 text-xs text-[#171717] placeholder-[#999999] focus:outline-none focus:border-[#19B58A]"
          />
        </form>
      </div>

      {/* Water Logs for the Date */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#777777] mb-3">
          Hydration Log for Date ({dayLogs.length})
        </h3>

        {dayLogs.length === 0 ? (
          <div className="py-6 text-center">
            <Droplets className="w-8 h-8 text-[#999999] mx-auto mb-2 opacity-50" />
            <p className="text-xs text-[#777777] font-medium">
              Not logged yet for this date.
            </p>
            <p className="text-[11px] text-[#999999] mt-1">
              Use the buttons above to log water intake.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {dayLogs.map((log) => (
              <div
                key={log.id}
                className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 flex items-center justify-between group hover:border-[#19B58A]/40 transition"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#E4F6EF] flex items-center justify-center text-[#19B58A]">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#171717] tabular-nums">
                        {log.amountMl} ml
                      </span>
                      {log.reportedUnit && log.reportedUnit !== 'ml' && log.reportedAmount && (
                        <span className="text-[10px] text-[#777777] bg-white px-1.5 py-0.5 rounded border border-[#EAEAE7]">
                          Reported as {log.reportedAmount} {log.reportedUnit}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#777777] block">
                      Logged at {log.time}
                      {log.notes ? ` · "${log.notes}"` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(log)}
                    className="p-1.5 text-[#777777] hover:text-[#19B58A] rounded-lg hover:bg-white transition cursor-pointer"
                    title="Edit entry"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDeleteWaterLog(log.id)}
                    className="p-1.5 text-[#999999] hover:text-[#DC2626] rounded-lg hover:bg-white transition cursor-pointer"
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

      {/* Edit Entry Modal */}
      {editingLog && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-3">
              <h3 className="text-sm font-semibold text-[#171717] flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-[#19B58A]" />
                <span>Edit Water Entry</span>
              </h3>
              <button
                onClick={() => setEditingLog(null)}
                className="text-[#777777] hover:text-[#171717] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">
                  Quantity &amp; Unit
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    max="5000"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#19B58A] tabular-nums"
                    required
                  />
                  <select
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value as WaterUnit)}
                    className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-2.5 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#19B58A]"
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
                <label className="block text-xs font-semibold text-[#171717] mb-1">
                  Logged Time
                </label>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#19B58A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#19B58A]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLog(null)}
                  className="flex-1 py-2.5 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#777777] text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#19B58A] hover:bg-[#159a75] text-white text-xs font-semibold transition shadow-sm cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
