import { db } from "./db";
import { plans, coaches } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

const PLANS = [
  { slug: "weekly", name: "Weekly Pass", category: "drop_in" as const, price: 500, sessions: null, isRecurring: false },
  { slug: "class-drop-in", name: "Class Drop In", category: "drop_in" as const, price: 1000, sessions: null, isRecurring: false },
  { slug: "small-group-drop-in", name: "Small Group Drop In", category: "drop_in" as const, price: 2500, sessions: null, isRecurring: false },
  { slug: "sg-8", name: "Small Group 8 Sessions", category: "small_group" as const, price: 15000, sessions: 8, isRecurring: false },
  { slug: "sg-12", name: "Small Group 12 Sessions", category: "small_group" as const, price: 17500, sessions: 12, isRecurring: false },
  { slug: "sg-unlimited", name: "Small Group Unlimited", category: "small_group" as const, price: 20000, sessions: null, isRecurring: true },
  { slug: "sp-8", name: "Semi Private 8 Sessions", category: "semi_private" as const, price: 25000, sessions: 8, isRecurring: false },
  { slug: "sp-12", name: "Semi Private 12 Sessions", category: "semi_private" as const, price: 38000, sessions: 12, isRecurring: false },
  { slug: "pt-8", name: "Private Training 8 Sessions", category: "private" as const, price: 45000, sessions: 8, isRecurring: false },
  { slug: "pt-12", name: "Private Training 12 Sessions", category: "private" as const, price: 65000, sessions: 12, isRecurring: false },
];

const COACHES = [
  {
    name: "Bling Fitness",
    slug: "bling-fitness",
    stripeProductId: "prod_UB1wtxb7sEDftA",
    bio: "Premium fitness training tailored to your goals.",
    isActive: true,
  },
  {
    name: "Coach Kass",
    slug: "coach-kass",
    stripeProductId: "prod_UDgofmIK1vlW9n",
    bio: "Expert coaching to elevate your performance.",
    isActive: true,
  },
  {
    name: "Fit Wit Munn",
    slug: "fit-wit-munn",
    stripeProductId: "prod_U9sGWmSw3HJls6",
    bio: "Fun, effective training sessions for all levels.",
    isActive: true,
  },
];

export async function runStartupSeed(): Promise<void> {
  try {
    // Ensure all required tables exist (idempotent DDL)
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS system_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    let seeded = 0;

    for (const plan of PLANS) {
      const existing = await db.select().from(plans).where(eq(plans.slug, plan.slug)).limit(1);
      if (existing.length === 0) {
        await db.insert(plans).values(plan);
        seeded++;
      }
    }

    for (const coach of COACHES) {
      const existing = await db.select().from(coaches).where(eq(coaches.slug, coach.slug)).limit(1);
      if (existing.length === 0) {
        const qrToken = `COACH-${randomUUID().split("-")[0].toUpperCase()}`;
        await db.insert(coaches).values({ ...coach, qrToken });
        seeded++;
      }
    }

    if (seeded > 0) {
      console.log(`[Seed] Inserted ${seeded} records (plans + coaches)`);
    } else {
      console.log("[Seed] All plans and coaches already present");
    }
  } catch (err: any) {
    console.error("[Seed] Startup seed error:", err.message);
  }
}
