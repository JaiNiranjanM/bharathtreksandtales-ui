# Setup guide: Firebase, Firestore, file storage, Vercel and Netlify

Follow the sections in order. Status of each piece in the current code:

| Piece | Used by the app today? |
|---|---|
| Firebase **email + password** login | Yes: the admin and the captains sign in this way |
| Firebase **SMS OTP** (phone login) | No. Not built yet. For the future trekker accounts, the native app and parent consent. Steps below are for when you want it. |
| **Firestore** database | Yes: trips, captains, batches, travellers, expenses |
| **Cloudflare R2** for files | Yes: trip photos, itinerary uploads, captain bills |
| **Vercel** | Recommended host. The code is built for it. |
| **Netlify** | Works for the public site, but the "generate trip with AI" feature needs a change there (see section 8). |

---

## 1. Create the Firebase project

1. Go to https://console.firebase.google.com and click **Add project**. Name it, and you can switch Google Analytics off.
2. **Upgrade to the Blaze (pay as you go) plan** (bottom-left "Upgrade"). It is needed for Firebase Storage and for SMS OTP, and normal low usage still costs almost nothing. Then, in Google Cloud Billing, add a **budget alert** (for example ₹500/month) so you are warned early.
3. **Project settings (gear icon) → General → Your apps → Add app → Web (`</>`)**. Register it and copy the config values into these settings:

| Firebase config value | Setting |
|---|---|
| `apiKey` | `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` |
| `storageBucket` | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` |
| `appId` | `NEXT_PUBLIC_FIREBASE_APP_ID` |

## 2. Authentication: email + password (what the app uses now)

1. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable** (leave "Email link" off).
2. **Users → Add user.** Use your admin email and a strong password. This email must match `ADMIN_EMAIL`.
3. **Settings → Authorized domains → Add domain:** your live site address (and the `*.vercel.app` or `*.netlify.app` address while testing). `localhost` is already there.
4. Captains need no work in the console: you create them in the admin panel (Captains page). Their "set your password" emails use Firebase's default template. You can rename the sender and subject under **Authentication → Templates**.

## 3. Authentication: SMS OTP (phone login), for later

The app does not use this yet. When you want customers or parents to sign in by phone, set this up and then ask me to add the login screens.

1. **Authentication → Sign-in method → Phone → Enable.** Phone sign-in needs the Blaze plan (see the pricing source below).
2. **Authentication → Settings → SMS region policy → Allow only India (+91).** This blocks fraudsters who trigger thousands of OTP texts to foreign numbers at your expense.
3. In the Phone provider settings, add **Phone numbers for testing** (a fixed number and code). They cost nothing and let you test without sending real SMS.
4. **Web:** Firebase uses an invisible reCAPTCHA. Make sure your site address is in Authorized domains (section 2). Add Firebase App Check later for extra protection.
5. **Android app:** Project settings → Add app → Android. Enter the package name, add the **SHA-1 and SHA-256** fingerprints (debug and release), and download `google-services.json`.
6. **iOS app:** Project settings → Add app → iOS. Upload an **APNs authentication key** (Project settings → Cloud Messaging), because phone sign-in uses a silent push notification to verify the app.
7. **Cost:** billed per SMS, around $0.07 per SMS to India according to Google's pricing page. The first ten SMS per day are not billed. Prices change, so check the page before launch.
8. **Test on real SIM cards** (Jio, Airtel, Vi) before launch. If OTPs are slow or do not arrive for some carriers, an India-specific SMS provider is the usual fix, and I can add one.

## 4. Firestore (the database)

1. **Build → Firestore Database → Create database.** Choose **Standard edition**, location **asia-south1 (Mumbai)**, and **production mode**. The location cannot be changed later.
2. **Rules tab:** paste the contents of `firestore.rules` from this project and **Publish**. It blocks all direct access from browsers, because the app reads and writes only on the server.
3. **Indexes:** none are needed (the app avoids queries that need them).
4. **Server key** (so the server can use Firestore and Storage):
   **Project settings → Service accounts → Generate new private key.** Open the downloaded JSON file and copy:

| In the JSON file | Setting |
|---|---|
| `project_id` | `FIREBASE_PROJECT_ID` |
| `client_email` | `FIREBASE_CLIENT_EMAIL` |
| `private_key` | `FIREBASE_PRIVATE_KEY` (keep the `\n` characters, and put the value in quotes) |

   Then **delete the downloaded file**. Never commit it or share it.
5. Collections (`trips`, `captains`, `batches` and their sub-collections) are created automatically. You create nothing by hand.

## 5. File storage: Cloudflare R2

All uploaded files (trip photos, itinerary files, captain bills) are stored on Cloudflare R2. Firebase Storage is no longer used, so you do not need to create a Firebase Storage bucket. Photos are served from your public bucket, and private files only through short-lived signed links.

1. Create a Cloudflare account and open **R2 Object Storage** (a payment card is needed even for the free tier).
2. **Create two buckets:** `btt-photos` (public trip photos) and `btt-private` (itinerary uploads and captain bills).
3. **Public photos:** `btt-photos` → **Settings → Public access → Connect domain**, for example `media.yourdomain.com` (the domain must use Cloudflare DNS). Cloudflare creates the DNS record and certificate. For a first test you can use the **r2.dev subdomain** option instead (not for production). Put the address, with `https://`, in `R2_PUBLIC_URL`.
4. Keep `btt-private` with **no public access**.
5. **R2 → Manage API tokens → Create API token**, permission **Object Read & Write**, limited to the two buckets. Copy the **Access Key ID** and **Secret Access Key** (shown once), and your **Account ID** (shown on the R2 page).
6. **CORS, on both buckets** (needed because the browser uploads straight to R2). Bucket → **Settings → CORS policy → Add**, and paste:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3001", "http://localhost:3000", "https://yourdomain.com"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

