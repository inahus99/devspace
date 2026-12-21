import {
  AlertCircle, CalendarCheck, CheckCircle2, ChevronDown, ChevronRight, Dumbbell, Flame, Footprints, Moon, Pencil, Plus, Ruler,
  Save, Scale, Settings2, Target, TrendingDown, TrendingUp, Utensils,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import type { FitnessGoal } from "@shared/schemas";
import { addDaysISO } from "@shared/time";
import type { FitnessLog, FitnessProfile } from "@shared/types";
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Section } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatDay, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { DailyMetricChart, type DailyMetric, METRIC_META, WaistChart, WeightChart } from "./charts";
import {
  buildWeeks, computeProgress, fmt, GOAL_LABELS, journeyStart, type Progress, targetVerdict, useFitness, useSaveProfile,
  type Verdict, type Week,
} from "./data";
import { LogDialog, LogForm, SetupDialog } from "./forms";

type Range = "4w" | "12w" | "all";

export default function FitnessPage() {
  const { data, isLoading, error, refetch } = useFitness();
  const [setupOpen, setSetupOpen] = useState(false);
  const [logDate, setLogDate] = useState<string | null>(null);
  const [range, setRange] = useState<Range>("4w");
  const [metric, setMetric] = useState<DailyMetric>("calories");
  const today = todayISO();

  useEffect(() => {
    document.title = "Fitness · DevSpace";
  }, []);

  const profile = data?.profile ?? null;
  const logs = useMemo(() => data?.logs ?? [], [data?.logs]);
  const logMap = useMemo(() => new Map(logs.map((l) => [l.date, l])), [logs]);
  const weeks = useMemo(() => buildWeeks(profile, logs, today), [profile, logs, today]);
  const progress = useMemo(() => computeProgress(profile, logs, weeks, today), [profile, logs, weeks, today]);
  const goal: FitnessGoal = (profile?.goal as FitnessGoal) ?? "lose_fat";
  const start = journeyStart(profile, logs, today);
  const currentWeek = weeks.find((w) => w.from <= today && today <= w.to) ?? weeks.at(-1);

  const to = logs.at(-1)?.date && logs.at(-1)!.date > today ? logs.at(-1)!.date : today;
  const rangeFrom = range === "all" ? start : maxDate(start, addDaysISO(to, range === "4w" ? -27 : -83));

  if (isLoading)
    return (
      <Page wide>
        <LoadingRows rows={8} />
      </Page>
    );
  if (error)
    return (
      <Page wide>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </Page>
    );

  const isNew = !profile && logs.length === 0;
  const dayNumber = today >= start ? Math.round((Date.parse(today) - Date.parse(start)) / 86_400_000) + 1 : null;

  return (
    <Page wide>
      <PageHeader
        title="Fitness"
        icon={
          <span className="mt-1 flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Dumbbell className="size-5" />
          </span>
        }
        description={
          isNew
            ? "Track your weight, food, steps, sleep and training — your weekly averages and progress fill in by themselves."
            : [
                GOAL_LABELS[goal],
                currentWeek ? `Week ${currentWeek.index}` : null,
                dayNumber ? `Day ${dayNumber}` : profile?.startDate ? `Starts ${formatDay(profile.startDate, "EEE, MMM d")}` : null,
              ]
                .filter(Boolean)
                .join(" · ")
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setSetupOpen(true)}>
              <Settings2 /> {profile ? "Goal & targets" : "Set up"}
            </Button>
            <Button size="sm" onClick={() => setLogDate(today)}>
              <Plus /> Log a day
            </Button>
          </>
        }
      />

      {isNew ? (
        <EmptyState
          icon={Dumbbell}
          title="Start your fitness journey"
          description="Set your goal, starting weight and daily targets. Then spend two minutes a day logging — the dashboard works out everything else."
          action={
            <Button onClick={() => setSetupOpen(true)}>
              <Settings2 /> Set up your goal
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <ProgressTiles progress={progress} profile={profile} goal={goal} />
          {progress.offWeek ? (
            <p className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm">
              <AlertCircle className="size-4 shrink-0 text-warning" />
              Your weekly average moved the other way this week. One off week is normal — the monthly trend matters more.
            </p>
          ) : null}

          <Section
            title={
              <span className="flex items-center gap-2">
                <CalendarCheck className="size-3.5 text-muted-foreground" /> Today · {formatDay(today, "EEE, MMM d")}
                {logMap.has(today) ? <span className="rounded-full bg-success/12 px-2 py-px text-2xs font-medium text-success">Logged</span> : null}
              </span>
            }
          >
            <LogForm date={today} log={logMap.get(today)} compact />
          </Section>

          <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
            <Section
              title="Weight trend"
              action={<RangePicker value={range} onChange={setRange} />}
              className="min-w-0"
            >
              <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-chart-1" /> Daily weigh-in
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded-full bg-brand" /> 7-day average
                </span>
              </div>
              <WeightChart logs={logs} profile={profile} from={rangeFrom} to={to} />
            </Section>
            <WeekTargets week={currentWeek} profile={profile} goal={goal} progress={progress} />
          </div>

          <Section
            title="Daily numbers"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <ToggleGroup type="single" value={metric} onValueChange={(v) => v && setMetric(v as DailyMetric)} variant="outline" size="sm" aria-label="Metric">
                  {(Object.keys(METRIC_META) as DailyMetric[]).map((m) => (
                    <ToggleGroupItem key={m} value={m} className="px-2.5 text-xs">
                      {METRIC_META[m].label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                <RangePicker value={range} onChange={setRange} />
              </div>
            }
          >
            <DailyMetricChart
              logs={logs}
              metric={metric}
              from={rangeFrom}
              to={to}
              target={
                metric === "calories" ? profile?.targetCalories : metric === "protein" ? profile?.targetProtein : metric === "steps" ? profile?.targetSteps : profile?.targetSleep
              }
            />
          </Section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Waist (inches)">
              <WaistChart weeks={weeks} profile={profile} />
            </Section>
            <Section title="Workout consistency">
              <WorkoutGrid weeks={weeks} today={today} target={profile?.targetTrainingDays} onOpen={setLogDate} />
            </Section>
          </div>

          <WeeklySummary weeks={weeks} today={today} profile={profile} onOpenDay={setLogDate} />

          <Plans profile={profile} />
        </div>
      )}

      <SetupDialog open={setupOpen} onOpenChange={setSetupOpen} profile={profile} />
      <LogDialog date={logDate} logs={logMap} onClose={() => setLogDate(null)} />
    </Page>
  );
}

const maxDate = (a: string, b: string) => (a > b ? a : b);

function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as Range)} variant="outline" size="sm" aria-label="Time range">
      <ToggleGroupItem value="4w" className="px-2.5 text-xs">4 weeks</ToggleGroupItem>
      <ToggleGroupItem value="12w" className="px-2.5 text-xs">12 weeks</ToggleGroupItem>
      <ToggleGroupItem value="all" className="px-2.5 text-xs">All</ToggleGroupItem>
    </ToggleGroup>
  );
}

