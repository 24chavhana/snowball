# Snowball Architecture

## High-Level System Diagram

```mermaid
flowchart TB
  subgraph Client["Traveller Browser"]
    UI["React 18 + Vite + Tailwind + Framer Motion"]
    LocalEngine["packages/engine (offline fallback & instant What-If)"]
  end

  subgraph Hosting["AWS Amplify Hosting"]
    CDN["Static SPA Build (apps/web/dist)"]
  end

  subgraph API["Amazon API Gateway (HTTP API v2)"]
    GW["CORS + Throttling (10 rps / burst 20)"]
  end

  subgraph Compute["AWS Lambda (Node.js 20 · Least Privilege IAM)"]
    L1["POST /analyze"]
    L2["POST /plan"]
    L3["GET /plan/{id}"]
    L4["POST /whatif"]
    L5["POST /ticket/upload-url"]
    L6["POST /ticket/parse"]
    L7["POST /copilot (/explain)"]
    L8["POST /notify (optional)"]
  end

  subgraph Storage["Data & AI Services"]
    DDB1[("DynamoDB: SnowballItineraries (7d TTL)")]
    DDB2[("DynamoDB: TransportOptions")]
    S3[("S3: snowball-tickets-* (AES256, 1d expiry)")]
    TX["Amazon Textract"]
    BR["Amazon Bedrock (Converse API)"]
    SNS["Amazon SNS (optional)"]
  end

  CDN --> UI
  UI -->|"HTTPS JSON"| GW
  UI -->|"Presigned PUT (max 5MB)"| S3
  UI -.->|"Timeout/offline fallback"| LocalEngine

  GW --> L1 & L2 & L3 & L4 & L5 & L6 & L7 & L8
  L1 & L2 & L4 & L7 --> LocalEngine
  L2 --> DDB1 & DDB2
  L3 --> DDB1
  L5 --> S3
  L6 --> S3 & TX & BR
  L7 --> BR
  L8 --> SNS
```

## Key Design Decisions

1. **Deterministic engine as single source of truth (`packages/engine`):** Zero AWS imports so the exact same TypeScript logic executes in Node.js 20 Lambdas and in the browser for instant What-If sweeps and resilient offline fallback.
2. **LLM safety & grounding:** Amazon Bedrock never decides feasibility, times, or prices. `/copilot` recomputes the verified plan server-side, passes only verified JSON to Bedrock (temperature `0.2`, max `250` tokens), and runs a numeric post-check that discards any response introducing ungrounded numbers.
3. **Privacy by default:** Ticket uploads go straight to a private S3 bucket via a 5-minute presigned PUT URL with strict content-type (`jpg`/`png`/`pdf`) and size (`<= 5 MB`) checks. `ticketParse` never logs OCR text, always deletes the object in a `finally` block, and S3 enforces a 1-day lifecycle expiration backstop.
4. **Least-privilege IAM:** Each Lambda only receives access to the exact DynamoDB table(s), S3 prefix (`tickets/*`), Textract actions, or Bedrock `InvokeModel` action it requires.
