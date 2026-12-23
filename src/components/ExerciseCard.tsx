import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Settings2,
  Sparkles,
  Trophy,
  TrendingUp,
  TrendingDown,
  Equal,
  Check,
  SkipForward,
  BatteryLow,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type {
  Exercise,
  LogStatus,
  SetEntry,
  WorkoutLog,
} from '../types';
import {
  compareLogProgress,
  computeLogStats,
  computeSuggestion,
  formatKg,
  roundWeight,
} from '../utils/progression';

interface ExerciseCardProps {
  exercise: Exercise;
  weekNumber: number;
  currentLog: WorkoutLog | undefined;
  previousLog: WorkoutLog | undefined;
  allExerciseLogs: WorkoutLog[];
  saving: boolean;
  onUpdateLog: (
    exercise: Exercise,
    weekNumber: number,
    sets: SetEntry[],
    status: LogStatus,
    notes: string
  ) => void;
  onOpenSettings: (exercise: Exercise) => void;
}

const MODE_LABELS: Record<Exercise['progressionMode'], string> = {
  double: 'Double',
  linear: 'Linéaire',
  manual: 'Manuel',
};

export const ExerciseCard: React.FC<ExerciseCardProps> = ({
  exercise,
  weekNumber,
  currentLog,
  previousLog,
  allExerciseLogs,
  saving,
  onUpdateLog,
  onOpenSettings,
}) => {
  const [expandedSets, setExpandedSets] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [draftNote, setDraftNote] = useState(currentLog?.notes ?? '');

  // Keep draftNote synced when switching weeks or exercises
  React.useEffect(() => {
    setDraftNote(currentLog?.notes ?? '');
  }, [currentLog?.notes, weekNumber, exercise.id]);

  const suggestion = computeSuggestion(exercise, previousLog);
  const prevStats = computeLogStats(previousLog, exercise.isBodyweight);
  const curStats = computeLogStats(currentLog, exercise.isBodyweight);
  const comparison = compareLogProgress(
    currentLog,
    previousLog,
    allExerciseLogs,
    exercise.isBodyweight
  );

  // Active sets shown in controls (either current log sets, or suggestion preview when unlogged)
  const hasLoggedSets = Boolean(currentLog && currentLog.sets.length > 0);
  const activeSets: SetEntry[] = hasLoggedSets
    ? currentLog!.sets
    : suggestion.sets;
  const activeStatus: LogStatus = currentLog?.status ?? 'planned';
  const activeNotes = currentLog?.notes ?? '';

  const displayedSetsCount = activeStatus === 'skipped' ? 0 : activeSets.length;
  const displayedWeight =
    activeSets.length > 0 ? activeSets[0].weight : 0;
  const displayedReps =
    activeSets.length > 0 ? activeSets[0].reps : exercise.minReps;
  const setsVaryInWeight =
    activeSets.length > 1 &&
    activeSets.some((s) => s.weight !== activeSets[0].weight);
  const setsVaryInReps =
    activeSets.length > 1 &&
    activeSets.some((s) => s.reps !== activeSets[0].reps);

  const commit = (
    nextSets: SetEntry[],
    nextStatus?: LogStatus,
    nextNotes?: string
  ) => {
    const resolvedStatus: LogStatus =
      nextStatus ??
      (activeStatus === 'skipped' && nextSets.length > 0
        ? 'completed'
        : activeStatus === 'planned'
          ? 'completed'
          : activeStatus);
    onUpdateLog(
      exercise,
      weekNumber,
      nextSets,
      resolvedStatus,
      nextNotes ?? activeNotes
    );
  };

  const adjustAllWeight = (delta: number) => {
    const baseSets =
      activeSets.length > 0
        ? activeSets
        : [{ reps: exercise.minReps, weight: 0 }];
    const nextSets = baseSets.map((s) => ({
      ...s,
      weight: Math.min(1000, roundWeight(Math.max(0, s.weight + delta))),
    }));
    commit(nextSets);
  };

  const setUniformWeight = (rawVal: string) => {
    const parsed = parseFloat(rawVal.replace(',', '.'));
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(1000, roundWeight(Math.max(0, parsed)));
    const baseSets =
      activeSets.length > 0
        ? activeSets
        : Array.from({ length: exercise.targetSets }, () => ({
            reps: exercise.minReps,
            weight: clamped,
          }));
    const nextSets = baseSets.map((s) => ({ ...s, weight: clamped }));
    commit(nextSets);
  };

  const adjustSetCount = (delta: number) => {
    if (delta > 0) {
      if (activeSets.length >= 20) return;
      const template =
        activeSets.length > 0
          ? activeSets[activeSets.length - 1]
          : { reps: exercise.minReps, weight: prevStats.maxWeight };
      const nextSets = [
        ...activeSets,
        { reps: template.reps, weight: template.weight },
      ];
      commit(nextSets);
    } else {
      if (activeSets.length <= 1) {
        commit([], 'skipped');
        return;
      }
      commit(activeSets.slice(0, -1));
    }
  };

  const adjustAllReps = (delta: number) => {
    const baseSets =
      activeSets.length > 0
        ? activeSets
        : Array.from({ length: exercise.targetSets }, () => ({
            reps: exercise.minReps,
            weight: prevStats.maxWeight,
          }));
    const nextSets = baseSets.map((s) => ({
      ...s,
      reps: Math.min(200, Math.max(1, s.reps + delta)),
    }));
    commit(nextSets);
  };

  const setUniformReps = (rawVal: string) => {
    const parsed = parseInt(rawVal, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(200, Math.max(1, parsed));
    const baseSets =
      activeSets.length > 0
        ? activeSets
        : Array.from({ length: exercise.targetSets }, () => ({
            reps: clamped,
            weight: prevStats.maxWeight,
          }));
    const nextSets = baseSets.map((s) => ({ ...s, reps: clamped }));
    commit(nextSets);
  };

  const updateSingleSet = (index: number, patch: Partial<SetEntry>) => {
    const nextSets = activeSets.map((s, idx) =>
      idx === index
        ? {
            reps:
              patch.reps !== undefined
                ? Math.min(200, Math.max(0, Math.round(patch.reps)))
                : s.reps,
            weight:
              patch.weight !== undefined
                ? Math.min(1000, roundWeight(Math.max(0, patch.weight)))
                : s.weight,
          }
        : s
    );
    commit(nextSets);
  };

  const removeSingleSet = (index: number) => {
    if (activeSets.length <= 1) {
      commit([], 'skipped');
      return;
    }
    commit(activeSets.filter((_, idx) => idx !== index));
  };

  const applySuggestion = () => {
    commit(
      suggestion.sets.map((s) => ({ ...s })),
      'completed'
    );
  };

  const toggleStatus = (status: LogStatus) => {
    if (status === 'skipped') {
      commit([], 'skipped');
    } else {
      const setsToUse =
        activeSets.length > 0 ? activeSets : suggestion.sets;
      commit(setsToUse, status);
    }
  };

  const borderClass =
    activeStatus === 'completed'
      ? 'border-emerald-500/35 bg-zinc-900/95'
      : activeStatus === 'deload'
        ? 'border-amber-500/40 bg-zinc-900/90'
        : activeStatus === 'skipped'
          ? 'border-zinc-800/70 bg-zinc-900/50 opacity-75'
          : 'border-zinc-800 bg-zinc-900/85';

  const renderTrendBadge = () => {
    switch (comparison.trend) {
      case 'pr':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
            <Trophy className="h-3.5 w-3.5" />
            {comparison.label}
          </span>
        );
      case 'up':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
            <TrendingUp className="h-3.5 w-3.5" />
            {comparison.label}
          </span>
        );
      case 'down':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30">
            <TrendingDown className="h-3.5 w-3.5" />
            {comparison.label}
          </span>
        );
      case 'deload':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
            <BatteryLow className="h-3.5 w-3.5" />
            Décharge
          </span>
        );
      case 'skipped':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-400">
            <SkipForward className="h-3.5 w-3.5" />
            Passé
          </span>
        );
      case 'same':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800/90 px-2.5 py-1 text-xs font-medium text-zinc-300">
            <Equal className="h-3.5 w-3.5" />
            Maintien
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800/70 px-2.5 py-1 text-xs font-medium text-zinc-400">
            {currentLog ? comparison.label : 'Planifié'}
          </span>
        );
    }
  };

  const repRangeLabel =
    exercise.progressionMode === 'linear' || exercise.minReps === exercise.maxReps
      ? `${exercise.minReps} reps`
      : `${exercise.minReps}–${exercise.maxReps} reps`;

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${borderClass}`}
    >
      {/* Top header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-bold text-zinc-50 truncate">
              {exercise.name}
            </h3>
            <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
              {exercise.muscleGroup}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
            <span className="text-zinc-300 font-medium">
              {MODE_LABELS[exercise.progressionMode]}
            </span>
            <span>·</span>
            <span>
              Cible {exercise.targetSets}×{repRangeLabel}
            </span>
            {!exercise.isBodyweight && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => onOpenSettings(exercise)}
                  className="text-emerald-400 hover:text-emerald-300 underline decoration-emerald-500/40 underline-offset-2 cursor-pointer"
                  title="Modifier le pas d'incrément"
                >
                  pas ±{formatKg(exercise.weightStep)} kg
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {renderTrendBadge()}
          <button
            type="button"
            onClick={() => onOpenSettings(exercise)}
            className="rounded-xl p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors cursor-pointer"
            title="Configurer l'exercice et ses règles de surcharge"
            aria-label={`Paramètres de ${exercise.name}`}
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Previous performance + Progressive Overload Suggestion strip */}
      <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-zinc-950/75 px-3 py-2.5 border border-zinc-800/70 text-xs">
        <div className="flex flex-col gap-0.5">
          {previousLog ? (
            <span className="text-zinc-400">
              Dernière perf (S{previousLog.weekNumber}) :{' '}
              <strong className="font-mono-num text-zinc-200">
                {prevStats.summaryLabel}
              </strong>
            </span>
          ) : (
            <span className="text-zinc-500">Aucune séance antérieure</span>
          )}
          <span className="flex items-center gap-1.5 text-emerald-300/90">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{suggestion.reason}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={applySuggestion}
          disabled={saving}
          className="self-start sm:self-center shrink-0 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
        >
          Appliquer S{weekNumber}
        </button>
      </div>

      {/* Tactile Modulation Controls: Weight / Sets / Reps */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* WEIGHT CONTROL */}
        <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-2">
            <span>{exercise.isBodyweight ? 'Lest (kg)' : 'Poids (kg)'}</span>
            <span className="font-mono-num text-emerald-400/90">
              ±{formatKg(exercise.weightStep)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => adjustAllWeight(-exercise.weightStep)}
              disabled={saving}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-100 transition cursor-pointer disabled:opacity-50"
              aria-label={`Diminuer le poids de ${exercise.weightStep} kg`}
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="flex-1 text-center">
              {setsVaryInWeight ? (
                <button
                  type="button"
                  onClick={() => setExpandedSets(true)}
                  className="font-mono-num text-base font-bold text-amber-300 hover:underline cursor-pointer"
                >
                  variable
                </button>
              ) : (
                <input
                  type="number"
                  step={exercise.weightStep}
                  min={0}
                  max={1000}
                  value={displayedWeight}
                  onChange={(e) => setUniformWeight(e.target.value)}
                  className="w-full bg-transparent text-center font-mono-num text-xl font-bold text-zinc-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 rounded-md py-1"
                  aria-label="Poids en kilogrammes"
                />
              )}
              <div className="text-[10px] text-zinc-500">
                {exercise.isBodyweight && displayedWeight === 0 ? 'Poids du corps' : 'kg'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => adjustAllWeight(exercise.weightStep)}
              disabled={saving}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white transition cursor-pointer disabled:opacity-50"
              aria-label={`Augmenter le poids de ${exercise.weightStep} kg`}
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* SETS COUNT CONTROL */}
        <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-2">
            <span>Séries</span>
            <span className="font-mono-num text-zinc-500">
              cible {exercise.targetSets}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => adjustSetCount(-1)}
              disabled={saving || displayedSetsCount === 0}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-100 transition cursor-pointer disabled:opacity-40"
              aria-label="Retirer une série"
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="flex-1 text-center">
              <div className="font-mono-num text-xl font-bold text-zinc-50 py-1">
                {displayedSetsCount}
              </div>
              <div className="text-[10px] text-zinc-500">
                {displayedSetsCount > 1 ? 'séries' : 'série'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => adjustSetCount(1)}
              disabled={saving || displayedSetsCount >= 20}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-100 transition cursor-pointer disabled:opacity-40"
              aria-label="Ajouter une série"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* REPS CONTROL */}
        <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-2">
            <span>Répétitions</span>
            <span className="font-mono-num text-zinc-500">{repRangeLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => adjustAllReps(-1)}
              disabled={saving}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-100 transition cursor-pointer disabled:opacity-50"
              aria-label="Retirer 1 répétition"
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="flex-1 text-center">
              {setsVaryInReps ? (
                <button
                  type="button"
                  onClick={() => setExpandedSets(true)}
                  className="font-mono-num text-sm font-bold text-amber-300 hover:underline cursor-pointer py-1.5"
                >
                  {activeSets.map((s) => s.reps).join('/')}
                </button>
              ) : (
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={displayedReps}
                  onChange={(e) => setUniformReps(e.target.value)}
                  className="w-full bg-transparent text-center font-mono-num text-xl font-bold text-zinc-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 rounded-md py-1"
                  aria-label="Nombre de répétitions"
                />
              )}
              <div className="text-[10px] text-zinc-500">reps / série</div>
            </div>
            <button
              type="button"
              onClick={() => adjustAllReps(1)}
              disabled={saving}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-100 transition cursor-pointer disabled:opacity-50"
              aria-label="Ajouter 1 répétition"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Expandable per-set modulation */}
      <div className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpandedSets((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            {expandedSets ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
            Détail série par série
            {(setsVaryInReps || setsVaryInWeight) && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                personnalisé
              </span>
            )}
          </button>

          {hasLoggedSets && curStats.totalVolume > 0 && (
            <div className="flex items-center gap-3 text-xs text-zinc-400 font-mono-num">
              <span>
                Vol. <strong className="text-zinc-200">{formatKg(curStats.totalVolume)} kg</strong>
              </span>
              {curStats.estimated1RM > 0 && (
                <span>
                  1RM est. <strong className="text-zinc-200">{formatKg(curStats.estimated1RM)} kg</strong>
                </span>
              )}
            </div>
          )}
        </div>

        {expandedSets && (
          <div className="mt-2.5 space-y-2 rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3">
            {activeSets.map((setItem, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-zinc-900/90 px-3 py-2 border border-zinc-800/60"
              >
                <span className="text-xs font-semibold text-zinc-400 w-14">
                  Série {idx + 1}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateSingleSet(idx, {
                        weight: setItem.weight - exercise.weightStep,
                      })
                    }
                    className="h-8 w-8 flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    step={exercise.weightStep}
                    min={0}
                    max={1000}
                    value={setItem.weight}
                    onChange={(e) =>
                      updateSingleSet(idx, {
                        weight: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-16 rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 text-center font-mono-num text-sm font-semibold text-zinc-100"
                  />
                  <span className="text-xs text-zinc-500">kg</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSingleSet(idx, {
                        weight: setItem.weight + exercise.weightStep,
                      })
                    }
                    className="h-8 w-8 flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateSingleSet(idx, { reps: setItem.reps - 1 })
                    }
                    className="h-8 w-8 flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={setItem.reps}
                    onChange={(e) =>
                      updateSingleSet(idx, {
                        reps: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-14 rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 text-center font-mono-num text-sm font-semibold text-zinc-100"
                  />
                  <span className="text-xs text-zinc-500">reps</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSingleSet(idx, { reps: setItem.reps + 1 })
                    }
                    className="h-8 w-8 flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => removeSingleSet(idx)}
                  className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                  title="Supprimer cette série"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => adjustSetCount(1)}
              disabled={activeSets.length >= 20}
              className="w-full rounded-lg border border-dashed border-zinc-700 hover:border-emerald-500/50 py-1.5 text-xs font-medium text-zinc-400 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              + Ajouter une série
            </button>
          </div>
        )}
      </div>

      {/* Footer status buttons + notes */}
      <div className="mt-3.5 pt-3 border-t border-zinc-800/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleStatus('completed')}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeStatus === 'completed'
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            Validé
          </button>
          <button
            type="button"
            onClick={() => toggleStatus('deload')}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeStatus === 'deload'
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <BatteryLow className="h-3.5 w-3.5" />
            Décharge
          </button>
          <button
            type="button"
            onClick={() => toggleStatus('skipped')}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeStatus === 'skipped'
                ? 'bg-zinc-700 text-zinc-200 ring-1 ring-zinc-500'
                : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <SkipForward className="h-3.5 w-3.5" />
            Passé
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowNotes((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            activeNotes
              ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
              : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          <StickyNote className="h-3.5 w-3.5" />
          {activeNotes ? 'Note' : 'Ajouter note'}
        </button>
      </div>

      {showNotes && (
        <div className="mt-2.5 flex gap-2">
          <input
            type="text"
            maxLength={500}
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            placeholder="Ressenti, tempo, réglage machine..."
            className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <button
            type="button"
            onClick={() => {
              commit(
                activeStatus === 'skipped' ? [] : activeSets,
                activeStatus,
                draftNote.trim()
              );
              setShowNotes(false);
            }}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Enregistrer
          </button>
        </div>
      )}
    </div>
  );
};
