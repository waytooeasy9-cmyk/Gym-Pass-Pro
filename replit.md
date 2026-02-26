# Move Fitness - Gym Membership PWA

## Overview
A production-ready gym membership management app with QR code scanning, member management, analytics dashboard, and digital wallet passes.

## Architecture
- **Frontend:** React + Vite + TailwindCSS + shadcn/ui + wouter routing
- **Backend:** Express.js API server
- **Database:** PostgreSQL with Drizzle ORM
- **QR Scanning:** jsqr (camera frame analysis) + react-qr-code (generation)
- **CRM:** HighLevel v2 API (contact sync)

## Key Files
- `shared/schema.ts` - Data model (plans, members, scans)
- `server/routes.ts` - API routes (all prefixed with /api)
- `server/storage.ts` - Database CRUD operations
- `server/db.ts` - Database connection
- `server/highlevel.ts` - HighLevel CRM API integration
- `client/src/App.tsx` - Frontend routing
- `client/src/components/layout.tsx` - Admin sidebar/nav layout
- `client/src/pages/dashboard.tsx` - KPI dashboard with charts
- `client/src/pages/scanner.tsx` - Camera QR scanner + manual token entry
- `client/src/pages/members.tsx` - Member CRUD with real API
- `client/src/pages/customer-pass.tsx` - Customer-facing digital pass (dark theme)

## Database Schema
- **plans** - Membership tiers (drop_in, small_group, semi_private, private)
- **members** - Member profiles with QR tokens, status, plan references
- **scans** - Scan history log

## Membership Plans (seeded)
- Drop In: Weekly ($5), Class ($10), Small Group ($25)
- Small Group: 8 sessions ($150), 12 sessions ($175), Unlimited ($200)
- Semi Private: 8 sessions ($250), 12 sessions ($380)
- Private: 8 sessions ($450), 12 sessions ($650)

## Integrations
- **HighLevel CRM** - ACTIVE. API key stored as HIGHLEVEL_API_KEY secret. Auto-syncs on member creation. Manual sync per-member or bulk from Members page. Sends: name, email, phone, member ID, QR token, plan, status, sessions remaining, digital pass URL. API: server/highlevel.ts

## Pending Integrations
- **Stripe** - User dismissed the Replit Stripe connector. When ready, either re-propose the integration or ask for Stripe API keys to store as secrets.
- **Apple Wallet** - API endpoint at `/api/wallet/apple/:qrToken` ready. Needs: APPLE_WALLET_PASS_TYPE_ID, APPLE_WALLET_TEAM_ID, APPLE_WALLET_CERT, APPLE_WALLET_KEY
- **Google Wallet** - API endpoint at `/api/wallet/google/:qrToken` ready. Needs: GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_KEY

## Theme
- Bright white background with red (#F31414) accent color
- Customer pass page uses Apple Wallet card-style design (white card, gray background)
- Font: Inter + Outfit (bold, uppercase headings)

## Routes
- `/` - Admin dashboard
- `/scanner` - QR scanner page
- `/members` - Member management
- `/pass` - Customer pass landing
- `/pass/:token` - Customer digital pass with QR code
