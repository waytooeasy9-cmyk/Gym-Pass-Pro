import nodemailer from "nodemailer";
import { generateAppleWalletPass, isAppleWalletConfigured } from "./appleWallet";
import { sendPassEmailViaHighLevel, syncMemberToHighLevel, isConfigured as isHighLevelConfigured } from "./highlevel";
import { storage } from "./storage";

export function isSmtpConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function isEmailConfigured(): boolean {
  return isHighLevelConfigured() || isSmtpConfigured();
}

type MemberEmailData = {
  id: string;
  firstName: string;
  lastName: string;
  memberId: string;
  email: string;
  qrToken: string;
  planName: string;
  status: string;
  nextPaymentDate: string | null;
  highlevelContactId?: string | null;
};

export async function sendPassEmail(member: MemberEmailData, baseUrl: string): Promise<void> {
  const passUrl = `${baseUrl}/pass/${member.qrToken}`;
  const appleWalletUrl = `${baseUrl}/api/wallet/apple/${member.qrToken}`;

  // Prefer HighLevel — find or sync contact, then send via HL conversations
  if (isHighLevelConfigured()) {
    let contactId = member.highlevelContactId;

    if (!contactId) {
      try {
        const fullMember = await storage.getMember(member.id);
        if (fullMember) {
          const result = await syncMemberToHighLevel(fullMember, passUrl);
          contactId = result.contactId;
          await storage.updateMember(member.id, { highlevelContactId: contactId });
        }
      } catch (syncErr) {
        console.warn("[Email] Could not sync to HighLevel before sending:", syncErr);
      }
    }

    if (contactId) {
      await sendPassEmailViaHighLevel({
        contactId,
        firstName: member.firstName,
        lastName: member.lastName,
        memberId: member.memberId,
        email: member.email,
        planName: member.planName,
        status: member.status,
        nextPaymentDate: member.nextPaymentDate,
        passUrl,
        appleWalletUrl,
      });
      return;
    }

    console.warn("[Email] HighLevel configured but could not get contactId — falling back to SMTP");
  }

  // Fallback: SMTP with .pkpass attachment
  if (!isSmtpConfigured()) {
    throw new Error("No email method configured. Add SMTP credentials or ensure HighLevel is set up.");
  }

  await sendPassEmailViaSMTP(member, passUrl, appleWalletUrl);
}

async function sendPassEmailViaSMTP(
  member: MemberEmailData,
  passUrl: string,
  appleWalletUrl: string
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const fromName = process.env.SMTP_FROM_NAME || "Move Fitness Complex";
  const fromEmail = process.env.SMTP_USER!;

  const statusLabel =
    member.status === "active" ? "Active"
    : member.status === "inactive" ? "Inactive"
    : member.status === "paused" ? "Paused"
    : member.status === "grace" ? "Grace Period"
    : member.status === "past_due" ? "Past Due"
    : "Cancelled";

  const renewalText = member.nextPaymentDate
    ? new Intl.DateTimeFormat("en-AU", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
        new Date(member.nextPaymentDate)
      )
    : "—";

  const attachments: any[] = [];
  if (isAppleWalletConfigured()) {
    try {
      const passBuffer = await generateAppleWalletPass({
        firstName: member.firstName,
        lastName: member.lastName,
        memberId: member.memberId,
        qrToken: member.qrToken,
        planName: member.planName || "Move Fitness",
        status: member.status,
        nextPaymentDate: member.nextPaymentDate,
      });
      attachments.push({
        filename: `${member.memberId}-movefit.pkpass`,
        content: passBuffer,
        contentType: "application/vnd.apple.pkpass",
      });
    } catch (err) {
      console.warn("[Email] Could not attach Apple Wallet pass:", err);
    }
  }

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Your Move Fitness Pass</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:40px 16px;"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
      <tr><td style="background:#111;border-radius:16px 16px 0 0;padding:32px;">
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
          <td><span style="font-size:28px;font-weight:900;font-style:italic;color:#fff;letter-spacing:-1px;">M<span style="color:#ef4444;">O</span>VE</span>
          <span style="display:block;font-size:9px;font-weight:700;color:#9ca3af;letter-spacing:3px;text-transform:uppercase;margin-top:2px;">FITNESS COMPLEX</span></td>
          <td align="right"><span style="background:#ef4444;color:#fff;font-size:11px;font-weight:700;padding:4px 12px;border-radius:20px;text-transform:uppercase;">${statusLabel}</span></td>
        </tr></table>
      </td></tr>
      <tr><td style="background:#fff;padding:32px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Welcome,</p>
        <h1 style="margin:0 0 24px;font-size:28px;font-weight:900;color:#111;">${member.firstName} ${member.lastName}</h1>
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
          <tr><td style="padding-bottom:16px;border-bottom:1px solid #f3f4f6;">
            <span style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Member ID</span>
            <p style="margin:4px 0 0;font-size:18px;font-weight:700;color:#111;">${member.memberId}</p>
          </td></tr>
          <tr><td style="padding:16px 0;border-bottom:1px solid #f3f4f6;">
            <table width="100%"><tr>
              <td><span style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Plan</span>
              <p style="margin:4px 0 0;font-size:15px;font-weight:600;color:#111;">${member.planName || "Move Fitness"}</p></td>
              <td align="right"><span style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;">Next Payment</span>
              <p style="margin:4px 0 0;font-size:15px;font-weight:600;color:#111;">${renewalText}</p></td>
            </tr></table>
          </td></tr>
        </table>
        <a href="${passUrl}" style="display:block;background:#111;color:#fff;text-align:center;padding:16px;border-radius:12px;font-size:16px;font-weight:700;text-decoration:none;margin-bottom:10px;">📱 View My Digital Pass</a>
        <a href="${appleWalletUrl}" style="display:block;background:#000;color:#fff;text-align:center;padding:16px;border-radius:12px;font-size:16px;font-weight:700;text-decoration:none;">🍎 Add to Apple Wallet</a>
        <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;text-align:center;line-height:1.6;">Your Apple Wallet pass is also attached — tap it to add to your Wallet.<br>Show your QR code at the gym for quick check-in.</p>
      </td></tr>
      <tr><td style="background:#f9fafb;border-radius:0 0 16px 16px;padding:24px;text-align:center;border-top:1px solid #e5e7eb;">
        <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#374151;">Move Fitness Complex</p>
        <p style="margin:0;font-size:12px;color:#9ca3af;">Questions? Contact ndm2fit@movefc.com</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: member.email,
    subject: `Your Move Fitness Pass — ${member.firstName}`,
    html,
    attachments,
  });

  console.log(`[Email] Pass sent to ${member.email} via SMTP (${member.memberId})`);
}
