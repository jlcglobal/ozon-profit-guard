import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SAMPLE_SKUS,
  STORE_12_SKUS,
  auditSkuBatch,
  calculateHikePlan,
  calculateProfit,
  computeOgl,
  escapeHtml,
  getPeerOriginFromManifestUrl,
  optimizeSkuStrategy,
} from "../script.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("TC-01 low-ticket SKU flips negative under 22% VAT and ramps in 3 safe rounds", () => {
  const res = calculateProfit(SAMPLE_SKUS[0]);
  assert.ok(res.profit_2026_cny > 0);
  assert.ok(res.vat_2027.profit_if_no_hike_cny < 0);
  const hike = calculateHikePlan(res.sale_price_cny, res.vat_2027.suggest_price_keep_profit_cny, 9.5);
  assert.equal(hike.rounds_needed, 3);
  for (const s of hike.steps) assert.ok(s.step_pct <= 9.5);
});

test("TC-02 volumetric trap turns profitable after trimming height to 16.7 cm", () => {
  const base = calculateProfit(SAMPLE_SKUS[1]);
  assert.equal(base.ogl.volumetric_triggered, true);
  assert.equal(base.ogl.charge_g, 3281.3); // JS round1(3281.25)
  const opt = optimizeSkuStrategy(SAMPLE_SKUS[1]);
  assert.equal(opt.optimal_height_cm, 16.7);
  assert.equal(opt.box_micro_trim.turns_profitable_without_hike, true);
  assert.equal(opt.box_micro_trim.new_profit_2027_cny, 7.63);
});

test("oversized parcel >200 cm is flagged CRITICAL with null tier", () => {
  const ogl = computeOgl(240, 2000, 90, 70, 50);
  assert.equal(ogl.size_over, true);
  assert.equal(ogl.tier, null);
  const audit = auditSkuBatch([{ sku_id: "BIG", purchase_cny: 30, sale_price_cny: 240, weight_g: 2000, length_cm: 90, width_cm: 70, height_cm: 50 }]);
  assert.equal(audit.items[0].risk_level, "CRITICAL");
});

test("negative, NaN, and Infinity inputs clamp safely without NaN output", () => {
  const res = calculateProfit({ purchase_cny: -99, sale_price_cny: NaN, weight_g: Infinity, fx_rub_per_cny: 0, eur_to_cny: -5 });
  assert.ok(Number.isFinite(res.profit_2026_cny));
  assert.ok(Number.isFinite(res.vat_2027.profit_if_no_hike_cny));
  assert.ok(Number.isFinite(res.eur_value));
});

test("box_micro_trim compares OGL formula before vs after even when manual_freight_cny is set", () => {
  const skuWithLedger = { sku_id: "R01", purchase_cny: 72, domestic_cny: 0, sale_price_cny: 300, weight_g: 2550, length_cm: 72, width_cm: 30, height_cm: 20, commission_pct: 12, manual_freight_cny: 80.95 };
  const opt = optimizeSkuStrategy(skuWithLedger);
  assert.ok(opt.box_micro_trim);
  const cleanBefore = calculateProfit({ ...skuWithLedger, manual_freight_cny: undefined });
  const cleanAfter = calculateProfit({ ...skuWithLedger, manual_freight_cny: undefined, height_cm: opt.optimal_height_cm });
  assert.equal(opt.box_micro_trim.freight_saved_cny, Math.round((cleanBefore.costs_2026_cny.freight - cleanAfter.costs_2026_cny.freight) * 100) / 100);
});

test("12-SKU store matches expected risk counts", () => {
  const audit = auditSkuBatch(STORE_12_SKUS);
  assert.equal(audit.summary.total, 12);
  assert.ok(audit.summary.volumetric_alerts >= 3);
  assert.equal(audit.summary.over_200_eur, 2);
});

test("cleaned 25-SKU real store case matches Python figures and has no leaks or placeholders", () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data/real_store_case.json"), "utf8"));
  assert.equal(data.summary.skus, 25);
  assert.equal(data.summary.dropped_placeholder_dims, 5);
  assert.equal(data.summary.dropped_exact_duplicates, 1);
  const raw = JSON.stringify(data);
  for (const banned of ["JLC GLOBAL 1", "NOIR DISTRICT", "offer_id", "product_id", "client_id", "mz-"]) {
    assert.ok(!raw.includes(banned), `leaked ${banned}`);
  }
  let maxDiff = 0;
  for (const x of data.items) {
    assert.equal(x.dims_verified, true);
    assert.ok(!(x.length_cm === 10 && x.width_cm === 10 && x.height_cm === 10));
    const r = calculateProfit({
      purchase_cny: x.purchase_cny, domestic_cny: 0, sale_price_cny: x.sale_price_cny,
      weight_g: x.weight_g, length_cm: x.length_cm, width_cm: x.width_cm, height_cm: x.height_cm,
      commission_pct: x.commission_pct, manual_freight_cny: x.ledger_freight_cny,
    });
    maxDiff = Math.max(maxDiff, Math.abs(r.profit_2026_cny - x.profit_2026_cny), Math.abs(r.vat_2027.profit_if_no_hike_cny - x.profit_2027_no_hike_cny));
  }
  assert.ok(maxDiff <= 0.01, `JS/Python diff ${maxDiff}`);
});

test("escapeHtml neutralizes XSS payloads and getPeerOrigin rejects non-http schemes", () => {
  const esc = escapeHtml('<img src=x onerror="alert(1)">\'');
  assert.ok(!esc.includes("<") && !esc.includes(">") && !esc.includes('"'));
  assert.throws(() => getPeerOriginFromManifestUrl({ allowed_peers: ["javascript:alert(1)"] }));
  assert.throws(() => getPeerOriginFromManifestUrl({ allowed_peers: [] }));
  assert.equal(getPeerOriginFromManifestUrl({ allowed_peers: ["http://localhost:8790/extra"] }), "http://localhost:8790");
});
