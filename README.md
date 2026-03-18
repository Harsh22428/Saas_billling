# Multi-Tenant SaaS Billing & Subscription Engine

A production-grade multi-tenant billing platform built with the MERN stack and Stripe. Supports multiple organisations (tenants) with strict data isolation, subscription plan management, usage metering, idempotent webhook processing, and a React billing dashboard.

---

## Architecture Overview

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│   React SPA  │◄─────►│  Express API │◄─────►│   MongoDB    │
│  (Dashboard) │       │   (REST)     │       │  (Mongoose)  │
└──────────────┘       └──────┬───────┘       └──────────────┘
                              │
                              ▼
                       ┌──────────────┐
                       │   Stripe API │
                       │  (Webhooks)  │
                       └──────────────┘
```


## Project Structure

```
assignment-enu/
├── .env.example
├── README.md
├── backend/
│   ├── package.json
│   ├── server.js              # Express entry point
│   ├── config/
│   │   ├── index.js           # Centralized env config
│   │   ├── db.js              # MongoDB connection
│   │   └── stripe.js          # Stripe SDK singleton
│   ├── models/
│   │   ├── Tenant.js
│   │   ├── User.js
│   │   ├── Plan.js
│   │   ├── Subscription.js
│   │   ├── UsageRecord.js
│   │   ├── Invoice.js
│   │   └── WebhookEvent.js
│   ├── middleware/
│   │   ├── auth.js            # JWT verification
│   │   ├── tenantIsolation.js # AsyncLocalStorage + Mongoose plugin
│   │   ├── requireRole.js     # RBAC gate
│   │   ├── usageTracker.js    # API call metering + 429
│   │   └── errorHandler.js    # Global error handler
│   ├── services/
│   │   ├── authService.js     # Registration (transactional), login
│   │   ├── billingService.js  # Stripe subscription lifecycle
│   │   ├── webhookService.js  # Idempotent event processing
│   │   └── userService.js     # Invite with seat limits
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── tenantController.js
│   │   ├── planController.js
│   │   ├── billingController.js
│   │   ├── userController.js
│   │   └── webhookController.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── tenants.js
│   │   ├── plans.js
│   │   ├── billing.js
│   │   ├── users.js
│   │   ├── usage.js
│   │   └── webhooks.js
│   ├── utils/
│   │   ├── asyncHandler.js
│   │   ├── ApiError.js
│   │   ├── tenantContext.js
│   │   └── seed.js
│   └── tests/
│       ├── setup.js
│       ├── tenantIsolation.test.js
│       ├── webhookIdempotency.test.js
│       ├── usageEnforcement.test.js
│       └── stripeSubscription.test.js
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── context/
        │   └── AuthContext.jsx
        ├── services/
        │   └── api.js
        ├── hooks/
        │   └── useApi.js
        ├── components/
        │   ├── Layout.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── StatusBadge.jsx
        │   ├── UsageGauge.jsx
        │   └── UsageChart.jsx
        └── pages/
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx
            ├── Invoices.jsx
            ├── Plans.jsx
            └── Members.jsx
