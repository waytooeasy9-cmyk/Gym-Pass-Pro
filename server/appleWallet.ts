import { PKPass } from "passkit-generator";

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

// Minimal dark PNG placeholders (29x29 and 58x58) — replaced by real branding via env or file
const ICON_PNG_29 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAB0AAAAdCAIAAADZ8fBYAAAAJElEQVR4nGOQow1gGDV31NxRc0fNHTV31NxRc0fNHTV3UJkLABOuJ7pOdaG9AAAAAElFTkSuQmCC",
  "base64"
);
const ICON_PNG_58 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAADoAAAA6CAIAAABu2d1/AAAAVklEQVR4nO3OQQ0AIAwAsSnBv0w07NEQkquCzvnKvA7s1JXqSnWlulJdqa5UV6or1ZXqSnWlulJdqa5UV6or1ZXqSnWlulJdqa5UV6or1ZXqSnWlutIFwiSe5YLDUGIAAAAASUVORK5CYII=",
  "base64"
);
const ICON_PNG_87 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAFcAAABXCAIAAAD2kDZLAAAAaUlEQVR4nO3BMQEAAADCoPVP7WsIoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeAMBuAABHgAAAABJRU5ErkJggg==",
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
    labelColor: "rgb(200, 200, 200)",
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
          value: member.planName || "—",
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

  const pass = await PKPass.from(
    {
      model: {
        "pass.json": Buffer.from(JSON.stringify(passJson)),
        "icon.png": ICON_PNG_29,
        "icon@2x.png": ICON_PNG_58,
        "icon@3x.png": ICON_PNG_87,
      },
      certificates: {
        wwdr: Buffer.from(WWDR_G4),
        signerCert: Buffer.from(certPem),
        signerKey: keyPassphrase
          ? { keyFile: Buffer.from(keyPem), passphrase: keyPassphrase }
          : Buffer.from(keyPem),
      },
    },
    {}
  );

  return pass.getAsBuffer();
}
