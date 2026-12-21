import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { addDaysISO } from "@shared/time";
import type { FitnessLog, FitnessProfile } from "@shared/types";
import { formatDay } from "@/lib/dates";
import { AXIS, ChartTooltip, GRID } from "../analytics/charts";
import { fmt, type Week } from "./data";

const TREND = "var(--brand)";
const DAILY = "var(--chart-1)";
const UPPER = "var(--chart-1)";
const LOWER = "var(--chart-2)";
const REF = "var(--muted-foreground)";

const dayTick = (d: string) => formatDay(d, "MMM d");

function eachDate(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDaysISO(d, 1)) out.push(d);
  return out;
}

/** Pad the data range and land on whole numbers, so tick labels are exact. */
const wholeDomain = ([min, max]: readonly number[]): [number, number] => [Math.floor(min - 0.5), Math.ceil(max + 0.5)];
const refLabel = (text: string) => ({ value: text, position: "insideTopRight" as const, fontSize: 10, fill: "var(--muted-foreground)" });

// ---------------------------------------------------------------------------
// Weight: daily weigh-ins as dots, 7-day average as the line
// ---------------------------------------------------------------------------

export function WeightChart({ logs, profile, from, to }: { logs: FitnessLog[]; profile: FitnessProfile | null; from: string; to: string }) {
  const data = useMemo(() => {
    const byDate = new Map(logs.map((l) => [l.date, l.weight]));
    return eachDate(from, to).map((date) => {
      const window: number[] = [];
      for (let k = 0; k < 7; k++) {
        const w = byDate.get(addDaysISO(date, -k));
        if (w != null) window.push(w);
      }
      const weight = byDate.get(date) ?? null;
      return { date, weight, trend: window.length ? Math.round((window.reduce((a, b) => a + b, 0) / window.length) * 100) / 100 : null };
    });
  }, [logs, from, to]);

  if (!data.some((d) => d.weight != null)) return <ChartEmpty text="Log your morning weight to see your trend." />;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="0" vertical={false} />
        <XAxis dataKey="date" tickFormatter={dayTick} tick={AXIS} tickLine={false} axisLine={false} minTickGap={28} />
        <YAxis domain={wholeDomain} allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={44} />
        {profile?.startWeight != null ? <ReferenceLine y={profile.startWeight} stroke={REF} strokeDasharray="4 4" label={refLabel(`Start ${fmt.kg(profile.startWeight)}`)} /> : null}
        {profile?.goalWeight != null ? <ReferenceLine y={profile.goalWeight} stroke="var(--success)" strokeDasharray="4 4" label={refLabel(`Goal ${fmt.kg(profile.goalWeight)}`)} /> : null}
        <Tooltip
          cursor={{ stroke: "var(--border)" }}
          content={<ChartTooltip labelFormat={(l) => formatDay(l, "EEE, MMM d")} valueFormat={(v) => fmt.kg(v)} />}
        />
        <Line dataKey="weight" name="Weigh-in" stroke="none" isAnimationActive={false} dot={{ r: 3, fill: DAILY, stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 5 }} />
        <Line dataKey="trend" name="7-day average" stroke={TREND} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// A daily metric as bars, with the target as a dashed line
// ---------------------------------------------------------------------------

export type DailyMetric = "calories" | "protein" | "steps" | "sleep";
export const METRIC_META: Record<DailyMetric, { label: string; unit: string; format: (v: number) => string }> = {
  calories: { label: "Calories", unit: "kcal", format: (v) => `${fmt.num(v)} kcal` },
  protein: { label: "Protein", unit: "g", format: (v) => `${fmt.num(v)} g` },
  steps: { label: "Steps", unit: "", format: (v) => fmt.num(v) },
  sleep: { label: "Sleep", unit: "h", format: (v) => fmt.h(v) },
};

export function DailyMetricChart({ logs, metric, target, from, to }: { logs: FitnessLog[]; metric: DailyMetric; target: number | null | undefined; from: string; to: string }) {
  const meta = METRIC_META[metric];
  const data = useMemo(() => {
    const byDate = new Map(logs.map((l) => [l.date, l[metric]]));
    return eachDate(from, to).map((date) => ({ date, value: byDate.get(date) ?? null }));
  }, [logs, metric, from, to]);

  if (!data.some((d) => d.value != null)) return <ChartEmpty text={`No ${meta.label.toLowerCase()} logged in this period.`} />;
  const avgValue = (() => {
    const v = data.map((d) => d.value).filter((x): x is number => x != null);
    return v.reduce((a, b) => a + b, 0) / v.length;
  })();
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-brand" /> {meta.label} per day · average {meta.format(avgValue)}
        </span>
        {target ? <LineKey color={REF} label={`Target ${meta.format(target)}`} dashed /> : null}
      </div>
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -8 }} barCategoryGap={2}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={dayTick} tick={AXIS} tickLine={false} axisLine={false} minTickGap={28} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))} />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          content={<ChartTooltip labelFormat={(l) => formatDay(l, "EEE, MMM d")} valueFormat={(v) => meta.format(v)} />}
        />
        <Bar dataKey="value" name={meta.label} fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
        {target ? <ReferenceLine y={target} stroke={REF} strokeWidth={1.5} strokeDasharray="5 3" ifOverflow="extendDomain" /> : null}
      </BarChart>
    </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Waist: upper (solid) and lower (dashed), weekly, starting from the setup numbers
// ---------------------------------------------------------------------------

export function WaistChart({ weeks, profile }: { weeks: Week[]; profile: FitnessProfile | null }) {
  const data = useMemo(() => {
    const rows: { label: string; upper: number | null; lower: number | null }[] = [];
    if (profile?.startUpperWaist != null || profile?.startLowerWaist != null)
      rows.push({ label: "Start", upper: profile?.startUpperWaist ?? null, lower: profile?.startLowerWaist ?? null });
    for (const w of weeks) if (w.upperWaist != null || w.lowerWaist != null) rows.push({ label: `W${w.index}`, upper: w.upperWaist, lower: w.lowerWaist });
    return rows;
  }, [weeks, profile]);

  if (data.length < 1) return <ChartEmpty text="Measure your waist once a week to see it here." />;
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-muted-foreground">
        <LineKey color={UPPER} label="Upper waist" />
        <LineKey color={LOWER} label="Lower waist" dashed />
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis domain={wholeDomain} allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={40} />
          <Tooltip cursor={{ stroke: "var(--border)" }} content={<ChartTooltip valueFormat={(v) => `${v.toFixed(1)} in`} />} />
          <Line dataKey="upper" name="Upper waist" stroke={UPPER} strokeWidth={2} connectNulls dot={{ r: 4, fill: UPPER, stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
          <Line dataKey="lower" name="Lower waist" stroke={LOWER} strokeWidth={2} strokeDasharray="6 4" connectNulls dot={{ r: 4, fill: LOWER, stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function LineKey({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg width="18" height="6" aria-hidden>
        <line x1="0" y1="3" x2="18" y2="3" stroke={color} strokeWidth="2" strokeDasharray={dashed ? "5 3" : undefined} />
      </svg>
      {label}
    </span>
  );
}

export function ChartEmpty({ text }: { text: string }) {
  return <div className="flex h-[200px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">{text}</div>;
}
