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
      // HighLevel returns 400 with meta.contactId when a duplicate phone/email exists.
      // Reuse that contact and do an update instead of throwing.
      try {
        const errBody = JSON.parse(text);
        const existingId = errBody?.meta?.contactId;
        if (existingId) {
          const { locationId, ...updatePayload } = payload;
          const updateRes = await fetch(`${BASE_URL}/contacts/${existingId}`, {
            method: "PUT",
            headers: getHeaders(),
            body: JSON.stringify(updatePayload),
          });
          if (!updateRes.ok) {
            const updateText = await updateRes.text();
            throw new Error(`HighLevel update failed (${updateRes.status}): ${updateText}`);
          }
          const updateData = await updateRes.json();
          return { contactId: updateData.contact?.id ?? existingId, action: "updated" };
        }
      } catch (parseErr: any) {
        if (parseErr.message?.startsWith("HighLevel")) throw parseErr;
      }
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

type PassEmailPayload = {
  contactId: string;
  firstName: string;
  lastName: string;
  memberId: string;
  email: string;
  planName: string;
  status: string;
  nextPaymentDate: string | null;
  passUrl: string;
  appleWalletUrl: string;
};

export async function sendPassEmailViaHighLevel(payload: PassEmailPayload): Promise<void> {
  const statusLabel =
    payload.status === "active" ? "Active"
    : payload.status === "inactive" ? "Inactive"
    : payload.status === "paused" ? "Paused"
    : payload.status === "grace" ? "Grace Period"
    : payload.status === "past_due" ? "Past Due"
    : "Cancelled";

  const renewalText = payload.nextPaymentDate
    ? new Intl.DateTimeFormat("en-AU", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
        new Date(payload.nextPaymentDate)
      )
    : "—";

  const emailBody = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Move Fitness Pass</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">

          <tr>
            <td style="background:#111;border-radius:16px 16px 0 0;padding:32px 32px 24px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size:28px;font-weight:900;font-style:italic;color:#fff;letter-spacing:-1px;">M<span style="color:#ef4444;">O</span>VE</span>
                    <span style="display:block;font-size:9px;font-weight:700;color:#9ca3af;letter-spacing:3px;text-transform:uppercase;margin-top:2px;">FITNESS COMPLEX</span>
                  </td>
                  <td align="right">
                    <span style="background:#ef4444;color:#fff;font-size:11px;font-weight:700;padding:4px 12px;border-radius:20px;letter-spacing:1px;text-transform:uppercase;">${statusLabel}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background:#fff;padding:32px;">
              <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Welcome,</p>
              <h1 style="margin:0 0 24px;font-size:28px;font-weight:900;color:#111;">${payload.firstName} ${payload.lastName}</h1>

              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td style="padding-bottom:16px;border-bottom:1px solid #f3f4f6;">
                    <span style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Member ID</span>
                    <p style="margin:4px 0 0;font-size:18px;font-weight:700;color:#111;">${payload.memberId}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 0;border-bottom:1px solid #f3f4f6;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td>
                          <span style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Plan</span>
                          <p style="margin:4px 0 0;font-size:15px;font-weight:600;color:#111;">${payload.planName || "Move Fitness"}</p>
                        </td>
                        <td align="right">
                          <span style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Next Payment</span>
                          <p style="margin:4px 0 0;font-size:15px;font-weight:600;color:#111;">${renewalText}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                <tr>
                  <td style="padding-bottom:10px;">
                    <a href="${payload.passUrl}" style="display:block;background:#111;color:#fff;text-align:center;padding:16px 24px;border-radius:12px;font-size:16px;font-weight:700;text-decoration:none;">
                      📱 View My Digital Pass
                    </a>
                  </td>
                </tr>
                <tr>
                  <td>
                    <a href="${payload.appleWalletUrl}" style="display:block;background:#000;color:#fff;text-align:center;padding:16px 24px;border-radius:12px;font-size:16px;font-weight:700;text-decoration:none;">
                      🍎 Add to Apple Wallet
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;text-align:center;line-height:1.6;">
                On iPhone: tap "Add to Apple Wallet" to save your pass directly to your Wallet app.<br>
                Show your QR code at the gym for quick check-in.
              </p>
            </td>
          </tr>

          <tr>
            <td style="background:#f9fafb;border-radius:0 0 16px 16px;padding:24px 32px;text-align:center;border-top:1px solid #e5e7eb;">
              <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#374151;">Move Fitness Complex</p>
              <p style="margin:0;font-size:12px;color:#9ca3af;">Questions? Contact ndm2fit@movefc.com</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const body: Record<string, any> = {
    type: "Email",
    contactId: payload.contactId,
    subject: `Your Move Fitness Pass — ${payload.firstName}`,
    html: emailBody,
    body: `Your Move Fitness pass for ${payload.firstName} ${payload.lastName} is ready. Member ID: ${payload.memberId}. View your pass: ${payload.passUrl}`,
  };

  const res = await fetch(`${BASE_URL}/conversations/messages`, {
    method: "POST",
    headers: { ...getHeaders(), Version: "2021-04-15" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HighLevel email failed (${res.status}): ${text}`);
  }

  console.log(`[HighLevel] Pass email sent to ${payload.email} via HighLevel conversations`);
}
