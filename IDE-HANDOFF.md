# JangraHub 2027 · AI IDE handoff

Ye existing JangraHUB-main Next.js project ka update hai. Purani ZIP, GitHub, live Turso data, Vercel, Cashfree aur DNS par koi change nahi kiya gaya. Nayi ZIP mein secrets, transaction data aur local test store shamil nahi hain.

## Existing project ko update karna

1. ZIP extract karke `JangraHUB-main` open karein. Isi level par `package.json` hai. Existing repository ki branch par changes review karein. Project ke andar doosri project directory na banaayein. Local `.env.local`, Git history aur Vercel link preserve karein.
2. Node 24 use kar sakte hain. `.env.example` mein variable names diye hain. Preview ke liye alag Turso database aur test credentials rakhein. Existing production configuration ke secrets ko template ke blank values se replace na karein.
3. Production database ka backup lein. `npm run db:migrate` ko target database par **new code serve karne se pehle** run karein. Script `.env.local` ya process environment se Turso URL/token leti hai. Existing migrations table mein `0000_shop.sql` aur `0001_payments.sql` hon to sirf `0002_catalog.sql` apply hoga. Fresh DB par tino apply honge. Agar purane tables already exist hain aur migrations history missing hai, pehle schema match karayein. Tables drop ya reset na karein.
4. Production checkout par real order lene se pehle active listings, exact warranty, pricing, support email aur policies review karein. Purane products default **New** hain. Purani listing mein part missing ho to store known sample/model ko infer karta hai. Inventory mein har used listing ko edit karke correct type, condition aur warranty save karein. New/pre-owned ko alag listings aur stock dein. Existing product IDs aur order history preserve hote hain.

```powershell
npm ci
npm test
npm run build
# Confirm the intended database environment before the next command
npm run db:migrate
npm run dev
```

Build by itself schema migrate nahi karta. Agar approved Vercel build command already `npm run db:migrate && npm run build` hai to separate migration repeat karne ki zaroorat nahi hai. Preview ko production secrets se connect na karein.

```text
JangraHUB-main/   →  existing GitHub repo root  →  existing Vercel project
                                                    ├─ Next.js storefront + /admin
                                                    ├─ Turso DB + Vercel Blob
                                                    ├─ Google login, Cashfree / COD
                                                    └─ Optional Delhivery One

Hostinger DNS     →  shop (CNAME from Vercel Domains)  →  shop.kryzo.space
NEXTAUTH_URL      =  https://shop.kryzo.space
Google callback   =  https://shop.kryzo.space/api/auth/callback/google
Cashfree webhook  =  https://shop.kryzo.space/api/webhooks/cashfree
```

