import React, { useState } from 'react';
import { X, Trash2, Archive, ArrowUp, ArrowDown } from 'lucide-react';
import type { Exercise, ProgressionMode } from '../types';
import { MUSCLE_GROUPS, WEIGHT_STEP_PRESETS } from '../data/seedProgram';
import { formatKg } from '../utils/progression';

export interface ExerciseFormPayload {
  name: string;
  muscleGroup: string;
  progressionMode: ProgressionMode;
  weightStep: number;
  targetSets: number;
  minReps: number;
  maxReps: number;
  isBodyweight: boolean;
  notes: string;
}

interface ExerciseModalProps {
  exercise: Exercise | null; // null => creating new exercise
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onClose: () => void;
  onSave: (payload: ExerciseFormPayload, existingId?: string) => void;
  onDelete?: (exercise: Exercise) => void;
  onToggleArchive?: (exercise: Exercise) => void;
  onMoveOrder?: (exercise: Exercise, direction: 'up' | 'down') => void;
}

export const ExerciseModal: React.FC<ExerciseModalProps> = ({
  exercise,
  canMoveUp,
  canMoveDown,
  onClose,
  onSave,
  onDelete,
  onToggleArchive,
  onMoveOrder,
}) => {
  const [name, setName] = useState(exercise?.name ?? '');
  const [muscleGroup, setMuscleGroup] = useState(
    exercise?.muscleGroup ?? 'Pectoraux'
  );
  const [progressionMode, setProgressionMode] = useState<ProgressionMode>(
    exercise?.progressionMode ?? 'double'
  );
  const [weightStep, setWeightStep] = useState<number>(
    exercise?.weightStep ?? 2
  );
  const [targetSets, setTargetSets] = useState<number>(
    exercise?.targetSets ?? 3
  );
  const [minReps, setMinReps] = useState<number>(exercise?.minReps ?? 8);
  const [maxReps, setMaxReps] = useState<number>(exercise?.maxReps ?? 12);
  const [isBodyweight, setIsBodyweight] = useState<boolean>(
    exercise?.isBodyweight ?? false
  );
  const [notes, setNotes] = useState<string>(exercise?.notes ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const safeMin = Math.min(100, Math.max(1, Math.round(minReps)));
    const safeMax =
      progressionMode === 'linear'
        ? safeMin
        : Math.min(100, Math.max(safeMin, Math.round(maxReps)));
    const safeStep = Math.min(25, Math.max(0.25, Number(weightStep) || 1));
    const safeSets = Math.min(20, Math.max(1, Math.round(targetSets)));

    onSave(
      {
        name: trimmedName.slice(0, 80),
        muscleGroup: (muscleGroup.trim() || 'Autre').slice(0, 40),
        progressionMode,
        weightStep: safeStep,
        targetSets: safeSets,
        minReps: safeMin,
        maxReps: safeMax,
        isBodyweight,
        notes: notes.trim().slice(0, 500),
      },
      exercise?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <h2 className="text-base font-bold text-zinc-50">
            {exercise
              ? `Paramètres — ${exercise.name}`
              : 'Nouvel exercice'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Nom de l’exercice
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Développé incliné haltères"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Muscle Group */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Groupe musculaire
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {MUSCLE_GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setMuscleGroup(g)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    muscleGroup === g
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={40}
              value={muscleGroup}
              onChange={(e) => setMuscleGroup(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Progression Mode */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Règle de surcharge progressive
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'double',
                    title: 'Double',
                    desc: 'Monte les reps puis +poids',
                  },
                  {
                    id: 'linear',
                    title: 'Linéaire',
                    desc: '+poids chaque semaine',
                  },
                  {
                    id: 'manual',
                    title: 'Manuel',
                    desc: 'Ajustement libre',
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setProgressionMode(m.id)}
                  className={`rounded-xl p-2.5 text-left border transition-colors cursor-pointer ${
                    progressionMode === m.id
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-bold text-zinc-100">{m.title}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5 leading-snug">
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Weight increment step */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Pas d’incrément du poids (kg) — boutons − / +
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {WEIGHT_STEP_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setWeightStep(preset)}
                  className={`rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-semibold cursor-pointer transition-colors ${
                    weightStep === preset
                      ? 'bg-emerald-600 text-white'
                      : 'bg-zinc-950 text-zinc-300 border border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  ±{formatKg(preset)} kg
                </button>
              ))}
              <input
                type="number"
                step="0.25"
                min="0.25"
                max="25"
                value={weightStep}
                onChange={(e) => setWeightStep(parseFloat(e.target.value) || 0.5)}
                className="w-20 rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 font-mono-num text-xs text-zinc-100 text-center"
                aria-label="Pas personnalisé en kg"
              />
            </div>
          </div>

          {/* Target sets & rep range */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Séries cibles
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={targetSets}
                onChange={(e) => setTargetSets(parseInt(e.target.value, 10) || 1)}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 font-mono-num text-sm text-zinc-100 text-center"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                {progressionMode === 'linear' ? 'Reps cibles' : 'Reps min'}
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={minReps}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) || 1;
                  setMinReps(val);
                  if (val > maxReps) setMaxReps(val);
                }}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 font-mono-num text-sm text-zinc-100 text-center"
              />
            </div>

            {progressionMode !== 'linear' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Reps max
                </label>
                <input
                  type="number"
                  min={minReps}
                  max={100}
                  value={maxReps}
                  onChange={(e) =>
                    setMaxReps(parseInt(e.target.value, 10) || minReps)
                  }
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 font-mono-num text-sm text-zinc-100 text-center"
                />
              </div>
            )}
          </div>

          {/* Bodyweight toggle */}
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isBodyweight}
              onChange={(e) => setIsBodyweight(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
            />
            <span className="text-xs text-zinc-300">
              Exercice au poids du corps (autorise 0 kg / lest optionnel)
            </span>
          </label>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">
              Notes / réglages
            </label>
            <input
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex. Banc incliné cran 3, tempo contrôlé..."
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500"
            />
          </div>

          {/* Order & archive/delete actions for existing exercise */}
          {exercise && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800">
              <div className="flex items-center gap-1.5">
                {onMoveOrder && (
                  <>
                    <button
                      type="button"
                      disabled={!canMoveUp}
                      onClick={() => onMoveOrder(exercise, 'up')}
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 px-2.5 py-1.5 text-xs text-zinc-200 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                      Monter
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveDown}
                      onClick={() => onMoveOrder(exercise, 'down')}
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 px-2.5 py-1.5 text-xs text-zinc-200 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      Descendre
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {onToggleArchive && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleArchive(exercise);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 cursor-pointer"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {exercise.archived ? 'Restaurer' : 'Archiver'}
                  </button>
                )}
                {onDelete && !confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 text-xs text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Supprimer
                  </button>
                )}
                {onDelete && confirmDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(exercise);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-500 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Confirmer suppression
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {exercise ? 'Enregistrer' : 'Créer l’exercice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