7. Settings:

| Setting | Value |
|---|---|
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | From the API token |
| `R2_BUCKET_PHOTOS` | `btt-photos` |
| `R2_BUCKET_PRIVATE` | `btt-private` |
| `R2_PUBLIC_URL` | The photos bucket's public address, for example `https://media.yourdomain.com` |

Trip photos that were uploaded to Firebase Storage before this change keep working (their addresses are stored with the trip).

## 6. AI key (itinerary → trip page)

**Free option: Google Gemini.** Go to https://aistudio.google.com → **Get API key** → set `GEMINI_API_KEY`. The free tier is rate limited, so generation can be slow. The app waits and retries. Optionally set `GEMINI_MODEL` (default `gemini-3.5-flash`). If `ANTHROPIC_API_KEY` is also set, Claude is used instead, or force one with `AI_PROVIDER=gemini` or `claude`.

**Paid option: Claude.**

1. https://console.anthropic.com → **API keys → Create key** → `ANTHROPIC_API_KEY`.
2. Set a **monthly spend limit** there. Each generated trip costs real money (research plus writing).

## 7. Deploy on Vercel (recommended)

1. Go to https://vercel.com, sign in with GitHub, **Add New → Project**, and import the `bharathtreksandtales-ui` repository. Vercel detects Next.js automatically.
2. **Environment variables:** add every setting from the table below, for **Production and Preview**. The `NEXT_PUBLIC_…` ones are baked in at build time, so **redeploy after changing them**.
3. Click **Deploy.** You get a `*.vercel.app` address.
4. **Settings → Functions → Region:** choose **Mumbai (bom1)** so the server sits next to Firestore.
5. **Settings → Domains:** add your domain and set the DNS records Vercel shows. Then set `SITE_URL` to it, and add the domain under Firebase **Authorized domains** (section 2).
6. **Plan:** Vercel's Hobby plan is meant for personal, non-commercial projects. A business site like BTT's should use **Pro**.
7. **Long jobs:** AI trip generation can run for several minutes. With Fluid compute, functions default to 300 seconds on every plan, and Hobby's limit is 300 seconds, so it fits (Pro can go higher).
8. Every push to `main` deploys to production automatically.

## 8. Deploy on Netlify (works, with one catch)

1. https://app.netlify.com → **Add new site → Import from Git** → pick the repository. Netlify detects Next.js and installs its own runtime. Build command: `npm run build`.
2. **Site configuration → Environment variables:** add the same settings as the table below. Also add `NODE_VERSION` = `20` (or newer).
3. **Domain management:** add your domain, then add it under Firebase **Authorized domains**, and set `SITE_URL`.
4. **The catch:** "generate the trip page with AI" takes 1 to 3 minutes and runs in the background using a Next.js feature (`after()`). Netlify's normal functions have short time limits (tens of seconds), and I found no confirmation that this feature works there. Netlify runs long jobs as **background functions** (up to 15 minutes), which means restructuring that one route. The public site, bookings, captains and expenses are ordinary requests and work fine.
5. **Recommendation:** use Vercel for this app. Choose Netlify only if you want me to adapt the AI generation to a Netlify background function.

## Settings table (Vercel and Netlify)

