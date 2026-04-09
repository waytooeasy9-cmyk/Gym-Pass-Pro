import { PKPass } from "passkit-generator";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import * as crypto from "crypto";

const WWDR_G4 = `-----BEGIN CERTIFICATE-----
MIIEVTCCAz2gAwIBAgIUE9x3lVJx5T3GMujM/+Uh88zFztIwDQYJKoZIhvcNAQEL
BQAwYjELMAkGA1UEBhMCVVMxEzARBgNVBAoTCkFwcGxlIEluYy4xJjAkBgNVBAsT
HUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRYwFAYDVQQDEw1BcHBsZSBS
b290IENBMB4XDTIwMTIxNjE5MzYwNFoXDTMwMTIxMDAwMDAwMFowdTFEMEIGA1UE
Aww7QXBwbGUgV29ybGR3aWRlIERldmVsb3BlciBSZWxhdGlvbnMgQ2VydGlmaWNh
dGlvbiBBdXRob3JpdHkxCzAJBgNVBAsMAkc0MRMwEQYDVQQKDApBcHBsZSBJbmMu
MQswCQYDVQQGEwJVUzCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBANAf
eKp6JzKwRl/nF3bYoJ0OKY6tPTKlxGs3yeRBkWq3eXFdDDQEYHX3rkOPR8SGHgjo
v9Y5Ui8eZ/xx8YJtPH4GUnadLLzVQ+mxtLxAOnhRXVGhJeG+bJGdayFZGEHVD41t
QSo5SiHgkJ9OE0/QjJoyuNdqkh4laqQyziIZhQVg3AJK8lrrd3kCfcCXVGySjnYB
5kaP5eYq+6KwrRitbTOFOCOL6oqW7Z+uZk+jDEAnbZXQYojZQykn/e2kv1MukBVl
PNkuYmQzHWxq3Y4hqqRfFcYw7V/mjDaSlLfcOQIA+2SM1AyB8j/VNJeHdSbCb64D
YyEMe9QbsWLFApy9/a8CAwEAAaOB7zCB7DASBgNVHRMBAf8ECDAGAQH/AgEAMB8G
A1UdIwQYMBaAFCvQaUeUdgn+9GuNLkCm90dNfwheMEQGCCsGAQUFBwEBBDgwNjA0
BggrBgEFBQcwAYYoaHR0cDovL29jc3AuYXBwbGUuY29tL29jc3AwMy1hcHBsZXJv
b3RjYTAuBgNVHR8EJzAlMCOgIaAfhh1odHRwOi8vY3JsLmFwcGxlLmNvbS9yb290
LmNybDAdBgNVHQ4EFgQUW9n6HeeaGgujmXYiUIY+kchbd6gwDgYDVR0PAQH/BAQD
AgEGMBAGCiqGSIb3Y2QGAgEEAgUAMA0GCSqGSIb3DQEBCwUAA4IBAQA/Vj2e5bbD
eeZFIGi9v3OLLBKeAuOugCKMBB7DUshwgKj7zqew1UJEggOCTwb8O0kU+9h0UoWv
p50h5wESA5/NQFjQAde/MoMrU1goPO6cn1R2PWQnxn6NHThNLa6B5rmluJyJlPef
x4elUWY0GzlxOSTjh2fvpbFoe4zuPfeutnvi0v/fYcZqdUmVIkSoBPyUuAsuORFJ
EtHlgepZAE9bPFo22noicwkJac3AfOriJP6YRLj477JxPxpd1F1+M02cHSS+APCQ
A1iZQT0xWmJArzmoUUOSqwSonMJNsUvSq3xKX+udO7xPiEAGE/+QF4oIRynoYpgp
pU8RBWk6z/Kf
-----END CERTIFICATE-----`;

// Minimal 1x1 black PNG in base64 — tiny valid PNG placeholder
const TINY_BLACK_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

