# JangraHub | GitHub, Vercel aur Hostinger setup

**Vercel ke liye `JangraHub-Vercel.zip` use karein.** Isme complete Next.js app, sample catalog, admin panel, payment code, database migrations, tests aur `.env.example` hain. ChatGPT Sites version alag hai. Dono ka database, login aur file storage alag hai. Existing customers, uploads aur orders automatically copy nahi honge.

## Deployment map

```text
JangraHub-Vercel.zip
    └── GitHub private repo / main
            └── Vercel / Next.js
                 ├── /                      Storefront
                 ├── /admin                 Verified owner account
                 ├── /checkout              COD | Razorpay | Cashfree
                 ├── /orders                Customer orders, payment status
                 ├── /api/auth               Google OAuth via NextAuth
                 ├── /api/shop               Turso database + Vercel Blob
                 ├── /api/webhooks/razorpay  Signed POST
                 └── /api/webhooks/cashfree  Signed POST

Hostinger hPanel / DNS
    @       A       <value shown by Vercel for the root domain>
    www     CNAME   <value shown by Vercel for www>
    TXT             <only if Vercel requests domain verification>
                            │
                            └── HTTPS on Vercel / one primary domain
```

Guide mein `shop.kryzo.space` ki jagah apna primary domain use karein. Pehle Vercel ka assigned HTTPS domain bhi use kar sakte hain. Production aur test data ke liye alag databases aur alag credentials rakhein.

## 1. GitHub repository

ZIP extract karein. Jis directory mein `package.json` hai, usi ko repository root rakhein. GitHub par ek empty private repository banayein. README auto-add na karein. GitHub Desktop se extracted folder publish kar sakte hain, ya PowerShell mein ye commands chalayein.

```powershell
git init -b main
git add .
git status --short
# Confirm that only .env.example is listed among environment files.
git commit -m "Add JangraHub storefront and payments"
git remote add origin https://github.com/YOUR_USERNAME/jangrahub.git
git push -u origin main
```

`.env.local`, merchant secrets, database token, OAuth secrets aur test customer details commit na karein. Public browser variables ke liye use hone wala `NEXT_PUBLIC_` prefix in keys ke saath kabhi na lagayein.

## 2. Services aur environment variables

