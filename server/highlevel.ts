import type { Member, Plan } from "@shared/schema";

const BASE_URL = "https://services.leadconnectorhq.com";

function getHeaders() {
  const apiKey = process.env.HIGHLEVEL_API_KEY;
  if (!apiKey) throw new Error("HIGHLEVEL_API_KEY is not configured");
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Version: "2021-07-28",
  };
}

function getLocationId(): string {
  const id = process.env.HIGHLEVEL_LOCATION_ID;
  if (!id) throw new Error("HIGHLEVEL_LOCATION_ID is not configured");
  return id;
}

type HighLevelContact = {
  id: string;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  tags: string[];
};

type HighLevelSearchResponse = {
  contacts?: HighLevelContact[];
  contact?: HighLevelContact;
};

export async function findContactByEmail(email: string): Promise<HighLevelContact | null> {
  const locationId = getLocationId();
  const res = await fetch(
    `${BASE_URL}/contacts/search/duplicate?locationId=${locationId}&email=${encodeURIComponent(email)}`,
    { method: "GET", headers: getHeaders() }
  );

  if (!res.ok) {
    const text = await res.text();
    console.error(`[HighLevel] Search failed (${res.status}):`, text);
    return null;
  }

  const data: HighLevelSearchResponse = await res.json();
  return data.contact ?? null;
}

function buildContactPayload(
  member: Member & { plan: Plan | null },
  passUrl?: string
) {
  const statusTagMap: Record<string, string> = {
    active: "Active",
    inactive: "Inactive",
    paused: "Paused",
    grace: "Grace Period",
    past_due: "Past Due",
    cancelled: "Cancelled",
  };
  const tags = [
    "Move Fitness Member",
    statusTagMap[member.status] ?? member.status,
    member.plan?.name ?? "No Plan",
  ];

  const payload: Record<string, any> = {
    locationId: getLocationId(),
    email: member.email,
    phone: member.phone,
    firstName: member.firstName,
    lastName: member.lastName,
    tags,
    source: "Move Fitness App",
  };

  if (passUrl) {
    payload.website = passUrl;
  }

  const notes: string[] = [
    `Member ID: ${member.memberId}`,
    `QR Token: ${member.qrToken}`,
    `Plan: ${member.plan?.name ?? "None"}`,
    `Status: ${member.status}`,
    `Sessions Remaining: ${member.sessionsRemaining ?? "Unlimited"}`,
  ];

  if (member.lastPaymentDate) {
    notes.push(`Last Payment: $${((member.lastPaymentAmount ?? 0) / 100).toFixed(2)} on ${new Date(member.lastPaymentDate).toLocaleDateString("en-US")}`);
  }
  if (member.nextPaymentDate) {
    notes.push(`Next Payment Due: ${new Date(member.nextPaymentDate).toLocaleDateString("en-US")}`);
  }

  payload.companyName = `Move Fitness - ${member.plan?.name ?? "No Plan"}`;

  return payload;
}

export async function createOrUpdateContact(
  member: Member & { plan: Plan | null },
  passUrl?: string
): Promise<{ contactId: string; action: "created" | "updated" }> {
  const existing = await findContactByEmail(member.email);
  const payload = buildContactPayload(member, passUrl);

  if (existing) {
    const { locationId, ...updatePayload } = payload;
    const res = await fetch(`${BASE_URL}/contacts/${existing.id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(updatePayload),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HighLevel update failed (${res.status}): ${text}`);
    }

    const data = await res.json();
    return { contactId: data.contact?.id ?? existing.id, action: "updated" };
  } else {
    const res = await fetch(`${BASE_URL}/contacts/`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HighLevel create failed (${res.status}): ${text}`);
    }

    const data = await res.json();
    return { contactId: data.contact?.id, action: "created" };
  }
}

export async function syncMemberToHighLevel(
  member: Member & { plan: Plan | null },
  passUrl?: string
): Promise<{ contactId: string; action: "created" | "updated" }> {
  const result = await createOrUpdateContact(member, passUrl);
  console.log(`[HighLevel] Contact ${result.action}: ${member.firstName} ${member.lastName} (${result.contactId})`);
  return result;
}

export function isConfigured(): boolean {
  return !!process.env.HIGHLEVEL_API_KEY;
}
