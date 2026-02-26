import { getUncachableStripeClient } from "./stripeClient";

const PRODUCTS = [
  {
    name: "Weekly Pass",
    description: "Drop-in weekly access to Move Fitness Complex",
    amount: 500,
    category: "drop_in",
    slug: "weekly",
  },
  {
    name: "Class Drop In",
    description: "Single class drop-in at Move Fitness Complex",
    amount: 1000,
    category: "drop_in",
    slug: "class-drop-in",
  },
  {
    name: "Small Group Drop In",
    description: "Single small group session at Move Fitness Complex",
    amount: 2500,
    category: "drop_in",
    slug: "small-group-drop-in",
  },
  {
    name: "Small Group 8 Sessions",
    description: "8-session small group training package at Move Fitness Complex",
    amount: 15000,
    category: "small_group",
    slug: "sg-8",
  },
  {
    name: "Small Group 12 Sessions",
    description: "12-session small group training package at Move Fitness Complex",
    amount: 17500,
    category: "small_group",
    slug: "sg-12",
  },
  {
    name: "Small Group Unlimited",
    description: "Unlimited small group training at Move Fitness Complex",
    amount: 20000,
    category: "small_group",
    slug: "sg-unlimited",
  },
  {
    name: "Semi Private 8 Sessions",
    description: "8-session semi-private training package at Move Fitness Complex",
    amount: 25000,
    category: "semi_private",
    slug: "sp-8",
  },
  {
    name: "Semi Private 12 Sessions",
    description: "12-session semi-private training package at Move Fitness Complex",
    amount: 38000,
    category: "semi_private",
    slug: "sp-12",
  },
  {
    name: "Private Training 8 Sessions",
    description: "8-session private 1-on-1 training at Move Fitness Complex",
    amount: 45000,
    category: "private",
    slug: "pt-8",
  },
  {
    name: "Private Training 12 Sessions",
    description: "12-session private 1-on-1 training at Move Fitness Complex",
    amount: 65000,
    category: "private",
    slug: "pt-12",
  },
];

async function seedProducts() {
  const stripe = await getUncachableStripeClient();

  console.log("Checking existing products...");
  const existing = await stripe.products.list({ limit: 100, active: true });
  const existingNames = new Set(existing.data.map((p) => p.name));

  for (const product of PRODUCTS) {
    if (existingNames.has(product.name)) {
      console.log(`  [skip] "${product.name}" already exists`);
      continue;
    }

    console.log(`  [create] "${product.name}" - $${(product.amount / 100).toFixed(2)}`);
    const created = await stripe.products.create({
      name: product.name,
      description: product.description,
      metadata: {
        category: product.category,
        slug: product.slug,
      },
    });

    await stripe.prices.create({
      product: created.id,
      unit_amount: product.amount,
      currency: "usd",
    });
  }

  console.log("Done! Products seeded in Stripe.");
}

seedProducts().catch(console.error);
