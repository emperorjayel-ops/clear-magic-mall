# Clear Magic Mall — Open-Source Stack

Created by OPS' Broker

Everything the Mall stands on, with its license and its honest status.
Rule kept throughout: **keys never touch the app** — no seed phrases, no
private keys, ever. Members sign every payment in their own wallets.

## Wired — running in the app now

| Piece | License | What it does in the Mall |
|---|---|---|
| QR Code Generator for JavaScript (Kazuhiko Arase) — `vendor/qrcode.js` (license header inside the file) | MIT | Renders the BIP21 payment QR on every checkout slip. Reused from the Excalibur Line game's vendor stack. |
| Fuse.js 7.0.0 — `vendor/fuse.min.js`, full text at `vendor/LICENSE-Fuse-Apache-2.0.txt` | Apache-2.0 | Fuzzy search across products, services, categories, and stores (substring fallback if it ever fails to load). |
| GSAP 3 core — `vendor/gsap.min.js`, note at `vendor/LICENSE-GSAP.txt` | GSAP Standard License (free to use, incl. commercial; not an OSI license) | Entrance motion for the hero and product cards. Disabled automatically under reduced-motion settings. |
| BIP21 — Bitcoin payment URI scheme | Public BIP specification | Every payment slip is a BIP21 URI (`bitcoin:address?amount=…&label=…`): the QR, and the "Open in My Wallet" deep link that hands the payment to the member's own wallet to build and sign. |
| Esplora API standard (Blockstream Esplora) via the public endpoints mempool.space and blockstream.info | Esplora: MIT; endpoints are public open infrastructure | Real chain reads for payment detection — "Check Payment on the Chain" on every order and every checkout slip reads the actual Bitcoin blockchain for the order address and reports sats received / confirmed. Read-only; falls back from one endpoint to the other, and says so plainly when the connection can't reach either. |
| PWA shell — `manifest.webmanifest`, `sw.js`, `icons/` | Hand-written for the Mall (cache-first app-shell pattern) | Installable on phones and desktops; the shell opens fast and offline, session state is never cached. |
| Family patterns (from Omni-Present's own apps) | Our own code | Cross-app family sidebar (Excalibur Line pattern); Administrator + Members protocol and Back Office (PMI God's Eye / Dominion Network pattern); member-to-Administrator messaging (HIIYAH-style talk); adaptive quality scaling — particle counts and effects tuned by CPU/memory detection (pattern from the Excalibur Line game's adaptive layer). |

Implemented natively, no library — deliberately, because a small
hand-rolled piece beats a dependency here: cart and checkout flow,
ratings and member reviews, member↔Administrator chat, seller photo
handling (device photo → Canvas downscale → listing image), and the
gold-dust hero canvas (~2 KB, adaptive).

## The Concierge — open-source AI layer

- **Local Mall brain (wired, default):** a rule-and-catalog engine that
  runs entirely in-session — product/service/store search by
  conversation, price-cap picks, ratings, platform answers (share,
  shipping, payments), and guided seller help with one-press actions.
  Free, instant, works offline, knows the live catalog.
- **transformers.js (`@xenova/transformers`, Apache-2.0) + open-weight
  models (staged, opt-in):** the "Turn on the in-browser open model"
  switch lazy-loads the runtime from CDN and runs a small open-weight
  model (distilgpt2 wired as the loader target; Qwen/Llama-class
  models are the upgrade path) entirely on the member's device — no
  paid API, no Anthropic key, nothing sent to a server. If the model
  can't load or run on the device, the local brain keeps answering and
  the switch says exactly that. WebLLM (Apache-2.0) is the alternate
  runtime named for the packaged app builds.

## Staged — integration point built, production step named

| Piece | License | Status |
|---|---|---|
| bitcoinjs-lib | MIT | In-app unsigned-PSBT export. Today the hand-off is BIP21 → the member's wallet constructs and signs (modern wallets speak PSBT natively), via the `paymentRequest()` builder in the app. bitcoinjs-lib ships no official browser bundle on the public CDN (checked 2026-11-25 — the dist path 404s), so it enters at packaging time rather than as a hot-linked script. |
| BTCPay Server | MIT | Production payment processing/invoicing for the live Mall. It is a server — a static page cannot run it; the checkout's address/amount/Esplora-detection flow is shaped to slot straight into it. |
| Counterparty (counterparty-core and the Counterparty API) | Open source | The credits lane (PERFECTCERTS, WEALTHTICKET, gold-backed assets) is presented at checkout as what it is — assets that settle as Counterparty transactions on the Bitcoin blockchain. Live Counterparty balance/order reads run through a Counterparty node/API at production; the app does not fake them today. |
| Bitcoin Core | MIT | The reference full node behind the production stack (chain truth for Esplora/BTCPay). Named for completeness — it is server infrastructure, not app code. |

## Left out on purpose

- **Three.js** (MIT) — a full 3D engine earns its weight in the
  Excalibur Line game, not in a storefront. On a Galaxy S9 it would
  cost load time the Mall can't justify.
- **tsParticles bundle** (~208 KB minified) — replaced by the ~2 KB
  adaptive canvas above; same gold-dust job, 1% of the weight.
- **A JS framework (React/Vue/etc.)** — the Mall is one self-contained
  page with no build chain; nothing to break, nothing to ship twice.

## The model the code serves

The platform owns no products and no services. Member sellers bring
them, hold them, and ship them (DHL · FedEx · USPS, United States
delivery). Member buyers pay from their own wallets. The Mall's
platform share is 10% of every sale, printed on every order.
Administrator + Members — the family protocol, same as the other apps.
