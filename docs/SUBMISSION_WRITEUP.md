# Snowball — Submission Writeup (Winter Hacks 2026)

**Team:** Frostebyte  
**Project:** Snowball — *When fog delays one train, rescue the whole trip.*  
**Event:** WeMakeDevs × AWS Builder Center "Winter Hacks 2026" (Fog Mode)

## 1. Idea & Impact
Winter fog across rail and air corridors causes cascading disruption: one delayed train breaks a connecting flight, shifts hotel check-in, and puts an unmissable life event at risk. Existing trackers stop at *"Your train is 4 hours late."*

Snowball is for **anyone travelling from anywhere** with connected bookings and a hard commitment. No trip is pre-filled; every traveller builds or imports their own itinerary.

**USP:** *Unlike travel trackers that report individual delays, Snowball reconstructs the entire disrupted journey while protecting the traveller's budget, deadlines and important life events.*

## 2. Built on AWS
- **AWS Amplify Hosting** — builds and serves the monorepo React/Vite app (`amplify.yml`).
- **Amazon API Gateway (HTTP API v2)** — CORS-restricted, throttled (10 rps / burst 20) API layer.
- **AWS Lambda (Node.js 20)** — least-privilege handlers sharing the pure TypeScript `packages/engine` package.
- **Amazon DynamoDB** — `SnowballItineraries` (7-day TTL) and `TransportOptions` (simulated catalogue, on-demand billing).
- **Amazon S3** — private encrypted bucket for temporary ticket uploads with 1-day lifecycle expiry and immediate post-parse deletion.
- **Amazon Textract** — extracts OCR lines from uploaded JPG/PNG/PDF tickets (sync + async multi-page PDF fallback).
- **Amazon Bedrock (Converse API)** — grounds Recovery Copilot explanations on verified plan JSON (numeric post-check + template fallback) and structures extracted ticket text with zod validation.

## 3. Design & Usability
- Faithful aurora-night frosted glass design matching all 5 pages of the UI design reference (Home, Plan, Radar, Recovery, Results).
- Accessible AA contrast, visible focus rings, keyboard-operable controls, `aria-live` result updates, `prefers-reduced-motion` support, responsive from 1440px desktop to 390px mobile.
- Calm plain-English copy; permanent amber `Simulated data` pill; expandable `"Show the maths"` transparency on every ranked option.

## 4. Execution
- Pure TypeScript recovery engine with 12 passing Vitest unit tests covering demo numbers and edge cases.
- Reproducible seeded batch evaluation (`npm run batch`, seed `2026`, `N=200`): `86.8%` feasibility rate and `86.8%` deadlines protected across `152` broken scenarios (`14.4 ms` total runtime), plus `45/45` field accuracy on 10 synthetic ticket specimens.
- Resilient frontend `api.ts` client with automatic fallback to the local deterministic engine when offline.

## 5. What Is Simulated & What's Next
- **Simulated:** Transport schedules, fares, and fog disruptions (no live rail/airline GDS bookings or cancellations).
- **Next:** Integrate live GTFS/aviation feeds, multi-traveller group coordination, and proactive EventBridge + SNS fog-risk alerts ahead of departure day.
