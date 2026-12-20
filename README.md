# Snowball

> **When fog delays one train, rescue the whole trip.**

**Live app (AWS Amplify):** https://main.d3mhpv6of3t5d3.amplifyapp.com  
**Repository:** https://github.com/24chavhana/snowball  
**Backend API (API Gateway HTTP API, `ap-south-1`):** `https://3wcx69a0w5.execute-api.ap-south-1.amazonaws.com`

Snowball is an AWS-powered intelligent travel recovery platform built by team **Frostebyte** for **WeMakeDevs × AWS Builder Center "Winter Hacks 2026"**.

**USP:** *Unlike travel trackers that report individual delays, Snowball reconstructs the entire disrupted journey while protecting the traveller's budget, deadlines and important life events.*

> **Honesty notice:** Transport schedules, fares, and disruptions are **simulated**. The `Simulated data` pill stays visible in the navbar at all times. Snowball never books or cancels tickets on your behalf.

---

## The 7 Core Features

| Feature | What it does | Where it lives | Engine / AWS |
|---|---|---|---|
| **Journey DNA** | Links trains, flights, buses, cabs, hotels, and events into a timing dependency graph | Plan ("Your connected journey") & Recovery ("Your journey") | `buildGraph()` · DynamoDB |
| **Ripple Engine** | Traces how one fog delay or cancellation cascades to later bookings and commitments | Radar ("What the fog touches") & Recovery ("Ripple map") | `traceRipple()` · Lambda `/analyze` |
| **Rescue Mode** | Evaluates and ranks feasible backup routes against your budget and deadline | Recovery ("Recovery options · ranked" & "Changes to make") | `rescue()` · Lambda `/plan` + DynamoDB `TransportOptions` |
| **Moment Lock** | Protects your highest-priority event (wedding, reunion, interview) first and warns if a lower moment is sacrificed | Plan (Moment Lock toggle + priority chips) & Recovery (locked deadline node) | Priority sorting in `packages/engine` |
| **What-If Lab** | Sweeps 0–6h delays before you travel to show your safe margin and first break point | Radar ("Live fog \| What-If Lab" toggle) | `sweep()` / `whatIf()` · browser + Lambda `/whatif` |
| **Smart Ticket Import** | Extracts booking details from screenshots or PDFs with per-field confidence and user confirmation | Plan ("Drop a ticket to fill this in") | S3 presigned PUT → Lambda → Textract → Bedrock + zod → S3 delete |
| **Recovery Copilot** | Explains the recommended plan and trade-offs with suggested chips and numeric post-check | Recovery ("Why this plan") | Lambda `/copilot` → Bedrock Converse API (template fallback) |

---

## Architecture

```mermaid
flowchart LR
  User["Browser (Vite + React 18 + Tailwind)"] --> Amplify["AWS Amplify Hosting"]
  User --> APIGW["API Gateway HTTP API"]
  User -->|"Presigned PUT (tickets/*)"| S3["S3 Private Bucket (1-day expiry)"]
  APIGW --> Analyze["Lambda /analyze"]
  APIGW --> Plan["Lambda /plan"]
  APIGW --> GetPlan["Lambda /plan/{id}"]
  APIGW --> WhatIf["Lambda /whatif"]
  APIGW --> TicketURL["Lambda /ticket/upload-url"]
  APIGW --> TicketParse["Lambda /ticket/parse"]
  APIGW --> Copilot["Lambda /copilot (+ /explain)"]
  Analyze & Plan & WhatIf --> Engine["packages/engine (pure TS)"]
  Plan & GetPlan --> DDB1["DynamoDB: SnowballItineraries (7d TTL)"]
  Plan --> DDB2["DynamoDB: TransportOptions"]
  TicketParse --> S3
  TicketParse --> Textract["Amazon Textract"]
  TicketParse --> Bedrock["Amazon Bedrock (Converse)"]
  Copilot --> Bedrock
  User -.->|"Automatic fallback"| Engine
```

