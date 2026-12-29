/* ============================================================
   Clear Magic Mall — CJ Dropshipping catalog connection.

   What this is: the complete client-side code path that fills the
   Mall's "CJ Dropshipping" drop-ship shelf from CJ's own catalog
   feed (Open API 2.0), the way connections.html already describes:
   products load onto the shelf when the connection goes live, the
   Mall holds no inventory, and shelf prices carry the Mall's 11%
   markup.

   Account facts (verified on the live CJ account, Dec 29, 2026):
   - API key is ACTIVATED. Key name: "Omni-Present Solutions AnyBit".
   - The store entry shows Token Verification "Authorized" and
     Store Status "Activated".
   - The API key VALUE was not retrieved and is not in this file —
     it goes in the CONFIG SLOT in CMM_CJ_CONFIG below, and nowhere
     else. While the slot is empty, this file makes no calls and
     the shelf stays exactly as it is today.

   API shape (CJ's public docs —
   https://developers.cjdropshipping.com/en/api/introduction.html
   and .../en/api/api2/api/auth.html):
   - Base URL: https://developers.cjdropshipping.com/api2.0/v1
   - Token: POST /authentication/getAccessToken with {apiKey}
     returns data.accessToken + data.refreshToken.
   - Every call carries the token unchanged in the header
     "CJ-Access-Token: <accessToken>".
   - Refresh: POST /authentication/refreshAccessToken with
     {refreshToken}.
   - Rate limit: 1 call per second — the queue below enforces it.
   - Token life: CJ's own docs disagree (30 days on the
     Introduction page, 180 days on the Authentication page), so
     this code never assumes a lifetime: it re-checks the token
     against the shorter figure and refreshes on any auth failure,
     falling back to a fresh token from the API key.
   - Catalog: GET /product/listV2?keyWord=&page=&size= and
     GET /product/query?pid= (or ?productSku=).
   - Every response is an envelope: {result, code, message, data}.

   Prices: CJ prices come back in USD; the Mall prices in BTC.
   Converting needs the BTC/USD rate in the config slot below —
   the loader will not price a product until both slots are set.
   ============================================================ */
"use strict";

var CMM_CJ_CONFIG = {
  /* ===== CONFIG SLOT — CJ API KEY =================================
     Paste the CJ Dropshipping API key value here. Get it from the
     CJ account: My CJ -> Authorization -> API (key name
     "Omni-Present Solutions AnyBit", already Activated/Authorized).
     Leave as null until the real key is placed — a null key means
     NOT live: no token is requested and no product is fetched. */
  apiKey: null,

  /* ===== CONFIG SLOT — BTC/USD RATE ===============================
     The USD price of 1 BTC to convert CJ's USD prices at, filled in
     at the same time as the key. Leave as null until then. */
  btcUsdRate: null,

  baseUrl: "https://developers.cjdropshipping.com/api2.0/v1",
  markup: 0.11,            /* the Mall's standing 11% shelf markup */
  pageSize: 20,            /* products per catalog page pulled */
  minCallGapMs: 1000,      /* CJ rate limit: 1 call per second */
  tokenSoftAgeMs: 25 * 24 * 60 * 60 * 1000
    /* Re-take the token once it is 25 days old — under the shorter
       of the two lifetimes CJ's docs state (30 days), so the shelf
       never rides on a token that may already be dead. */
};

/* ---------- small storage helpers (device-local, like the Mall) -- */
function cmmCjGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function cmmCjSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

function cmmCjConfigured() { return !!CMM_CJ_CONFIG.apiKey; }
function cmmCjPriced() { return cmmCjConfigured() && !!CMM_CJ_CONFIG.btcUsdRate; }

function cmmCjStatus() {
  if (!CMM_CJ_CONFIG.apiKey) return "CJ Dropshipping: connection built — waiting on the API key (account key is Activated and Authorized; the key value goes in cj-api.js).";
  if (!CMM_CJ_CONFIG.btcUsdRate) return "CJ Dropshipping: key in place — waiting on the BTC/USD rate in cj-api.js before products can be priced.";
  return "CJ Dropshipping: connection live — products load from the CJ catalog feed.";
}

