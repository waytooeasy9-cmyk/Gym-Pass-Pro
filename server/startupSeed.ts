import { db } from "./db";
import { plans, coaches } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { getUncachableStripeClient } from "./stripeClient";

const VALID_CATEGORIES = ["drop_in", "small_group", "semi_private", "private"] as const;
type PlanCategory = typeof VALID_CATEGORIES[number];

function extractSessions(name: string): number | null {
  const match = name.match(/\b(\d+)\s+session/i);
  return match ? parseInt(match[1], 10) : null;
}

async function syncPlansFromStripe(): Promise<number> {
  const stripe = await getUncachableStripeClient();
  const products = await stripe.products.list({ limit: 100, active: true });

  const seenSlugs = new Set<string>();
  let synced = 0;

  for (const product of products.data) {
    const slug = product.metadata?.slug;
    const category = product.metadata?.category as PlanCategory | undefined;

    if (!slug || !category || !VALID_CATEGORIES.includes(category)) continue;
    if (seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);

    const prices = await stripe.prices.list({ product: product.id, active: true, limit: 10 });
    if (prices.data.length === 0) continue;

    const price = prices.data.sort((a, b) => (a.unit_amount ?? 0) - (b.unit_amount ?? 0))[0];
    const amount = price.unit_amount ?? 0;
    const isRecurring = !!price.recurring;
    const sessions = extractSessions(product.name);

    const existing = await db.select().from(plans).where(eq(plans.slug, slug)).limit(1);

    if (existing.length === 0) {
      await db.insert(plans).values({ slug, name: product.name, category, price: amount, sessions, isRecurring });
      synced++;
    } else {
      await db.update(plans)
        .set({ name: product.name, category, price: amount, sessions, isRecurring })
        .where(eq(plans.slug, slug));
    }
  }

  return synced;
}

const COACHES = [
  { name: "Bling Fitness", slug: "bling-fitness", stripeProductId: "prod_UB1wtxb7sEDftA", bio: "Premium fitness training tailored to your goals.", isActive: true },
  { name: "Coach Kass", slug: "coach-kass", stripeProductId: "prod_UDgofmIK1vlW9n", bio: "Expert coaching to elevate your performance.", isActive: true },
  { name: "Fit Wit Munn", slug: "fit-wit-munn", stripeProductId: "prod_U9sGWmSw3HJls6", bio: "Fun, effective training sessions for all levels.", isActive: true },
];

async function seedCoaches(): Promise<number> {
  const { randomUUID } = await import("crypto");
  let seeded = 0;
  for (const coach of COACHES) {
    const existing = await db.select().from(coaches).where(eq(coaches.slug, coach.slug)).limit(1);
    if (existing.length === 0) {
      const qrToken = `COACH-${randomUUID().split("-")[0].toUpperCase()}`;
      await db.insert(coaches).values({ ...coach, qrToken });
      seeded++;
    }
  }
  return seeded;
}

export async function runStartupSeed(): Promise<void> {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS system_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    const plansSynced = await syncPlansFromStripe();
    const coachesSeeded = await seedCoaches();

    if (plansSynced > 0 || coachesSeeded > 0) {
      console.log(`[Seed] Synced ${plansSynced} plans from Stripe, added ${coachesSeeded} coaches`);
    } else {
      console.log("[Seed] Plans and coaches already up to date");
    }
  } catch (err: any) {
    console.error("[Seed] Startup seed error:", err.message);
  }
}
