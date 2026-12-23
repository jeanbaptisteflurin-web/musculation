import type { Exercise, SetEntry, WorkoutLog } from '../types';

function uniformSets(count: number, reps: number, weight: number): SetEntry[] {
  return Array.from({ length: count }, () => ({ reps, weight }));
}

interface SeedExerciseSpec {
  slug: string;
  name: string;
  muscleGroup: string;
  progressionMode: Exercise['progressionMode'];
  weightStep: number;
  targetSets: number;
  minReps: number;
  maxReps: number;
  isBodyweight?: boolean;
  notes?: string;
  weeks: Record<
    number,
    {
      status: WorkoutLog['status'];
      sets: SetEntry[];
      notes?: string;
    }
  >;
}

const EXCEL_PROGRAM_SPECS: SeedExerciseSpec[] = [
  {
    slug: 'pec',
    name: 'Pec',
    muscleGroup: 'Pectoraux',
    progressionMode: 'double',
    weightStep: 2,
    targetSets: 3,
    minReps: 6,
    maxReps: 8,
    notes: 'Double progression 6–8 reps puis +2 kg',
    weeks: {
      1: { status: 'completed', sets: uniformSets(3, 6, 30), notes: 'Import S1 (30 kg)' },
      2: { status: 'completed', sets: uniformSets(3, 6, 34), notes: 'Import S2 (34 kg)' },
      3: { status: 'completed', sets: uniformSets(3, 6, 38) },
      4: { status: 'completed', sets: uniformSets(3, 7, 40) },
      5: { status: 'completed', sets: uniformSets(3, 8, 40) },
    },
  },
  {
    slug: 'gd',
    name: 'Grand dorsal (gd)',
    muscleGroup: 'Dos',
    progressionMode: 'double',
    weightStep: 2,
    targetSets: 2,
    minReps: 10,
    maxReps: 12,
    notes: '2 séries de travail, montée en charge par paliers de 2 kg',
    weeks: {
      1: { status: 'completed', sets: uniformSets(2, 12, 8), notes: 'Import S1 (8 kg)' },
      2: { status: 'completed', sets: uniformSets(2, 12, 8), notes: 'Import S2 (8 kg)' },
      3: { status: 'completed', sets: uniformSets(2, 12, 12) },
      4: { status: 'completed', sets: uniformSets(2, 12, 14) },
      5: { status: 'completed', sets: uniformSets(2, 12, 14), notes: 'Import S5 (2x 14 kg)' },
    },
  },
  {
    slug: 'trapeze',
    name: 'Trapèze',
    muscleGroup: 'Dos',
    progressionMode: 'double',
    weightStep: 2,
    targetSets: 2,
    minReps: 8,
    maxReps: 10,
    notes: 'Passé à 2 séries à 14 kg (8 puis 10 reps)',
    weeks: {
      1: { status: 'skipped', sets: [], notes: 'Non réalisé en S1' },
      2: { status: 'completed', sets: uniformSets(3, 10, 8), notes: 'Import S2 (8 kg)' },
      3: { status: 'completed', sets: uniformSets(3, 10, 12) },
      4: { status: 'completed', sets: uniformSets(2, 8, 14) },
      5: { status: 'completed', sets: uniformSets(2, 10, 14) },
    },
  },
  {
    slug: 'quadri',
    name: 'Quadriceps (quadri)',
    muscleGroup: 'Jambes',
    progressionMode: 'linear',
    weightStep: 2.5,
    targetSets: 3,
    minReps: 12,
    maxReps: 12,
    notes: 'Progression linéaire en poids à 3×12 reps',
    weeks: {
      1: { status: 'completed', sets: uniformSets(3, 12, 30), notes: 'Import S1 (30 kg)' },
      2: { status: 'completed', sets: uniformSets(3, 12, 32), notes: 'Import S2 (32 kg)' },
      3: { status: 'completed', sets: uniformSets(3, 12, 32) },
      4: { status: 'completed', sets: uniformSets(3, 12, 34) },
      5: { status: 'completed', sets: uniformSets(3, 12, 37) },
    },
  },
  {
    slug: 'ij',
    name: 'Ischio-jambiers (ij)',
    muscleGroup: 'Jambes',
    progressionMode: 'double',
    weightStep: 2.5,
    targetSets: 3,
    minReps: 8,
    maxReps: 10,
    notes: '3 séries entre 8 et 10 répétitions',
    weeks: {
      1: { status: 'completed', sets: uniformSets(3, 10, 20), notes: 'Import S1 (20 kg)' },
      2: { status: 'completed', sets: uniformSets(3, 10, 20), notes: 'Import S2 (20 kg)' },
      3: { status: 'completed', sets: uniformSets(3, 10, 30), notes: '2-3 séries en S3' },
      4: { status: 'completed', sets: uniformSets(3, 8, 30) },
      5: { status: 'completed', sets: uniformSets(3, 8, 30) },
    },
  },
  {
    slug: 'biceps',
    name: 'Biceps',
    muscleGroup: 'Bras',
    progressionMode: 'double',
    weightStep: 2,
    targetSets: 3,
    minReps: 6,
    maxReps: 10,
    notes: 'Curl haltères / barre — montée par paliers de 2 kg',
    weeks: {
      1: { status: 'completed', sets: uniformSets(3, 6, 8), notes: 'Import S1 (8 kg)' },
      2: { status: 'completed', sets: uniformSets(3, 6, 10), notes: 'Import S2 (10 kg)' },
      3: { status: 'completed', sets: uniformSets(3, 6, 10) },
      4: { status: 'completed', sets: uniformSets(3, 6, 14) },
    },
  },
  {
    slug: 'epaule-post',
    name: 'Épaule postérieure (oiseau)',
    muscleGroup: 'Épaules',
    progressionMode: 'double',
    weightStep: 1,
    targetSets: 3,
    minReps: 7,
    maxReps: 10,
    notes: '3 séries de 7 à 10 reps, incrément fin de 1 kg',
    weeks: {
      4: { status: 'completed', sets: uniformSets(3, 7, 6) },
      5: { status: 'completed', sets: uniformSets(3, 7, 6) },
    },
  },
  {
    slug: 'epaule-lat',
    name: 'Épaule latérale',
    muscleGroup: 'Épaules',
    progressionMode: 'double',
    weightStep: 1,
    targetSets: 3,
    minReps: 7,
    maxReps: 10,
    notes: 'Élévations latérales — 3 séries de 7 à 10 reps, +1 kg',
    weeks: {
      4: { status: 'completed', sets: uniformSets(3, 7, 6) },
      5: { status: 'completed', sets: uniformSets(3, 7, 6) },
    },
  },
  {
    slug: 'squat',
    name: 'Squat',
    muscleGroup: 'Jambes',
    progressionMode: 'linear',
    weightStep: 2,
    targetSets: 2,
    minReps: 10,
    maxReps: 10,
    notes: 'Progression linéaire +2 kg par semaine à 2×10',
    weeks: {
      4: { status: 'completed', sets: uniformSets(2, 10, 14) },
      5: { status: 'completed', sets: uniformSets(2, 10, 16) },
    },
  },
  {
    slug: 'triceps',
    name: 'Triceps',
    muscleGroup: 'Bras',
    progressionMode: 'double',
    weightStep: 1,
    targetSets: 3,
    minReps: 8,
    maxReps: 12,
    notes: 'À démarrer selon charge de référence',
    weeks: {
      4: { status: 'skipped', sets: [], notes: 'Import S4 (0)' },
    },
  },
];