Agar domain pehle se connected hai to is update ke liye DNS change ki zaroorat nahi. Setup references [Vercel domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain) aur [environment variables](https://vercel.com/docs/environment-variables) mein hain.

## Admin aur customer flow

- **Inventory → Add product** mein 6 departments, 34 product types aur 14 PC component types hain. CPU example mein PC Components → Processors → Intel → 10 → Core i5 → F select karein. Model mein i5-10400F aur product name mein searchable full model likhein. AMD ke generation, family aur suffix alag hain. Ye listing choices hain, hardware compatibility database nahi.
- **Graphics cards** mein NVIDIA, AMD ya Intel chipset ke baad card brand choose karein. Pre-owned GPU par 2 ya 3 months aur new GPU par 1, 2 ya 3 years select karna zaroori hai. Condition, box contents, wear, usage, test details aur temperature wahi bharein jo verify kiya hai. Price aur MRP rupees mein hain. Order snapshot mein condition aur warranty bhi store hoti hai.
- **Inventory → Brand logos** se authorised JPG/PNG/WebP upload karein. Same brand spelling wali current aur future listings par custom logo automatically lagega. Restore default se local artwork wapas dikhega. `public/catalog/pc-components/gpu/nvidia/asus/logo.svg` ek example hai. 286 local SVG files mein 41 brands ke Simple Icons marks aur 52 brands ke plain text labels hain. List [docs/BRANDS.md](docs/BRANDS.md) mein hai. Original promotional images aur generation details [docs/IMAGES.md](docs/IMAGES.md) mein documented hain.
- **Community** mein delivered purchase ke baad buyer ka 1–5 star review approve ya hide kar sakte hain. Har buyer ek product ke liye ek review de sakta hai. Rating genuine ho to low ratings bhi publish karein. Brand ya creator ko feature karne se pehle actual delivered order aur permission verify karein. Public page `/community` par sirf chosen name, type aur optional public link jaata hai. Koi fake review, customer, used stock ya test result seed nahi kiya gaya.
- **Settings → New Year sale** default ON hai. `2027` cart ya checkout ke payment section mein Apply karne se merchandise subtotal par 8% discount milta hai. Ye COD aur configured online gateways dono par kaam karta hai. ₹58,999 par saving ₹4,719.92 aur payable ₹54,279.08 hai. Offer end date specify nahi hui thi, isliye campaign manually OFF karein. Coupon entry store par hai. Hosted checkout ko already discounted amount milta hai. [Cashfree checkout](https://www.cashfree.com/docs/payments/online/web/redirect) aur [webhook verification](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification) ke liye existing PG settings preserve karein. `PAYMENT_MODE`, `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` server-only rakhein. Payment success event `PAYMENT_SUCCESS_WEBHOOK` hai.
- **Analytics** mein sales by condition, campaign orders, net value aur customer savings milenge. Existing reports mein preview data bhi count ho sakta hai.
- **Returns** ke liye delivery se 48 hours ke andar issue report karein. 48 hours ke baad day 5 tak standard replacement only hai. Day 3 ko isi replacement window mein rakha hai. Uske baad applicable warranty ka process hai. Mandatory consumer remedies preserve ki gayi hain. Saved return text additional instructions ke roop mein dikhta hai, isliye contradictory old wording hata dein. Refund aur replacement handling support ke through hai. Public policy ko [Consumer Protection (E-Commerce) Rules, Rule 7(4)](https://consumeraffairs.gov.in/public/upload/files/E%20commerce%20rules_1732703966.pdf#page=11) aur apni actual business terms ke saath check karein.

## Delhivery

Manual AWB se shuru karne ke liye koi key zaroori nahi hai. Admin → Orders → Confirmed order → Mark shipped par numeric AWB enter karne se My orders mein tracking link dikhega.

| New variable | Purpose |
| --- | --- |
| `DELHIVERY_MODE` | `manual` default, `test` for staging, `live` for production |
| `DELHIVERY_TOKEN` | Delhivery One API token for the selected environment |
| `DELHIVERY_PICKUP_NAME` | Exact registered pickup location name, including case and spaces |

Token aur pickup name server-side environment mein add karke redeploy karein. Test mode mein store preview aur staging token use karein. Live mode mein production store enabled aur matching live token chahiye. Confirmed order par weight grams mein aur packed dimensions centimetres mein enter karein. PIN serviceability, invoice, package limits aur payment mode verify karke hi **Book shipment** confirm karein. Isse [Delhivery shipment creation API](https://one.delhivery.com/developer-portal/document/b2c/detail/order-creation) par single-package Surface request jaati hai. COD amount coupon ke baad ka total hai. Prepaid collection zero hai. Successful AWB se status Shipped hota hai.

Label, pickup, carrier cancellations, RTO, delivery status updates aur refunds manually manage karein. Delivered status admin ko update karna hoga. Timeout par duplicate booking rokne ke liye lock rehta hai. Kam se kam ek minute ke baad refresh karein. Delhivery One mein us order ID ka existing AWB check karke reconcile karein. Sirf jab booking create nahi hui ho tab AWB blank chhod kar unlock karein.

## Google Search Console

Verification tag `app/layout.tsx` mein included hai. Live page source mein ye token milega.

```html
<meta name="google-site-verification" content="2LecucNVNKrMQbh2KG1WCOu5Ufpftvo6tl7XEaTKreU" />
```

- **Enable customer orders and allow search indexing** public launch par ON rakhein. Preview mode mein indexing blocked hai.
- `https://shop.kryzo.space/` ki URL-prefix property mein HTML tag method se verify karein. Domain property ke liye DNS method alag hai. [Search Console verification](https://support.google.com/webmasters/answer/9008080)
- [Sitemap](https://shop.kryzo.space/sitemap.xml) submit karein. URL Inspection mein homepage, `/pre-owned-gpu`, `/new-gpu` aur real in-stock product pages check karein. Google tag add karne se verification apne aap complete nahi hoti.
- Canonicals, category links, buying guidance, WebSite, OnlineStore, BreadcrumbList, ItemList aur product Offer markup available hain. Ratings sirf published reviews se generate hoti hain. Live listings ko [Rich Results Test](https://search.google.com/test/rich-results) aur [Google Merchant listing guidance](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing) se validate karein.
- Search Console mein JangraHub, pre-owned GPU India, used graphics card India aur actual model + VRAM queries ke impressions, clicks aur conversion trends compare karein. Product title mein accurate model, VRAM aur manufacturer dein. Original photos, test results aur exact warranty useful hain. Ranking ya competitor se aage nikalna guarantee nahi kiya ja sakta.

### Competitor comparison

- [GameLoot](https://gameloot.in/), [Computify](https://computify.in/collections/used-graphics-card) aur [LebyoPC](https://lebyopc.com/category/used-gpu/) ko model names, price, availability aur condition details ke liye compare karein.
- [Famberzbuilt](https://famberzbuilt.in/category/graphics-cards-gpu/pre-owned), [GPUHeaven](https://gpuheaven.com/product-category/graphics-card/), [Gamer’s Paradise](https://www.thegamerparadise.com/) aur [TechEnclave](https://techenclave.com/market/price-guide/computer-components/gpus-graphics-cards) se category aur price presentation ka benchmark lein. Apni listings mein actual unit ki details publish karein.

## Checks

Production build, TypeScript, offline SQLite tests, migration with legacy data, simulated payment and courier responses, desktop and mobile preview, and rendered local SEO pages were checked. No real payment, Google account change, carrier booking, external deployment or production migration was performed.