import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { FitnessGoal, FitnessLogInput, FitnessProfileInput } from "@shared/schemas";
import { addDaysISO } from "@shared/time";
import type { FitnessData, FitnessLog, FitnessProfile } from "@shared/types";
import { api, errorMessage } from "@/lib/api";

// ---------------------------------------------------------------------------
// Server data
// ---------------------------------------------------------------------------

const KEY = ["fitness"] as const;

export function useFitness() {
  return useQuery({ queryKey: KEY, queryFn: () => api.get<FitnessData>("/fitness") });
}

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: FitnessProfileInput) => api.patch<FitnessProfile>("/fitness/profile", input),
    onSuccess: (profile) => {
      qc.setQueryData<FitnessData>(KEY, (d) => (d ? { ...d, profile } : d));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}

export function useSaveLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ date, ...input }: FitnessLogInput & { date: string }) => api.patch<FitnessLog>(`/fitness/logs/${date}`, input),
    onSuccess: (log) => {
      qc.setQueryData<FitnessData>(KEY, (d) => {
        if (!d) return d;
        const logs = [...d.logs.filter((l) => l.date !== log.date), log].sort((a, b) => a.date.localeCompare(b.date));
        return { ...d, logs };
      });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}

export function useDeleteLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (date: string) => api.delete(`/fitness/logs/${date}`),
    onSuccess: (_r, date) => {
      qc.setQueryData<FitnessData>(KEY, (d) => (d ? { ...d, logs: d.logs.filter((l) => l.date !== date) } : d));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}

// ---------------------------------------------------------------------------
// Labels & formatting
// ---------------------------------------------------------------------------

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  lose_fat: "Lose fat",
  build_muscle: "Build muscle",
  maintain: "Maintain / recomp",
};

export const fmt = {
  kg: (v: number | null | undefined) => (v == null ? "—" : `${v.toFixed(1)} kg`),
  num: (v: number | null | undefined, digits = 0) =>
    v == null ? "—" : v.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits }),
  in: (v: number | null | undefined) => (v == null ? "—" : `${v.toFixed(1)}″`),
  h: (v: number | null | undefined) => (v == null ? "—" : `${v.toFixed(1)} h`),
};

// ---------------------------------------------------------------------------
// Weeks (Week 1 starts on the start date, like the FitnessOS sheet)
// ---------------------------------------------------------------------------

export interface Week {
  index: number; // 1-based
  from: string;
  to: string;
  days: { date: string; log: FitnessLog | undefined }[];
  loggedDays: number;
  avgWeight: number | null;
  avgCalories: number | null;
  avgProtein: number | null;
  avgSteps: number | null;
  avgSleep: number | null;
  workouts: number;
  /** Last waist measurement taken in the week. */
  upperWaist: number | null;
  lowerWaist: number | null;
}

