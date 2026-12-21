import { Dumbbell, Save, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { FITNESS_GOALS, type FitnessGoal } from "@shared/schemas";
import type { FitnessLog, FitnessProfile } from "@shared/types";
import { EnumSelect, Field } from "@/components/common/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatDay, relativeDay, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { GOAL_LABELS, useDeleteLog, useSaveLog, useSaveProfile } from "./data";

/** Numbers are edited as text so an empty box means "not logged". */
const toText = (v: number | null | undefined) => (v == null ? "" : String(v));
const toNum = (s: string, int = false): number | null => {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return int ? Math.round(n) : n;
};

function NumberInput({
  id,
  value,
  onChange,
  placeholder,
  step = "any",
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  step?: string;
}) {
  return <Input id={id} type="number" inputMode="decimal" step={step} min={0} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="tabular" />;
}

// ---------------------------------------------------------------------------
// Setup: goal, starting numbers and daily targets
// ---------------------------------------------------------------------------

export function SetupDialog({ open, onOpenChange, profile }: { open: boolean; onOpenChange: (o: boolean) => void; profile: FitnessProfile | null }) {
  const save = useSaveProfile();
  const [f, setF] = useState<Record<string, string>>({});
  const [goal, setGoal] = useState<FitnessGoal>("lose_fat");

  useEffect(() => {
    if (!open) return;
    setGoal((profile?.goal as FitnessGoal) ?? "lose_fat");
    setF({
      startDate: profile?.startDate ?? todayISO(),
      startWeight: toText(profile?.startWeight),
      goalWeight: toText(profile?.goalWeight),
      startUpperWaist: toText(profile?.startUpperWaist),
      startLowerWaist: toText(profile?.startLowerWaist),
      targetCalories: toText(profile?.targetCalories),
      targetProtein: toText(profile?.targetProtein),
      targetSteps: toText(profile?.targetSteps),
      targetSleep: toText(profile?.targetSleep),
      targetTrainingDays: toText(profile?.targetTrainingDays),
    });
  }, [open, profile]);

  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(
      {
        goal,
        startDate: f.startDate || null,
        startWeight: toNum(f.startWeight ?? ""),
        goalWeight: toNum(f.goalWeight ?? ""),
        startUpperWaist: toNum(f.startUpperWaist ?? ""),
        startLowerWaist: toNum(f.startLowerWaist ?? ""),
        targetCalories: toNum(f.targetCalories ?? "", true),
        targetProtein: toNum(f.targetProtein ?? "", true),
        targetSteps: toNum(f.targetSteps ?? "", true),
        targetSleep: toNum(f.targetSleep ?? ""),
        targetTrainingDays: toNum(f.targetTrainingDays ?? "", true),
      },
      { onSuccess: () => onOpenChange(false) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Set up your fitness journey</DialogTitle>
            <DialogDescription>Weigh in the morning, before you eat or drink. Measure your waist with a tape, in inches.</DialogDescription>
          </DialogHeader>

          <fieldset className="grid gap-3">
            <legend className="mb-2 text-2xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">1 · Your details</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start date" htmlFor="fit-start" hint="Week 1 begins on this day.">
                <Input id="fit-start" type="date" value={f.startDate ?? ""} onChange={(e) => set("startDate")(e.target.value)} />
              </Field>
              <Field label="Your goal" htmlFor="fit-goal">
                <EnumSelect id="fit-goal" value={goal} onChange={(v) => v && setGoal(v)} options={FITNESS_GOALS} labels={GOAL_LABELS} />
              </Field>
              <Field label="Starting weight (kg)" htmlFor="fit-sw">
                <NumberInput id="fit-sw" value={f.startWeight ?? ""} onChange={set("startWeight")} placeholder="e.g. 82.5" />
              </Field>
              <Field label="Goal weight (kg)" htmlFor="fit-gw" hint="Optional — used for the projection.">
                <NumberInput id="fit-gw" value={f.goalWeight ?? ""} onChange={set("goalWeight")} placeholder="e.g. 75" />
              </Field>
              <Field label="Starting upper waist (in)" htmlFor="fit-uw">
                <NumberInput id="fit-uw" value={f.startUpperWaist ?? ""} onChange={set("startUpperWaist")} />
              </Field>
              <Field label="Starting lower waist (in)" htmlFor="fit-lw">
                <NumberInput id="fit-lw" value={f.startLowerWaist ?? ""} onChange={set("startLowerWaist")} />
              </Field>
            </div>
          </fieldset>

          <fieldset className="grid gap-3">
            <legend className="mb-2 text-2xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">2 · Your daily targets</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Calories (kcal)" htmlFor="fit-tc">
                <NumberInput id="fit-tc" value={f.targetCalories ?? ""} onChange={set("targetCalories")} step="1" />
              </Field>
              <Field label="Protein (g)" htmlFor="fit-tp">
                <NumberInput id="fit-tp" value={f.targetProtein ?? ""} onChange={set("targetProtein")} step="1" />
              </Field>
              <Field label="Steps" htmlFor="fit-ts">
                <NumberInput id="fit-ts" value={f.targetSteps ?? ""} onChange={set("targetSteps")} step="1" />
              </Field>
              <Field label="Sleep (h)" htmlFor="fit-tsl">
                <NumberInput id="fit-tsl" value={f.targetSleep ?? ""} onChange={set("targetSleep")} />
              </Field>
              <Field label="Training days / week" htmlFor="fit-td">
                <NumberInput id="fit-td" value={f.targetTrainingDays ?? ""} onChange={set("targetTrainingDays")} step="1" />
              </Field>
            </div>
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              <Save /> Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// One day's log
// ---------------------------------------------------------------------------

const LOG_FIELDS = ["weight", "calories", "protein", "steps", "sleep", "upperWaist", "lowerWaist"] as const;
type LogField = (typeof LOG_FIELDS)[number];
const INT_FIELDS = new Set<LogField>(["calories", "protein", "steps"]);

export function LogForm({
  date,
  log,
  onDateChange,
  onSaved,
  compact,
  showWaist,
}: {
  date: string;
  log: FitnessLog | undefined;
  onDateChange?: (d: string) => void;
  onSaved?: () => void;
  compact?: boolean;
  showWaist?: boolean;
}) {
  const save = useSaveLog();
  const remove = useDeleteLog();
  const [f, setF] = useState<Record<LogField, string>>(() => blank(log));
  const [workout, setWorkout] = useState(!!log?.workout);
  const [notes, setNotes] = useState(log?.notes ?? "");
  const [waistOpen, setWaistOpen] = useState(showWaist || log?.upperWaist != null || log?.lowerWaist != null);

  // Reset the form whenever another day (or a fresh copy of this day) comes in.
  const key = `${date}|${log?.updatedAt ?? ""}`;
  useEffect(() => {
    setF(blank(log));
    setWorkout(!!log?.workout);
    setNotes(log?.notes ?? "");
    setWaistOpen(showWaist || log?.upperWaist != null || log?.lowerWaist != null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = (k: LogField) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = Object.fromEntries(LOG_FIELDS.map((k) => [k, toNum(f[k], INT_FIELDS.has(k))]));
    save.mutate({ date, ...input, workout, notes }, { onSuccess: () => onSaved?.() });
  };

  const id = (k: string) => `log-${k}-${compact ? "c" : "d"}`;
  return (
    <form onSubmit={submit} className="grid gap-3">
      {onDateChange ? (
        <Field label="Date" htmlFor={id("date")}>
          <Input id={id("date")} type="date" value={date} max={todayISO()} onChange={(e) => e.target.value && onDateChange(e.target.value)} />
        </Field>
      ) : null}
      <div className={cn("grid gap-3", compact ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" : "grid-cols-2 sm:grid-cols-3")}>
        <Field label="Weight (kg)" htmlFor={id("weight")}>
          <NumberInput id={id("weight")} value={f.weight} onChange={set("weight")} />
        </Field>
        <Field label="Calories" htmlFor={id("calories")}>
          <NumberInput id={id("calories")} value={f.calories} onChange={set("calories")} step="1" />
        </Field>
        <Field label="Protein (g)" htmlFor={id("protein")}>
          <NumberInput id={id("protein")} value={f.protein} onChange={set("protein")} step="1" />
        </Field>
        <Field label="Steps" htmlFor={id("steps")}>
          <NumberInput id={id("steps")} value={f.steps} onChange={set("steps")} step="1" />
        </Field>
        <Field label="Sleep (h)" htmlFor={id("sleep")}>
          <NumberInput id={id("sleep")} value={f.sleep} onChange={set("sleep")} />
        </Field>
        <Field label="Workout" htmlFor={id("workout")}>
          <label
            htmlFor={id("workout")}
            className={cn(
              "flex h-9 cursor-pointer items-center justify-between gap-2 rounded-md border px-3 text-sm transition-colors",
              workout ? "border-success/40 bg-success/10 text-success" : "text-muted-foreground",
            )}
          >
            <span className="flex items-center gap-1.5">
              <Dumbbell className="size-3.5" /> {workout ? "Trained" : "Rest"}
            </span>
            <Switch id={id("workout")} checked={workout} onCheckedChange={setWorkout} />
          </label>
        </Field>
      </div>
      {waistOpen ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Upper waist (in)" htmlFor={id("upper")}>
            <NumberInput id={id("upper")} value={f.upperWaist} onChange={set("upperWaist")} />
          </Field>
          <Field label="Lower waist (in)" htmlFor={id("lower")}>
            <NumberInput id={id("lower")} value={f.lowerWaist} onChange={set("lowerWaist")} />
          </Field>
        </div>
      ) : null}
      <Field label="Notes" htmlFor={id("notes")}>
        {compact ? (
          <Input id={id("notes")} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="How did today go?" />
        ) : (
          <Textarea id={id("notes")} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="How did today go?" />
        )}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {!waistOpen ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setWaistOpen(true)}>
              + Waist measurement
            </Button>
          ) : null}
          {log && !compact ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(date, { onSuccess: () => onSaved?.() })}
            >
              <Trash2 /> Clear day
            </Button>
          ) : null}
        </div>
        <Button type="submit" size="sm" disabled={save.isPending}>
          <Save /> {log ? "Update" : "Save"} {compact ? relativeDay(date).toLowerCase() : ""}
        </Button>
      </div>
    </form>
  );
}

function blank(log: FitnessLog | undefined): Record<LogField, string> {
  return Object.fromEntries(LOG_FIELDS.map((k) => [k, toText(log?.[k])])) as Record<LogField, string>;
}

export function LogDialog({
  date,
  logs,
  onClose,
}: {
  date: string | null;
  logs: Map<string, FitnessLog>;
  onClose: () => void;
}) {
  const [d, setD] = useState(date ?? todayISO());
  useEffect(() => {
    if (date) setD(date);
  }, [date]);
  return (
    <Dialog open={!!date} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Log {formatDay(d, "EEEE, MMM d")}</DialogTitle>
          <DialogDescription>Missed a day? Leave it empty and keep going.</DialogDescription>
        </DialogHeader>
        <LogForm date={d} log={logs.get(d)} onDateChange={setD} onSaved={onClose} />
      </DialogContent>
    </Dialog>
  );
}
