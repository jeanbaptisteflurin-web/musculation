import type {
  ComparisonResult,
  Exercise,
  LogStats,
  ProgressionSuggestion,
  WorkoutLog,
} from '../types';

export function roundWeight(val: number): number {
  return Math.max(0, Math.round(val * 100) / 100);
}

export function formatKg(val: number): string {
  const rounded = roundWeight(val);
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2).replace(/0$/, '').replace('.', ',');
}

export function estimate1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return roundWeight(weight);
  return roundWeight(weight * (1 + reps / 30));
}

export function computeLogStats(log: WorkoutLog | undefined, isBodyweight = false): LogStats {
  if (!log || log.sets.length === 0) {
    return {
      setCount: 0,
      maxWeight: 0,
      minWeight: 0,
      avgReps: 0,
      totalReps: 0,
      totalVolume: 0,
      estimated1RM: 0,
      isUniform: true,
      uniformReps: 0,
      uniformWeight: 0,
      summaryLabel: log?.status === 'skipped' ? 'Passé' : '—',
    };
  }

  const setCount = log.sets.length;
  let maxWeight = 0;
  let minWeight = Infinity;
  let totalReps = 0;
  let totalVolume = 0;
  let best1RM = 0;

  const first = log.sets[0];
  let isUniform = true;

  for (const s of log.sets) {
    if (s.weight > maxWeight) maxWeight = s.weight;
    if (s.weight < minWeight) minWeight = s.weight;
    totalReps += s.reps;
    totalVolume += s.reps * s.weight;
    const rm = estimate1RM(s.weight, s.reps);
    if (rm > best1RM) best1RM = rm;
    if (s.reps !== first.reps || s.weight !== first.weight) {
      isUniform = false;
    }
  }

  if (!Number.isFinite(minWeight)) minWeight = 0;
  const avgReps = Math.round((totalReps / setCount) * 10) / 10;

  let summaryLabel: string;
  if (isUniform) {
    const wPart = isBodyweight && first.weight === 0 ? 'PDC' : `${formatKg(first.weight)} kg`;
    summaryLabel = `${setCount}×${first.reps} · ${wPart}`;
  } else {
    const sameWeight = maxWeight === minWeight;
    if (sameWeight) {
      const repsStr = log.sets.map((s) => s.reps).join('/');
      const wPart = isBodyweight && maxWeight === 0 ? 'PDC' : `${formatKg(maxWeight)} kg`;
      summaryLabel = `${repsStr} · ${wPart}`;
    } else {
      summaryLabel = `${setCount} sér. · max ${formatKg(maxWeight)} kg`;
    }
  }

  return {
    setCount,
    maxWeight: roundWeight(maxWeight),
    minWeight: roundWeight(minWeight),
    avgReps,
    totalReps,
    totalVolume: roundWeight(totalVolume),
    estimated1RM: best1RM,
    isUniform,
    uniformReps: first.reps,
    uniformWeight: roundWeight(first.weight),
    summaryLabel,
  };
}

export function findLatestCompletedLogBefore(
  logs: WorkoutLog[],
  exerciseId: string,
  beforeWeek: number
): WorkoutLog | undefined {
  return logs
    .filter(
      (l) =>
        l.exerciseId === exerciseId &&
        l.weekNumber < beforeWeek &&
        l.sets.length > 0 &&
        l.status !== 'skipped'
    )
    .sort((a, b) => b.weekNumber - a.weekNumber)[0];
}