const avg = (xs: (number | null | undefined)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const last = (xs: (number | null | undefined)[]) => {
  for (let i = xs.length - 1; i >= 0; i--) if (typeof xs[i] === "number") return xs[i] as number;
  return null;
};

/** The first day of the journey: the start date, or the first log, or today. */
export function journeyStart(profile: FitnessProfile | null, logs: FitnessLog[], today: string): string {
  return profile?.startDate ?? logs[0]?.date ?? today;
}

export function buildWeeks(profile: FitnessProfile | null, logs: FitnessLog[], today: string): Week[] {
  const start = journeyStart(profile, logs, today);
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const lastLog = logs.at(-1)?.date ?? today;
  const end = lastLog > today ? lastLog : today;
  const weeks: Week[] = [];
  for (let from = start, i = 1; from <= end; from = addDaysISO(from, 7), i++) {
    const days = Array.from({ length: 7 }, (_, k) => {
      const date = addDaysISO(from, k);
      return { date, log: byDate.get(date) };
    });
    const ls = days.map((d) => d.log);
    weeks.push({
      index: i,
      from,
      to: addDaysISO(from, 6),
      days,
      loggedDays: ls.filter(Boolean).length,
      avgWeight: avg(ls.map((l) => l?.weight)),
      avgCalories: avg(ls.map((l) => l?.calories)),
      avgProtein: avg(ls.map((l) => l?.protein)),
      avgSteps: avg(ls.map((l) => l?.steps)),
      avgSleep: avg(ls.map((l) => l?.sleep)),
      workouts: ls.filter((l) => l?.workout).length,
      upperWaist: last(ls.map((l) => l?.upperWaist)),
      lowerWaist: last(ls.map((l) => l?.lowerWaist)),
    });
    if (i > 520) break; // ten years is plenty
  }
  return weeks;
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

export type Verdict = "good" | "bad" | "neutral";

export interface Progress {
  startWeight: number | null;
  nowWeight: number | null; // latest weekly average
  change: number | null; // now - start
  changeLabel: string;
  changeVerdict: Verdict;
  offWeek: boolean;
  /** kg per week over the last few weekly averages. */
  ratePerWeek: number | null;
  weeksToGoal: number | null;
  upper: { start: number | null; now: number | null; change: number | null };
  lower: { start: number | null; now: number | null; change: number | null };
  streak: number;
  totalWorkouts: number;
  daysLogged: number;
}

export function computeProgress(profile: FitnessProfile | null, logs: FitnessLog[], weeks: Week[], today: string): Progress {
  const goal: FitnessGoal = (profile?.goal as FitnessGoal) ?? "lose_fat";
  const weighed = weeks.filter((w) => w.avgWeight != null);
  const startWeight = profile?.startWeight ?? logs.find((l) => l.weight != null)?.weight ?? null;
  const nowWeight = weighed.at(-1)?.avgWeight ?? null;
  const change = startWeight != null && nowWeight != null ? nowWeight - startWeight : null;

  let changeLabel = goal === "build_muscle" ? "Gained so far" : goal === "lose_fat" ? "Lost so far" : "Change so far";
  let changeVerdict: Verdict = "neutral";
  if (change != null) {
    if (goal === "lose_fat") {
      changeLabel = change <= 0 ? "Lost so far" : "Up so far";
      changeVerdict = change <= 0 ? "good" : "bad";
    } else if (goal === "build_muscle") {
      changeLabel = change >= 0 ? "Gained so far" : "Down so far";
      changeVerdict = change >= 0 ? "good" : "bad";
    } else {
      changeVerdict = Math.abs(change) <= 1.5 ? "good" : "bad";
    }
  }

  // An "off week": the newest weekly average moved the wrong way (sheet: Progress!M16).
  let offWeek = false;
  if (weighed.length >= 2) {
    const [a, b] = [weighed.at(-2)!.avgWeight!, weighed.at(-1)!.avgWeight!];
    if (goal === "lose_fat") offWeek = b > a;
    else if (goal === "build_muscle") offWeek = b < a;
  }

  // Trend over the last (up to) 4 weekly averages: least-squares slope.
  let ratePerWeek: number | null = null;
  const recent = weighed.slice(-4);
  if (recent.length >= 2) {
    const xs = recent.map((w) => w.index);
    const ys = recent.map((w) => w.avgWeight!);
    const mx = avg(xs)!;
    const my = avg(ys)!;
    const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
    const den = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    ratePerWeek = den ? num / den : null;
  }
  const goalWeight = profile?.goalWeight ?? null;
  let weeksToGoal: number | null = null;
  if (goalWeight != null && nowWeight != null && ratePerWeek && Math.abs(ratePerWeek) > 0.01) {
    const w = (goalWeight - nowWeight) / ratePerWeek;
    if (w > 0 && w < 520) weeksToGoal = w;
  }

  const waist = (startV: number | null | undefined, key: "upperWaist" | "lowerWaist") => {
    const now = last(logs.map((l) => l[key]));
    const start = startV ?? logs.find((l) => l[key] != null)?.[key] ?? null;
    return { start, now, change: start != null && now != null ? now - start : null };
  };

  // Streak: consecutive logged days ending today (or yesterday, if today isn't logged yet).
  const dates = new Set(logs.map((l) => l.date));
  let d = dates.has(today) ? today : addDaysISO(today, -1);
  let streak = 0;
  while (dates.has(d)) {
    streak++;
    d = addDaysISO(d, -1);
  }

  return {
    startWeight,
    nowWeight,
    change,
    changeLabel,
    changeVerdict,
    offWeek,
    ratePerWeek,
    weeksToGoal,
    upper: waist(profile?.startUpperWaist, "upperWaist"),
    lower: waist(profile?.startLowerWaist, "lowerWaist"),
    streak,
    totalWorkouts: logs.filter((l) => l.workout).length,
    daysLogged: logs.length,
  };
}

/** Is a week's average on target? Calories depend on the goal; the rest are "at least". */
export function targetVerdict(
  metric: "calories" | "protein" | "steps" | "sleep" | "workouts",
  value: number | null,
  target: number | null | undefined,
  goal: FitnessGoal,
): Verdict {
  if (value == null || !target) return "neutral";
  switch (metric) {
    case "calories":
      if (goal === "lose_fat") return value <= target * 1.05 ? "good" : "bad";
      if (goal === "build_muscle") return value >= target * 0.95 ? "good" : "bad";
      return Math.abs(value - target) <= target * 0.1 ? "good" : "bad";
    case "sleep":
      return value >= target - 0.25 ? "good" : "bad";
    case "workouts":
      return value >= target ? "good" : "bad";
    default:
      return value >= target * 0.9 ? "good" : "bad";
  }
}
