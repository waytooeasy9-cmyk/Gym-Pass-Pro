import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertMemberSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/plans", async (_req, res) => {
    const plans = await storage.getPlans();
    res.json(plans);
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

  app.post("/api/members", async (req, res) => {
    try {
      const data = insertMemberSchema.parse(req.body);
      const member = await storage.createMember(data);
      res.status(201).json(member);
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

  return httpServer;
}