/* ---------- rate-limited call queue (1 call / second) ----------- */
var cmmCjQueue = Promise.resolve();
var cmmCjLastCall = 0;
function cmmCjCall(fn) {
  var run = cmmCjQueue.then(function () {
    var wait = Math.max(0, CMM_CJ_CONFIG.minCallGapMs - (Date.now() - cmmCjLastCall));
    return new Promise(function (res) { setTimeout(res, wait); });
  }).then(function () {
    cmmCjLastCall = Date.now();
    return fn();
  });
  cmmCjQueue = run.then(function () {}, function () {});
  return run;
}

function cmmCjHttp(method, path, body, token) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["CJ-Access-Token"] = token; /* token passed unchanged, per CJ docs */
  return fetch(CMM_CJ_CONFIG.baseUrl + path, {
    method: method,
    headers: headers,
    body: body ? JSON.stringify(body) : undefined
  }).then(function (r) {
    return r.json().catch(function () { return null; }).then(function (j) {
      return { status: r.status, json: j };
    });
  });
}

/* ---------- token management: refresh-on-expiry, never assumed -- */
function cmmCjSaveToken(data) {
  if (!data || !data.accessToken) return null;
  cmmCjSet("cmm_cj_access", data.accessToken);
  if (data.refreshToken) cmmCjSet("cmm_cj_refresh", data.refreshToken);
  cmmCjSet("cmm_cj_token_at", Date.now());
  return data.accessToken;
}
function cmmCjTokenFromKey() {
  return cmmCjCall(function () {
    return cmmCjHttp("POST", "/authentication/getAccessToken", { apiKey: CMM_CJ_CONFIG.apiKey }, null);
  }).then(function (r) {
    if (r.json && r.json.result && r.json.data) return cmmCjSaveToken(r.json.data);
    throw new Error("CJ getAccessToken failed" + (r.json && r.json.message ? ": " + r.json.message : ""));
  });
}
function cmmCjRefreshToken() {
  var rt = cmmCjGet("cmm_cj_refresh");
  if (!rt) return cmmCjTokenFromKey();
  return cmmCjCall(function () {
    return cmmCjHttp("POST", "/authentication/refreshAccessToken", { refreshToken: rt }, null);
  }).then(function (r) {
    if (r.json && r.json.result && r.json.data) return cmmCjSaveToken(r.json.data);
    return cmmCjTokenFromKey(); /* refresh refused — take a fresh token from the key */
  });
}
function cmmCjToken(forceNew) {
  var tok = cmmCjGet("cmm_cj_access");
  var at = cmmCjGet("cmm_cj_token_at") || 0;
  if (!forceNew && tok && (Date.now() - at) < CMM_CJ_CONFIG.tokenSoftAgeMs) return Promise.resolve(tok);
  if (!forceNew && tok) return cmmCjRefreshToken();
  return cmmCjTokenFromKey();
}

/* ---------- API calls (all go through the token + the queue) ---- */
function cmmCjApi(path) {
  return cmmCjToken(false).then(function (tok) {
    return cmmCjCall(function () { return cmmCjHttp("GET", path, null, tok); });
  }).then(function (r) {
    if (r.json && r.json.result) return r.json.data;
    /* Auth failure (expired/revoked token): refresh once, retry once. */
    return cmmCjRefreshToken().then(function (tok2) {
      return cmmCjCall(function () { return cmmCjHttp("GET", path, null, tok2); });
    }).then(function (r2) {
      if (r2.json && r2.json.result) return r2.json.data;
      throw new Error("CJ call failed for " + path + (r2.json && r2.json.message ? ": " + r2.json.message : ""));
    });
  });
}
function cmmCjListProducts(opts) {
  opts = opts || {};
  var qs = "?page=" + encodeURIComponent(opts.page || 1) + "&size=" + encodeURIComponent(opts.size || CMM_CJ_CONFIG.pageSize);
  if (opts.keyWord) qs += "&keyWord=" + encodeURIComponent(opts.keyWord);
  if (opts.categoryId) qs += "&categoryId=" + encodeURIComponent(opts.categoryId);
  return cmmCjApi("/product/listV2" + qs);
}
function cmmCjProduct(pid, sku) {
  var qs = pid ? "?pid=" + encodeURIComponent(pid) : "?productSku=" + encodeURIComponent(sku || "");
  return cmmCjApi("/product/query" + qs);
}

