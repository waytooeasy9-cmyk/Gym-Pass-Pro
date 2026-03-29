import { db } from "./db";
import { members, plans, scans, coaches, type Member, type InsertMember, type Plan, type InsertPlan, type Scan, type InsertScan, type Coach } from "@shared/schema";
import { eq, desc, sql, count, gte } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  getCoaches(): Promise<Coach[]>;
  getCoach(id: string): Promise<Coach | undefined>;
  getCoachBySlug(slug: string): Promise<Coach | undefined>;
  getCoachByQrToken(token: string): Promise<Coach | undefined>;

  getPlans(): Promise<Plan[]>;
  getPlan(id: string): Promise<Plan | undefined>;
  createPlan(plan: InsertPlan): Promise<Plan>;

  getMembers(): Promise<(Member & { plan: Plan | null })[]>;
  getMember(id: string): Promise<(Member & { plan: Plan | null }) | undefined>;
  getMemberByQrToken(token: string): Promise<(Member & { plan: Plan | null }) | undefined>;
  getMemberByMemberId(memberId: string): Promise<(Member & { plan: Plan | null }) | undefined>;
  getMemberByEmail(email: string): Promise<(Member & { plan: Plan | null }) | undefined>;
  createMember(member: InsertMember): Promise<Member>;
  updateMember(id: string, data: Partial<Member>): Promise<Member | undefined>;

  deleteMember(id: string): Promise<boolean>;
  createScan(scan: InsertScan): Promise<Scan>;
  getScansToday(): Promise<number>;
  getRecentScans(limit: number): Promise<(Scan & { member: Member })[]>;

  getDashboardStats(): Promise<{
    activeMembers: number;
    todayScans: number;
    pastDueMembers: number;
    totalMembers: number;
  }>;
}

function generateMemberId(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `M-${num}`;
}

function generateQrToken(): string {
  return `MOVEFIT-${randomUUID().split("-")[0].toUpperCase()}`;
}

export class DatabaseStorage implements IStorage {
  async getCoaches(): Promise<Coach[]> {
    return db.select().from(coaches).where(eq(coaches.isActive, true));
  }

  async getCoach(id: string): Promise<Coach | undefined> {
    const [coach] = await db.select().from(coaches).where(eq(coaches.id, id));
    return coach;
  }

  async getCoachBySlug(slug: string): Promise<Coach | undefined> {
    const [coach] = await db.select().from(coaches).where(eq(coaches.slug, slug));
    return coach;
  }

  async getCoachByQrToken(token: string): Promise<Coach | undefined> {
    const [coach] = await db.select().from(coaches).where(eq(coaches.qrToken, token));
    return coach;
  }

  async getPlans(): Promise<Plan[]> {
    return db.select().from(plans);
  }

  async getPlan(id: string): Promise<Plan | undefined> {
    const [plan] = await db.select().from(plans).where(eq(plans.id, id));
    return plan;
  }

  async createPlan(plan: InsertPlan): Promise<Plan> {
    const [created] = await db.insert(plans).values(plan).returning();
    return created;
  }

  async getMembers(): Promise<(Member & { plan: Plan | null })[]> {
    const rows = await db
      .select()
      .from(members)
      .leftJoin(plans, eq(members.planId, plans.id))
      .orderBy(desc(members.joinDate));

    return rows.map((r) => ({ ...r.members, plan: r.plans }));
  }

  async getMember(id: string): Promise<(Member & { plan: Plan | null }) | undefined> {
    const [row] = await db
      .select()
      .from(members)
      .leftJoin(plans, eq(members.planId, plans.id))
      .where(eq(members.id, id));
    if (!row) return undefined;
    return { ...row.members, plan: row.plans };
  }

  async getMemberByQrToken(token: string): Promise<(Member & { plan: Plan | null }) | undefined> {
    const [row] = await db
      .select()
      .from(members)
      .leftJoin(plans, eq(members.planId, plans.id))
      .where(eq(members.qrToken, token));
    if (!row) return undefined;
    return { ...row.members, plan: row.plans };
  }

  async getMemberByMemberId(memberId: string): Promise<(Member & { plan: Plan | null }) | undefined> {
    const [row] = await db
      .select()
      .from(members)
      .leftJoin(plans, eq(members.planId, plans.id))
      .where(eq(members.memberId, memberId));
    if (!row) return undefined;
    return { ...row.members, plan: row.plans };
  }

  async getMemberByEmail(email: string): Promise<(Member & { plan: Plan | null }) | undefined> {
    const [row] = await db
      .select()
      .from(members)
      .leftJoin(plans, eq(members.planId, plans.id))
      .where(eq(members.email, email));
    if (!row) return undefined;
    return { ...row.members, plan: row.plans };
  }

  async createMember(data: InsertMember): Promise<Member> {
    const memberId = generateMemberId();
    const qrToken = generateQrToken();

    const planRow = data.planId ? await this.getPlan(data.planId) : null;
    const sessionsRemaining = planRow?.sessions ?? null;

    const [created] = await db
      .insert(members)
      .values({
        ...data,
        memberId,
        qrToken,
        sessionsRemaining,
      })
      .returning();
    return created;
  }

  async updateMember(id: string, data: Partial<Member>): Promise<Member | undefined> {
    const [updated] = await db
      .update(members)
      .set(data)
      .where(eq(members.id, id))
      .returning();
    return updated;
  }

  async deleteMember(id: string): Promise<boolean> {
    await db.delete(scans).where(eq(scans.memberId, id));
    const [deleted] = await db.delete(members).where(eq(members.id, id)).returning();
    return !!deleted;
  }

  async createScan(scan: InsertScan): Promise<Scan> {
    const [created] = await db.insert(scans).values(scan).returning();
    return created;
  }

  async getScansToday(): Promise<number> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [result] = await db
      .select({ count: count() })
      .from(scans)
      .where(gte(scans.scannedAt, startOfDay));
    return result?.count ?? 0;
  }

  async getRecentScans(limit: number): Promise<(Scan & { member: Member })[]> {
    const rows = await db
      .select()
      .from(scans)
      .innerJoin(members, eq(scans.memberId, members.id))
      .orderBy(desc(scans.scannedAt))
      .limit(limit);
    return rows.map((r) => ({ ...r.scans, member: r.members }));
  }

  async getDashboardStats() {
    const [activeResult] = await db
      .select({ count: count() })
      .from(members)
      .where(eq(members.status, "active"));

    const [inactiveResult] = await db
      .select({ count: count() })
      .from(members)
      .where(eq(members.status, "inactive"));

    const [pausedResult] = await db
      .select({ count: count() })
      .from(members)
      .where(eq(members.status, "paused"));

    const [pastDueResult] = await db
      .select({ count: count() })
      .from(members)
      .where(eq(members.status, "past_due"));

    const [cancelledResult] = await db
      .select({ count: count() })
      .from(members)
      .where(eq(members.status, "cancelled"));

    const [totalResult] = await db.select({ count: count() }).from(members);

    const todayScans = await this.getScansToday();

    return {
      activeMembers: activeResult?.count ?? 0,
      inactiveMembers: inactiveResult?.count ?? 0,
      pausedMembers: pausedResult?.count ?? 0,
      todayScans,
      pastDueMembers: pastDueResult?.count ?? 0,
      cancelledMembers: cancelledResult?.count ?? 0,
      totalMembers: totalResult?.count ?? 0,
    };
  }
}

export const storage = new DatabaseStorage();
