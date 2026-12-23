import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  Dumbbell,
  ExternalLink,
  LayoutGrid,
  ListChecks,
  LogIn,
  LogOut,
  Plus,
  Sparkles,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedIframe,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  buildSeedData,
  makeLogId,
  PREVIEW_DATA,
} from './data/seedProgram';
import type { Exercise, LogStatus, SetEntry, WorkoutLog } from './types';
import {
  buildMatrixCsv,
  computeLogStats,
  computeSuggestion,
  findLatestCompletedLogBefore,
  formatKg,
} from './utils/progression';
import { ExerciseCard } from './components/ExerciseCard';
import { MatrixView } from './components/MatrixView';
import { AnalyticsView } from './components/AnalyticsView';
import {
  ExerciseModal,
  type ExerciseFormPayload,
} from './components/ExerciseModal';

type TabKey = 'session' | 'matrix' | 'analytics';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [exercises, setExercises] = useState<Exercise[]>(PREVIEW_DATA.exercises);
  const [logs, setLogs] = useState<WorkoutLog[]>(PREVIEW_DATA.logs);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('session');
  const [selectedWeek, setSelectedWeek] = useState<number>(5);
  const [muscleFilter, setMuscleFilter] = useState<string>('Tous');
  const [showArchived, setShowArchived] = useState(false);

  const [editingExercise, setEditingExercise] = useState<
    Exercise | 'new' | null
  >(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsStandaloneWindow, setNeedsStandaloneWindow] = useState<boolean>(
    () => isEmbeddedIframe()
  );

  const seededUidRef = useRef<string | null>(null);

  const flashToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  // Seed user's Firestore account with Musculation suivi.xlsx S1-S5 on first sign-in
  const seedUserIfEmpty = useCallback(
    async (uid: string): Promise<{ exercises: Exercise[]; logs: WorkoutLog[] } | null> => {
      if (seededUidRef.current === uid) return null;
      seededUidRef.current = uid;
      try {
        const existingSnap = await getDocs(
          query(collection(db, 'exercises'), where('ownerId', '==', uid))
        );
        if (!existingSnap.empty) {
          return null;
        }
        setSeeding(true);
        const seed = buildSeedData(uid);
        const exBatch = writeBatch(db);
        for (const ex of seed.exercises) {
          const { id, ...data } = ex;
          exBatch.set(doc(db, 'exercises', id), data);
        }
        await exBatch.commit();

        const CHUNK_SIZE = 8;
        for (let i = 0; i < seed.logs.length; i += CHUNK_SIZE) {
          const logBatch = writeBatch(db);
          for (const lg of seed.logs.slice(i, i + CHUNK_SIZE)) {
            const { id, ...data } = lg;
            logBatch.set(doc(db, 'workoutLogs', id), data);
          }
          await logBatch.commit();
        }
        flashToast('Programme S1–S5 importé sur ton compte Google');
        return seed;
      } catch (err) {
        seededUidRef.current = null;
        try {
          handleFirestoreError(err, OperationType.WRITE, 'exercises');
        } catch (wrapped) {
          setErrorMessage(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
        return null;
      } finally {
        setSeeding(false);
      }
    },
    [flashToast]
  );

  // Gate Firestore listeners strictly inside onAuthStateChanged
  useEffect(() => {
    let unsubExercises: (() => void) | null = null;
    let unsubLogs: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubExercises?.();
      unsubLogs?.();
      unsubExercises = null;
      unsubLogs = null;

      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        seededUidRef.current = null;
        setExercises(PREVIEW_DATA.exercises);
        setLogs(PREVIEW_DATA.logs);
        return;
      }

      setErrorMessage(null);
      void seedUserIfEmpty(currentUser.uid);

      const exQuery = query(
        collection(db, 'exercises'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubExercises = onSnapshot(
        exQuery,
        (snap) => {
          const list: Exercise[] = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Exercise, 'id'>) }))
            .sort((a, b) => a.order - b.order);
          if (list.length > 0 || !seeding) {
            setExercises(list);
          }
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'exercises');
          } catch (wrapped) {
            setErrorMessage(
              wrapped instanceof Error ? wrapped.message : String(wrapped)
            );
          }
        }
      );

      const logsQuery = query(
        collection(db, 'workoutLogs'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubLogs = onSnapshot(
        logsQuery,
        (snap) => {
          const list: WorkoutLog[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<WorkoutLog, 'id'>),
          }));
          setLogs(list);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'workoutLogs');
          } catch (wrapped) {
            setErrorMessage(
              wrapped instanceof Error ? wrapped.message : String(wrapped)
            );
          }
        }
      );
    });

    return () => {
      unsubAuth();
      unsubExercises?.();
      unsubLogs?.();
    };
  }, [seedUserIfEmpty, seeding]);

  // Deferred sign-in helper: never falls back to localStorage or guest arrays
  const ensureSignedIn = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const outcome = await signInWithGoogle();
    if (outcome.needsStandaloneWindow) {
      setNeedsStandaloneWindow(true);
    }
    if (outcome.errorMessage) {
      setErrorMessage(outcome.errorMessage);
    }
    if (outcome.user) {
      setErrorMessage(null);
      await seedUserIfEmpty(outcome.user.uid);
      return outcome.user;
    }
    return null;
  }, [seedUserIfEmpty]);

  // Resolve exercise ID for a freshly signed-in user if they clicked while viewing preview_demo
  const resolveExerciseIdForUser = (
    exercise: Exercise,
    uid: string
  ): string => {
    if (exercise.ownerId === uid) return exercise.id;
    const slug = exercise.id.replace(/^preview_demo_ex_/, '');
    return `${uid.slice(0, 12)}_ex_${slug}`;
  };

  // Available weeks sorted ascending
  const weeks = useMemo(() => {
    const set = new Set<number>([1, 2, 3, 4, 5, selectedWeek]);
    for (const l of logs) {
      if (l.weekNumber >= 1) set.add(l.weekNumber);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [logs, selectedWeek]);

  const activeExercises = useMemo(
    () =>
      exercises
        .filter((e) => (showArchived ? true : !e.archived))
        .sort((a, b) => a.order - b.order),
    [exercises, showArchived]
  );

  const muscleGroupsAvailable = useMemo(
    () => [
      'Tous',
      ...Array.from(new Set(activeExercises.map((e) => e.muscleGroup))),
    ],
    [activeExercises]
  );

  const filteredExercises = useMemo(
    () =>
      muscleFilter === 'Tous'
        ? activeExercises
        : activeExercises.filter((e) => e.muscleGroup === muscleFilter),
    [activeExercises, muscleFilter]
  );

  // Weekly KPIs for current selectedWeek
  const weekSummary = useMemo(() => {
    const activeIds = new Set(
      exercises.filter((e) => !e.archived).map((e) => e.id)
    );
    const currentLogs = logs.filter(
      (l) => l.weekNumber === selectedWeek && activeIds.has(l.exerciseId)
    );
    const completedCount = currentLogs.filter(
      (l) => l.status === 'completed' || l.status === 'deload'
    ).length;
    const totalVolume = currentLogs.reduce(
      (sum, l) =>
        l.status === 'skipped' ? sum : sum + computeLogStats(l).totalVolume,
      0
    );
    const totalSets = currentLogs.reduce(
      (sum, l) => (l.status === 'skipped' ? sum : sum + l.sets.length),
      0
    );
    return {
      completedCount,
      totalExercises: activeIds.size,
      totalVolume,
      totalSets,
    };
  }, [exercises, logs, selectedWeek]);

  // Write/update a workout log in Firestore
  const handleUpdateLog = async (
    exercise: Exercise,
    weekNumber: number,
    sets: SetEntry[],
    status: LogStatus,
    notes: string
  ) => {
    setSaving(true);
    try {
      const authedUser = await ensureSignedIn();
      if (!authedUser) return;

      const resolvedExId = resolveExerciseIdForUser(exercise, authedUser.uid);
      const logId = makeLogId(authedUser.uid, resolvedExId, weekNumber);
      const payload = {
        ownerId: authedUser.uid,
        exerciseId: resolvedExId,
        weekNumber,
        status,
        sets: sets.slice(0, 20).map((s) => ({
          reps: Math.min(200, Math.max(0, Math.round(s.reps))),
          weight: Math.min(1000, Math.max(0, Math.round(s.weight * 100) / 100)),
        })),
        notes: notes.slice(0, 500),
        updatedAt: Date.now(),
      };

      await setDoc(doc(db, 'workoutLogs', logId), payload);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'workoutLogs');
      } catch (wrapped) {
        setErrorMessage(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSaving(false);
    }
  };

  // Generate a new week (S+1) with automatic progressive overload targets
  const handleCreateNextWeek = async () => {
    setSaving(true);
    try {
      const authedUser = await ensureSignedIn();
      if (!authedUser) return;

      const nextWeek = weeks.length > 0 ? Math.max(...weeks) + 1 : 1;
      const exList = exercises.filter((e) => !e.archived);
      const now = Date.now();
      const CHUNK_SIZE = 8;

      for (let i = 0; i < exList.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        for (const ex of exList.slice(i, i + CHUNK_SIZE)) {
          const resolvedExId = resolveExerciseIdForUser(ex, authedUser.uid);
          const prevLog = findLatestCompletedLogBefore(logs, ex.id, nextWeek);
          const suggestion = computeSuggestion(ex, prevLog);
          const logId = makeLogId(authedUser.uid, resolvedExId, nextWeek);

          batch.set(doc(db, 'workoutLogs', logId), {
            ownerId: authedUser.uid,
            exerciseId: resolvedExId,
            weekNumber: nextWeek,
            status: 'planned' as LogStatus,
            sets: suggestion.sets,
            notes: '',
            updatedAt: now,
          });
        }
        await batch.commit();
      }
      setSelectedWeek(nextWeek);
      setActiveTab('session');
      flashToast(`Semaine S${nextWeek} générée avec objectifs progressifs`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'workoutLogs');
      } catch (wrapped) {
        setErrorMessage(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSaving(false);
    }
  };

  // Create or update an exercise
  const handleSaveExercise = async (
    payload: ExerciseFormPayload,
    existingId?: string
  ) => {
    setSaving(true);
    try {
      const authedUser = await ensureSignedIn();
      if (!authedUser) return;

      const now = Date.now();
      if (existingId) {
        const existing = exercises.find((e) => e.id === existingId);
        const resolvedId = existing
          ? resolveExerciseIdForUser(existing, authedUser.uid)
          : existingId;
        await updateDoc(doc(db, 'exercises', resolvedId), {
          ...payload,
          updatedAt: now,
        });
        flashToast(`Règles mises à jour pour ${payload.name}`);
      } else {
        const slug = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const newId = `${authedUser.uid.slice(0, 12)}_ex_${slug}`;
        const maxOrder = exercises.reduce((m, e) => Math.max(m, e.order), -1);
        await setDoc(doc(db, 'exercises', newId), {
          ownerId: authedUser.uid,
          ...payload,
          order: Math.min(500, maxOrder + 1),
          archived: false,
          createdAt: now,
          updatedAt: now,
        });
        flashToast(`Exercice « ${payload.name} » ajouté`);
      }
      setEditingExercise(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'exercises');
      } catch (wrapped) {
        setErrorMessage(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (exercise: Exercise) => {
    setSaving(true);
    try {
      const authedUser = await ensureSignedIn();
      if (!authedUser) return;
      const resolvedId = resolveExerciseIdForUser(exercise, authedUser.uid);
      await updateDoc(doc(db, 'exercises', resolvedId), {
        archived: !exercise.archived,
        updatedAt: Date.now(),
      });
      flashToast(
        exercise.archived
          ? `${exercise.name} restauré`
          : `${exercise.name} archivé`
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, 'exercises');
      } catch (wrapped) {
        setErrorMessage(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExercise = async (exercise: Exercise) => {
    setSaving(true);
    try {
      const authedUser = await ensureSignedIn();
      if (!authedUser) return;
      const resolvedId = resolveExerciseIdForUser(exercise, authedUser.uid);
      const relatedLogs = logs.filter((l) => l.exerciseId === resolvedId);
      const batch = writeBatch(db);
      for (const lg of relatedLogs) {
        batch.delete(doc(db, 'workoutLogs', lg.id));
      }
      await batch.commit();
      await deleteDoc(doc(db, 'exercises', resolvedId));
      flashToast(`${exercise.name} supprimé`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, 'exercises');
      } catch (wrapped) {
        setErrorMessage(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleMoveOrder = async (
    exercise: Exercise,
    direction: 'up' | 'down'
  ) => {
    const sorted = [...exercises].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((e) => e.id === exercise.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;

    setSaving(true);
    try {
      const authedUser = await ensureSignedIn();
      if (!authedUser) return;

      const a = sorted[idx];
      const b = sorted[swapIdx];
      const batch = writeBatch(db);
      batch.update(doc(db, 'exercises', resolveExerciseIdForUser(a, authedUser.uid)), {
        order: b.order,
        updatedAt: Date.now(),
      });
      batch.update(doc(db, 'exercises', resolveExerciseIdForUser(b, authedUser.uid)), {
        order: a.order,
        updatedAt: Date.now(),
      });
      await batch.commit();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, 'exercises');
      } catch (wrapped) {
        setErrorMessage(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildMatrixCsv(exercises, logs, weeks);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `musculation-suivi-S1-S${Math.max(...weeks)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flashToast('Export CSV téléchargé (compatible Excel)');
  };

  const handleSelectMatrixCell = (exerciseId: string, weekNumber: number) => {
    setSelectedWeek(weekNumber);
    setMuscleFilter('Tous');
    setActiveTab('session');
    window.setTimeout(() => {
      const el = document.getElementById(`exercise-card-${exerciseId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const editingIndex =
    editingExercise && editingExercise !== 'new'
      ? exercises.findIndex((e) => e.id === editingExercise.id)
      : -1;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-16">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-zinc-50 truncate">
                Surcharge Progressive
              </h1>
              <p className="text-[11px] text-zinc-400 truncate hidden sm:block">
                Suivi hebdomadaire · modulation poids & séries par exercice
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
              title="Exporter le tableau au format CSV pour Excel"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            {user ? (
              <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/90 pl-2 pr-1.5 py-1">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Profil'}
                    className="h-6 w-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="h-6 w-6 rounded-full bg-emerald-600 text-[11px] font-bold flex items-center justify-center">
                    {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
                  </div>
                )}
                <span className="text-xs font-medium text-zinc-200 max-w-[120px] truncate hidden md:inline">
                  {user.displayName ?? user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
                  title="Se déconnecter"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void ensureSignedIn()}
                disabled={!authReady}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                Connexion Google
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-6xl px-4 pb-2.5 flex items-center justify-between gap-3 overflow-x-auto">
          <nav className="inline-flex rounded-xl bg-zinc-900 p-1 border border-zinc-800/80">
            {(
              [
                { id: 'session', label: 'Séance & Semaine', icon: ListChecks },
                { id: 'matrix', label: 'Tableau S1 → Sn', icon: LayoutGrid },
                { id: 'analytics', label: 'Graphiques & PR', icon: BarChart3 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-zinc-800 text-emerald-300 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setEditingExercise('new')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            Exercice
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5 space-y-5">
        {/* Guest preview info banner */}
        {authReady && !user && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
            <div className="flex items-start gap-2.5">
              <Sparkles className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold">
                  Aperçu pré-rempli avec ton suivi S1–S5.
                </strong>{' '}
                Connecte-toi avec ton compte Google pour enregistrer tes
                modifications, générer la semaine S6 et synchroniser ton
                programme sur téléphone et ordinateur.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void ensureSignedIn()}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Se connecter avec Google
              </button>
              {needsStandaloneWindow && (
                <a
                  href={getStandaloneUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-zinc-950/60 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-zinc-900"
                >
                  Ouvrir dans le navigateur
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Standalone browser sign-in fallback when popup blocked or inside iframe */}
        {errorMessage && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span className="break-words">{errorMessage}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {needsStandaloneWindow && !user && (
                <a
                  href={getStandaloneUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-800"
                >
                  Open in Browser to Sign In
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-300 hover:text-rose-100 font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        )}

        {/* Toast feedback */}
        {statusMessage && (
          <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-zinc-900/95 px-4 py-2.5 text-xs font-semibold text-emerald-300 shadow-2xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {statusMessage}
          </div>
        )}

        {/* TAB 1: SESSION / CURRENT WEEK VIEW */}
        {activeTab === 'session' && (
          <div className="space-y-4">
            {/* Week Bar & Summary */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3.5 sm:p-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedWeek((w) => Math.max(1, w - 1))
                  }
                  disabled={selectedWeek <= 1}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 text-zinc-100 cursor-pointer"
                  aria-label="Semaine précédente"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <div className="flex items-center gap-1.5 overflow-x-auto max-w-[230px] sm:max-w-md py-0.5">
                  {weeks.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setSelectedWeek(w)}
                      className={`rounded-xl px-3 py-2 font-mono-num text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                        selectedWeek === w
                          ? 'bg-emerald-600 text-white'
                          : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                      }`}
                    >
                      S{w}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedWeek((w) => w + 1)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 cursor-pointer"
                  aria-label="Semaine suivante"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-zinc-500 block text-[10px] uppercase">
                      Validés
                    </span>
                    <span className="font-mono-num font-bold text-zinc-100">
                      {weekSummary.completedCount}/{weekSummary.totalExercises}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[10px] uppercase">
                      Séries
                    </span>
                    <span className="font-mono-num font-bold text-zinc-100">
                      {weekSummary.totalSets}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[10px] uppercase">
                      Volume S{selectedWeek}
                    </span>
                    <span className="font-mono-num font-bold text-emerald-400">
                      {formatKg(weekSummary.totalVolume)} kg
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCreateNextWeek()}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Nouvelle semaine S{Math.max(...weeks) + 1}
                </button>
              </div>
            </div>

            {/* Muscle group filters */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {muscleGroupsAvailable.map((m) => (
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

              {exercises.some((e) => e.archived) && (
                <label className="inline-flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  Afficher les archivés
                </label>
              )}
            </div>

            {/* Exercise Cards Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredExercises.map((ex) => {
                const exLogs = logs.filter((l) => l.exerciseId === ex.id);
                const curLog = exLogs.find(
                  (l) => l.weekNumber === selectedWeek
                );
                const prevLog = findLatestCompletedLogBefore(
                  exLogs,
                  ex.id,
                  selectedWeek
                );

                return (
                  <div key={ex.id} id={`exercise-card-${ex.id}`}>
                    <ExerciseCard
                      exercise={ex}
                      weekNumber={selectedWeek}
                      currentLog={curLog}
                      previousLog={prevLog}
                      allExerciseLogs={exLogs}
                      saving={saving || seeding}
                      onUpdateLog={(exercise, wk, sets, st, nt) =>
                        void handleUpdateLog(exercise, wk, sets, st, nt)
                      }
                      onOpenSettings={(exercise) =>
                        setEditingExercise(exercise)
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: MATRIX VIEW */}
        {activeTab === 'matrix' && (
          <MatrixView
            exercises={exercises}
            logs={logs}
            weeks={weeks}
            onSelectCell={handleSelectMatrixCell}
            onCreateNextWeek={() => void handleCreateNextWeek()}
            onOpenExerciseSettings={(ex) => setEditingExercise(ex)}
          />
        )}

        {/* TAB 3: ANALYTICS VIEW */}
        {activeTab === 'analytics' && (
          <AnalyticsView exercises={exercises} logs={logs} />
        )}
      </main>

      {/* Exercise Create / Settings Modal */}
      {editingExercise && (
        <ExerciseModal
          exercise={editingExercise === 'new' ? null : editingExercise}
          canMoveUp={editingIndex > 0}
          canMoveDown={
            editingIndex >= 0 && editingIndex < exercises.length - 1
          }
          onClose={() => setEditingExercise(null)}
          onSave={(payload, existingId) =>
            void handleSaveExercise(payload, existingId)
          }
          onDelete={(ex) => void handleDeleteExercise(ex)}
          onToggleArchive={(ex) => void handleToggleArchive(ex)}
          onMoveOrder={(ex, dir) => void handleMoveOrder(ex, dir)}
        />
      )}
    </div>
  );
};

export default App;