export function computeSuggestion(
  exercise: Exercise,
  prevLog: WorkoutLog | undefined
): ProgressionSuggestion {
  const targetSets = Math.max(1, Math.min(20, Math.round(exercise.targetSets)));
  const minReps = Math.max(1, Math.round(exercise.minReps));
  const maxReps = Math.max(minReps, Math.round(exercise.maxReps));
  const step = Math.max(0.25, exercise.weightStep);

  if (!prevLog || prevLog.sets.length === 0) {
    return {
      sets: Array.from({ length: targetSets }, () => ({
        reps: minReps,
        weight: 0,
      })),
      reason: `Démarrage (${targetSets}×${minReps}) — renseigne ta charge de référence`,
      actionType: 'initial',
    };
  }

  const prevStats = computeLogStats(prevLog, exercise.isBodyweight);
  const baseWeight = prevStats.maxWeight;
  const minPrevReps = Math.min(...prevLog.sets.map((s) => s.reps));

  if (exercise.progressionMode === 'manual') {
    return {
      sets: prevLog.sets.map((s) => ({ reps: s.reps, weight: s.weight })),
      reason: `Mode manuel : reprise de S${prevLog.weekNumber}`,
      actionType: 'manual',
    };
  }

  if (prevLog.status === 'deload') {
    return {
      sets: prevLog.sets.map((s) => ({ reps: s.reps, weight: s.weight })),
      reason: `Après décharge S${prevLog.weekNumber} : reprise progressive`,
      actionType: 'consolidate',
    };
  }

  if (exercise.progressionMode === 'linear') {
    const hitTarget = prevLog.sets.length >= targetSets && minPrevReps >= minReps;
    if (hitTarget && !exercise.isBodyweight) {
      const nextWeight = roundWeight(baseWeight + step);
      return {
        sets: Array.from({ length: targetSets }, () => ({
          reps: minReps,
          weight: nextWeight,
        })),
        reason: `Linéaire validé en S${prevLog.weekNumber} → +${formatKg(step)} kg (${formatKg(nextWeight)} kg)`,
        actionType: 'increase_weight',
      };
    }
    const nextReps = exercise.isBodyweight && hitTarget ? minPrevReps + 1 : minReps;
    return {
      sets: Array.from({ length: targetSets }, () => ({
        reps: nextReps,
        weight: baseWeight,
      })),
      reason: exercise.isBodyweight
        ? `Poids du corps → viser ${targetSets}×${nextReps}`
        : `Consolidation à ${formatKg(baseWeight)} kg pour valider ${targetSets}×${minReps}`,
      actionType: exercise.isBodyweight ? 'increase_reps' : 'consolidate',
    };
  }

  // Double progression: climb reps up to maxReps across targetSets, then add weightStep and reset to minReps
  const reachedCeiling = prevLog.sets.length >= targetSets && minPrevReps >= maxReps;
  if (reachedCeiling) {
    if (exercise.isBodyweight) {
      const nextReps = maxReps + 1;
      return {
        sets: Array.from({ length: targetSets }, () => ({
          reps: nextReps,
          weight: baseWeight,
        })),
        reason: `Plafond ${maxReps} reps atteint → passer à ${nextReps} reps (ou lester)`,
        actionType: 'increase_reps',
      };
    }
    const nextWeight = roundWeight(baseWeight + step);
    return {
      sets: Array.from({ length: targetSets }, () => ({
        reps: minReps,
        weight: nextWeight,
      })),
      reason: `Plafond ${maxReps} reps atteint en S${prevLog.weekNumber} → +${formatKg(step)} kg (${formatKg(nextWeight)} kg) et retour à ${minReps} reps`,
      actionType: 'increase_weight',
    };
  }

  // Otherwise add +1 rep (up to maxReps) at the same weight
  const nextReps = Math.min(maxReps, Math.max(minReps, minPrevReps + 1));
  return {
    sets: Array.from({ length: targetSets }, () => ({
      reps: nextReps,
      weight: baseWeight,
    })),
    reason: `Double progression : +1 rep → viser ${targetSets}×${nextReps} à ${formatKg(baseWeight)} kg`,
    actionType: 'increase_reps',
  };
}

