# Human TODO — AWS Deployment & Submission Checklist

Because `aws` CLI and `sam` CLI were not installed in the build environment, everything runnable locally is built, tested, and verified. Complete the steps below on your machine to take Snowball live on AWS and submit.

## 1. AWS Account, CLI & Budget Alert
```bash
brew install awscli aws-sam-cli
aws configure          # or: aws sso login --profile <your-profile>
aws sts get-caller-identity
```
- In AWS Billing Console → **Budgets**, create a **\$5/month zero-spend or low-budget alert** so you never hit unexpected charges.

## 2. Check Bedrock Model Access in Your Region
Choose one region (recommended: `ap-south-1` or `us-east-1`). In the **Amazon Bedrock** console:
1. Open **Model access** and enable a lightweight Converse-compatible model (for example `amazon.nova-lite-v1:0` or `anthropic.claude-3-5-haiku-...` available in your region).
2. Confirm exact model ID via CLI:
```bash
aws bedrock list-foundation-models --region ap-south-1 \
  --query "modelSummaries[?contains(outputModalities,'TEXT')].modelId"
```

## 3. Confirm Amazon Textract Availability
```bash
aws textract detect-document-text --region ap-south-1 --help | head -n 5
```
If Textract is unavailable in your preferred region, deploy the SAM stack in `us-east-1` or `ap-south-1` (both support Textract + Bedrock).

## 4. Deploy Backend & Seed DynamoDB
From the `snowball/` repo root:
```bash
npm run deploy:backend:guided
# Suggested answers:
#   Stack Name: snowball-prod
#   AWS Region: ap-south-1
#   Parameter AllowedOrigins: http://localhost:5173
#   Parameter BedrockModelId: <exact model ID from step 2>
#   Parameter EnableNotifyTopic: false
```
Copy the `ApiUrl` output from SAM! Then seed the simulated transport catalogue:
```bash
npm --prefix backend install
TRANSPORT_OPTIONS_TABLE=TransportOptions AWS_REGION=ap-south-1 npm run seed
```

## 5. Connect GitHub to AWS Amplify & Set `VITE_API_URL`
1. Push this repo to GitHub.
2. In **AWS Amplify Console** → **Create new app** → connect the GitHub repo.
3. Amplify automatically detects `amplify.yml` (`appRoot: apps/web`).
4. Under **Environment variables**, add:
   - `VITE_API_URL` = `<ApiUrl output from step 4>`
5. Trigger a build & copy your live Amplify URL (`https://main.xxxxx.amplifyapp.com`).
6. Re-run `cd backend && sam deploy --parameter-overrides AllowedOrigins="https://main.xxxxx.amplifyapp.com,http://localhost:5173" BedrockModelId="<model-id>"` so CORS accepts your live Amplify origin.

## 6. Record the Demo Video (< 3 minutes)
Follow [docs/DEMO_SCRIPT.md](DEMO_SCRIPT.md) step by step (2:50 total). Show:
1. Home → Plan → **Try sample ticket** → **Use these details**
2. **Or load the demo journey** → Journey DNA + Moment Lock
3. Radar `+4h` ripple → **What-If Lab** sweep
4. Recovery ranked options, **Show the maths**, **Recovery Copilot** question chips
5. Footer AWS service chips → **Results** with measured `seed 2026` numbers

## 7. AWS Builder Center Student Verification & Submission
- Complete student verification on AWS Builder Center.
- Submit GitHub repo URL, live Amplify URL, demo video link, and writeup from [docs/SUBMISSION_WRITEUP.md](SUBMISSION_WRITEUP.md) before **midnight IST, Sunday Dec 20, 2026**.

## 8. Post-Deploy Smoke Test Checklist
- [ ] Live Amplify URL loads Home with zero console errors
- [ ] Footer chip on Recovery says **`Engine: AWS Lambda`** (not `local fallback`)
- [ ] `POST /analyze`, `POST /plan`, `POST /whatif` return `200`
- [ ] Upload `apps/web/public/samples/sample-ticket.png` on Plan → extracts details → confirm S3 bucket is empty afterward (auto-deleted)
- [ ] Ask Recovery Copilot `"Why not the flight?"` → shows `"Explained by Bedrock · numbers checked by the recovery engine"`
- [ ] Mobile layout at `390px` width looks crisp with no horizontal overflow
