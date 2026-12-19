# Snowball — Timed Demo Script (2:50)

**Target length:** 2 minutes 50 seconds (under 3:00 limit).  
**Setup:** Open Snowball at `1440×900`. Start on **Home**.

---

- **0:00 – 0:15 · Problem**  
  *Screen:* Home page showing `"When fog delays one train, rescue the whole trip."`  
  *Say:* "Winter fog doesn't just delay one train — it breaks the flight, delays the hotel, and puts the family reunion you can't miss at risk. Most apps just send a late alert. Snowball rescues the whole trip."

- **0:15 – 0:40 · Smart Ticket Import (Sample ticket)**  
  *Action:* Click **Plan a journey** → scroll to dashed upload card → click **Try sample ticket** → show shimmer & **Review what we found** with confidence dots → click **Use these details**.  
  *Say:* "A traveller can upload a real ticket screenshot or PDF — Amazon Textract reads it, Bedrock structures it, and S3 deletes it immediately after parsing. Nothing applies until you confirm."

- **0:40 – 1:00 · Journey DNA + Moment Lock**  
  *Action:* Click **Or load the demo journey** → point at the live **Your connected journey** timeline and the locked **Family reunion** Moment Lock card (`Must · Locked`).  
  *Say:* "Snowball links every leg into Journey DNA with transfer buffers, and Moment Lock marks what must not be missed first."

- **1:00 – 1:25 · Simulate Fog → Radar Ripple Engine**  
  *Action:* Click **Simulate fog delay →** → on Radar, slide or click Play to `+4h`.  
  *Say:* "With a 4-hour simulated fog delay, the Ripple Engine traces four downstream consequences: train delayed, connecting flight missed, hotel deferred, and the reunion deadline at risk."

- **1:25 – 1:50 · What-If Lab Sweep**  
  *Action:* Click **What-If Lab** toggle → point at the 0–6h coloured delay sweep strip and **Safe margin**. Click **Save scenario**.  
  *Say:* "Before travelling, What-If Lab sweeps 0 to 6 hours of delay to pinpoint the exact breaking point and safe margin — without altering the saved plan."

- **1:50 – 2:15 · Rescue Mode + Recovery Copilot**  
  *Action:* Click **Live fog** → **Recover my journey →** → point at **Alternative train (Rs 1,800, Recommended)**, expand **Show the maths**, click **Why not the flight?** and **What if I leave 20 minutes later?** in Recovery Copilot.  
  *Say:* "Rescue Mode filters out the Rs 4,500 flight as over budget and the Rs 900 bus as 45 minutes late, ranking the Rs 1,800 train as the one feasible plan. Recovery Copilot explains why using Amazon Bedrock — with every number checked against the deterministic engine."

- **2:15 – 2:35 · AWS Architecture**  
  *Action:* Point at the footer AWS chips (`Amplify · API Gateway · Lambda · DynamoDB · Bedrock · Textract · S3`) and `Simulated data` pill.  
  *Say:* "Snowball runs on Amplify, API Gateway, Lambda, DynamoDB, S3, Textract, and Bedrock — with full honesty that transport data is simulated and Snowball never books or cancels for you."

- **2:35 – 2:45 · Results with Real Batch Numbers**  
  *Action:* Click **Results** in the nav → show **Delay alert only vs Snowball**, the SVG budget bar chart, and the **Batch test results** card (`seed 2026`, `N=200`, `86.8%` feasibility, `86.8%` deadlines protected, `45/45` synthetic ticket fields).  
  *Say:* "Across 200 seeded scenarios, Snowball rescues 86.8% of disrupted trips with verified numbers — zero hallucinations, reproducible with `npm run batch`."

- **2:45 – 2:50 · Closing USP**  
  *Say:* "Unlike travel trackers that report individual delays, Snowball reconstructs the entire disrupted journey while protecting the traveller's budget, deadlines and important life events."