export function isAppleWalletConfigured(): boolean {
  return !!(
    process.env.APPLE_WALLET_PASS_TYPE_ID &&
    process.env.APPLE_WALLET_TEAM_ID &&
    process.env.APPLE_WALLET_CERT &&
    process.env.APPLE_WALLET_KEY
  );
}

type MemberPassData = {
  firstName: string;
  lastName: string;
  memberId: string;
  qrToken: string;
  planName: string;
  status: string;
  nextPaymentDate: string | null;
};

export async function generateAppleWalletPass(member: MemberPassData): Promise<Buffer> {
  const passTypeId = process.env.APPLE_WALLET_PASS_TYPE_ID!;
  const teamId = process.env.APPLE_WALLET_TEAM_ID!;
  const certPem = process.env.APPLE_WALLET_CERT!;
  const keyPem = process.env.APPLE_WALLET_KEY!;
  const keyPassphrase = process.env.APPLE_WALLET_KEY_PASSPHRASE || "";

  const statusLabel =
    member.status === "active" ? "Active"
    : member.status === "inactive" ? "Inactive"
    : member.status === "paused" ? "Paused"
    : member.status === "grace" ? "Grace Period"
    : member.status === "past_due" ? "Past Due"
    : member.status === "cancelled" ? "Cancelled"
    : member.status;

  const renewalText = member.nextPaymentDate
    ? new Intl.DateTimeFormat("en-AU", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
        new Date(member.nextPaymentDate)
      )
    : "—";

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: passTypeId,
    serialNumber: member.qrToken,
    teamIdentifier: teamId,
    organizationName: "Move Fitness Complex",
    description: "Move Fitness Membership",
    logoText: "MOVE FITNESS",
    foregroundColor: "rgb(255, 255, 255)",
    backgroundColor: "rgb(20, 20, 20)",
    labelColor: "rgb(180, 180, 180)",
    generic: {
      primaryFields: [
        {
          key: "member_name",
          label: "MEMBER",
          value: `${member.firstName} ${member.lastName}`,
        },
      ],
      secondaryFields: [
        {
          key: "plan",
          label: "PLAN",
          value: member.planName || "Move Fitness",
        },
        {
          key: "status",
          label: "STATUS",
          value: statusLabel,
        },
      ],
      auxiliaryFields: [
        {
          key: "renewal",
          label: "NEXT PAYMENT",
          value: renewalText,
        },
        {
          key: "member_id",
          label: "MEMBER ID",
          value: member.memberId,
        },
      ],
      backFields: [
        {
          key: "terms",
          label: "Terms & Conditions",
          value:
            "This digital pass is for Move Fitness Complex members only. Not transferable. Please present upon entry.",
        },
        {
          key: "contact",
          label: "Contact",
          value: "ndm2fit@movefc.com",
        },
      ],
    },
    barcodes: [
      {
        message: member.qrToken,
        format: "PKBarcodeFormatQR",
        messageEncoding: "iso-8859-1",
        altText: member.memberId,
      },
    ],
  };

  // Write model files to a unique temp directory (required by passkit-generator)
  const tmpDir = path.join(os.tmpdir(), `pkpass-${crypto.randomUUID()}.pass`);
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    fs.writeFileSync(path.join(tmpDir, "pass.json"), JSON.stringify(passJson));
    fs.writeFileSync(path.join(tmpDir, "icon.png"), TINY_BLACK_PNG);
    fs.writeFileSync(path.join(tmpDir, "icon@2x.png"), TINY_BLACK_PNG);
    fs.writeFileSync(path.join(tmpDir, "icon@3x.png"), TINY_BLACK_PNG);

    const certificates: Record<string, any> = {
      wwdr: Buffer.from(WWDR_G4),
      signerCert: Buffer.from(certPem),
      signerKey: Buffer.from(keyPem),
    };
    if (keyPassphrase) {
      certificates.signerKeyPassphrase = keyPassphrase;
    }

    const pass = await PKPass.from(
      {
        model: tmpDir,
        certificates,
      },
      {}
    );

    return pass.getAsBuffer();
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // cleanup failure is non-fatal
    }
  }
}