| Setting | Where it comes from |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_APP_ID` | Firebase web app config (section 1) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Service account key (section 4) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_PHOTOS`, `R2_BUCKET_PRIVATE`, `R2_PUBLIC_URL` | Cloudflare R2 (section 5) |
| `ADMIN_EMAIL` | The admin user you created (section 2) |
| `GEMINI_API_KEY` | Google AI Studio (section 6), free |
| `ANTHROPIC_API_KEY` | Optional, Anthropic console (section 6) |
| `FIRESTORE_DATABASE_ID` | Only if your database is not named `(default)` |
| `SITE_URL` | Your live address, for links in alerts |
| `SHOW_SAMPLE_TRIPS` | `false` once real trips are published |
| `RESEND_API_KEY`, `ALERT_EMAIL_TO`, `ALERT_EMAIL_FROM` | Optional: email alerts for new bookings |
| `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ALERT_TO`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG` | Optional: WhatsApp alerts |

## Order to do it in

1. Firebase project, Blaze plan and budget alert (1)
2. Email/password login and the admin user (2)
3. Firestore and its rules (4)
4. Cloudflare R2 buckets, token and CORS (5)
5. Service account key (4)
6. Anthropic key (6)
7. Deploy on Vercel with all the settings (7)
8. Add the live domain to Firebase Authorized domains (2)
9. Test (below)
10. Later: SMS OTP (3), alerts

## First test after deploying

1. Open `/admin/login` and sign in with the admin user.
2. Create a trip from an itinerary file, check the preview, and publish it.
3. Open the trip page, pick a date and press Book Now, then fill the booking form.
4. In the admin panel, open Batches, see the booking as Pending, and confirm it.
5. Create a captain, assign them to the batch, and give access. Sign in at `/captain/login`, add an expense with a bill photo, and approve it as admin.
6. Check the money summary shows who owes whom.

## Sources checked

- Phone sign-in pricing: https://cloud.google.com/identity-platform/pricing
- Firebase Storage on the Blaze plan: https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
- Vercel function limits: https://vercel.com/changelog/higher-defaults-and-limits-for-vercel-functions-running-fluid-compute
- Netlify background functions: https://docs.netlify.com/functions/background-functions/
- Cloudflare R2 tokens and CORS: https://developers.cloudflare.com/r2/api/s3/tokens/ and https://developers.cloudflare.com/r2/buckets/cors/

## Customer login (mobile OTP)

Customers sign in at `/login` with their mobile number and a 6-digit SMS code (Firebase phone authentication).

1. Firebase console, Authentication, Sign-in method: switch on **Phone**.
2. Authentication, Settings, **SMS region policy**: allow **India (IN)** only. Without this, OTPs are refused.
3. Authentication, Settings, **Authorized domains**: add `bharathtreksandtales.com` and `www.bharathtreksandtales.com` (localhost is there already).
4. While testing, add **Phone numbers for testing** (Sign-in method, Phone) so you can sign in without a real SMS, for example `+91 8807750608` with code `123456`.
5. Real SMS beyond the free daily allowance needs the Blaze plan (already on).

Customers get a session cookie (`btt_customer_session`, 14 days). The `/account` page shows their name, number and the bookings they made while signed in. Booking forms pre-fill their number. Booking without signing in still works.

## Online payments (Cashfree)

Customers pay the full amount, GST (5%) included, right after they send their booking details. Their seats are held
while they pay. If Cashfree is not set up, booking works as before: a request that BTT follows up by phone.

1. Create a Cashfree account (merchant.cashfree.com) and, under **Developers > API keys**, copy the App ID and Secret Key.
   Start with the **Test** (sandbox) keys.
2. Add these environment variables (`.env.local`, and on Netlify or Vercel):
   - `CASHFREE_APP_ID`
   - `CASHFREE_SECRET_KEY`
   - `CASHFREE_ENV`: `sandbox` while testing, `production` when you go live (production needs the **Production** keys).
3. Under **Developers > Webhooks**, add `https://YOUR-SITE/api/payments/webhook` and turn on **Payment success**. This records a
   payment even if the customer closes the browser right after paying.
4. Redeploy after changing variables.

Testing: use a sandbox UPI id or the test cards in Cashfree's docs. After a successful payment the booking shows
**Paid online** on the admin batch page and **Paid** on the customer's account page. The payment records are in the
Firestore `payments` collection.

## Coupons

There is no shared coupon code. In the admin panel, open **Coupons**, choose a percentage or a rupee amount, and press
**Make coupon**. Send the code (a copy and WhatsApp button are provided) to that one person. The coupon works once and
expires 30 minutes after you make it. The customer enters it in the **Coupon Code** box on the trip page before
pressing Book Now; the discount comes off the booking total and GST is added on what is left. A coupon only applies to
bookings paid online (Cashfree), and it is given back automatically if the booking does not go through.

## Offers, add-ons and advance payments

Set these per trip in the admin trip editor, in the "Offers, add-ons & advance" section. All of it is optional.

- **Early-bird discount**: a percent off the rate for bookings made up to a date.
- **Group discounts**: a percent off when a booking has at least N people. The best matching tier applies.
- **Add-ons**: extras such as a single room or extra meals, priced per person or per booking. The chosen add-ons show next to each traveller in the batch.
- **Advance**: the share paid now to confirm the trip. The balance is due a set number of days before departure (7 by default). A booking made after that date pays in full.

Price order: offers off the rate, then add-ons, then any coupon, then 5% GST. The same function (`src/lib/pricing.ts`) shows the price on the page and charges it on the server.

A customer pays the balance from My account ("Pay balance"). It opens a second Cashfree order, and the batch list shows "Advance paid · balance due" until it is settled.