## AWS Service Usage

| Service | Exact Use in Snowball |
|---|---|
| **Amplify Hosting** | Builds and serves the Vite React SPA (`amplify.yml`, `appRoot: apps/web`) |
| **API Gateway (HTTP API v2)** | REST endpoints with strict CORS and throttling (10 rps / burst 20) |
| **AWS Lambda (Node.js 20)** | Stateless handlers for `/analyze`, `/plan`, `/plan/{id}`, `/whatif`, `/ticket/upload-url`, `/ticket/parse`, `/copilot`, optional `/notify` |
| **Amazon DynamoDB** | `SnowballItineraries` (saved plans with 7-day TTL) and `TransportOptions` (seeded simulated catalogue), on-demand billing |
| **Amazon S3** | Private encrypted bucket (`snowball-tickets-<acct>-<region>`) for temporary ticket uploads; 1-day lifecycle expiry + immediate delete after parsing |
| **Amazon Textract** | OCR extraction of booking details (`DetectDocumentText` for images/single-page PDFs, async `StartDocumentTextDetection` fallback for multi-page PDFs) |
| **Amazon Bedrock** | Converse API (`BEDROCK_MODEL_ID` env var) for Recovery Copilot explanations (temperature 0.2, numeric post-check) and structuring OCR lines |
| **Amazon SNS** *(optional)* | Optional email notification topic for "Notify family" (`EnableNotifyTopic=true`) |

---

## Local Development

```bash
# Install dependencies
npm install

# Run dev server (http://localhost:5173)
npm run dev

# Run engine unit tests
npm run test

# Re-run batch benchmark (seed 2026, N=200 + 10 synthetic tickets)
npm run batch

# Full verification (lint + typecheck + tests + build)
npm run verify
```

### Measured Batch Results (`seed 2026`, `N=200`)

Definitions:
- `feasibilityRate` = broken scenarios with a feasible recommended route ÷ broken scenarios.
- `avgExtraFare` = mean fare of the recommended route across rescued broken scenarios.
- `deadlinesProtected` = share of broken scenarios where the top-priority locked moment is still met.
- `ticketParsing` = deterministic field accuracy across 10 bundled synthetic ticket texts.

Latest run (`apps/web/public/batch-results.json`):
- **Scenarios run:** `200` (`152` broken)
- **Feasibility rate:** `86.8%` (vs `0%` baseline delay alert)
- **Average extra fare:** `Rs 1,802.3`
- **Deadlines protected:** `86.8%` (vs `0%` baseline delay alert)
- **Ticket parser accuracy:** `45/45` fields across `10` synthetic specimens
- **Runtime:** `14.4 ms`

---

## Deploying to AWS

```bash
# 1. Deploy SAM backend
npm run deploy:backend:guided   # subsequent deploys: npm run deploy:backend

# 2. Seed simulated transport catalogue into DynamoDB
TRANSPORT_OPTIONS_TABLE=TransportOptions AWS_REGION=<your-region> npm run seed

# 3. Connect GitHub repo to AWS Amplify and set VITE_API_URL to the SAM ApiUrl output
```

See [docs/HUMAN_TODO.md](docs/HUMAN_TODO.md) for the complete setup checklist.

## Screenshots

Saved under `docs/screenshots/`:
- `home-1440.png`
- `plan-1440.png`
- `radar-1440.png`
- `whatif-1440.png`
- `recovery-1440.png`
- `results-1440.png`
- `mobile-390.png`
- `mobile-recovery-390.png`

## Limitations & Privacy

- All transport schedules, fares, and disruptions are **simulated**.
- Snowball never performs bookings, payments, or cancellations.
- Uploaded tickets are encrypted in S3, never logged, deleted immediately in `finally` after parsing, and auto-expired after 1 day.
- Team **Frostebyte** · Winter Hacks 2026.
