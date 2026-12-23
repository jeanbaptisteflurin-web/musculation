import React, { useState } from 'react';
import { Plus, Trophy, TrendingUp, Settings2 } from 'lucide-react';
import type { Exercise, WorkoutLog } from '../types';
import {
  compareLogProgress,
  computeLogStats,
  findLatestCompletedLogBefore,
  formatKg,
} from '../utils/progression';

interface MatrixViewProps {
  exercises: Exercise[];
  logs: WorkoutLog[];
  weeks: number[];
  onSelectCell: (exerciseId: string, weekNumber: number) => void;
  onCreateNextWeek: () => void;
  onOpenExerciseSettings: (exercise: Exercise) => void;
}

export const MatrixView: React.FC<MatrixViewProps> = ({
  exercises,
  logs,
  weeks,
  onSelectCell,
  onCreateNextWeek,
  onOpenExerciseSettings,
}) => {
  const [muscleFilter, setMuscleFilter] = useState<string>('Tous');

  const activeExercises = exercises
    .filter((e) => !e.archived)
    .sort((a, b) => a.order - b.order);

  const muscles = [
    'Tous',
    ...Array.from(new Set(activeExercises.map((e) => e.muscleGroup))),
  ];

  const visibleExercises =
    muscleFilter === 'Tous'
      ? activeExercises
      : activeExercises.filter((e) => e.muscleGroup === muscleFilter);

  const nextWeek = weeks.length > 0 ? Math.max(...weeks) + 1 : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {muscles.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMuscleFilter(m)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                muscleFilter === m
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCreateNextWeek}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Générer S{nextWeek}
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/70">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-950/90">
              <th className="sticky left-0 z-10 bg-zinc-950 px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 min-w-[200px] border-r border-zinc-800/80">
                Exercice
              </th>
              {weeks.map((w) => {
                const weekLogs = logs.filter(
                  (l) => l.weekNumber === w && l.status !== 'skipped'
                );
                const weekVolume = weekLogs.reduce(
                  (acc, l) => acc + computeLogStats(l).totalVolume,
                  0
                );
                return (
                  <th
                    key={w}
                    className="px-3 py-3 text-center min-w-[132px] border-r border-zinc-800/50 last:border-r-0"
                  >
                    <div className="font-mono-num text-sm font-bold text-zinc-100">
                      S{w}
                    </div>
                    <div className="font-mono-num text-[10px] font-normal text-zinc-500">
                      {weekVolume > 0 ? `${formatKg(weekVolume)} kg` : '—'}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-800/70">
            {visibleExercises.map((ex) => {
              const exLogs = logs.filter((l) => l.exerciseId === ex.id);
              return (
                <tr key={ex.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="sticky left-0 z-10 bg-zinc-900/95 px-4 py-3 border-r border-zinc-800/80">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-zinc-100 truncate">
                          {ex.name}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {ex.muscleGroup} · ±{formatKg(ex.weightStep)} kg
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenExerciseSettings(ex)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer shrink-0"
                        title="Modifier l'exercice"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>

                  {weeks.map((w) => {
                    const log = exLogs.find((l) => l.weekNumber === w);
                    const prev = findLatestCompletedLogBefore(exLogs, ex.id, w);
                    const stats = computeLogStats(log, ex.isBodyweight);
                    const cmp = compareLogProgress(log, prev, exLogs, ex.isBodyweight);

                    const cellBg =
                      cmp.trend === 'pr'
                        ? 'bg-amber-500/10 hover:bg-amber-500/20'
                        : cmp.trend === 'up'
                          ? 'bg-emerald-500/10 hover:bg-emerald-500/20'
                          : cmp.trend === 'deload'
                            ? 'bg-amber-500/5 hover:bg-amber-500/15'
                            : 'hover:bg-zinc-800/70';

                    return (
                      <td
                        key={w}
                        onClick={() => onSelectCell(ex.id, w)}
                        className={`px-3 py-2.5 text-center border-r border-zinc-800/50 last:border-r-0 cursor-pointer transition-colors ${cellBg}`}
                        title="Cliquer pour modifier cette semaine"
                      >
                        {!log || (log.sets.length === 0 && log.status !== 'skipped') ? (
                          <span className="text-xs text-zinc-600">—</span>
                        ) : log.status === 'skipped' ? (
                          <span className="text-xs text-zinc-500 italic">Passé</span>
                        ) : (
                          <div className="flex flex-col items-center gap-0.5">
                            <div className="flex items-center gap-1 font-mono-num text-xs font-bold text-zinc-100">
                              {cmp.trend === 'pr' && (
                                <Trophy className="h-3 w-3 text-amber-400 shrink-0" />
                              )}
                              {cmp.trend === 'up' && (
                                <TrendingUp className="h-3 w-3 text-emerald-400 shrink-0" />
                              )}
                              <span>{stats.summaryLabel}</span>
                            </div>
                            {stats.totalVolume > 0 && (
                              <span className="font-mono-num text-[10px] text-zinc-500">
                                {formatKg(stats.totalVolume)} kg vol.
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-zinc-500">
        Astuce : clique sur n’importe quelle cellule du tableau pour ouvrir directement la semaine et ajuster la charge ou le nombre de séries.
      </p>
    </div>
  );
};