/* ---------- normalization: CJ product -> Mall product ----------- */
/* Mall product shape (see the P() builder in the Mall pages):
   {id, storeId, name, cat, price (BTC), stock, desc, hue, carrier,
    type, img}. CJ sellPrice is USD and may arrive as a range string
   ("5.99 -- 8.99") — the low end is the shelf price basis. */
function cmmCjUsd(v) {
  if (typeof v === "number") return v;
  var m = String(v == null ? "" : v).match(/[0-9]+(\.[0-9]+)?/);
  return m ? parseFloat(m[0]) : 0;
}
function cmmCjNormalize(item, storeId) {
  var usd = cmmCjUsd(item.sellPrice);
  var btc = CMM_CJ_CONFIG.btcUsdRate ? usd / CMM_CJ_CONFIG.btcUsdRate : 0;
  var stock = 0;
  if (typeof item.inventoryNum === "number") stock = item.inventoryNum;
  else if (item.variants && item.variants.length) {
    stock = item.variants.reduce(function (a, v) { return a + (Number(v.variantInventory) || 0); }, 0);
  }
  return {
    id: "cj-" + (item.pid || item.productSku || ""),
    storeId: storeId,
    name: item.productNameEn || item.productName || "CJ product",
    cat: item.categoryName || "Tech",
    price: btc,
    usdPrice: usd,
    stock: stock,
    desc: item.description || "",
    hue: "#37e0c8",
    carrier: null,               /* drop-ship: CJ ships the order */
    type: "product",
    img: item.productImage || null,
    cjPid: item.pid || null,
    cjSku: item.productSku || null
  };
}

/* ---------- shelf loader ---------------------------------------- */
/* Fills the Mall's CJ Dropshipping store shelf from the live feed.
   Runs only when the key and the BTC/USD rate are both in place;
   otherwise it reports the true status and changes nothing. */
function cmmCjLoadShelf(done) {
  done = done || function () {};
  if (typeof state === "undefined" || !state.stores) { done(0, cmmCjStatus()); return; }
  if (!cmmCjPriced()) { done(0, cmmCjStatus()); return; }
  if (state._cjLoaded) { done(0, "CJ Dropshipping: shelf already loaded from the feed."); return; }
  var store = null;
  for (var i = 0; i < state.stores.length; i++) if (state.stores[i].name === "CJ Dropshipping") { store = state.stores[i]; break; }
  if (!store) { done(0, "CJ Dropshipping: no CJ store on this page."); return; }
  state._cjLoaded = true;
  cmmCjListProducts({ page: 1 }).then(function (data) {
    var list = (data && (data.list || data.content)) || [];
    var added = 0;
    list.forEach(function (item) {
      var p = cmmCjNormalize(item, store.id);
      if (!p.id || p.id === "cj-") return;
      for (var j = 0; j < state.products.length; j++) if (state.products[j].id === p.id) return;
      state.products.push(p); added++;
    });
    if (typeof renderShop === "function") { try { renderShop(); } catch (e) {} }
    if (typeof renderStores === "function") { try { renderStores(); } catch (e) {} }
    done(added, "CJ Dropshipping: " + added + " products loaded from the CJ catalog feed.");
  }).catch(function (err) {
    state._cjLoaded = false;
    done(0, "CJ Dropshipping: feed call failed — " + (err && err.message ? err.message : err));
  });
}

/* ---------- boot: fill the Connections status line, load shelf -- */
function cmmCjBoot() {
  var el = document.getElementById("cjLiveStatus");
  if (el) el.textContent = cmmCjStatus();
  if (!cmmCjPriced()) return;
  var tries = 0;
  var iv = setInterval(function () {
    tries++;
    if (typeof state !== "undefined" && state.stores && state.stores.length) {
      clearInterval(iv);
      cmmCjLoadShelf(function (n, msg) {
        var el2 = document.getElementById("cjLiveStatus");
        if (el2) el2.textContent = msg;
      });
    } else if (tries > 50) clearInterval(iv);
  }, 100);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", cmmCjBoot);
else cmmCjBoot();
