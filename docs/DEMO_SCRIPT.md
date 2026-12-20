# Snowball — Full Spoken Demo Script (2:50 · ~395 words)

> **Speaking pace:** ~140 words/minute (~2.3 words/sec). Every section below is sized to actually fill its timestamp naturally with zero dead air.  
> **Live URL:** `https://main.d3mhpv6of3t5d3.amplifyapp.com`  
> **Recording setup:** `1440×900` browser window, start on **Home**, keep a second tab ready with the GitHub README Mermaid diagram (or AWS Console: Lambda / DynamoDB / Amplify).

---

### 0:00 – 0:20 · Problem *(20s · ~48 words)*
**Screen:** Stay on **Home**. Slowly move the cursor past the hero headline and the floating `LIVE RESCUE · SIMULATED` preview card.  
**Say:**
> "Every winter, fog hits north India and delays hundreds of trains. If you have a connecting flight, a hotel check-in, and a family reunion waiting at the end, one late train breaks the entire trip. Most apps just send a delay alert. We built Snowball to rescue the whole journey."

---

### 0:20 – 0:45 · Smart Ticket Import *(25s · ~58 words)*
**Action:** Click **Plan a journey** → pause briefly to show the **empty** form → click **Try sample ticket** → wait for **Review what we found** → click **Use these details**.  
**Say:**
> "Snowball works for anyone travelling from anywhere, so every field starts empty — nothing is pre-filled. To save typing, travellers can drop a ticket screenshot or PDF right here. On AWS, it uploads privately to S3, Amazon Textract extracts the stations and times, and the file is deleted immediately after parsing. Nothing is applied until you confirm."

---

### 0:45 – 1:10 · Journey DNA & Moment Lock *(25s · ~57 words)*
**Action:** Click **Or load the demo journey** → point at **Your connected journey** on the right, then point at **Moment Lock** (`Must · Locked` on **Family reunion**).  
**Say:**
> "For this demo, we'll load a sample Lucknow to Jaipur trip. On the right, Journey DNA links every booking — the train, the connecting flight with its 90-minute buffer, the optional hotel, and the event deadline. With Moment Lock, you mark what must not be missed, so Snowball protects your highest-priority commitment first when plans collide."

---

### 1:10 – 1:35 · Radar & Ripple Engine *(25s · ~57 words)*
**Action:** Click **Simulate fog delay →** → wait a beat on **Radar** showing `+4h`, the 4 consequence cards, and the route map. Slide the delay bar slightly down and back up to `+4h`.  
**Say:**
> "Now let's simulate a four-hour fog delay on the train. The Ripple Engine traces the entire cascade instead of stopping at one leg: first the train slips four hours, second the Delhi to Jaipur flight is missed, third the optional hotel check-in gets deferred, and fourth the family reunion deadline is officially at risk. Four consequences from one delay."

---

### 1:35 – 1:58 · What-If Lab *(23s · ~52 words)*
**Action:** Click the **What-If Lab** tab → point at the 0h–6h delay sweep strip and **Safe margin (30 min)** → click **Save scenario** → optionally click **Run on AWS** (note: warm retry hits Lambda `/whatif`).  
**Say:**
> "Before you even leave home, What-If Lab lets you test delays ahead of time. This strip sweeps zero to six hours in thirty-minute steps and pinpoints the exact breaking point — sixty minutes of delay breaks the connection, giving a thirty-minute safe margin. You can save scenarios to compare, without changing your real trip."

---

### 1:58 – 2:20 · Rescue Mode & Recovery Copilot *(22s · ~52 words)*
**Action:** Switch to **Live fog** → click **Recover my journey →** → point at **Alternative train (`Rs 1,800`, Recommended)**, **Flight (`Rs 4,500`)**, **Bus (`Rs 900`)** → click **Show the maths** → click **Why not the flight?**.  
**Say:**
> "In Rescue Mode, our deterministic engine checks every replacement against your budget and deadline. The flight costs forty-five hundred — over budget by twenty-five hundred. The bus is forty-five minutes late. The alternative train costs eighteen hundred, keeps the deadline, and leaves two hundred to spare. Recovery Copilot explains every trade-off using verified plan numbers."

---

### 2:20 – 2:38 · AWS Architecture & Honesty *(18s · ~42 words)*
**Action:** Point at the footer chips (`Amplify · API Gateway · Lambda · DynamoDB · Bedrock · Textract · S3 · Engine: AWS Lambda`), then flash the **AWS Console** or **Architecture diagram** tab for 3–4 seconds.  
**Say:**
> "Everything is live on AWS: Amplify hosts the app, API Gateway routes to Node.js Lambdas, DynamoDB stores plans and options, S3 and Textract handle tickets, and Bedrock powers Copilot with a safe template fallback. All transport data is clearly labelled simulated — Snowball never books or cancels tickets."

*(Note if Bedrock is still pending access in your AWS account when you record: say `"and Bedrock is wired for Copilot with a grounded template fallback"` — totally honest and accurate.)*

---

### 2:38 – 2:50 · Results & Closing USP *(12s · ~30 words)*
**Action:** Click **Results** → show **Delay alert only vs Snowball**, the budget bar chart, and **Batch test results (`Measured · seed 2026`, `200` scenarios, `86.8%` feasibility, `45/45` ticket fields)**.  
**Say:**
> "Across two hundred seeded scenarios, Snowball rescues eighty-six point eight percent of disrupted trips — reproducible with `npm run batch`. When fog delays one train, Snowball rescues the whole trip. Thank you."

---

### Quick Timing Check
| Section | Time | Length | Words |
|---|---|---|---|
| Problem (Home) | 0:00 – 0:20 | 20s | 48 |
| Smart Ticket Import (Plan) | 0:20 – 0:45 | 25s | 58 |
| Journey DNA & Moment Lock | 0:45 – 1:10 | 25s | 57 |
| Radar & Ripple Engine | 1:10 – 1:35 | 25s | 57 |
| What-If Lab | 1:35 – 1:58 | 23s | 52 |
| Rescue Mode & Copilot | 1:58 – 2:20 | 22s | 52 |
| AWS Architecture & Honesty | 2:20 – 2:38 | 18s | 42 |
| Results & Closing | 2:38 – 2:50 | 12s | 30 |
| **Total** | **0:00 – 2:50** | **170s** | **~396 words** |
