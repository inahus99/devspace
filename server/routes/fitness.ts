import { and, asc, eq } from "drizzle-orm";
import { Router } from "express";
import { fitnessLogSchema, fitnessProfileSchema } from "../../shared/schemas.ts";
import { db, schema } from "../db/index.ts";
import { badRequest, parse, uid } from "../lib/http.ts";

const { fitnessProfiles, fitnessLogs } = schema;

/**
 * The fitness tracker: one profile per user (goal, starting numbers, daily targets, plans)
 * and one log row per day. The whole history is small, so GET / returns all of it and the
 * dashboard works out weekly averages and progress in the browser.
 */
export const fitnessRouter = Router();

fitnessRouter.get("/", async (req, res) => {
  const userId = uid(req);
  const [profile] = await db.select().from(fitnessProfiles).where(eq(fitnessProfiles.userId, userId));
  const logs = await db.select().from(fitnessLogs).where(eq(fitnessLogs.userId, userId)).orderBy(asc(fitnessLogs.date));
  res.json({ profile: profile ?? null, logs });
});

fitnessRouter.patch("/profile", async (req, res) => {
  const userId = uid(req);
  const input = parse(fitnessProfileSchema, req.body);
  const [row] = await db
    .insert(fitnessProfiles)
    .values({ ...input, userId })
    .onConflictDoUpdate({ target: fitnessProfiles.userId, set: { ...input, updatedAt: new Date() } })
    .returning();
  res.json(row);
});

const dateParam = (v: unknown) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw badRequest("date must be YYYY-MM-DD");
  return v;
};

/** Create or update one day's log (only the fields sent change). */
fitnessRouter.patch("/logs/:date", async (req, res) => {
  const userId = uid(req);
  const date = dateParam(req.params.date);
  const input = parse(fitnessLogSchema, req.body);
  const [row] = await db
    .insert(fitnessLogs)
    .values({ ...input, userId, date })
    .onConflictDoUpdate({ target: [fitnessLogs.userId, fitnessLogs.date], set: { ...input, updatedAt: new Date() } })
    .returning();
  res.json(row);
});

fitnessRouter.delete("/logs/:date", async (req, res) => {
  const userId = uid(req);
  const date = dateParam(req.params.date);
  await db.delete(fitnessLogs).where(and(eq(fitnessLogs.userId, userId), eq(fitnessLogs.date, date)));
  res.json({ ok: true });
});
