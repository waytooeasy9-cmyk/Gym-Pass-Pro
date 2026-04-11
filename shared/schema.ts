import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, decimal, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const coaches = pgTable("coaches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  stripeProductId: text("stripe_product_id").notNull().unique(),
  qrToken: text("qr_token").notNull().unique(),
  bio: text("bio"),
  isActive: boolean("is_active").notNull().default(true),
});

export const memberStatusEnum = pgEnum("member_status", ["active", "inactive", "paused", "grace", "past_due", "cancelled"]);

export const planCategoryEnum = pgEnum("plan_category", [
  "drop_in",
  "small_group",
  "semi_private",
  "private"
]);

export const plans = pgTable("plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: planCategoryEnum("category").notNull(),
  price: integer("price").notNull(),
  sessions: integer("sessions"),
  isRecurring: boolean("is_recurring").notNull().default(false),
});

export const members = pgTable("members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberId: text("member_id").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  planId: varchar("plan_id").references(() => plans.id),
  status: memberStatusEnum("status").notNull().default("active"),
  qrToken: text("qr_token").notNull().unique(),
  sessionsRemaining: integer("sessions_remaining"),
  lastPaymentDate: timestamp("last_payment_date"),
  nextPaymentDate: timestamp("next_payment_date"),
  lastPaymentAmount: integer("last_payment_amount"),
  stripeCustomerId: text("stripe_customer_id"),
  highlevelContactId: text("highlevel_contact_id"),
  coachId: varchar("coach_id").references(() => coaches.id),
  joinDate: timestamp("join_date").notNull().defaultNow(),
});

export const scans = pgTable("scans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberId: varchar("member_id").references(() => members.id).notNull(),
  scannedAt: timestamp("scanned_at").notNull().defaultNow(),
  result: text("result").notNull(),
});

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const insertCoachSchema = createInsertSchema(coaches).omit({ id: true });
export type Coach = typeof coaches.$inferSelect;
export type InsertCoach = z.infer<typeof insertCoachSchema>;

export const insertPlanSchema = createInsertSchema(plans).omit({ id: true });
export const insertMemberSchema = createInsertSchema(members).omit({
  id: true,
  memberId: true,
  qrToken: true,
  joinDate: true,
  stripeCustomerId: true,
  highlevelContactId: true,
  sessionsRemaining: true,
  lastPaymentDate: true,
  nextPaymentDate: true,
  lastPaymentAmount: true,
});
export const insertScanSchema = createInsertSchema(scans).omit({ id: true, scannedAt: true });

export type Plan = typeof plans.$inferSelect;
export type InsertPlan = z.infer<typeof insertPlanSchema>;
export type Member = typeof members.$inferSelect;
export type InsertMember = z.infer<typeof insertMemberSchema>;
export type Scan = typeof scans.$inferSelect;
export type InsertScan = z.infer<typeof insertScanSchema>;