export function compareLogProgress(
  current: WorkoutLog | undefined,
  previous: WorkoutLog | undefined,
  allExerciseLogs: WorkoutLog[],
  isBodyweight = false
): ComparisonResult {
  if (!current) {
    return { trend: 'new', label: 'Non saisi', detail: '' };
  }
  if (current.status === 'skipped') {
    return { trend: 'skipped', label: 'Passé', detail: 'Non effectué' };
  }
  if (current.status === 'deload') {
    return { trend: 'deload', label: 'Décharge', detail: 'Semaine légère' };
  }

  const cur = computeLogStats(current, isBodyweight);
  if (cur.setCount === 0) {
    return { trend: 'new', label: 'À compléter', detail: '' };
  }

  // Check if Personal Record (strictly highest maxWeight or strictly highest 1RM among earlier weeks)
  const earlierLogs = allExerciseLogs.filter(
    (l) => l.weekNumber < current.weekNumber && l.sets.length > 0 && l.status !== 'skipped'
  );

  if (earlierLogs.length > 0) {
    const prevBestWeight = Math.max(...earlierLogs.map((l) => computeLogStats(l, isBodyweight).maxWeight));
    const prevBest1RM = Math.max(...earlierLogs.map((l) => computeLogStats(l, isBodyweight).estimated1RM));
    if (cur.maxWeight > prevBestWeight && cur.maxWeight > 0) {
      const diff = roundWeight(cur.maxWeight - prevBestWeight);
      return {
        trend: 'pr',
        label: 'Record PR',
        detail: `+${formatKg(diff)} kg max`,
      };
    }
    if (cur.estimated1RM > prevBest1RM && cur.estimated1RM > 0) {
      return {
        trend: 'pr',
        label: 'Record 1RM',
        detail: `~${formatKg(cur.estimated1RM)} kg`,
      };
    }
  }

  if (!previous || previous.sets.length === 0) {
    return { trend: 'new', label: 'Référence', detail: 'Première saisie' };
  }

  const prev = computeLogStats(previous, isBodyweight);
  const weightDelta = roundWeight(cur.maxWeight - prev.maxWeight);
  const volumeDelta = roundWeight(cur.totalVolume - prev.totalVolume);
  const repsDelta = cur.totalReps - prev.totalReps;

  if (weightDelta > 0) {
    return { trend: 'up', label: `+${formatKg(weightDelta)} kg`, detail: `vs S${previous.weekNumber}` };
  }
  if (weightDelta === 0 && repsDelta > 0) {
    return { trend: 'up', label: `+${repsDelta} reps`, detail: `vs S${previous.weekNumber}` };
  }
  if (volumeDelta > 0) {
    return { trend: 'up', label: `+${formatKg(volumeDelta)} kg vol.`, detail: `vs S${previous.weekNumber}` };
  }
  if (weightDelta === 0 && repsDelta === 0) {
    return { trend: 'same', label: 'Maintien', detail: `identique à S${previous.weekNumber}` };
  }
  return {
    trend: 'down',
    label: weightDelta < 0 ? `${formatKg(weightDelta)} kg` : `${repsDelta} reps`,
    detail: `vs S${previous.weekNumber}`,
  };
}

export function buildMatrixCsv(exercises: Exercise[], logs: WorkoutLog[], weeks: number[]): string {
  const esc = (v: string) => {
    if (v.includes(';') || v.includes('"') || v.includes('\n')) {
      return `"${v.replace(/"/g, '""')}"`;
    }
    return v;
  };

  const header = ['Exercice', 'Groupe', 'Mode', 'Pas (kg)', ...weeks.map((w) => `S${w}`)];
  const rows: string[] = [header.map(esc).join(';')];

  const activeExercises = exercises
    .filter((e) => !e.archived)
    .sort((a, b) => a.order - b.order);

  for (const ex of activeExercises) {
    const cols = [
      ex.name,
      ex.muscleGroup,
      ex.progressionMode,
      String(ex.weightStep),
      ...weeks.map((w) => {
        const log = logs.find((l) => l.exerciseId === ex.id && l.weekNumber === w);
        if (!log) return '';
        if (log.status === 'skipped') return 'Passé';
        if (log.sets.length === 0) return '';
        const stats = computeLogStats(log, ex.isBodyweight);
        if (stats.isUniform) {
          return `${stats.setCount}x${stats.uniformReps} ${stats.uniformWeight}kg`;
        }
        return log.sets.map((s) => `${s.reps}@${s.weight}kg`).join(' | ');
      }),
    ];
    rows.push(cols.map(esc).join(';'));
  }

  // UTF-8 BOM for clean French accents in Excel
  return '\uFEFF' + rows.join('\n');
}
