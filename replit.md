# Move Fitness - Gym Membership PWA

## Overview
A production-ready gym membership management app with QR code scanning, member management, analytics dashboard, digital wallet passes, Stripe payments, and HighLevel CRM sync.

## Architecture
- **Frontend:** React + Vite + TailwindCSS + shadcn/ui + wouter routing
- **Backend:** Express.js API server
- **Database:** PostgreSQL with Drizzle ORM
- **QR Scanning:** jsqr (camera frame analysis) + react-qr-code (generation)
- **Payments:** Stripe via Replit connector (stripe-replit-sync for webhook/backfill)
- **CRM:** HighLevel v2 API (contact sync)

## Key Files
- `shared/schema.ts` - Data model (plans, members, scans)
- `server/routes.ts` - API routes (all prefixed with /api)
- `server/storage.ts` - Database CRUD operations
- `server/db.ts` - Database connection
- `server/highlevel.ts` - HighLevel CRM API integration
- `server/stripeClient.ts` - Stripe client (Replit connector credentials, StripeSync singleton)
- `server/webhookHandlers.ts` - Stripe webhook processing
- `server/seed-stripe-products.ts` - Seed script to create Stripe products matching gym plans
- `client/src/App.tsx` - Frontend routing
- `client/src/components/layout.tsx` - Admin sidebar/nav layout
- `client/src/pages/dashboard.tsx` - KPI dashboard with charts
- `client/src/pages/scanner.tsx` - Camera QR scanner + manual token entry
- `client/src/pages/members.tsx` - Member CRUD with real API
- `client/src/pages/customer-pass.tsx` - Customer-facing digital pass with payment button

## Database Schema
- **plans** - Membership tiers (drop_in, small_group, semi_private, private)
- **members** - Member profiles with QR tokens, status, plan refs, stripeCustomerId, highlevelContactId, payment tracking fields
- **scans** - Scan history log
- **stripe.*** - Managed by stripe-replit-sync (products, prices, customers, etc.) - DO NOT create/modify manually

## Membership Plans (seeded)
- Drop In: Weekly ($5), Class ($10), Small Group ($25)
- Small Group: 8 sessions ($150), 12 sessions ($175), Unlimited ($200)
- Semi Private: 8 sessions ($250), 12 sessions ($380)
- Private: 8 sessions ($450), 12 sessions ($650)

## Integrations
- **Stripe** - ACTIVE via Replit connector. Products seeded matching all gym plans. Checkout sessions, payment links, webhook processing. Stripe schema auto-managed by stripe-replit-sync. Webhook route registered BEFORE express.json() in server/index.ts.
- **HighLevel CRM** - ACTIVE. API key stored as HIGHLEVEL_API_KEY secret. Location ID in HIGHLEVEL_LOCATION_ID env var. Auto-syncs on member creation. Manual sync per-member or bulk. Note: locationId is excluded from PUT/update payloads (HighLevel rejects it on updates).

## Pending Integrations
- **Apple Wallet** - API endpoint at `/api/wallet/apple/:qrToken` ready. Needs: APPLE_WALLET_PASS_TYPE_ID, APPLE_WALLET_TEAM_ID, APPLE_WALLET_CERT, APPLE_WALLET_KEY
- **Google Wallet** - API endpoint at `/api/wallet/google/:qrToken` ready. Needs: GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_KEY

## Stripe API Routes
- `GET /api/stripe/publishable-key` - Get publishable key for frontend
- `GET /api/stripe/products` - List products with prices from stripe schema
- `POST /api/stripe/checkout` - Create checkout session (accepts priceId, optional memberId)
- `POST /api/stripe/create-customer` - Create Stripe customer for a member
- `POST /api/stripe/send-payment-link` - Generate checkout link for a member (copies to clipboard)
- `POST /api/stripe/webhook` - Webhook endpoint (raw body, registered before express.json)

## Theme
- Bright white background with red (#F31414) accent color
- Customer pass page uses Apple Wallet card-style design (white card, gray background)
- Font: Inter + Outfit (bold, uppercase headings)

## Routes
- `/` - Admin dashboard
- `/scanner` - QR scanner page
- `/members` - Member management
- `/pass` - Customer pass landing
- `/pass/:token` - Customer digital pass with QR code + Stripe payment button