// ---------------------------------------------------------------------------
// Headline numbers
// ---------------------------------------------------------------------------

function Tile({ label, value, hint, icon: Icon, verdict }: { label: string; value: ReactNode; hint?: ReactNode; icon: typeof Scale; verdict?: Verdict }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3.5 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{label}</span>
        <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary ring-1 ring-primary/10">
          <Icon className="size-3.5" />
        </span>
      </div>
      <div className="mt-1.5 text-[26px] leading-8 font-semibold tracking-tight tabular">{value}</div>
      {hint ? (
        <div
          className={cn(
            "mt-0.5 flex items-center gap-1 text-xs",
            verdict === "good" ? "text-success" : verdict === "bad" ? "text-warning" : "text-muted-foreground",
          )}
        >
          {hint}
        </div>
      ) : null}
    </div>
  );
}

const signed = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(digits)}`;

function ProgressTiles({ progress: p, profile, goal }: { progress: Progress; profile: FitnessProfile | null; goal: FitnessGoal }) {
  const VerdictIcon = p.change != null && p.change < 0 ? TrendingDown : TrendingUp;
  const waistHint = (w: Progress["upper"]) =>
    w.change == null ? (w.start != null ? `Start ${fmt.in(w.start)}` : "Not measured yet") : `${signed(w.change)} in since start (${fmt.in(w.start)})`;
  const waistVerdict = (w: Progress["upper"]): Verdict =>
    w.change == null ? "neutral" : goal === "build_muscle" ? "neutral" : w.change <= 0 ? "good" : "bad";
  const goalW = profile?.goalWeight ?? null;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <Tile label="Starting weight" icon={Scale} value={fmt.kg(p.startWeight)} hint={profile?.startDate ? `on ${formatDay(profile.startDate, "MMM d")}` : undefined} />
      <Tile
        label="Now · weekly avg"
        icon={Scale}
        value={fmt.kg(p.nowWeight)}
        hint={p.ratePerWeek != null ? `${signed(p.ratePerWeek, 2)} kg / week trend` : "Needs a week of weigh-ins"}
      />
      <Tile
        label={p.changeLabel}
        icon={VerdictIcon}
        value={p.change == null ? "—" : `${signed(p.change)} kg`}
        verdict={p.changeVerdict}
        hint={
          p.change == null ? undefined : p.changeVerdict === "good" ? (
            <>
              <CheckCircle2 className="size-3" /> On track for {GOAL_LABELS[goal].toLowerCase()}
            </>
          ) : p.changeVerdict === "bad" ? (
            <>
              <AlertCircle className="size-3" /> Moving away from your goal
            </>
          ) : undefined
        }
      />
      <Tile
        label="Goal weight"
        icon={Target}
        value={fmt.kg(goalW)}
        hint={
          goalW == null
            ? "Add one in Goal & targets"
            : p.nowWeight != null
              ? `${Math.abs(goalW - p.nowWeight).toFixed(1)} kg to go${p.weeksToGoal ? ` · ~${Math.ceil(p.weeksToGoal)} wks at this pace` : ""}`
              : undefined
        }
      />
      <Tile label="Upper waist" icon={Ruler} value={fmt.in(p.upper.now ?? p.upper.start)} hint={waistHint(p.upper)} verdict={waistVerdict(p.upper)} />
      <Tile label="Lower waist" icon={Ruler} value={fmt.in(p.lower.now ?? p.lower.start)} hint={waistHint(p.lower)} verdict={waistVerdict(p.lower)} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// This week against the daily targets
// ---------------------------------------------------------------------------

function WeekTargets({ week, profile, goal, progress }: { week: Week | undefined; profile: FitnessProfile | null; goal: FitnessGoal; progress: Progress }) {
  const rows: { key: "calories" | "protein" | "steps" | "sleep" | "workouts"; label: string; icon: typeof Flame; value: number | null; target: number | null | undefined; show: (v: number) => string }[] = [
    { key: "calories", label: "Calories", icon: Utensils, value: week?.avgCalories ?? null, target: profile?.targetCalories, show: (v) => fmt.num(v) },
    { key: "protein", label: "Protein", icon: Flame, value: week?.avgProtein ?? null, target: profile?.targetProtein, show: (v) => `${fmt.num(v)} g` },
    { key: "steps", label: "Steps", icon: Footprints, value: week?.avgSteps ?? null, target: profile?.targetSteps, show: (v) => fmt.num(v) },
    { key: "sleep", label: "Sleep", icon: Moon, value: week?.avgSleep ?? null, target: profile?.targetSleep, show: (v) => fmt.h(v) },
    { key: "workouts", label: "Workouts", icon: Dumbbell, value: week ? week.workouts : null, target: profile?.targetTrainingDays, show: (v) => String(v) },
  ];
  return (
    <Section title={week ? `This week · Week ${week.index}` : "This week"} bodyClassName="space-y-4">
      <p className="-mt-1 text-xs text-muted-foreground">
        {week ? `${formatDay(week.from, "MMM d")} – ${formatDay(week.to, "MMM d")} · daily averages, ${week.loggedDays}/7 days logged` : null}
      </p>
      {rows.map((r) => {
        const v = targetVerdict(r.key, r.value, r.target, goal);
        const pct = r.value != null && r.target ? Math.min(r.value / r.target, 1) * 100 : 0;
        return (
          <div key={r.key} className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2">
                <r.icon className="size-3.5 text-muted-foreground" /> {r.label}
              </span>
              <span className="flex items-center gap-1.5 tabular">
                <span className="font-medium">{r.value == null ? "—" : r.show(r.value)}</span>
                <span className="text-xs text-muted-foreground">/ {r.target ? r.show(r.target) : "no target"}{r.key === "workouts" ? " days" : ""}</span>
                {v === "good" ? (
                  <CheckCircle2 className="size-3.5 text-success" aria-label="On target" />
                ) : v === "bad" ? (
                  <AlertCircle className="size-3.5 text-warning" aria-label="Off target" />
                ) : null}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className={cn("h-full rounded-full", v === "bad" ? "bg-warning" : "bg-success")} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-3 gap-2 border-t pt-3 text-center">
        <MiniNumber label="Day streak" value={`${progress.streak}d`} />
        <MiniNumber label="Days logged" value={String(progress.daysLogged)} />
        <MiniNumber label="Workouts" value={String(progress.totalWorkouts)} />
      </div>
    </Section>
  );
}

function MiniNumber({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-lg font-semibold tabular">{value}</div>
      <div className="text-2xs text-muted-foreground">{label}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Workout consistency: one row per week, one cell per day
// ---------------------------------------------------------------------------

function WorkoutGrid({ weeks, today, target, onOpen }: { weeks: Week[]; today: string; target: number | null | undefined; onOpen: (d: string) => void }) {
  const shown = weeks.slice(-12);
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        {shown.map((w) => (
          <div key={w.index} className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))_52px] items-center gap-1">
            <span className="text-2xs text-muted-foreground tabular">W{w.index}</span>
            {w.days.map(({ date, log }) => {
              const future = date > today;
              const label = `${formatDay(date, "EEE, MMM d")}: ${future ? "upcoming" : log?.workout ? "workout" : log ? "rest day" : "not logged"}`;
              return (
                <button
                  key={date}
                  type="button"
                  disabled={future}
                  onClick={() => onOpen(date)}
                  title={label}
                  aria-label={label}
                  className={cn(
                    "h-6 rounded-[4px] transition-[filter] hover:brightness-95 disabled:cursor-default",
                    future ? "border border-dashed border-border" : log?.workout ? "bg-success" : log ? "bg-muted-foreground/25" : "bg-muted",
                    date === today && "ring-2 ring-brand ring-offset-1 ring-offset-card",
                  )}
                />
              );
            })}
            <span className={cn("text-right text-2xs tabular", target && w.workouts >= target ? "text-success" : "text-muted-foreground")}>
              {w.workouts}
              {target ? `/${target}` : ""}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <Swatch className="bg-success" label="Workout" />
        <Swatch className="bg-muted-foreground/25" label="Rest (logged)" />
        <Swatch className="bg-muted" label="Not logged" />
      </div>
    </div>
  );
}

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2.5 rounded-sm", className)} /> {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Weekly summary (with each week's days underneath, like the sheet's daily log)
// ---------------------------------------------------------------------------

function WeeklySummary({ weeks, today, profile, onOpenDay }: { weeks: Week[]; today: string; profile: FitnessProfile | null; onOpenDay: (d: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const newestFirst = [...weeks].filter((w) => w.from <= today).reverse();
  const visible = showAll ? newestFirst : newestFirst.slice(0, 6);
  // The current week starts expanded; after that the user decides.
  const [open, setOpen] = useState<Set<number> | null>(null);
  const expandedSet = open ?? new Set(newestFirst[0] ? [newestFirst[0].index] : []);
  const isOpen = (i: number) => expandedSet.has(i);
  const toggle = (i: number) => {
    const next = new Set(expandedSet);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setOpen(next);
  };

  return (
    <Section title="Weekly summary & daily log" bodyClassName="p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b text-left text-2xs tracking-[0.08em] text-muted-foreground uppercase">
              <th className="py-2 pr-2 pl-4 font-medium">Week</th>
              <th className="px-2 py-2 font-medium">Dates</th>
              <th className="px-2 py-2 text-right font-medium">Avg weight</th>
              <th className="px-2 py-2 text-right font-medium">Change</th>
              <th className="px-2 py-2 text-right font-medium">Calories</th>
              <th className="px-2 py-2 text-right font-medium">Protein</th>
              <th className="px-2 py-2 text-right font-medium">Steps</th>
              <th className="px-2 py-2 text-right font-medium">Sleep</th>
              <th className="px-2 py-2 text-right font-medium">Workouts</th>
              <th className="px-2 py-2 text-right font-medium">Upper</th>
              <th className="py-2 pr-4 pl-2 text-right font-medium">Lower</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((w) => {
              const prev = weeks[w.index - 2];
              const delta = w.avgWeight != null && prev?.avgWeight != null ? w.avgWeight - prev.avgWeight : null;
              const expanded = isOpen(w.index);
              return (
                <WeekRows
                  key={w.index}
                  week={w}
                  delta={delta}
                  expanded={expanded}
                  onToggle={() => toggle(w.index)}
                  today={today}
                  targetDays={profile?.targetTrainingDays}
                  onOpenDay={onOpenDay}
                />
              );
            })}
          </tbody>
        </table>
      </div>
      {newestFirst.length > 6 ? (
        <div className="border-t px-4 py-2">
          <Button variant="ghost" size="sm" onClick={() => setShowAll((s) => !s)}>
            {showAll ? "Show recent weeks" : `Show all ${newestFirst.length} weeks`}
          </Button>
        </div>
      ) : null}
    </Section>
  );
}

function WeekRows({
  week: w,
  delta,
  expanded,
  onToggle,
  today,
  targetDays,
  onOpenDay,
}: {
  week: Week;
  delta: number | null;
  expanded: boolean;
  onToggle: () => void;
  today: string;
  targetDays: number | null | undefined;
  onOpenDay: (d: string) => void;
}) {
  const cell = "px-2 py-2 text-right tabular";
  return (
    <>
      <tr className="cursor-pointer border-b bg-muted/30 font-medium hover:bg-muted/60" onClick={onToggle}>
        <td className="py-2 pr-2 pl-4">
          <span className="flex items-center gap-1">
            {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
            Week {w.index}
          </span>
        </td>
        <td className="px-2 py-2 font-normal text-muted-foreground">
          {formatDay(w.from, "MMM d")} – {formatDay(w.to, "MMM d")}
        </td>
        <td className={cell}>{fmt.kg(w.avgWeight)}</td>
        <td className={cn(cell, "font-normal text-muted-foreground")}>{delta == null ? "—" : `${signed(delta)} kg`}</td>
        <td className={cell}>{fmt.num(w.avgCalories)}</td>
        <td className={cell}>{w.avgProtein == null ? "—" : `${fmt.num(w.avgProtein)} g`}</td>
        <td className={cell}>{fmt.num(w.avgSteps)}</td>
        <td className={cell}>{fmt.h(w.avgSleep)}</td>
        <td className={cell}>
          {w.workouts}
          {targetDays ? `/${targetDays}` : "/7"}
        </td>
        <td className={cell}>{fmt.in(w.upperWaist)}</td>
        <td className={cn(cell, "pr-4")}>{fmt.in(w.lowerWaist)}</td>
      </tr>
      {expanded
        ? w.days.map(({ date, log }) => <DayRow key={date} date={date} log={log} future={date > today} isToday={date === today} onOpen={() => onOpenDay(date)} />)
        : null}
    </>
  );
}

function DayRow({ date, log, future, isToday, onOpen }: { date: string; log: FitnessLog | undefined; future: boolean; isToday: boolean; onOpen: () => void }) {
  const cell = "px-2 py-1.5 text-right tabular text-[13px]";
  return (
    <tr className={cn("group border-b border-border/50", future ? "text-muted-foreground/50" : "hover:bg-accent/40", isToday && "bg-brand-soft")}>
      <td className="py-1.5 pr-2 pl-10 text-[13px] whitespace-nowrap">
        {future ? (
          formatDay(date, "EEE d")
        ) : (
          <button type="button" onClick={onOpen} className="flex items-center gap-1.5 whitespace-nowrap hover:text-primary">
            {formatDay(date, "EEE d")}
            <Pencil className="size-3 opacity-0 transition-opacity group-hover:opacity-60" />
          </button>
        )}
      </td>
      <td className="max-w-[220px] truncate px-2 py-1.5 text-xs text-muted-foreground" title={log?.notes || undefined}>
        {log?.notes || (!log && !future ? "Not logged" : "")}
      </td>
      <td className={cell}>{log?.weight != null ? log.weight.toFixed(1) : ""}</td>
      <td className={cell} />
      <td className={cell}>{log?.calories != null ? fmt.num(log.calories) : ""}</td>
      <td className={cell}>{log?.protein != null ? log.protein : ""}</td>
      <td className={cell}>{log?.steps != null ? fmt.num(log.steps) : ""}</td>
      <td className={cell}>{log?.sleep != null ? log.sleep.toFixed(1) : ""}</td>
      <td className={cell}>{log?.workout ? <Dumbbell className="ml-auto size-3.5 text-success" aria-label="Workout" /> : ""}</td>
      <td className={cell}>{log?.upperWaist != null ? log.upperWaist.toFixed(1) : ""}</td>
      <td className={cn(cell, "pr-4")}>{log?.lowerWaist != null ? log.lowerWaist.toFixed(1) : ""}</td>
    </tr>
  );
}

// ---------------------------------------------------------------------------
// Diet and training plans
// ---------------------------------------------------------------------------

function Plans({ profile }: { profile: FitnessProfile | null }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PlanCard title="Diet plan" icon={Utensils} field="dietPlan" value={profile?.dietPlan ?? ""} placeholder={"Meals, macros, what to eat on training vs rest days…\n\nBreakfast: …\nLunch: …"} />
      <PlanCard title="Training plan" icon={Dumbbell} field="trainingPlan" value={profile?.trainingPlan ?? ""} placeholder={"Your weekly split…\n\nMon: Push\nTue: Pull\nWed: Legs"} />
    </div>
  );
}

function PlanCard({ title, icon: Icon, field, value, placeholder }: { title: string; icon: typeof Dumbbell; field: "dietPlan" | "trainingPlan"; value: string; placeholder: string }) {
  const save = useSaveProfile();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const dirty = text !== value;
  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Icon className="size-3.5 text-muted-foreground" /> {title}
        </span>
      }
      action={
        dirty ? (
          <Button size="xs" onClick={() => save.mutate({ [field]: text })} disabled={save.isPending}>
            <Save /> Save
          </Button>
        ) : null
      }
    >
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} placeholder={placeholder} className="resize-y font-mono text-[13px]" />
    </Section>
  );
}
