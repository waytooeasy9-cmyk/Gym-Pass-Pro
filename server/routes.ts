import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertMemberSchema } from "@shared/schema";
import { z } from "zod";
import { syncMemberToHighLevel, isConfigured as isHighLevelConfigured } from "./highlevel";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { runStartupSeed } from "./startupSeed";
import { generateAppleWalletPass, isAppleWalletConfigured } from "./appleWallet";
import { sendPassEmail, isEmailConfigured } from "./email";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/coaches", async (_req, res) => {
    const allCoaches = await storage.getCoaches();
    res.json(allCoaches);
  });

  app.get("/api/coaches/products", async (_req, res) => {
    try {
      const allCoaches = await storage.getCoaches();
      const stripe = await getUncachableStripeClient();
      const result = await Promise.all(
        allCoaches.map(async (coach) => {
          const prices = await stripe.prices.list({
            product: coach.stripeProductId,
            active: true,
            limit: 50,
          });
          const priceList = prices.data
            .filter((p) => p.unit_amount && p.unit_amount > 0)
            .sort((a, b) => (a.unit_amount ?? 0) - (b.unit_amount ?? 0))
            .map((p) => ({
              id: p.id,
              nickname: p.nickname || null,
              unit_amount: p.unit_amount,
              currency: p.currency,
              recurring: p.recurring ? p.recurring.interval : null,
            }));
          return { ...coach, prices: priceList };
        })
      );
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/coaches/:slug", async (req, res) => {
    const coach = await storage.getCoachBySlug(req.params.slug);
    if (!coach) return res.status(404).json({ message: "Coach not found" });

    try {
      const stripe = await getUncachableStripeClient();
      const prices = await stripe.prices.list({
        product: coach.stripeProductId,
        active: true,
        expand: ["data.currency_options"],
        limit: 50,
      });

      const priceList = prices.data
        .filter((p) => p.unit_amount && p.unit_amount > 0)
        .sort((a, b) => (a.unit_amount ?? 0) - (b.unit_amount ?? 0))
        .map((p) => ({
          id: p.id,
          nickname: p.nickname || null,
          unit_amount: p.unit_amount,
          currency: p.currency,
        }));

      res.json({ ...coach, prices: priceList });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/coaches/signup/:slug", async (req, res) => {
    try {
      const signupSchema = z.object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        email: z.string().email(),
        phone: z.string().min(1),
        priceId: z.string().min(1),
      });
      const data = signupSchema.parse(req.body);

      const coach = await storage.getCoachBySlug(req.params.slug);
      if (!coach) return res.status(404).json({ message: "Coach not found" });

      const existing = await storage.getMemberByEmail(data.email);
      if (existing) {
        return res.status(409).json({ message: "An account with this email already exists. Please check in at the front desk." });
      }

      const member = await storage.createMember({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        status: "inactive" as const,
        coachId: coach.id,
      });

      const stripe = await getUncachableStripeClient();
      const customer = await stripe.customers.create({
        email: data.email,
        name: `${data.firstName} ${data.lastName}`,
        phone: data.phone,
        metadata: { memberId: member.id, coachSlug: coach.slug },
      });
      await storage.updateMember(member.id, { stripeCustomerId: customer.id });

      const host = req.get("host") || "localhost";
      const protocol = req.protocol;

      const session = await stripe.checkout.sessions.create({
        customer: customer.id,
        line_items: [{ price: data.priceId, quantity: 1 }],
        mode: "payment",
        allow_promotion_codes: true,
        success_url: `${protocol}://${host}/signup/success/${member.qrToken}`,
        cancel_url: `${protocol}://${host}/c/${coach.slug}?cancelled=true`,
        metadata: { memberId: member.id, coachId: coach.id, signupFlow: "true" },
      });

      res.status(201).json({ checkoutUrl: session.url });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Please fill in all fields correctly.", errors: err.errors });
      }
      console.error("[Coach Signup] Error:", err);
      throw err;
    }
  });

  app.get("/api/plans", async (_req, res) => {
    const plans = await storage.getPlans();
    res.json(plans);
  });

  app.post("/api/plans/sync", async (_req, res) => {
    try {
      await runStartupSeed();
      const plans = await storage.getPlans();
      res.json({ success: true, count: plans.length });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/members", async (_req, res) => {
    const members = await storage.getMembers();
    res.json(members);
  });

  app.get("/api/members/:id", async (req, res) => {
    const member = await storage.getMember(req.params.id);
    if (!member) return res.status(404).json({ message: "Member not found" });
    res.json(member);
  });

  app.post("/api/members/signup", async (req, res) => {
    try {
      const signupSchema = z.object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        email: z.string().email(),
        phone: z.string().min(1),
        planId: z.string().min(1),
      });
      const data = signupSchema.parse(req.body);

      const existing = await storage.getMemberByEmail(data.email);
      if (existing) {
        return res.status(409).json({ message: "An account with this email already exists. Please check in at the front desk." });
      }

      const plan = await storage.getPlan(data.planId);
      if (!plan) return res.status(400).json({ message: "Invalid plan selected" });

      const memberData = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        planId: data.planId,
        status: "inactive" as const,
      };

      const member = await storage.createMember(memberData);

      const stripe = await getUncachableStripeClient();

      const customer = await stripe.customers.create({
        email: data.email,
        name: `${data.firstName} ${data.lastName}`,
        phone: data.phone,
        metadata: { memberId: member.id, memberNumber: member.memberId },
      });
      await storage.updateMember(member.id, { stripeCustomerId: customer.id });

      const planToStripeMap: Record<string, string> = {};
      const productsResult = await db.execute(sql`
        SELECT p.name, pr.id as price_id
        FROM stripe.products p
        JOIN stripe.prices pr ON pr.product = p.id AND pr.active = true
        WHERE p.active = true
      `);
      for (const row of productsResult.rows as any[]) {
        planToStripeMap[row.name] = row.price_id;
      }

      const stripePriceId = planToStripeMap[plan.name];
      if (!stripePriceId) {
        return res.status(400).json({ message: "No Stripe price found for this plan. Please contact the front desk." });
      }

      const host = req.get("host") || "localhost";
      const protocol = req.protocol;

      const session = await stripe.checkout.sessions.create({
        customer: customer.id,
        line_items: [{ price: stripePriceId, quantity: 1 }],
        mode: "payment",
        allow_promotion_codes: true,
        success_url: `${protocol}://${host}/signup/success/${member.qrToken}`,
        cancel_url: `${protocol}://${host}/signup?cancelled=true`,
        metadata: { memberId: member.id, signupFlow: "true" },
      });

      res.status(201).json({ checkoutUrl: session.url, memberId: member.id });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Please fill in all fields correctly.", errors: err.errors });
      }
      console.error("[Signup] Error:", err);
      throw err;
    }
  });

  app.post("/api/members/signup/activate/:qrToken", async (req, res) => {
    try {
      const member = await storage.getMemberByQrToken(req.params.qrToken);
      if (!member) return res.status(404).json({ message: "Member not found" });

      if (member.status === "active") {
        return res.json(member);
      }

      const now = new Date();
      const nextPayment = new Date(now);
      nextPayment.setMonth(nextPayment.getMonth() + 1);

      const updated = await storage.updateMember(member.id, {
        status: "active",
        lastPaymentDate: now,
        lastPaymentAmount: member.plan?.price ?? 0,
        nextPaymentDate: member.plan?.isRecurring ? nextPayment : null,
      });

      if (isHighLevelConfigured()) {
        try {
          const memberWithPlan = await storage.getMember(member.id);
          if (memberWithPlan) {
            const host = req.get("host") || "localhost";
            const protocol = req.protocol;
            const passUrl = `${protocol}://${host}/pass/${member.qrToken}`;
            const { contactId } = await syncMemberToHighLevel(memberWithPlan, passUrl);
            await storage.updateMember(member.id, { highlevelContactId: contactId });
          }
        } catch (hlErr) {
          console.error("[HighLevel] Auto-sync on signup activation failed:", hlErr);
        }
      }

      if (isEmailConfigured()) {
        try {
          const memberWithPlan = await storage.getMember(member.id);
          if (memberWithPlan) {
            const host = req.get("host") || "localhost";
            const protocol = req.protocol;
            const baseUrl = `${protocol}://${host}`;
            await sendPassEmail({
              id: memberWithPlan.id,
              firstName: memberWithPlan.firstName,
              lastName: memberWithPlan.lastName,
              memberId: memberWithPlan.memberId,
              email: memberWithPlan.email,
              qrToken: memberWithPlan.qrToken,
              planName: memberWithPlan.plan?.name || "Move Fitness",
              status: memberWithPlan.status,
              nextPaymentDate: memberWithPlan.nextPaymentDate?.toISOString() ?? null,
              highlevelContactId: memberWithPlan.highlevelContactId ?? null,
            }, baseUrl);
          }
        } catch (emailErr) {
          console.error("[Email] Auto-send on activation failed:", emailErr);
        }
      }

      res.json(updated);
    } catch (err) {
      console.error("[Signup] Activation error:", err);
      throw err;
    }
  });

  app.post("/api/members", async (req, res) => {
    try {
      const data = insertMemberSchema.parse(req.body);
      const member = await storage.createMember(data);

      if (isHighLevelConfigured()) {
        try {
          const memberWithPlan = await storage.getMember(member.id);
          if (memberWithPlan) {
            const host = req.get("host") || "localhost";
            const protocol = req.protocol;
            const passUrl = `${protocol}://${host}/pass/${member.qrToken}`;
            const { contactId } = await syncMemberToHighLevel(memberWithPlan, passUrl);
            await storage.updateMember(member.id, { highlevelContactId: contactId });
          }
        } catch (hlErr) {
          console.error("[HighLevel] Auto-sync failed:", hlErr);
        }
      }

      const updated = await storage.getMember(member.id);
      res.status(201).json(updated ?? member);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: err.errors });
      }
      throw err;
    }
  });

  app.patch("/api/members/:id", async (req, res) => {
    const member = await storage.updateMember(req.params.id, req.body);
    if (!member) return res.status(404).json({ message: "Member not found" });
    res.json(member);
  });

  app.delete("/api/members/:id", async (req, res) => {
    const deleted = await storage.deleteMember(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Member not found" });
    res.json({ success: true });
  });

  app.post("/api/members/:id/payment", async (req, res) => {
    const { amount, nextPaymentDate } = req.body;
    if (!amount) return res.status(400).json({ message: "amount is required (in cents)" });

    const now = new Date();
    const updateData: Record<string, any> = {
      lastPaymentDate: now,
      lastPaymentAmount: parseInt(amount),
    };

    if (nextPaymentDate) {
      updateData.nextPaymentDate = new Date(nextPaymentDate);
    }

    const member = await storage.updateMember(req.params.id, updateData);
    if (!member) return res.status(404).json({ message: "Member not found" });

    if (isHighLevelConfigured() && member.highlevelContactId) {
      try {
        const memberWithPlan = await storage.getMember(member.id);
        if (memberWithPlan) {
          const host = req.get("host") || "localhost";
          const protocol = req.protocol;
          const passUrl = `${protocol}://${host}/pass/${member.qrToken}`;
          await syncMemberToHighLevel(memberWithPlan, passUrl);
        }
      } catch (hlErr) {
        console.error("[HighLevel] Payment sync failed:", hlErr);
      }
    }

    const updated = await storage.getMember(member.id);
    res.json(updated ?? member);
  });

  app.post("/api/scan", async (req, res) => {
    const { qrToken } = req.body;
    if (!qrToken) return res.status(400).json({ message: "qrToken required" });

    const member = await storage.getMemberByQrToken(qrToken);
    if (!member) {
      return res.json({
        result: "error",
        message: "INVALID CODE",
        member: null,
      });
    }

    let result = "success";
    let message = "GOOD TO GO";

    if (member.status === "past_due") {
      result = "error";
      message = "PAYMENT DECLINED";
    } else if (member.status === "grace") {
      result = "warning";
      message = "CARD EXPIRING SOON";
    } else if (member.status === "cancelled") {
      result = "error";
      message = "MEMBERSHIP CANCELLED";
    } else if (member.status === "inactive") {
      result = "error";
      message = "MEMBERSHIP INACTIVE";
    } else if (member.status === "paused") {
      result = "warning";
      message = "MEMBERSHIP PAUSED";
    }

    if (member.sessionsRemaining !== null && member.sessionsRemaining <= 0 && member.status === "active") {
      result = "error";
      message = "NO SESSIONS REMAINING";
    }

    await storage.createScan({ memberId: member.id, result });

    if (result === "success" && member.sessionsRemaining !== null && member.sessionsRemaining > 0) {
      await storage.updateMember(member.id, {
        sessionsRemaining: member.sessionsRemaining - 1,
      });
    }

    res.json({
      result,
      message,
      member: {
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        status: member.status,
        planName: member.plan?.name ?? "Unknown",
        sessionsRemaining: member.sessionsRemaining,
      },
    });
  });

  app.get("/api/pass/:qrToken", async (req, res) => {
    const member = await storage.getMemberByQrToken(req.params.qrToken);
    if (!member) return res.status(404).json({ message: "Pass not found" });
    res.json({
      firstName: member.firstName,
      lastName: member.lastName,
      memberId: member.memberId,
      qrToken: member.qrToken,
      planName: member.plan?.name ?? "Unknown",
      status: member.status,
      sessionsRemaining: member.sessionsRemaining,
      lastPaymentDate: member.lastPaymentDate,
      nextPaymentDate: member.nextPaymentDate,
      lastPaymentAmount: member.lastPaymentAmount,
    });
  });

  app.get("/api/dashboard", async (_req, res) => {
    const stats = await storage.getDashboardStats();
    res.json(stats);
  });

  app.get("/api/scans/recent", async (_req, res) => {
    const recent = await storage.getRecentScans(20);
    res.json(recent);
  });

  app.get("/api/highlevel/status", async (_req, res) => {
    res.json({ configured: isHighLevelConfigured() });
  });

  app.post("/api/highlevel/sync/:memberId", async (req, res) => {
    if (!isHighLevelConfigured()) {
      return res.status(400).json({ message: "HighLevel is not configured" });
    }

    const member = await storage.getMember(req.params.memberId);
    if (!member) return res.status(404).json({ message: "Member not found" });

    try {
      const host = req.get("host") || "localhost";
      const protocol = req.protocol;
      const passUrl = `${protocol}://${host}/pass/${member.qrToken}`;
      const { contactId, action } = await syncMemberToHighLevel(member, passUrl);
      await storage.updateMember(member.id, { highlevelContactId: contactId });
      res.json({ message: `Contact ${action} in HighLevel`, contactId });
    } catch (err: any) {
      console.error("[HighLevel] Sync error:", err);
      res.status(500).json({ message: err.message || "Failed to sync with HighLevel" });
    }
  });

  app.post("/api/highlevel/sync-all", async (req, res) => {
    if (!isHighLevelConfigured()) {
      return res.status(400).json({ message: "HighLevel is not configured" });
    }

    const members = await storage.getMembers();
    const results = { synced: 0, failed: 0, errors: [] as string[] };

    for (const member of members) {
      try {
        const host = req.get("host") || "localhost";
        const protocol = req.protocol;
        const passUrl = `${protocol}://${host}/pass/${member.qrToken}`;
        const { contactId } = await syncMemberToHighLevel(member, passUrl);
        await storage.updateMember(member.id, { highlevelContactId: contactId });
        results.synced++;
      } catch (err: any) {
        results.failed++;
        results.errors.push(`${member.firstName} ${member.lastName}: ${err.message}`);
      }
    }

    res.json(results);
  });

  app.post("/api/members/:id/send-pass", async (req, res) => {
    try {
      const member = await storage.getMember(req.params.id);
      if (!member) return res.status(404).json({ message: "Member not found" });

      if (!isEmailConfigured()) {
        return res.status(501).json({
          message: "Email not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS in your secrets.",
        });
      }

      const host = req.get("host") || "localhost";
      const protocol = req.protocol;
      const baseUrl = `${protocol}://${host}`;

      await sendPassEmail({
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        memberId: member.memberId,
        email: member.email,
        qrToken: member.qrToken,
        planName: member.plan?.name || "Move Fitness",
        status: member.status,
        nextPaymentDate: member.nextPaymentDate?.toISOString() ?? null,
        highlevelContactId: member.highlevelContactId ?? null,
      }, baseUrl);

      res.json({ success: true, sentTo: member.email });
    } catch (err: any) {
      console.error("[Email] Send pass error:", err?.message || err);
      res.status(500).json({ message: err?.message || "Failed to send pass email" });
    }
  });

  app.get("/api/email/status", (_req, res) => {
    res.json({ configured: isEmailConfigured() });
  });

  app.get("/api/wallet/apple/:qrToken", async (req, res) => {
    try {
      const member = await storage.getMemberByQrToken(req.params.qrToken);
      if (!member) return res.status(404).json({ message: "Member not found" });

      if (!isAppleWalletConfigured()) {
        return res.status(501).json({
          message: "Apple Wallet not configured. Admin needs to add APPLE_WALLET_PASS_TYPE_ID, APPLE_WALLET_TEAM_ID, APPLE_WALLET_CERT, and APPLE_WALLET_KEY secrets.",
          setup: {
            required: ["APPLE_WALLET_PASS_TYPE_ID", "APPLE_WALLET_TEAM_ID", "APPLE_WALLET_CERT", "APPLE_WALLET_KEY"],
            optional: ["APPLE_WALLET_KEY_PASSPHRASE"],
            docs: "https://developer.apple.com/documentation/walletpasses"
          }
        });
      }

      const passBuffer = await generateAppleWalletPass({
        firstName: member.firstName,
        lastName: member.lastName,
        memberId: member.memberId,
        qrToken: member.qrToken,
        planName: member.planName || "Move Fitness",
        status: member.status,
        nextPaymentDate: member.nextPaymentDate ?? null,
      });

      res.set({
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": `attachment; filename="${member.memberId}.pkpass"`,
        "Content-Length": passBuffer.length,
      });
      res.send(passBuffer);
    } catch (err: any) {
      console.error("[Apple Wallet] Error generating pass:", err?.message || err);
      res.status(500).json({ message: "Failed to generate Apple Wallet pass", error: err?.message });
    }
  });

  app.get("/api/wallet/google/:qrToken", async (req, res) => {
    const member = await storage.getMemberByQrToken(req.params.qrToken);
    if (!member) return res.status(404).json({ message: "Member not found" });

    if (!process.env.GOOGLE_WALLET_ISSUER_ID || !process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_KEY) {
      return res.status(501).json({
        message: "Google Wallet integration not configured yet. Please provide your Google Cloud service account credentials.",
        setup: {
          required: ["GOOGLE_WALLET_ISSUER_ID", "GOOGLE_WALLET_SERVICE_ACCOUNT_KEY"],
          docs: "https://developers.google.com/wallet/generic/web"
        }
      });
    }

    res.status(501).json({ message: "Google Wallet pass generation pending service account configuration" });
  });

  app.get("/api/stripe/publishable-key", async (_req, res) => {
    try {
      const key = await getStripePublishableKey();
      res.json({ publishableKey: key });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/stripe/products", async (_req, res) => {
    try {
      const result = await db.execute(sql`
        SELECT 
          p.id as product_id,
          p.name as product_name,
          p.description as product_description,
          p.active as product_active,
          p.metadata as product_metadata,
          pr.id as price_id,
          pr.unit_amount,
          pr.currency,
          pr.recurring,
          pr.active as price_active
        FROM stripe.products p
        LEFT JOIN stripe.prices pr ON pr.product = p.id AND pr.active = true
        WHERE p.active = true
        ORDER BY p.name, pr.unit_amount
      `);

      const productsMap = new Map<string, any>();
      for (const row of result.rows) {
        const r = row as any;
        if (!productsMap.has(r.product_id)) {
          productsMap.set(r.product_id, {
            id: r.product_id,
            name: r.product_name,
            description: r.product_description,
            metadata: r.product_metadata,
            prices: [],
          });
        }
        if (r.price_id) {
          productsMap.get(r.product_id).prices.push({
            id: r.price_id,
            unit_amount: r.unit_amount,
            currency: r.currency,
            recurring: r.recurring,
          });
        }
      }

      res.json(Array.from(productsMap.values()));
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/stripe/checkout", async (req, res) => {
    try {
      const { priceId, memberId } = req.body;
      if (!priceId) return res.status(400).json({ message: "priceId is required" });

      const stripe = await getUncachableStripeClient();

      let customerEmail: string | undefined;
      let memberRecord: any = null;

      if (memberId) {
        memberRecord = await storage.getMember(memberId);
        if (memberRecord) {
          customerEmail = memberRecord.email;

          if (memberRecord.stripeCustomerId) {
            const session = await stripe.checkout.sessions.create({
              customer: memberRecord.stripeCustomerId,
              line_items: [{ price: priceId, quantity: 1 }],
              mode: "payment",
              allow_promotion_codes: true,
              success_url: `${req.protocol}://${req.get("host")}/pass/${memberRecord.qrToken}?payment=success`,
              cancel_url: `${req.protocol}://${req.get("host")}/pass/${memberRecord.qrToken}?payment=cancelled`,
              metadata: { memberId: memberRecord.id },
            });
            return res.json({ url: session.url });
          }
        }
      }

      const sessionParams: any = {
        line_items: [{ price: priceId, quantity: 1 }],
        mode: "payment",
        allow_promotion_codes: true,
        success_url: `${req.protocol}://${req.get("host")}${memberRecord ? `/pass/${memberRecord.qrToken}?payment=success` : "/?payment=success"}`,
        cancel_url: `${req.protocol}://${req.get("host")}${memberRecord ? `/pass/${memberRecord.qrToken}?payment=cancelled` : "/?payment=cancelled"}`,
        metadata: memberId ? { memberId } : {},
      };

      if (customerEmail) {
        sessionParams.customer_email = customerEmail;
      }

      const session = await stripe.checkout.sessions.create(sessionParams);
      res.json({ url: session.url });
    } catch (err: any) {
      console.error("[Stripe] Checkout error:", err);
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/stripe/create-customer", async (req, res) => {
    try {
      const { memberId } = req.body;
      if (!memberId) return res.status(400).json({ message: "memberId is required" });

      const member = await storage.getMember(memberId);
      if (!member) return res.status(404).json({ message: "Member not found" });

      if (member.stripeCustomerId) {
        return res.json({ customerId: member.stripeCustomerId });
      }

      const stripe = await getUncachableStripeClient();
      const customer = await stripe.customers.create({
        email: member.email,
        name: `${member.firstName} ${member.lastName}`,
        phone: member.phone,
        metadata: { memberId: member.id, memberNumber: member.memberId },
      });

      await storage.updateMember(member.id, { stripeCustomerId: customer.id });
      res.json({ customerId: customer.id });
    } catch (err: any) {
      console.error("[Stripe] Create customer error:", err);
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/stripe/send-payment-link", async (req, res) => {
    try {
      const { memberId, priceId } = req.body;
      if (!memberId || !priceId) {
        return res.status(400).json({ message: "memberId and priceId are required" });
      }

      const member = await storage.getMember(memberId);
      if (!member) return res.status(404).json({ message: "Member not found" });

      const stripe = await getUncachableStripeClient();

      if (!member.stripeCustomerId) {
        const customer = await stripe.customers.create({
          email: member.email,
          name: `${member.firstName} ${member.lastName}`,
          phone: member.phone,
          metadata: { memberId: member.id, memberNumber: member.memberId },
        });
        await storage.updateMember(member.id, { stripeCustomerId: customer.id });
      }

      const session = await stripe.checkout.sessions.create({
        customer_email: member.email,
        line_items: [{ price: priceId, quantity: 1 }],
        mode: "payment",
        allow_promotion_codes: true,
        success_url: `${req.protocol}://${req.get("host")}/pass/${member.qrToken}?payment=success`,
        cancel_url: `${req.protocol}://${req.get("host")}/pass/${member.qrToken}?payment=cancelled`,
        metadata: { memberId: member.id },
      });

      res.json({ url: session.url, checkoutUrl: session.url });
    } catch (err: any) {
      console.error("[Stripe] Payment link error:", err);
      res.status(500).json({ message: err.message });
    }
  });

  return httpServer;
}
