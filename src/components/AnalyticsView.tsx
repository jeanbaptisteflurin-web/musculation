import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Trophy, TrendingUp, Dumbbell, Flame } from 'lucide-react';
import type { Exercise, WorkoutLog } from '../types';
import { computeLogStats, formatKg, roundWeight } from '../utils/progression';

interface AnalyticsViewProps {
  exercises: Exercise[];
  logs: WorkoutLog[];
}

type MetricKey = 'maxWeight' | 'totalVolume' | 'estimated1RM';

const METRIC_META: Record<
  MetricKey,
  { label: string; unit: string; color: string }
> = {
  maxWeight: { label: 'Charge max', unit: 'kg', color: '#10b981' },
  totalVolume: { label: 'Volume total', unit: 'kg', color: '#38bdf8' },
  estimated1RM: { label: '1RM estimé', unit: 'kg', color: '#f59e0b' },
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  exercises,
  logs,
}) => {
  const activeExercises = useMemo(
    () =>
      exercises
        .filter((e) => !e.archived)
        .sort((a, b) => a.order - b.order),
    [exercises]
  );

  const [selectedExId, setSelectedExId] = useState<string>(
    activeExercises[0]?.id ?? ''
  );
  const [metric, setMetric] = useState<MetricKey>('maxWeight');

  const selectedEx =
    activeExercises.find((e) => e.id === selectedExId) ?? activeExercises[0];

  const chartData = useMemo(() => {
    if (!selectedEx) return [];
    const exLogs = logs
      .filter(
        (l) =>
          l.exerciseId === selectedEx.id &&
          l.sets.length > 0 &&
          l.status !== 'skipped'
      )
      .sort((a, b) => a.weekNumber - b.weekNumber);

    return exLogs.map((l) => {
      const s = computeLogStats(l, selectedEx.isBodyweight);
      return {
        week: `S${l.weekNumber}`,
        weekNumber: l.weekNumber,
        maxWeight: s.maxWeight,
        totalVolume: s.totalVolume,
        estimated1RM: s.estimated1RM,
        summary: s.summaryLabel,
      };
    });
  }, [selectedEx, logs]);

  const kpis = useMemo(() => {
    if (chartData.length === 0) {
      return {
        prWeight: 0,
        pr1RM: 0,
        prVolume: 0,
        deltaKg: 0,
        deltaPct: 0,
        firstWeek: '',
        lastWeek: '',
      };
    }
    const prWeight = Math.max(...chartData.map((d) => d.maxWeight));
    const pr1RM = Math.max(...chartData.map((d) => d.estimated1RM));
    const prVolume = Math.max(...chartData.map((d) => d.totalVolume));
    const first = chartData[0];
    const last = chartData[chartData.length - 1];
    const deltaKg = roundWeight(last.maxWeight - first.maxWeight);
    const deltaPct =
      first.maxWeight > 0
        ? Math.round(((last.maxWeight - first.maxWeight) / first.maxWeight) * 100)
        : 0;
    return {
      prWeight,
      pr1RM,
      prVolume,
      deltaKg,
      deltaPct,
      firstWeek: first.week,
      lastWeek: last.week,
    };
  }, [chartData]);

  const allPRs = useMemo(() => {
    return activeExercises.map((ex) => {
      const exLogs = logs.filter(
        (l) =>
          l.exerciseId === ex.id &&
          l.sets.length > 0 &&
          l.status !== 'skipped'
      );
      let bestWeight = 0;
      let bestWeightWeek = 0;
      let best1RM = 0;
      let bestVolume = 0;

      for (const l of exLogs) {
        const s = computeLogStats(l, ex.isBodyweight);
        if (s.maxWeight > bestWeight) {
          bestWeight = s.maxWeight;
          bestWeightWeek = l.weekNumber;
        }
        if (s.estimated1RM > best1RM) best1RM = s.estimated1RM;
        if (s.totalVolume > bestVolume) bestVolume = s.totalVolume;
      }

      return {
        exercise: ex,
        bestWeight,
        bestWeightWeek,
        best1RM,
        bestVolume,
        sessionsCount: exLogs.length,
      };
    });
  }, [activeExercises, logs]);

  if (!selectedEx) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center text-sm text-zinc-400">
        Ajoute un exercice pour afficher les graphiques de progression.
      </div>
    );
  }

  const activeColor = METRIC_META[metric].color;

  return (
    <div className="space-y-6">
      {/* Exercise selector pills */}
      <div className="flex flex-wrap gap-1.5">
        {activeExercises.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => setSelectedExId(ex.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              selectedEx.id === ex.id
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
            }`}
          >
            {ex.name}
          </button>
        ))}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Trophy className="h-4 w-4 text-amber-400" />
            Record de charge
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-zinc-50">
            {formatKg(kpis.prWeight)} <span className="text-sm font-normal text-zinc-400">kg</span>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            Évolution ({kpis.firstWeek || '—'} → {kpis.lastWeek || '—'})
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-emerald-400">
            {kpis.deltaKg >= 0 ? '+' : ''}
            {formatKg(kpis.deltaKg)}{' '}
            <span className="text-sm font-normal text-zinc-400">
              kg {kpis.deltaPct !== 0 ? `(${kpis.deltaPct > 0 ? '+' : ''}${kpis.deltaPct}%)` : ''}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Dumbbell className="h-4 w-4 text-sky-400" />
            Volume max / sem.
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-zinc-50">
            {formatKg(kpis.prVolume)} <span className="text-sm font-normal text-zinc-400">kg</span>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Flame className="h-4 w-4 text-orange-400" />
            1RM estimé max
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-zinc-50">
            {formatKg(kpis.pr1RM)} <span className="text-sm font-normal text-zinc-400">kg</span>
          </div>
        </div>
      </div>

      {/* Main Chart Card */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-bold text-zinc-100">
              {selectedEx.name} — {METRIC_META[metric].label}
            </h3>
            <p className="text-xs text-zinc-400">
              Progression semaine par semaine ({chartData.length} séance{chartData.length > 1 ? 's' : ''} enregistrée{chartData.length > 1 ? 's' : ''})
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-zinc-950 p-1 border border-zinc-800">
            {(Object.keys(METRIC_META) as MetricKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  metric === key
                    ? 'bg-zinc-800 text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {METRIC_META[key].label}
              </button>
            ))}
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-zinc-500">
            Aucune donnée enregistrée pour cet exercice pour le moment.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="metricGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={activeColor} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={activeColor} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis
                  dataKey="week"
                  stroke="#71717a"
                  tick={{ fill: '#a1a1aa', fontSize: 12 }}
                />
                <YAxis
                  stroke="#71717a"
                  tick={{ fill: '#a1a1aa', fontSize: 12 }}
                  domain={['auto', 'auto']}
                  unit=" kg"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#09090b',
                    borderColor: '#27272a',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#f4f4f5',
                  }}
                  formatter={(value: number) => [
                    `${formatKg(value)} kg`,
                    METRIC_META[metric].label,
                  ]}
                  labelFormatter={(label, payload) => {
                    const summary = payload?.[0]?.payload?.summary;
                    return summary ? `${label} — ${summary}` : String(label);
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke={activeColor}
                  strokeWidth={2.5}
                  fill="url(#metricGrad)"
                  dot={{ r: 4, fill: activeColor, strokeWidth: 0 }}
                  activeDot={{ r: 6, stroke: '#09090b', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Personal Records Summary Table */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-zinc-800 bg-zinc-950/60">
          <h3 className="text-sm font-bold text-zinc-100">
            Tableau des records personnels (PR)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800/80 text-zinc-400">
                <th className="px-4 py-2.5 font-medium">Exercice</th>
                <th className="px-4 py-2.5 font-medium">Charge max</th>
                <th className="px-4 py-2.5 font-medium">1RM estimé</th>
                <th className="px-4 py-2.5 font-medium">Volume max</th>
                <th className="px-4 py-2.5 font-medium text-right">Séances</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {allPRs.map((row) => (
                <tr
                  key={row.exercise.id}
                  onClick={() => setSelectedExId(row.exercise.id)}
                  className={`cursor-pointer transition-colors ${
                    selectedEx.id === row.exercise.id
                      ? 'bg-emerald-500/10'
                      : 'hover:bg-zinc-800/40'
                  }`}
                >
                  <td className="px-4 py-2.5 font-semibold text-zinc-100">
                    {row.exercise.name}
                    <span className="ml-2 font-normal text-zinc-500">
                      {row.exercise.muscleGroup}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono-num font-semibold text-amber-300">
                    {row.bestWeight > 0
                      ? `${formatKg(row.bestWeight)} kg (S${row.bestWeightWeek})`
                      : '—'}
                  </td>
                  <td className="px-4 py-2.5 font-mono-num text-zinc-200">
                    {row.best1RM > 0 ? `${formatKg(row.best1RM)} kg` : '—'}
                  </td>
                  <td className="px-4 py-2.5 font-mono-num text-zinc-200">
                    {row.bestVolume > 0 ? `${formatKg(row.bestVolume)} kg` : '—'}
                  </td>
                  <td className="px-4 py-2.5 font-mono-num text-right text-zinc-400">
                    {row.sessionsCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