export function makeExerciseId(ownerId: string, slug: string): string {
  const prefix = ownerId.slice(0, 12);
  return `${prefix}_ex_${slug}`;
}

export function makeLogId(ownerId: string, exerciseId: string, weekNumber: number): string {
  const prefix = ownerId.slice(0, 12);
  return `${prefix}_log_${exerciseId}_s${weekNumber}`.slice(0, 120);
}

export function buildSeedData(ownerId: string): {
  exercises: Exercise[];
  logs: WorkoutLog[];
} {
  const now = Date.now();
  const exercises: Exercise[] = [];
  const logs: WorkoutLog[] = [];

  EXCEL_PROGRAM_SPECS.forEach((spec, idx) => {
    const exerciseId = makeExerciseId(ownerId, spec.slug);
    exercises.push({
      id: exerciseId,
      ownerId,
      name: spec.name,
      muscleGroup: spec.muscleGroup,
      order: idx,
      progressionMode: spec.progressionMode,
      weightStep: spec.weightStep,
      targetSets: spec.targetSets,
      minReps: spec.minReps,
      maxReps: spec.maxReps,
      isBodyweight: Boolean(spec.isBodyweight),
      archived: false,
      notes: spec.notes ?? '',
      createdAt: now - (EXCEL_PROGRAM_SPECS.length - idx) * 1000,
      updatedAt: now,
    });

    Object.entries(spec.weeks).forEach(([weekStr, entry]) => {
      const weekNumber = Number(weekStr);
      logs.push({
        id: makeLogId(ownerId, exerciseId, weekNumber),
        ownerId,
        exerciseId,
        weekNumber,
        status: entry.status,
        sets: entry.sets,
        notes: entry.notes ?? '',
        updatedAt: now - (6 - weekNumber) * 60_000,
      });
    });
  });

  return { exercises, logs };
}

export const PREVIEW_DATA = buildSeedData('preview_demo');

export const MUSCLE_GROUPS = [
  'Pectoraux',
  'Dos',
  'Jambes',
  'Épaules',
  'Bras',
  'Abdos',
  'Full Body',
] as const;

export const WEIGHT_STEP_PRESETS = [0.5, 1, 1.25, 2, 2.5, 5] as const;
