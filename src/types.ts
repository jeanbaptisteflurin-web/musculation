export type ProgressionMode = 'double' | 'linear' | 'manual';

export type LogStatus = 'planned' | 'completed' | 'deload' | 'skipped';

export interface SetEntry {
  reps: number;
  weight: number;
}

export interface Exercise {
  id: string;
  ownerId: string;
  name: string;
  muscleGroup: string;
  order: number;
  progressionMode: ProgressionMode;
  weightStep: number;
  targetSets: number;
  minReps: number;
  maxReps: number;
  isBodyweight: boolean;
  archived: boolean;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutLog {
  id: string;
  ownerId: string;
  exerciseId: string;
  weekNumber: number;
  status: LogStatus;
  sets: SetEntry[];
  notes: string;
  updatedAt: number;
}

export interface LogStats {
  setCount: number;
  maxWeight: number;
  minWeight: number;
  avgReps: number;
  totalReps: number;
  totalVolume: number;
  estimated1RM: number;
  isUniform: boolean;
  uniformReps: number;
  uniformWeight: number;
  summaryLabel: string;
}

export interface ProgressionSuggestion {
  sets: SetEntry[];
  reason: string;
  actionType: 'increase_weight' | 'increase_reps' | 'consolidate' | 'manual' | 'initial';
}

export type TrendKind = 'pr' | 'up' | 'same' | 'down' | 'deload' | 'skipped' | 'new';

export interface ComparisonResult {
  trend: TrendKind;
  label: string;
  detail: string;
}
