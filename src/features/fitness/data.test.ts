import { describe, expect, it } from "vitest";
import type { FitnessLog, FitnessProfile } from "@shared/types";
import { buildWeeks, computeProgress, targetVerdict } from "./data";

const profile = (p: Partial<FitnessProfile> = {}): FitnessProfile => ({
  userId: "u",
  startDate: "2026-12-01",
  goal: "lose_fat",
  startWeight: 80,
  goalWeight: 75,
  startUpperWaist: 36,
  startLowerWaist: 38,
  targetCalories: 2000,
  targetProtein: 150,
  targetSteps: 10000,
  targetSleep: 7.5,
  targetTrainingDays: 4,
  dietPlan: "",
  trainingPlan: "",
  updatedAt: "",
  ...p,
});

const log = (date: string, l: Partial<FitnessLog> = {}): FitnessLog => ({
  id: date,
  userId: "u",
  date,
  weight: null,
  calories: null,
  protein: null,
  steps: null,
  sleep: null,
  workout: false,
  upperWaist: null,
  lowerWaist: null,
  notes: "",
  createdAt: "",
  updatedAt: "",
  ...l,
});

describe("buildWeeks", () => {
  it("anchors week 1 on the start date and averages only logged values", () => {
    const logs = [
      log("2026-12-01", { weight: 80, calories: 2000, workout: true }),
      log("2026-12-03", { weight: 79, calories: 1800 }),
      log("2026-12-08", { weight: 78.5, upperWaist: 35.5 }),
    ];
    const weeks = buildWeeks(profile(), logs, "2026-12-10");
    expect(weeks).toHaveLength(2);
    expect(weeks[0]).toMatchObject({ index: 1, from: "2026-12-01", to: "2026-12-07", loggedDays: 2, avgWeight: 79.5, avgCalories: 1900, workouts: 1 });
    expect(weeks[0].avgProtein).toBeNull();
    expect(weeks[1]).toMatchObject({ index: 2, from: "2026-12-08", avgWeight: 78.5, upperWaist: 35.5 });
  });
});

describe("computeProgress", () => {
  it("reports loss against the starting weight using the latest weekly average", () => {
    const logs = [log("2026-12-01", { weight: 80 }), log("2026-12-08", { weight: 79 }), log("2026-12-15", { weight: 78 })];
    const p = profile();
    const weeks = buildWeeks(p, logs, "2026-12-15");
    const r = computeProgress(p, logs, weeks, "2026-12-15");
    expect(r.nowWeight).toBe(78);
    expect(r.change).toBe(-2);
    expect(r.changeLabel).toBe("Lost so far");
    expect(r.changeVerdict).toBe("good");
    expect(r.offWeek).toBe(false);
    expect(r.ratePerWeek).toBeCloseTo(-1);
    expect(r.weeksToGoal).toBeCloseTo(3);
    expect(r.streak).toBe(1);
  });

  it("flags an off week when the average moves away from the goal", () => {
    const logs = [log("2026-12-01", { weight: 80 }), log("2026-12-08", { weight: 80.6 })];
    const p = profile({ goal: "lose_fat" });
    const r = computeProgress(p, logs, buildWeeks(p, logs, "2026-12-08"), "2026-12-08");
    expect(r.offWeek).toBe(true);
    expect(r.changeVerdict).toBe("bad");
  });
});

describe("targetVerdict", () => {
  it("treats calories by goal and other targets as minimums", () => {
    expect(targetVerdict("calories", 2050, 2000, "lose_fat")).toBe("good");
    expect(targetVerdict("calories", 2300, 2000, "lose_fat")).toBe("bad");
    expect(targetVerdict("calories", 1800, 2000, "build_muscle")).toBe("bad");
    expect(targetVerdict("steps", 9500, 10000, "lose_fat")).toBe("good");
    expect(targetVerdict("workouts", 3, 4, "lose_fat")).toBe("bad");
    expect(targetVerdict("protein", null, 150, "lose_fat")).toBe("neutral");
  });
});
