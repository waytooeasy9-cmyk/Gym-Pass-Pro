import Stripe from "stripe";
import { db } from "./db";
import { systemSettings, members } from "@shared/schema";
import { eq } from "drizzle-orm";
import { getUncachableStripeClient } from "./stripeClient";

async function getSetting(key: string): Promise<string | null> {
  const rows = await db.select().from(systemSettings).where(eq(systemSettings.key, key));
  return rows[0]?.value ?? null;
}

async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(systemSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: systemSettings.key, set: { value } });
}

export async function setupStripeWebhook(baseUrl: string): Promise<void> {
  try {
    const stripe = await getUncachableStripeClient();
    const endpointUrl = `${baseUrl}/api/stripe/webhook`;

    const existing = await getSetting("stripe_webhook_secret");
    if (existing) {
      console.log("[Stripe] Webhook secret already stored, skipping setup");
      return;
    }

    const list = await stripe.webhookEndpoints.list({ limit: 100 });
    const found = list.data.find((ep) => ep.url === endpointUrl);

    if (found) {
      console.log("[Stripe] Webhook endpoint exists but no stored secret — recreating to get secret");
      await stripe.webhookEndpoints.del(found.id);
    }

    const created = await stripe.webhookEndpoints.create({
      url: endpointUrl,
      enabled_events: [
        "customer.subscription.created",
        "customer.subscription.updated",
        "customer.subscription.deleted",
        "invoice.paid",
        "invoice.payment_failed",
        "payment_intent.succeeded",
        "payment_intent.payment_failed",
      ],
    });

    if (created.secret) {
      await setSetting("stripe_webhook_secret", created.secret);
      console.log(`[Stripe] Webhook configured: ${endpointUrl}`);
    }
  } catch (err: any) {
    console.warn("[Stripe] Webhook setup warning:", err.message);
  }
}

export async function processStripeWebhook(payload: Buffer, signature: string): Promise<void> {
  const stripe = await getUncachableStripeClient();

  let event: Stripe.Event;

  const secret = process.env.STRIPE_WEBHOOK_SECRET || (await getSetting("stripe_webhook_secret"));

  if (secret) {
    try {
      event = stripe.webhooks.constructEvent(payload, signature, secret);
    } catch (err: any) {
      throw new Error(`Webhook signature verification failed: ${err.message}`);
    }
  } else {
    event = JSON.parse(payload.toString()) as Stripe.Event;
    console.warn("[Stripe] No webhook secret — skipping signature verification");
  }

  console.log(`[Stripe] Received webhook ${event.id}: ${event.type}`);

  try {
    switch (event.type) {
      case "customer.subscription.updated":
      case "customer.subscription.created": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const member = await db.select().from(members).where(eq(members.stripeCustomerId, customerId)).limit(1);
        if (member[0]) {
          let status: "active" | "past_due" | "cancelled" | "inactive" = "active";
          if (sub.status === "past_due") status = "past_due";
          else if (sub.status === "canceled" || sub.status === "unpaid") status = "cancelled";
          else if (sub.status === "active" || sub.status === "trialing") status = "active";
          else status = "inactive";

          const update: Record<string, any> = { status };
          if (sub.current_period_end) {
            update.nextPaymentDate = new Date(sub.current_period_end * 1000);
          }
          await db.update(members).set(update).where(eq(members.stripeCustomerId, customerId));
          console.log(`[Stripe] Updated member ${member[0].memberId} status → ${status}`);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        await db.update(members).set({ status: "cancelled" }).where(eq(members.stripeCustomerId, customerId));
        console.log(`[Stripe] Subscription deleted for customer ${customerId} → cancelled`);
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        if (customerId) {
          const update: Record<string, any> = {
            status: "active",
            lastPaymentDate: new Date(),
          };
          if (invoice.amount_paid) update.lastPaymentAmount = invoice.amount_paid;
          if ((invoice as any).period_end) update.nextPaymentDate = new Date((invoice as any).period_end * 1000);
          await db.update(members).set(update).where(eq(members.stripeCustomerId, customerId));
          console.log(`[Stripe] Invoice paid for customer ${customerId} → active`);
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        if (customerId) {
          await db.update(members).set({ status: "past_due" }).where(eq(members.stripeCustomerId, customerId));
          console.log(`[Stripe] Invoice payment failed for customer ${customerId} → past_due`);
        }
        break;
      }

      default:
        break;
    }
  } catch (err: any) {
    console.error(`[Stripe] Error handling ${event.type}:`, err.message);
  }
}
