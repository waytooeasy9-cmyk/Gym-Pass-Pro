import { db } from "./db";
import { coaches } from "@shared/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

const COACH_DATA = [
  {
    name: "Bling Fitness",
    slug: "bling-fitness",
    stripeProductId: "prod_UB1wtxb7sEDftA",
    bio: "Premium fitness training tailored to your goals.",
  },
  {
    name: "Coach Kass",
    slug: "coach-kass",
    stripeProductId: "prod_UDgofmIK1vlW9n",
    bio: "Expert coaching to elevate your performance.",
  },
  {
    name: "Fit Wit Munn",
    slug: "fit-wit-munn",
    stripeProductId: "prod_U9sGWmSw3HJls6",
    bio: "Fun, effective training sessions for all levels.",
  },
];

async function main() {
  console.log("Seeding coaches...");

  for (const coach of COACH_DATA) {
    const existing = await db
      .select()
      .from(coaches)
      .where(eq(coaches.slug, coach.slug));

    if (existing.length > 0) {
      console.log(`  [skip] "${coach.name}" already exists`);
      continue;
    }

    const qrToken = `COACH-${randomUUID().split("-")[0].toUpperCase()}`;
    await db.insert(coaches).values({ ...coach, qrToken });
    console.log(`  [create] "${coach.name}" (token: ${qrToken})`);
  }

  console.log("Done!");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