```

---

## Setup Instructions

### Prerequisites
- **Node.js** ≥ 18
- **MongoDB** (local or Atlas)
- **Stripe account** (test mode)

### 1. Clone & Configure

```bash
cp .env.example .env
# Edit .env with your values:
# - MONGODB_URI
# - JWT_SECRET (change from default)
# - STRIPE_SECRET_KEY (sk_test_...)
# - STRIPE_WEBHOOK_SECRET (whsec_...)
```

### 2. Backend Setup

```bash
cd backend
npm install
npm run seed     # Seeds default plans (Free, Starter, Pro, Enterprise)
npm run dev      # Starts on port 5000
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev      # Starts on port 5173 (proxies /api to backend)
```

### 4. Stripe Webhook (Local Dev)

```bash
# Install Stripe CLI: https://stripe.com/docs/stripe-cli
stripe listen --forward-to http://localhost:5000/api/webhooks/stripe
# Copy the webhook signing secret (whsec_...) to .env
```

---

## Data Model / ERD

```mermaid
erDiagram
    Tenant {
        ObjectId _id
        String name
        String slug UK
        String stripeCustomerId
        ObjectId plan FK
        String billingEmail
    }
    
    User {
        ObjectId _id
        ObjectId tenantId FK
        String email
        String passwordHash
        String role
    }
    
    Plan {
        ObjectId _id
        String name UK
        Number price
        String interval
        String stripePriceId UK
        Number seats
        Number storageGB
        Number apiCallsPerMonth
    }
    
    Subscription {
        ObjectId _id
        ObjectId tenantId FK
        String stripeSubscriptionId UK
        String stripePriceId
        String status
        Date currentPeriodStart
        Date currentPeriodEnd
        Boolean cancelAtPeriodEnd
    }
    
    UsageRecord {
        ObjectId _id
        ObjectId tenantId FK
        String metric
        Number value
        Date recordedAt
    }
    
    Invoice {
        ObjectId _id
        ObjectId tenantId FK
        String stripeInvoiceId UK
        Number amount
        String currency
        String status
        String pdfUrl
        Date periodStart
        Date periodEnd
    }
    
    WebhookEvent {
        ObjectId _id
        String stripeEventId UK
        String type
        Mixed payload
        Date processedAt
        String status
    }
    
    Tenant ||--o{ User : "has members"
    Tenant ||--o| Plan : "subscribes to"
    Tenant ||--o{ Subscription : "billing"
    Tenant ||--o{ UsageRecord : "metered usage"
    Tenant ||--o{ Invoice : "invoiced"
```

---


## API Documentation

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create tenant + owner atomically |
| POST | `/api/auth/login` | — | Returns JWT with tenantId + role |

**Register Request:**
```json
{ "orgName": "Acme Corp", "email": "admin@acme.com", "password": "secure123" }
```

**Login Response:**
```json
{
  "success": true,
  "data": {
    "user": { "id": "...", "email": "admin@acme.com", "role": "owner" },
    "tenant": { "id": "...", "name": "Acme Corp", "slug": "acme-corp" },
    "token": "eyJhbG..."
  }
}
```

---

### Tenant

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/tenants/me` | JWT | Current tenant profile + plan |

---

### Plans

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/plans` | JWT | List all available plans |

---

### Billing

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/billing/subscribe` | Owner | Create Stripe subscription |
| POST | `/api/billing/change-plan` | Owner | Upgrade/downgrade with proration |
| POST | `/api/billing/cancel` | Owner | Cancel at period end |
| GET | `/api/billing/invoices` | Admin+ | Paginated invoice history |
| GET | `/api/billing/usage` | Admin+ | Current period usage stats |

**Subscribe Request:**
```json
{ "planId": "plan_object_id" }
```

---

### Users

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/users` | Admin+ | List tenant users |
| POST | `/api/users/invite` | Admin+ | Invite user (enforces seat limit) |
| DELETE | `/api/users/:userId` | Admin+ | Remove user |
| PATCH | `/api/users/:userId/role` | Admin+ | Change user role |

---

### Webhooks

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/webhooks/stripe` | Stripe signature | Idempotent webhook handler |

**Handled events:** `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`

---

### Usage Report

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/usage/report` | Admin+ | Aggregated metrics by day/week |

**Query params:** `?groupBy=day` (default) or `?groupBy=week`

**Response:**
```json
{
  "success": true,
  "data": {
    "groupBy": "day",
    "period": { "start": "2024-03-01T...", "end": "2024-03-31T..." },
    "data": [
      { "period": "2024-03-15", "metrics": { "api_calls": 142, "storage_gb": 3 } },
      { "period": "2024-03-16", "metrics": { "api_calls": 97 } }
    ]
  }
}
```

---

## Testing

```bash
cd backend
npm test
```

| Test | What It Proves |
|---|---|
| `tenantIsolation.test.js` | Tenant A queries never return Tenant B data |
| `webhookIdempotency.test.js` | Duplicate `stripeEventId` processed exactly once |
| `usageEnforcement.test.js` | API returns 429 when `apiCallsPerMonth` exceeded |
| `stripeSubscription.test.js` | Mocked Stripe subscribe → change → cancel flow works |

Tests run against `mongodb-memory-server` — no external database required.

---

## Stripe Test Configuration

1. Create a [Stripe test mode](https://dashboard.stripe.com/test) account
2. Create Products and Prices matching your plans:
   - **Starter**: $29/month → copy Price ID to plan's `stripePriceId`
   - **Professional**: $99/month
   - **Enterprise**: $299/month
3. Update the `stripePriceId` values in `utils/seed.js` or via database
4. Set `STRIPE_SECRET_KEY` in `.env`
5. Use [Stripe CLI](https://stripe.com/docs/stripe-cli) to forward webhooks locally

---





## Future Considerations

Improvements that would be made with more time:

| Area | Improvement |
|---|---|
| **Email notifications** | Send billing emails (invoice paid, payment failed, plan changed) via SendGrid/SES instead of relying solely on Stripe emails. |
| **Audit trail** | Log all billing-related mutations (plan changes, cancellations) with actor, timestamp, and reason for compliance. |
| **Dunning management** | Automated retry logic for failed payments with configurable retry schedules and escalation (email → grace period → suspension). |
| **Multi-currency support** | Allow plans in multiple currencies with Stripe's multi-currency pricing. |
| **Usage alerting** | Send email/webhook notifications when usage reaches 80% and 100% of plan limits. |
| **Admin super-dashboard** | Cross-tenant admin view for platform operators to see MRR, churn rate, and per-tenant usage. |
| **Caching layer** | Redis for usage counters (write-behind to MongoDB), plan data, and tenant profiles to reduce DB load. |
| **CI/CD pipeline** | Automated test/build/deploy with GitHub Actions, including Stripe mock server for integration tests. |
| **API versioning** | Version API routes (`/api/v1/...`) to allow non-breaking upgrades for existing integrations. |
| **Webhook retry queue** | Bull/SQS queue for processing webhooks asynchronously with exponential backoff on failures. |