Vercel mein **Add New → Project → Import Git Repository** kholein aur **Next.js** choose karein. Root `./` aur Node.js 24.x rakhein. [Vercel GitHub integration](https://vercel.com/docs/git/vercel-for-github)

**Project → Settings → Environment Variables** mein har variable alag add karein. Name field mein sirf variable name aur Value field mein sirf value daalein. Production aur Preview ka scope check karein. Local testing ke liye `.env.example` ko `.env.local` me copy karke values bharein. Changes ke baad redeploy karein. [Vercel environment guide](https://vercel.com/docs/environment-variables)

| Variable | Kahan se milega aur kya bharna hai |
| --- | --- |
| `NEXTAUTH_URL` | Primary HTTPS origin, jaise `https://shop.kryzo.space`. End mein slash, path ya query na lagayein. Local dev ke liye `http://localhost:3000`. |
| `NEXTAUTH_SECRET` | Naya random secret generate karein. Neeche command di hai. Har environment ke liye alag rakhein. |
| `GOOGLE_CLIENT_ID` | Google Cloud Console → Google Auth Platform → Clients → Create client → Web application. |
| `GOOGLE_CLIENT_SECRET` | Usi Google OAuth client ka secret. Consent screen bhi configure karein. |
| `ADMIN_EMAIL` | Store owner ka exact verified Google email. Doosre users ko admin access nahi milega. |
| `TURSO_DATABASE_URL` | [Turso](https://turso.tech/) par ek empty libSQL database banayein aur uska `libsql://...` URL copy karein. |
| `TURSO_AUTH_TOKEN` | Usi database ka read/write token. Database schema create karne ki permission bhi chahiye. [Turso SDK](https://docs.turso.tech/sdk/ts/reference) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Storage mein public Blob store banakar project se connect karein. Automatically injected token check karein. Product photos public hongi. Private files upload na karein. [Blob docs](https://vercel.com/docs/vercel-blob/using-blob-sdk) |
| `PAYMENT_MODE` | Shuru mein `test`. Production onboarding aur verification ke baad `live`. |
| `RAZORPAY_KEY_ID` | Razorpay dashboard mein test ya live API key ID. Mode ke hisaab se `rzp_test_` ya `rzp_live_` prefix chahiye. |
| `RAZORPAY_KEY_SECRET` | Usi Razorpay API key pair ka secret. |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook banate waqt alag random secret set karein aur bilkul wahi value yahan rakhein. |
| `CASHFREE_APP_ID` | Cashfree Merchant Dashboard → Payment Gateway → Developers / API Keys. Chosen environment ka Payment Gateway app ID. |
| `CASHFREE_SECRET_KEY` | Usi Cashfree payment gateway ka secret. Webhook verification mein bhi use hota hai. Payouts credentials use na karein. |

Local terminal mein random secret banane ke liye har secret ke liye alag se chalayein. Output ko sirf private secret field ya password manager mein save karein.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Google login

Google OAuth **Authorized redirect URIs** mein exact URL add karein.

```text
https://shop.kryzo.space/api/auth/callback/google
http://localhost:3000/api/auth/callback/google
```

Doosra URI local development ke liye hai. Agar Vercel domain use kar rahe hain to uska URI bhi add karein. Testing mode mein owner ko test user banayein. Customer launch se pehle Google app ka audience aur publishing status check karein. [NextAuth Google setup](https://next-auth.js.org/providers/google) · [NextAuth options](https://next-auth.js.org/configuration/options)

## 3. Database aur deployment

**Pehle database schema create karein.** GitHub import ke waqt Vercel Build Command override mein neeche ka command use kar sakte hain. Is command ko sirf us environment mein chalayein jahan dedicated Turso credentials set hain. Untrusted preview builds ko production secrets na dein.

```sh
npm run db:migrate && npm run build
```

Alternative ke taur par local `.env.local` mein credentials bhar kar ye commands chalayein. Uske baad Vercel par default `npm run build` use karein.

```sh
npm ci
npm run db:migrate
npm test
npm run build
npm run dev
```

Migrations ki history database mein store hoti hai. Naye database ki first storefront request par sample products add honge. `/admin` mein owner Google account se sign in karein. **Inventory** mein sample products hide ya replace karein. **Settings** mein support email, shipping aur returns edit karein. Default delivery free hai. Courier booking manual hai.

## 4. Hostinger custom domain

1. Vercel **Project → Settings → Domains** mein root domain aur `www` dono add karein. Ek primary choose karein aur doosre ko us par redirect karein.
2. Agar Hostinger nameservers active hain to Hostinger hPanel mein **Domains → Manage → DNS / Nameservers → DNS records** kholein. Agar DNS kahin aur manage hota hai to wahi records update karein.
3. Root `@` ka A record aur `www` ka CNAME **Vercel ke isi project mein shown exact values** se set karein. Agar verification TXT maanga gaya hai to uska name aur value bhi copy karein. Conflicting website records ko review karein. Email MX, SPF, DKIM aur existing verification TXT preserve karein.
4. Vercel mein valid configuration aur HTTPS check karein. Final domain lagane ke baad `NEXTAUTH_URL`, Google redirect URI, gateway website approval aur webhook URLs update karke redeploy karein. Gateway URLs par redirect ya login wall nahi honi chahiye.

[Vercel domain setup](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [Hostinger DNS guide](https://www.hostinger.com/support/1583249-how-to-manage-dns-records-at-hostinger/)

## 5. Razorpay aur Cashfree

Hosted checkout mein UPI, cards aur net banking gateway ki availability aur merchant account setup ke mutabik dikhte hain. In methods ko respective dashboard mein activate karein. Merchant onboarding, website approval aur applicable KYC complete karein. Cashfree mein website domain whitelist karein. Razorpay mein automatic capture configure karein. Card numbers ya UPI PIN store ke form mein enter nahi hote.

| Gateway | Public HTTPS webhook | Event |
| --- | --- | --- |
| Razorpay | `https://shop.kryzo.space/api/webhooks/razorpay` | `payment.captured` aur `order.paid` |
| Cashfree | `https://shop.kryzo.space/api/webhooks/cashfree` | Payment success (`PAYMENT_SUCCESS_WEBHOOK`) |

Razorpay webhook ke liye separate webhook secret use karein. Cashfree raw request ko timestamp ke saath PG secret se verify karta hai. Webhook URLs POST endpoints hain. Browser mein seedha kholne se valid payment test nahi hoga. Vercel deployment protection ya private Site ke peeche webhook provider sign in nahi kar sakta. Merchant dashboard se public HTTPS endpoint par delivery logs check karein.

[Razorpay Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) · [Razorpay webhooks](https://razorpay.com/docs/webhooks/validate-test/) · [Cashfree Checkout](https://www.cashfree.com/docs/payments/online/web/redirect) · [Cashfree webhooks](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification)

### Test se live tak

- **Test** — `PAYMENT_MODE=test`, matching sandbox credentials aur **Settings → Enable customer orders** off rakhein. Owner test checkout kar sakta hai. Real payment details use na karein. Test orders admin reports aur inventory affect karte hain, isliye testing ke liye separate database rakhein.
- **Live** — approved live credentials aur live webhook settings set karein, `PAYMENT_MODE=live` karke redeploy karein. Real products aur terms verify karne ke baad **Settings → Enable customer orders and allow search indexing** on karke save karein. Admin mein configured state ka matlab keys present hain. Actual validity gateway dashboard aur successful test se confirm karein.
- **COD** — live orders enabled hone par bina gateway keys ke bhi COD kaam karta hai. Payment on delivery aur shipping manually handle karein. Missing keys wale online methods checkout mein unavailable rahenge.
- **Verification** — order total aur stock server check karta hai. Browser success ke baad gateway API se payment confirm hoti hai. Agar tab band ho jaaye to signed webhook ya **My orders → Unconfirmed payments → Check status** se recheck kar sakte hain. Payment debit hone par dobara pay karne se pehle status verify karein.
- **Refunds** — prepaid cancellation automatic refund issue nahi karti. Refund merchant dashboard se process karein. Payment ke time stock unavailable ho gaya to **Payment review** record dikhega. Is case mein fulfilment ya refund manually handle karein.
- **Search Console** — final domain public hone par `/robots.txt` aur `/sitemap.xml` check karke sitemap submit karein. Preview mode indexing block karta hai.

## Verification scope

Both gateways are covered by offline tests using signed fixtures and an isolated SQLite database. They exercise price and currency checks, duplicate callbacks, status reconciliation and stock handling. No merchant transaction, cloud database provisioning, external account connection, DNS edit or real money movement is part of the ZIP.