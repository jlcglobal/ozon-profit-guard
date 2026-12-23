// Ozon Profit Guard v2.1 — Neuro-Symbolic Cross-Border 2027 VAT & Agentic Commerce Engine.
// 100% parity with qwenpaw-ozon-profit-guard/jlc_calc.py.
// The carton supplier is a separate site. Its origin comes from allowed_peers in our
// manifest, and its public rate-card module is loaded ONLY after visitor consent (or for
// the recorded Replay snapshot, which never contacts the peer).
let peerModulePromise = null;
let loadedPeerOrigin = null;

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
  ));
}

function safeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || ""));
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}

function safeNum(v, fallback = 0, min = -Infinity, max = Infinity) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function getPeerOriginFromManifestUrl(manifest) {
  const origin = (manifest?.allowed_peers || [])[0];
  if (!origin) throw new Error("No supplier peer in allowed_peers");
  const safe = safeHttpUrl(origin);
  if (!safe) throw new Error("Invalid supplier peer origin");
  return new URL(safe).origin;
}

export function loadPeerQuoteModule(originOverride = null) {
  if (!peerModulePromise || (originOverride && loadedPeerOrigin !== originOverride)) {
    peerModulePromise = (async () => {
      let origin = originOverride;
      if (!origin) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        try {
          const manifestUrl = new URL("./agent-manifest.json", import.meta.url);
          const resp = await fetch(manifestUrl, { signal: ctrl.signal });
          if (!resp.ok) throw new Error(`Manifest HTTP ${resp.status}`);
          origin = getPeerOriginFromManifestUrl(await resp.json());
        } finally {
          clearTimeout(timer);
        }
      }
      const modUrl = new URL("/quote.js", origin).href;
      const mod = await Promise.race([
        import(/* @vite-ignore */ modUrl),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Supplier peer timed out")), 8000)),
      ]);
      if (typeof mod?.quoteFlatpackRepack !== "function") {
        throw new Error("Supplier quote module missing quoteFlatpackRepack");
      }
      loadedPeerOrigin = origin;
      return { origin, quoteFlatpackRepack: mod.quoteFlatpackRepack };
    })().catch((e) => { peerModulePromise = null; loadedPeerOrigin = null; throw e; });
  }
  return peerModulePromise;
}

export const OGL_TIERS = [
  { label: "OGL Extra Small", valueMin: 0.01, valueMax: 135.0, wMin: 1, wMax: 500, base: 2.9, perG: 0.0247, volumetric: false },
  { label: "OGL Budget", valueMin: 0.01, valueMax: 135.0, wMin: 501, wMax: 35000, base: 22.25, perG: 0.0164, volumetric: false },
  { label: "OGL Small", valueMin: 135.01, valueMax: 635.0, wMin: 1, wMax: 2000, base: 15.48, perG: 0.0242, volumetric: false },
  { label: "OGL Big (Volumetric)", valueMin: 135.01, valueMax: 635.0, wMin: 2001, wMax: 35000, base: 34.82, perG: 0.0164, volumetric: true },
  { label: "OGL Premium Small", valueMin: 635.01, valueMax: 22525.0, wMin: 1, wMax: 5000, base: 21.28, perG: 0.0242, volumetric: false },
  { label: "OGL Premium Big (Volumetric)", valueMin: 635.01, valueMax: 22525.0, wMin: 5001, wMax: 35000, base: 59.97, perG: 0.0222, volumetric: true },
];

export const CROSSBORDER_RULES = {
  vat_2027: {
    title: "2027 Russia 22% VAT & EUR 200 Threshold",
    rules: [
      "Starting Jan 1, 2027, cross-border orders into Russia face 22% VAT; orders under EUR 200 are evaluated at payment-date FX.",
      "22% VAT equals 18.03% of tax-inclusive retail price (22 / 122), NOT 22% on top of cost.",
      "Full-shop multi-SKU audit available at https://jlcpro.cn/#/tax-radar.",
    ],
  },
  green_badge: {
    title: "OZON Green-Badge Safe Price-Hike Guardrails",
    rules: [
      "Never apply a single large price jump, which strips the green price index badge and collapses organic traffic.",
      "Cap each hike round at <= 9.5% (strictly under 10%), spacing rounds 2-3 days apart while locking promo floors.",
    ],
  },
  ads_sop: {
    title: "OZON Ad Testing & Stop-Loss SOP",
    rules: [
      "Give auto-ad product tests at least 2,000 RUB budget across 2-3 full days before judging.",
      "After 3 full days, if DRR > 20% or CTR < 5%, kill the campaign and relaunch cleanly.",
      "If DRR < 10% with steady orders, scale budget by no more than +10% per step.",
    ],
  },
  ogl_volumetric: {
    title: "OGL Volumetric Weight & Dimension Limits",
    rules: [
      "OGL volumetric weight formula: L(cm) x W(cm) x H(cm) / 12 (grams).",
      "OGL Big and Premium Big bill max(actual weight, volumetric weight); sum of sides > 200 cm is oversized.",
    ],
  },
};

export const SAMPLE_SKUS = [
  { sku_id: "TC-01", name: "Car Organizer Box (Low-Ticket VAT Loss)", purchase_cny: 58, domestic_cny: 3, sale_price_cny: 100, weight_g: 300, length_cm: 20, width_cm: 20, height_cm: 10, commission_pct: 15 },
  { sku_id: "TC-02", name: "Portable Camping Lantern (Volumetric Trap)", purchase_cny: 65, domestic_cny: 5, sale_price_cny: 240, weight_g: 2200, length_cm: 45, width_cm: 35, height_cm: 25, commission_pct: 14 },
  { sku_id: "TC-03", name: "Compact Projector (Over EUR 200 Duty)", purchase_cny: 780, domestic_cny: 10, sale_price_cny: 1800, weight_g: 1800, length_cm: 30, width_cm: 25, height_cm: 15, commission_pct: 12 },
];

export const STORE_12_SKUS = [
  ...SAMPLE_SKUS,
  { sku_id: "SKU-04", name: "Silicone Kitchen Mat (Healthy Small)", purchase_cny: 18, domestic_cny: 3, sale_price_cny: 89, weight_g: 220, length_cm: 22, width_cm: 15, height_cm: 3, commission_pct: 13 },
  { sku_id: "SKU-05", name: "Memory Foam Neck Pillow (Volumetric!)", purchase_cny: 42, domestic_cny: 4, sale_price_cny: 189, weight_g: 2100, length_cm: 40, width_cm: 34, height_cm: 28, commission_pct: 14 },
  { sku_id: "SKU-06", name: "USB Heated Gloves (Borderline Cliff)", purchase_cny: 48, domestic_cny: 3, sale_price_cny: 129, weight_g: 380, length_cm: 24, width_cm: 14, height_cm: 6, commission_pct: 15 },
  { sku_id: "SKU-07", name: "Stainless Pet Bowl Set", purchase_cny: 36, domestic_cny: 4, sale_price_cny: 118, weight_g: 460, length_cm: 21, width_cm: 21, height_cm: 8, commission_pct: 12 },
  { sku_id: "SKU-08", name: "Foldable Laundry Basket (Volumetric!)", purchase_cny: 54, domestic_cny: 5, sale_price_cny: 215, weight_g: 2050, length_cm: 48, width_cm: 36, height_cm: 26, commission_pct: 14 },
  { sku_id: "SKU-09", name: "Car Trunk LED Strip", purchase_cny: 22, domestic_cny: 3, sale_price_cny: 79, weight_g: 180, length_cm: 18, width_cm: 12, height_cm: 4, commission_pct: 15 },
  { sku_id: "SKU-10", name: "Cordless Pressure Washer (Premium)", purchase_cny: 195, domestic_cny: 8, sale_price_cny: 590, weight_g: 1950, length_cm: 36, width_cm: 28, height_cm: 16, commission_pct: 13 },
  { sku_id: "SKU-11", name: "Robot Vacuum Dock (Over €200 Duty)", purchase_cny: 860, domestic_cny: 12, sale_price_cny: 2190, weight_g: 3900, length_cm: 38, width_cm: 34, height_cm: 22, commission_pct: 12 },
  { sku_id: "SKU-12", name: "Thermal Flask 1.2L (Winner)", purchase_cny: 32, domestic_cny: 3, sale_price_cny: 165, weight_g: 620, length_cm: 30, width_cm: 10, height_cm: 10, commission_pct: 12 },
];

const I18N = {
  en: {
    peer_link: "Supplier Peer ↗",
    source_link: "122★ Source ↗",
    topo_01: "01 Arbiter",
    topo_02: "02 VAT & Cliff",
    topo_03: "03 Ramp",
    topo_04: "04 Supplier Peer",
    guide_1: "① Replay right",
    guide_2: "② Drag box height slider",
    guide_3: "③ Supplier quote asks consent first",
    sec_unit: "UNIT ECONOMICS",
    tab_tc01: "TC-01 · Low Ticket",
    tab_tc02: "TC-02 · Volumetric",
    tab_tc03: "TC-03 · Over €200",
    lbl_purchase: "PURCHASE (¥)",
    lbl_domestic: "DOMESTIC (¥)",
    lbl_retail: "RETAIL (¥)",
    lbl_comm: "COMMISSION (%)",
    lbl_weight: "WEIGHT (G)",
    lbl_l: "LENGTH (CM)",
    lbl_w: "WIDTH (CM)",
    lbl_h: "HEIGHT (CM)",
    lbl_fx: "RUB / CNY",
    lbl_eur: "CNY / EUR",
    lbl_vat: "VAT (%)",
    slider_lbl: "BOX HEIGHT",
    btn_quote_peer: "⇄ Supplier Quote",
    btn_add_sku: "+ Add SKU",
    sec_batch: "BATCH AUDIT",
    btn_load_12: "12-SKU Store",
    btn_load_real: "Real Store · 25",
    footer_note: "Sources (as of 2026-12-23): OZON Seller OGL 6-tier tariff (L×W×H/12 volumetric on Big tiers); 22% Russia VAT from Jan 1, 2027 (22/122 of retail price); FX 12.32 RUB/CNY & 7.85 CNY/EUR editable above. Carton rates are a demo price list.",
    btn_rerun: "3 Presets",
    btn_csv: "CSV",
    btn_tpl: "Template",
    btn_export: "Export .md",
    th_status: "STATUS",
    th_tier: "TIER / FREIGHT",
    th_2026: "2026",
    th_2027: "2027",
    th_target: "TARGET",
    agent_heading: "AGENTIC RUNTIME",
    qp_1: "↗ Catalog + Repack",
    qp_2: "↗ TC-02 vs Peer",
    qp_3: "↗ Rules",
    btn_replay: "▶ Replay 3-Agent Trace (No Key)",
  },
  zh: {
    peer_link: "纸箱厂报价 ↗",
    source_link: "122★ 开源仓库 ↗",
    topo_01: "01 汇总",
    topo_02: "02 算税与运费",
    topo_03: "03 分轮调价",
    topo_04: "04 纸箱厂报价",
    guide_1: "① 点右侧看回放",
    guide_2: "② 拖动滑块调低箱高",
    guide_3: "③ 询价前会先弹窗确认",
    sec_unit: "单品核算",
    tab_tc01: "小件 · 车载收纳盒",
    tab_tc02: "抛重 · 露营灯",
    tab_tc03: "高价 · 投影仪",
    lbl_purchase: "进价 (¥)",
    lbl_domestic: "国内段 (¥)",
    lbl_retail: "售价 (¥)",
    lbl_comm: "佣金 (%)",
    lbl_weight: "实重 (g)",
    lbl_l: "长 (cm)",
    lbl_w: "宽 (cm)",
    lbl_h: "高 (cm)",
    lbl_fx: "卢布/元",
    lbl_eur: "元/欧元",
    lbl_vat: "税率 (%)",
    slider_lbl: "箱高",
    btn_quote_peer: "⇄ 获取纸箱报价",
    btn_add_sku: "+ 加入清单",
    sec_batch: "批量测算",
    btn_load_12: "12 款示例",
    btn_load_real: "25 款在售实测",
    footer_note: "数据口径（截至 2026-12-23）：OGL 6 档运费表（大件按 长×宽×高÷12 计算体积重）；2027 年 1 月 1 日起按含税售价 22/122 扣 22% 增值税；汇率 12.32 / 7.85 可在上方修改。纸箱报价为演示数据。",
    btn_rerun: "3 款示例",
    btn_csv: "导入 CSV",
    btn_tpl: "模板",
    btn_export: "导出 .md",
    th_status: "状态",
    th_tier: "档位 / 运费",
    th_2026: "2026",
    th_2027: "2027",
    th_target: "目标价",
    agent_heading: "智能助手",
    qp_1: "↗ 测算与报价",
    qp_2: "↗ 露营灯对比",
    qp_3: "↗ 调价与广告规则",
    btn_replay: "▶ 回放演示流程（免密钥）",
  },
};

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const round1 = (n) => Math.round((Number(n) + Number.EPSILON) * 10) / 10;

export function computeOgl(salePrice, weightG, lCm, wCm, hCm) {
  const volG = lCm > 0 && wCm > 0 && hCm > 0 ? (lCm * wCm * hCm) / 12.0 : 0.0;
  const maxSide = Math.max(lCm, wCm, hCm);
  const sumSides = lCm + wCm + hCm;
  const sizeOver = maxSide > 200.0 || sumSides > 200.0;
  if (sizeOver || salePrice <= 0 || weightG <= 0) {
    return { tier: null, freight_cny: null, charge_g: weightG, vol_g: round1(volG), volumetric_triggered: false, size_over: sizeOver, sum_sides_cm: round1(sumSides) };
  }
  const tier = OGL_TIERS.find(
    (t) => t.valueMin <= salePrice && salePrice <= t.valueMax && t.wMin <= weightG && weightG <= t.wMax
  );
  if (!tier) {
    return { tier: null, freight_cny: null, charge_g: weightG, vol_g: round1(volG), volumetric_triggered: false, size_over: false, sum_sides_cm: round1(sumSides) };
  }
  const chargeG = tier.volumetric ? Math.max(weightG, volG) : weightG;
  const freight = round2(tier.base + tier.perG * chargeG);
  return {
    tier: tier.label,
    freight_cny: freight,
    charge_g: round1(chargeG),
    vol_g: round1(volG),
    volumetric_triggered: chargeG > weightG,
    size_over: false,
    sum_sides_cm: round1(sumSides),
  };
}

export function computeElecFeeCny(salePrice, fx) {
  if (salePrice <= 0 || fx <= 0) return 0.0;
  const feeRub = Math.min(200.0, Math.max(15.0, salePrice * fx * 0.02));
  return round2(feeRub / fx);
}

export function calculateProfit(input = {}) {
  const purchase = safeNum(input.purchase_cny, 0, 0, 1e6);
  const domestic = safeNum(input.domestic_cny, 3.0, 0, 1e5);
  let salePrice = safeNum(input.sale_price_cny, 100.0, 0, 1e7);
  const targetMargin = input.target_cost_margin_pct != null ? safeNum(input.target_cost_margin_pct, 0, 0, 1000) : null;
  const weightG = safeNum(input.weight_g, 300.0, 0, 1e6);
  const lCm = safeNum(input.length_cm, 20.0, 0, 1000);
  const wCm = safeNum(input.width_cm, 20.0, 0, 1000);
  const hCm = safeNum(input.height_cm, 10.0, 0, 1000);
  const commissionPct = safeNum(input.commission_pct, 12.0, 0, 80);
  const acquiringPct = safeNum(input.acquiring_pct, 1.75, 0, 30);
  const contractPct = safeNum(input.contract_pct, 0.33, 0, 20);
  const extraPct = safeNum(input.extra_pct, 2.0, 0, 50);
  const fx = safeNum(input.fx_rub_per_cny, 12.32, 0.01, 1000);
  const vatPct = safeNum(input.vat_2027_pct, 22.0, 0, 100);
  const eurCny = safeNum(input.eur_to_cny, 7.85, 0.01, 1000);

  const pctNoElec = (commissionPct + acquiringPct + contractPct + extraPct) / 100.0;
  if (targetMargin !== null && pctNoElec < 0.95) {
    let est = Math.max(10.0, ((purchase + domestic + 15.0) * (1.0 + targetMargin / 100.0)) / Math.max(0.1, 1.0 - pctNoElec - 0.02));
    for (let i = 0; i < 8; i++) {
      const oglTmp = computeOgl(est, weightG, lCm, wCm, hCm);
      const fr = oglTmp.freight_cny ?? 15.0;
      const elec = computeElecFeeCny(est, fx);
      const fixed = purchase + domestic + fr;
      const nxt = (fixed * (1.0 + targetMargin / 100.0) + elec) / Math.max(0.05, 1.0 - pctNoElec);
      if (Math.abs(nxt - est) < 0.02) { est = nxt; break; }
      est = nxt;
    }
    salePrice = round2(est);
  }

  const ogl = computeOgl(salePrice, weightG, lCm, wCm, hCm);
  // Real ledger freight, when provided and finite >= 0, wins over the tariff estimate.
  const hasManualFreight = input.manual_freight_cny != null && Number.isFinite(Number(input.manual_freight_cny)) && Number(input.manual_freight_cny) >= 0;
  const freight = hasManualFreight ? Number(input.manual_freight_cny) : (ogl.freight_cny ?? 0.0);
  const fixedCost = purchase + domestic + freight;
  const elecFee = computeElecFeeCny(salePrice, fx);
  const commFee = salePrice * (commissionPct / 100.0);
  const acqContractFee = salePrice * ((acquiringPct + contractPct) / 100.0);
  const extraFee = salePrice * (extraPct / 100.0);
  const totalCost2026 = fixedCost + elecFee + commFee + acqContractFee + extraFee;
  const profit2026 = salePrice - totalCost2026;
  const breakeven2026 = pctNoElec < 0.98 ? (fixedCost + elecFee) / (1.0 - pctNoElec) : 0.0;

  const vatRate = vatPct / 100.0;
  const vatShare = vatRate / (1.0 + vatRate);
  const pctWithVat = pctNoElec + vatShare;
  const vatCost = salePrice * vatShare;
  const profit2027NoHike = profit2026 - vatCost;
  const breakeven2027 = pctWithVat < 0.98 ? (fixedCost + elecFee) / (1.0 - pctWithVat) : 0.0;
  const suggestPrice2027 = pctWithVat < 0.98 ? (fixedCost + elecFee + Math.max(0.0, profit2026)) / (1.0 - pctWithVat) : 0.0;
  const hikePct = salePrice > 0 && suggestPrice2027 > salePrice ? ((suggestPrice2027 - salePrice) / salePrice) * 100.0 : 0.0;
  const eurValue = salePrice / eurCny;

  return {
    sale_price_cny: round2(salePrice),
    sale_price_rub: Math.round(salePrice * fx),
    eur_value: round2(eurValue),
    eur_200_threshold_status: eurValue <= 200.0 ? "under_or_equal_200_eur" : "over_200_eur_duty_applies",
    ogl,
    costs_2026_cny: {
      purchase: round2(purchase),
      domestic: round2(domestic),
      freight: round2(freight),
      elec_service_fee: round2(elecFee),
      commission: round2(commFee),
      acquiring_and_contract: round2(acqContractFee),
      extra: round2(extraFee),
      total: round2(totalCost2026),
    },
    profit_2026_cny: round2(profit2026),
    breakeven_2026_cny: round2(breakeven2026),
    vat_2027: {
      vat_rate_pct: round2(vatPct),
      effective_price_share_pct: round2(vatShare * 100.0),
      vat_cost_at_current_price_cny: round2(vatCost),
      profit_if_no_hike_cny: round2(profit2027NoHike),
      breakeven_2027_cny: round2(breakeven2027),
      breakeven_2027_rub: Math.round(breakeven2027 * fx),
      suggest_price_keep_profit_cny: round2(suggestPrice2027),
      suggest_price_keep_profit_rub: Math.round(suggestPrice2027 * fx),
      required_hike_pct: round2(hikePct),
      green_badge_safe_steps: hikePct > 0 ? Math.max(1, Math.ceil(hikePct / 9.5)) : 0,
    },
  };
}

export function calculateHikePlan(currentPrice, targetPrice, maxStepPct = 9.5) {
  const cur = Number(currentPrice);
  const tgt = Number(targetPrice);
  const limit = Math.min(9.9, Math.max(1.0, Number(maxStepPct)));
  if (cur <= 0 || tgt <= cur) {
    return { current_price: cur, target_price: tgt, total_hike_pct: 0, max_step_pct: limit, rounds_needed: 0, steps: [], note: "Target price is not above current price." };
  }
  const steps = [];
  let price = cur;
  let roundNo = 1;
  while (price < tgt - 0.01 && roundNo <= 20) {
    const nxt = Math.min(tgt, round2(price * (1.0 + limit / 100.0)));
    const pct = round2(((nxt - price) / price) * 100.0);
    steps.push({ round: roundNo, from_price: round2(price), to_price: nxt, step_pct: pct });
    price = nxt;
    roundNo += 1;
  }
  return {
    current_price: round2(cur),
    target_price: round2(tgt),
    total_hike_pct: round2(((tgt - cur) / cur) * 100.0),
    max_step_pct: limit,
    rounds_needed: steps.length,
    steps,
    note: "Space each round 2-3 days apart to protect the OZON green badge and lock promo floor prices.",
  };
}

export function optimizeSkuStrategy(input) {
  const base = calculateProfit(input);
  const hike = calculateHikePlan(base.sale_price_cny, base.vat_2027.suggest_price_keep_profit_cny, 9.5);
  const l = Number(input.length_cm ?? 20);
  const w = Number(input.width_cm ?? 20);
  const h = Number(input.height_cm ?? 10);
  const weightG = Number(input.weight_g ?? 300);

  const optimalHeightCm = l > 0 && w > 0 ? Math.max(1, Math.floor(((weightG * 12.0) / (l * w)) * 10) / 10) : h;
  let boxTrim = null;
  if (base.ogl.volumetric_triggered && l > 0 && w > 0 && optimalHeightCm < h) {
    // Always compare OGL formula freight before vs after (never historical ledger vs formula).
    const cleanInput = { ...input };
    delete cleanInput.manual_freight_cny;
    const beforeFormula = calculateProfit(cleanInput);
    const trimmed = calculateProfit({ ...cleanInput, height_cm: optimalHeightCm });
    const saved = round2(Math.max(0, beforeFormula.costs_2026_cny.freight - trimmed.costs_2026_cny.freight));
    boxTrim = {
      current_height_cm: h,
      target_height_cm: optimalHeightCm,
      freight_saved_cny: saved,
      new_profit_2027_cny: trimmed.vat_2027.profit_if_no_hike_cny,
      turns_profitable_without_hike: trimmed.vat_2027.profit_if_no_hike_cny > 0,
    };
  }

  const curP = base.sale_price_cny;
  const tgtP = base.vat_2027.suggest_price_keep_profit_cny;
  let priceCliff = null;
  for (const c of [135.0, 635.0]) {
    if (curP <= c && tgtP > c) {
      const below = computeOgl(c, weightG, l, w, h);
      const above = computeOgl(c + 1, weightG, l, w, h);
      const jump = below.freight_cny != null && above.freight_cny != null ? round2(above.freight_cny - below.freight_cny) : 0;
      if (jump > 0) {
        priceCliff = { cliff_cny: c, freight_jump_cny: jump, safe_ceiling_cny: c };
        break;
      }
    }
  }

  const stressMatrix = [
    { label: "Cost -10%", label_zh: "成本/汇率 -10%", factor: 0.9 },
    { label: "Base Cost", label_zh: "基准成本", factor: 1.0 },
    { label: "Cost +10%", label_zh: "成本/汇率 +10%", factor: 1.1 },
  ].map((cs) => ({
    label: cs.label,
    label_zh: cs.label_zh,
    cells: [0, 15, 22].map((vat) => {
      const r = calculateProfit({ ...input, purchase_cny: round2(Number(input.purchase_cny) * cs.factor), vat_2027_pct: vat });
      const p = r.vat_2027.profit_if_no_hike_cny;
      return { vat_pct: vat, profit_cny: p, status: p < 0 ? "BREACH" : p / Math.max(1, r.sale_price_cny) < 0.08 ? "WARN" : "SAFE" };
    }),
  }));

  return {
    optimal_height_cm: optimalHeightCm,
    box_micro_trim: boxTrim,
    price_cliff_warning: priceCliff,
    min_lead_days_before_deadline: hike.rounds_needed * 3,
    rounds_needed: hike.rounds_needed,
    stress_matrix: stressMatrix,
  };
}

export function auditSkuBatch(skus = SAMPLE_SKUS) {
  const summary = { total: 0, critical: 0, warning: 0, safe: 0, volumetric_alerts: 0, over_200_eur: 0 };
  const items = skus.map((sku, idx) => {
    const res = calculateProfit(sku);
    const p2027 = res.vat_2027.profit_if_no_hike_cny;
    const margin2027 = res.sale_price_cny > 0 ? (p2027 / res.sale_price_cny) * 100.0 : 0;
    const unshippable = Boolean(res.ogl.size_over || !res.ogl.tier);
    let risk = "SAFE";
    if (unshippable || p2027 < 0) { risk = "CRITICAL"; summary.critical += 1; }
    else if (margin2027 < 10.0) { risk = "WARNING"; summary.warning += 1; }
    else { summary.safe += 1; }
    if (res.ogl.volumetric_triggered) summary.volumetric_alerts += 1;
    if (res.eur_200_threshold_status === "over_200_eur_duty_applies") summary.over_200_eur += 1;
    summary.total += 1;

    const hike = calculateHikePlan(res.sale_price_cny, res.vat_2027.suggest_price_keep_profit_cny, 9.5);
    let boxTrim = null;
    if (res.ogl.volumetric_triggered && Number(sku.length_cm) > 0 && Number(sku.width_cm) > 0) {
      const targetH = Math.max(1, Math.floor(((Number(sku.weight_g) * 12.0) / (Number(sku.length_cm) * Number(sku.width_cm))) * 10) / 10);
      if (targetH < Number(sku.height_cm)) {
        const cleanSku = { ...sku };
        delete cleanSku.manual_freight_cny;
        const beforeFormula = calculateProfit(cleanSku);
        const trimmed = calculateProfit({ ...cleanSku, height_cm: targetH });
        boxTrim = {
          current_height_cm: Number(sku.height_cm),
          target_height_cm: targetH,
          freight_saved_cny: round2(Math.max(0, beforeFormula.costs_2026_cny.freight - trimmed.costs_2026_cny.freight)),
          new_profit_2027_cny: trimmed.vat_2027.profit_if_no_hike_cny,
        };
      }
    }
    return {
      sku_id: sku.sku_id || `SKU-${idx + 1}`,
      name: sku.name || `SKU ${idx + 1}`,
      raw: { ...sku },
      risk_level: risk,
      ogl_tier: res.ogl.tier,
      freight_cny: res.costs_2026_cny.freight,
      volumetric_triggered: res.ogl.volumetric_triggered,
      box_micro_trim: boxTrim,
      eur_value: res.eur_value,
      eur_200_threshold_status: res.eur_200_threshold_status,
      profit_2026_cny: res.profit_2026_cny,
      profit_2027_no_hike_cny: p2027,
      breakeven_2027_cny: res.vat_2027.breakeven_2027_cny,
      suggest_price_2027_cny: res.vat_2027.suggest_price_keep_profit_cny,
      hike_rounds_needed: hike.rounds_needed,
      hike_steps: hike.steps,
    };
  });
  return { summary, items, ads_guardrail: CROSSBORDER_RULES.ads_sop.rules };
}

function buildRampSvg(curPrice, hike, be2027, priceCliff, zh = false) {
  const pts = [{ label: zh ? "现价" : "R0", price: curPrice }, ...(hike.steps || []).map((s) => ({ label: zh ? `第${s.round}轮` : `R${s.round}`, price: s.to_price }))];
  const allVals = [...pts.map((p) => p.price), be2027, ...(priceCliff ? [priceCliff.cliff_cny] : [])];
  const minV = Math.min(...allVals) * 0.90;
  const maxV = Math.max(...allVals) * 1.10;
  const span = Math.max(10, maxV - minV);
  const W = 420;
  const H = 152;
  const padL = 28;
  const padR = 82;
  const padT = 20;
  const padB = 26;
  const yOf = (v) => padT + ((maxV - v) / span) * (H - padT - padB);
  const xOf = (i) => pts.length === 1 ? (padL + W - padR) / 2 : padL + (i / (pts.length - 1)) * (W - padL - padR);
  const poly = pts.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.price).toFixed(1)}`).join(" ");
  const yBe = yOf(be2027);
  const yCliff = priceCliff ? yOf(priceCliff.cliff_cny) : null;
  const lossH = Math.max(0, (H - padB) - yBe);

  return `
    <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Price ramp trajectory vs 2027 breakeven floor">
      ${lossH > 0 ? `<rect x="${padL}" y="${yBe.toFixed(1)}" width="${W - padL - padR}" height="${lossH.toFixed(1)}" fill="rgba(138,63,63,0.08)"/>` : ""}
      <line x1="${padL}" y1="${yBe.toFixed(1)}" x2="${W - padR}" y2="${yBe.toFixed(1)}" stroke="#8a3f3f" stroke-width="1.1" stroke-dasharray="4 3"/>
      <text x="${W - padR + 4}" y="${(yBe + 3).toFixed(1)}" fill="#8a3f3f" font-size="11.5" font-weight="700" font-family="monospace">${zh ? "保本" : "BE"} ¥${be2027.toFixed(0)}</text>
      ${
        yCliff !== null
          ? `<line x1="${padL}" y1="${yCliff.toFixed(1)}" x2="${W - padR}" y2="${yCliff.toFixed(1)}" stroke="#7a5615" stroke-width="1.2" stroke-dasharray="2 2"/>
             <text x="${W - padR + 4}" y="${Math.max(10, Math.abs(yCliff - yBe) < 12 ? yCliff - 6 : yCliff + 3).toFixed(1)}" fill="#7a5615" font-size="11.5" font-weight="700" font-family="monospace">${zh ? "跳档" : "CLIFF"} ¥${priceCliff.cliff_cny}</text>`
          : ""
      }
      <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#dad6cd" stroke-width="1"/>
      <polyline class="ramp-line" pathLength="1" points="${poly}" fill="none" stroke="#1f1d1a" stroke-width="2" stroke-linejoin="round"/>
      ${pts
        .map((p, i) => {
          const x = xOf(i).toFixed(1);
          const y = yOf(p.price);
          const isLast = i === pts.length - 1;
          const isBelowBe = p.price < be2027;
          const putBelow = isBelowBe && (H - padB - y) > 16;
          const labelY = putBelow ? y + 14 : Math.max(12, y - 9);
          return `<circle class="ramp-pt" style="--i:${i}" cx="${x}" cy="${y.toFixed(1)}" r="${isLast ? 4.4 : 3.4}" fill="${isBelowBe ? "#8a3f3f" : isLast ? "#456136" : "#1f1d1a"}" stroke="#fbfbf9" stroke-width="1"/>
                  <text class="ramp-lbl" style="--i:${i}" x="${x}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${isBelowBe ? "#8a3f3f" : "#1f1d1a"}" font-family="monospace">¥${p.price.toFixed(0)}</text>
                  <text x="${x}" y="${H - 7}" text-anchor="middle" font-size="11.5" fill="#67625b" font-family="monospace">${p.label}</text>`;
        })
        .join("")}
    </svg>
  `;
}

class WorkbenchPage {
  constructor() {
    this.lang = "en";
    this.assumptions = { fx_rub_per_cny: 12.32, eur_to_cny: 7.85, vat_2027_pct: 22.0 };
    this.allowedPeerOrigins = new Set();
    this.peerBaseHeight = null;
    this.isRealCaseLoaded = false;
    this.activeSku = { ...SAMPLE_SKUS[1] }; // Open on TC-02 Volumetric Trap (strongest visual hook!)
    this.batchSkus = SAMPLE_SKUS.map((s) => ({ ...s }));
    this.lastAudit = auditSkuBatch(this.withAssumptionsAll(this.batchSkus));
    this.lastPeerQuote = null;
    this.lastMandate = null;
  }

  withAssumptions(sku) {
    return { ...this.assumptions, ...sku };
  }

  withAssumptionsAll(list) {
    return list.map((s) => this.withAssumptions(s));
  }

  setNotice(text, isError = false) {
    if (typeof document === "undefined") return;
    const el = document.getElementById("audit-notice");
    if (!el) return;
    if (!text) {
      el.hidden = true;
      el.textContent = "";
      el.classList.remove("is-error");
      return;
    }
    el.hidden = false;
    el.textContent = text;
    el.classList.toggle("is-error", isError);
  }

  updateAssumptionsSummary() {
    if (typeof document === "undefined") return;
    const el = document.getElementById("assumptions-summary");
    if (!el) return;
    const a = this.assumptions;
    el.textContent = this.lang === "zh"
      ? `汇率 ${a.fx_rub_per_cny} 卢布/元 · 欧元 ${a.eur_to_cny} 元 · 税率 ${a.vat_2027_pct}% · 口径 2026-12-23`
      : `FX ${a.fx_rub_per_cny} RUB/CNY · EUR ${a.eur_to_cny} CNY · VAT ${a.vat_2027_pct}% · Sources 2026-12-23`;
  }

  requestPeerConsent(origin, previewText) {
    if (this.allowedPeerOrigins.has(origin)) return Promise.resolve("allow");
    if (typeof document === "undefined") return Promise.resolve("decline");
    const zh = this.lang === "zh";
    const host = (() => { try { return new URL(origin).host; } catch { return origin; } })();
    return new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "assistant-review peer-consent-dialog";
      dialog.setAttribute("aria-labelledby", "peer-consent-title");
      const h = document.createElement("h2");
      h.id = "peer-consent-title";
      h.textContent = zh ? `允许请求纸箱厂演示站 ${host} 吗？` : `Contact supplier peer ${host}?`;
      h.tabIndex = -1;
      h.autofocus = true;
      const p = document.createElement("p");
      p.textContent = zh
        ? "只会向独立的纸箱厂演示站获取公开的 50/200/500 起订量报价表，不发送店铺账号或个人信息。"
        : "This fetches the public MOQ 50/200/500 rate-card module from the separate carton supplier site. No store credentials or personal data are sent.";
      const req = document.createElement("pre");
      req.textContent = String(previewText || "").slice(0, 140);
      const actions = document.createElement("div");
      actions.className = "assistant-review-actions";
      const allow = document.createElement("button");
      allow.type = "button";
      allow.className = "btn-solid";
      allow.textContent = zh ? "允许一次" : "Allow once";
      allow.addEventListener("click", () => dialog.close("allow"));
      const always = document.createElement("button");
      always.type = "button";
      always.className = "btn-ghost";
      always.textContent = zh ? "本页始终允许" : "Always allow";
      always.addEventListener("click", () => dialog.close("always"));
      const decline = document.createElement("button");
      decline.type = "button";
      decline.className = "btn-ghost assistant-decline";
      decline.textContent = zh ? "拒绝" : "Decline";
      decline.addEventListener("click", () => dialog.close("decline"));
      actions.append(allow, always, decline);
      dialog.append(h, p, req, actions);
      dialog.addEventListener("close", () => {
        const choice = dialog.returnValue || "decline";
        dialog.remove();
        if (choice === "always") this.allowedPeerOrigins.add(origin);
        resolve(choice);
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  updateCountdown() {
    if (typeof document === "undefined") return;
    const el = document.getElementById("vat-countdown");
    if (!el) return;
    const target = new Date("2027-01-01T00:00:00+03:00").getTime();
    const delta = target - Date.now();
    const zh = this.lang === "zh";
    if (delta > 0) {
      const left = Math.ceil(delta / 86400000);
      el.textContent = zh ? `22% 新税 1 月 1 日生效 · 剩 ${left} 天` : `22% VAT FROM JAN 1 · ${left}D LEFT`;
    } else {
      const day = Math.floor(-delta / 86400000) + 1;
      el.textContent = zh ? `22% 新税已生效 · 第 ${day} 天` : `22% VAT LIVE · DAY ${day}`;
    }
  }

  pulseAgent(nodeId, traceMsg) {
    if (typeof document === "undefined") return;
    const nodes = ["node-coordinator", "node-analyst", "node-strategist", "node-peer"];
    nodes.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("active", id === nodeId);
    });
    const trace = document.getElementById("live-trace");
    if (trace && traceMsg) {
      trace.textContent = traceMsg;
      trace.classList.remove("trace-tick");
      void trace.offsetWidth;
      trace.classList.add("trace-tick");
    }
    clearTimeout(this._pulseTimer);
    this._pulseTimer = setTimeout(() => {
      nodes.forEach((id) => document.getElementById(id)?.classList.remove("active"));
    }, 1800);
  }

  getState() {
    this.pulseAgent("node-coordinator", "TOOL CALL: get_workbench_state() → OK");
    const effective = this.withAssumptions(this.activeSku);
    const currentResult = calculateProfit(effective);
    const currentHike = calculateHikePlan(currentResult.sale_price_cny, currentResult.vat_2027.suggest_price_keep_profit_cny, 9.5);
    return {
      site: "Ozon Profit Guard",
      ecosystem_repo: "https://github.com/jlcglobal/jlc-global-ozon-auto-listing",
      assumptions: this.assumptions,
      active_sku: this.activeSku,
      active_result: currentResult,
      active_hike_plan: currentHike,
      sample_skus: this.batchSkus,
      last_batch_audit_summary: this.lastAudit.summary,
    };
  }

  syncForm() {
    if (typeof document === "undefined") return;
    const fields = ["purchase_cny", "domestic_cny", "sale_price_cny", "weight_g", "length_cm", "width_cm", "height_cm", "commission_pct"];
    fields.forEach((f) => {
      const input = document.getElementById(`in-${f}`);
      if (input && this.activeSku[f] !== undefined) input.value = this.activeSku[f];
    });
    const slider = document.getElementById("height-slider");
    const sVal = document.getElementById("height-slider-val");
    if (slider) slider.value = Math.min(40, Math.max(10, Number(this.activeSku.height_cm)));
    if (sVal) sVal.textContent = `${Number(this.activeSku.height_cm).toFixed(1)} cm`;
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      const idx = Number(btn.getAttribute("data-preset"));
      const p = SAMPLE_SKUS[idx];
      const match = p && fields.every((f) => Number(p[f]) === Number(this.activeSku[f]));
      btn.classList.toggle("active", Boolean(match));
    });
  }

  runCalculation(params) {
    this.activeSku = { ...this.activeSku, ...params };
    this.syncForm();
    const result = calculateProfit(this.withAssumptions(this.activeSku));
    const hike = calculateHikePlan(result.sale_price_cny, result.vat_2027.suggest_price_keep_profit_cny, 9.5);
    this.pulseAgent("node-analyst", `TOOL: calc_ogl_profit → 2027 Net ¥${result.vat_2027.profit_if_no_hike_cny}`);
    this.render();
    return { ok: true, result, hike_plan: hike };
  }

  runBatchAudit(skus, isReal = false) {
    this.isRealCaseLoaded = isReal;
    this.batchSkus = Array.isArray(skus) && skus.length ? skus.map((s) => ({ ...s })) : SAMPLE_SKUS.map((s) => ({ ...s }));
    this.lastAudit = auditSkuBatch(this.withAssumptionsAll(this.batchSkus));
    this.pulseAgent("node-analyst", `TOOL: audit_sku_batch(${this.lastAudit.summary.total}) → ${this.lastAudit.summary.critical} CRITICAL, ${this.lastAudit.summary.volumetric_alerts} VOL`);
    this.renderAudit();
    if (!isReal) this.setNotice("");
    return { ok: true, ...this.lastAudit };
  }

  async loadRealStore() {
    const res = await fetch(new URL("./data/real_store_case.json", import.meta.url));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const realCase = await res.json();
    const zh = this.lang === "zh";
    const skus = realCase.items.map((x) => ({
      sku_id: x.id,
      name: zh ? x.label_cn : x.label_en,
      purchase_cny: x.purchase_cny,
      domestic_cny: 0,
      sale_price_cny: x.sale_price_cny,
      weight_g: x.weight_g,
      length_cm: x.length_cm,
      width_cm: x.width_cm,
      height_cm: x.height_cm,
      commission_pct: x.commission_pct,
      manual_freight_cny: x.ledger_freight_cny,
    }));
    this.realCase = realCase;
    const out = this.runBatchAudit(skus, true);
    this.setNotice(
      zh
        ? "已加载 25 款脱敏真实 SKU（剔除 5 款 10×10×10 占位尺寸与 1 款重复）。净利按账本实付运费、¥0 国内段、不含广告 DRR（纯自然单）；佣金 12% 维持原利润在公式下恒为 +27.37%。点击任意行后若拖动滑块或改尺寸，会自动切回 OGL 公式重算。"
        : "25 de-identified live SKUs (5 default 10×10×10 placeholders & 1 exact duplicate removed). Uses ledger freight, ¥0 domestic, and no ad spend (organic only). Keeping unit profit at 12% comm equals +27.37% for all profitable SKUs. Editing dims/price switches that row to the live OGL formula.",
      false
    );
    return out;
  }

  runOptimization(params) {
    const merged = this.withAssumptions({ ...this.activeSku, ...(params || {}) });
    const opt = optimizeSkuStrategy(merged);
    this.pulseAgent("node-strategist", `TOOL: optimize_sku_strategy → lead ${opt.min_lead_days_before_deadline}d`);
    return { ok: true, ...opt };
  }

  async runSupplierQuote(params = {}, opts = {}) {
    const effective = this.withAssumptions(this.activeSku);
    const opt = optimizeSkuStrategy(effective);
    const curH = Number(params?.current_height_cm ?? this.activeSku.height_cm);
    const tgtH = Number(params?.target_height_cm ?? opt.optimal_height_cm);
    const lenCm = Number(params?.length_cm ?? this.activeSku.length_cm);
    const widCm = Number(params?.width_cm ?? this.activeSku.width_cm);
    const calcSaved = opt.box_micro_trim?.freight_saved_cny ?? 0;
    const freightSaved = params?.freight_saved_cny != null ? Number(params.freight_saved_cny) : calcSaved;

    // Resolve peer origin from our manifest before asking the visitor for consent.
    let origin;
    try {
      const mr = await fetch(new URL("./agent-manifest.json", import.meta.url));
      if (!mr.ok) throw new Error(`Manifest HTTP ${mr.status}`);
      origin = getPeerOriginFromManifestUrl(await mr.json());
    } catch (e) {
      this.pulseAgent("node-peer", `PEER MANIFEST ERROR: ${e.message}`);
      return { ok: false, error: true, reason: e.message };
    }

    const preview = `Quote ${lenCm}x${widCm}cm carton, height ${curH}→${tgtH}cm, freight saved ¥${Number(freightSaved).toFixed(2)}/u, MOQ 50/200/500.`;
    if (!opts.liveSliderSync) {
      const decision = await this.requestPeerConsent(origin, preview);
      if (decision === "decline") {
        const host = new URL(origin).host;
        this.pulseAgent("node-peer", `DECLINED: did not contact ${host}`);
        this.setNotice(this.lang === "zh" ? `已拒绝联系对端 ${host}，未发送任何请求。` : `Declined contacting ${host}. Nothing was sent.`, false);
        return { ok: false, declined: true, reason: `The user declined to contact ${host}.` };
      }
    } else if (!loadedPeerOrigin || loadedPeerOrigin !== origin) {
      return { ok: false, skipped: true, reason: "Peer not loaded yet" };
    }

    let peer;
    try {
      peer = await loadPeerQuoteModule(origin);
    } catch (e) {
      this.pulseAgent("node-peer", `PEER OFFLINE: ${e.message}`);
      this.setNotice(this.lang === "zh" ? `包装厂对端不可用：${e.message}` : `Supplier peer unreachable: ${e.message}`, true);
      return { ok: false, error: true, reason: e.message };
    }

    const quote = peer.quoteFlatpackRepack({
      current_height_cm: curH,
      target_height_cm: tgtH,
      length_cm: lenCm,
      width_cm: widCm,
      freight_saved_cny: freightSaved > 0 ? freightSaved : 0,
    });
    quote.source = peer.origin;
    quote.page = safeHttpUrl(new URL("/", peer.origin).href);
    quote.recorded = false;
    this._peerBaseHeight = curH;
    this.lastPeerQuote = quote;
    this.pulseAgent("node-peer", `PEER QUOTE: ${new URL(peer.origin).host} → MOQ 200 net +¥${quote.quotes[1].net_gain_per_unit_cny}/unit`);
    this.renderPeerCard();
    return { ok: true, ...quote };
  }

  commitDemoMandate(params) {
    const receipt = {
      ok: true,
      mode: "SIMULATED_DEMO_MANDATE",
      mandate_id: `MND-${Date.now().toString().slice(-6)}`,
      sku_id: params?.sku_id || this.activeSku.sku_id || "TC-02",
      moq: Number(params?.moq || 200),
      target_height_cm: Number(params?.target_height_cm || 16.7),
      note: "Demo receipt only — no payment or factory order was executed.",
    };
    this.lastMandate = receipt;
    this.pulseAgent("node-peer", `MANDATE SIGNED (DEMO): ${receipt.mandate_id}`);
    this.renderPeerCard();
    return receipt;
  }

  renderPeerCard() {
    const el = document.getElementById("supplier-peer-card");
    if (!el) return;
    if (!this.lastPeerQuote) { el.innerHTML = ""; return; }
    const peerWasEmpty = !el.firstElementChild;
    const q = this.lastPeerQuote;
    const zh = this.lang === "zh";
    const safeHost = (() => {
      try { return q.source ? new URL(safeHttpUrl(q.source)).host : (q.recorded ? "recorded snapshot" : "peer site"); }
      catch { return "peer site"; }
    })();
    const titleText = q.recorded
      ? (zh ? "演示快照 · 纸箱报价（未联网）" : "RECORDED SNAPSHOT · SUPPLIER QUOTE (OFFLINE)")
      : (zh ? `纸箱报价 · 来自 ${safeHost}` : `SUPPLIER QUOTE · FROM ${safeHost}`);
    el.innerHTML = `
      <div class="peer-quote-card">
        <div class="opt-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span>${escapeHtml(titleText)}</span>
          <span>${escapeHtml(q.dimension_spec)}</span>
        </div>
        <table>
          <thead><tr><th>${zh ? "起订量" : "MOQ"}</th><th class="num">${zh ? "纸箱差价" : "BOX DELTA"}</th><th class="num">${zh ? "模具均摊" : "DIE/UNIT"}</th><th class="num">${zh ? "单件净省" : "NET GAIN"}</th><th class="num">${zh ? "整批净省" : "BATCH GAIN"}</th><th class="num">${zh ? "工期" : "LEAD"}</th></tr></thead>
          <tbody>
            ${(q.quotes || [])
              .map((t) => {
                const net = Number(t.net_gain_per_unit_cny || 0);
                const batch = Number(t.total_batch_gain_cny || 0);
                const cls = net >= 0 ? "pos" : "neg";
                const sign = net >= 0 ? "+" : "";
                return `<tr class="${t.recommended ? "rec-tier" : ""}">
                <td><strong>${zh ? `${escapeHtml(t.moq)} 个` : `MOQ ${escapeHtml(t.moq)}`}</strong>${t.recommended ? ` <span class="badge badge-safe">${zh ? "推荐" : "BEST"}</span>` : ""}</td>
                <td class="num">¥${Number(t.unit_delta_cny || 0).toFixed(2)}</td>
                <td class="num">¥${Number(t.amortized_die_cny || 0).toFixed(2)}</td>
                <td class="num ${cls}">${sign}¥${net.toFixed(2)}</td>
                <td class="num ${cls}"><strong>${batch >= 0 ? "+" : ""}¥${batch.toLocaleString()}</strong></td>
                <td class="num">${escapeHtml(t.lead_days)}${zh ? "天" : "d"}</td>
              </tr>`;
              })
              .join("")}
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;flex-wrap:wrap;">
          <span class="muted">${escapeHtml(q.note)}</span>
          <button type="button" class="btn-solid" id="btn-demo-mandate">${zh ? "生成演示回执（200 个）" : "Approve Demo Mandate (MOQ 200)"}</button>
        </div>
        ${this.lastMandate ? `<div class="mandate-receipt">✓ ${escapeHtml(this.lastMandate.mode)} · ${escapeHtml(this.lastMandate.mandate_id)} · ${escapeHtml(this.lastMandate.sku_id)} · MOQ ${escapeHtml(this.lastMandate.moq)} · ${escapeHtml(this.lastMandate.target_height_cm)}cm</div>` : ""}
      </div>
    `;
    if (peerWasEmpty) el.firstElementChild?.classList.add("peer-enter");
    document.getElementById("btn-demo-mandate")?.addEventListener("click", () => {
      this.commitDemoMandate({ sku_id: this.activeSku.sku_id, moq: 200, target_height_cm: Number(this.activeSku.height_cm) > 17 ? 16.7 : Number(this.activeSku.height_cm) });
    });
  }

  renderReplayHeader(zh) {
    return `<div class="replay-head-row"><span>${zh ? "真实 qwen3.8-flash 录制轨迹（2026-12-23 · 不联网）" : "RECORDED qwen3.8-flash TRACE (2026-12-23 · OFFLINE)"}</span><button type="button" class="replay-close" id="btn-replay-close">×</button></div>`;
  }

  async playInstantReplay() {
    const feed = document.getElementById("replay-feed");
    if (!feed) return;
    feed.hidden = false;
    const zh = this.lang === "zh";
    feed.innerHTML = this.renderReplayHeader(zh);
    document.getElementById("btn-replay-close")?.addEventListener("click", () => { feed.hidden = true; });
    const steps = zh
      ? [
          { node: "node-coordinator", cls: "", title: "01 汇总", ms: "0ms", body: "露营灯（按体积计费）· 算清 22% 增值税和换箱成本" },
          { node: "node-analyst", cls: "", title: "02 批量算账（3 款）", ms: "1ms", body: "小件: +7.61 → −10.42 | 露营灯: +33.18 → −10.10 | 投影仪: 超 €200" },
          { node: "node-strategist", cls: "", title: "03 计算压箱与调价", ms: "1ms", body: "箱高从 25 降到 16.7cm 省 ¥17.73/件 → 利润翻正 +¥7.63（不换箱需分 3 轮涨）" },
          { node: "node-peer", cls: "peer", title: "04 纸箱厂报价", ms: "2ms", body: "200 个起订（推荐）净省 +¥16.23/件 · 整批 +¥3,246" },
          { node: "node-coordinator", cls: "final", title: "✓ 结论", ms: "完成", body: "优先压箱换 200 个演示规格（+¥3,246），再视余利决定要不要小幅补涨。" },
        ]
      : [
          { node: "node-coordinator", cls: "", title: "01 ARBITER", ms: "0ms", body: "TC-02 volumetric trap + 2027 VAT + MOQ repack" },
          { node: "node-analyst", cls: "", title: "02 audit_sku_batch(3)", ms: "1ms", body: "TC-01: +7.61 → −10.42 | TC-02: +33.18 → −10.10 | TC-03: >€200" },
          { node: "node-strategist", cls: "", title: "03 optimize_sku_strategy", ms: "1ms", body: "Trim 25→16.7cm saves ¥17.73/u → +¥7.63 net (3 safe rounds)" },
          { node: "node-peer", cls: "peer", title: "04 carton_supplier_peer", ms: "2ms", body: "MOQ 200 ★ net +¥16.23/u · +¥3,246 batch" },
          { node: "node-coordinator", cls: "final", title: "✓ ARBITER BRIEF", ms: "DONE", body: "Repack MOQ 200 (+¥3,246), then optionally add small buffer hike." },
        ];
    for (const s of steps) {
      this.pulseAgent(s.node, `${s.title} (${s.ms})`);
      const div = document.createElement("div");
      div.className = `replay-step ${s.cls}`;
      div.innerHTML = `<div class="replay-step-head"><span>${s.title}</span><span>${s.ms}</span></div><pre>${s.body}</pre>`;
      feed.appendChild(div);
      feed.scrollTop = feed.scrollHeight;
      await new Promise((r) => setTimeout(r, 520));
    }
    // Replay MUST stay 100% offline — show the recorded quote snapshot instead of contacting the peer.
    this.lastPeerQuote = {
      recorded: true,
      supplier: "Yiwu Flat-Pack Carton Peer (Recorded Demo)",
      dimension_spec: "45x35x16.7cm (height trimmed 33.2%)",
      note: zh ? "演示回放里的报价快照（未联网）。点上方「获取纸箱报价」会先弹窗确认再实时请求。" : "Recorded snapshot from the trace (no request sent to the peer). Click Supplier Quote above to fetch live with consent.",
      quotes: [
        { moq: 50, unit_delta_cny: 1.8, amortized_die_cny: 2.4, net_gain_per_unit_cny: 13.53, total_batch_gain_cny: 677, lead_days: 5, recommended: false },
        { moq: 200, unit_delta_cny: 0.9, amortized_die_cny: 0.6, net_gain_per_unit_cny: 16.23, total_batch_gain_cny: 3246, lead_days: 6, recommended: true },
        { moq: 500, unit_delta_cny: 0.45, amortized_die_cny: 0, net_gain_per_unit_cny: 17.28, total_batch_gain_cny: 8640, lead_days: 7, recommended: false },
      ],
    };
    this.renderPeerCard();
  }

  importCsvText(csvText) {
    const zh = this.lang === "zh";
    const cleaned = String(csvText || "").replace(/^\uFEFF/, "");
    const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      this.setNotice(zh ? "CSV 至少需要表头和 1 行数据。" : "CSV must include a header row and at least 1 data row.", true);
      return { ok: false, count: 0 };
    }
    const parseCsvLine = (line) => {
      const out = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
          else { inQuotes = !inQuotes; }
        } else if (ch === "," && !inQuotes) {
          out.push(cur.trim());
          cur = "";
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };
    const headers = parseCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, "").toLowerCase());
    if (!headers.includes("purchase_cny") || !headers.includes("sale_price_cny")) {
      this.setNotice(zh ? "CSV 缺少必填列：purchase_cny 或 sale_price_cny。" : "CSV missing required columns: purchase_cny, sale_price_cny.", true);
      return { ok: false, count: 0 };
    }
    const MAX_ROWS = 500;
    let skipped = 0;
    const parsed = [];
    for (let i = 1; i < Math.min(lines.length, MAX_ROWS + 1); i++) {
      const cols = parseCsvLine(lines[i]);
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = cols[idx]; });
      const purchase = Number(obj.purchase_cny);
      const sale = Number(obj.sale_price_cny);
      if (!Number.isFinite(purchase) || !Number.isFinite(sale) || purchase < 0 || sale <= 0) {
        skipped += 1;
        continue;
      }
      parsed.push({
        sku_id: String(obj.sku_id || `CSV-${String(i).padStart(2, "0")}`).slice(0, 64),
        name: String(obj.name || `Imported SKU ${i}`).slice(0, 120),
        purchase_cny: purchase,
        domestic_cny: safeNum(obj.domestic_cny, 3, 0, 1e5),
        sale_price_cny: sale,
        weight_g: safeNum(obj.weight_g, 300, 1, 1e6),
        length_cm: safeNum(obj.length_cm, 20, 0, 1000),
        width_cm: safeNum(obj.width_cm, 20, 0, 1000),
        height_cm: safeNum(obj.height_cm, 10, 0, 1000),
        commission_pct: safeNum(obj.commission_pct, 12, 0, 80),
      });
    }
    if (!parsed.length) {
      this.setNotice(zh ? `CSV 没有有效商品行（已跳过 ${skipped} 行异常数据）。` : `No valid rows found in CSV (skipped ${skipped} invalid rows).`, true);
      return { ok: false, count: 0 };
    }
    this.runBatchAudit(parsed, false);
    const truncated = lines.length - 1 > MAX_ROWS;
    if (skipped > 0 || truncated) {
      this.setNotice(
        zh
          ? `已导入 ${parsed.length} 款${skipped ? `，跳过 ${skipped} 行无效数据` : ""}${truncated ? `（超过 ${MAX_ROWS} 行已截断）` : ""}。`
          : `Imported ${parsed.length} SKUs${skipped ? `, skipped ${skipped} invalid row(s)` : ""}${truncated ? ` (capped at ${MAX_ROWS})` : ""}.`,
        false
      );
    }
    return { ok: true, count: parsed.length, skipped };
  }

  exportCsvTemplate() {
    const rows = [
      "sku_id,name,purchase_cny,domestic_cny,sale_price_cny,weight_g,length_cm,width_cm,height_cm,commission_pct",
      ...STORE_12_SKUS.map((s) => `${s.sku_id},${s.name},${s.purchase_cny},${s.domestic_cny},${s.sale_price_cny},${s.weight_g},${s.length_cm},${s.width_cm},${s.height_cm},${s.commission_pct}`),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ozon-12-sku-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  exportMarkdownReport() {
    const s = this.lastAudit.summary;
    const lines = [
      `# Ozon Profit Guard v2 — 2027 22% VAT Decision Brief`,
      ``,
      `- Total Audited SKUs: **${s.total}** | Critical Loss: **${s.critical}** | Warning: **${s.warning}** | Safe: **${s.safe}**`,
      `- Volumetric Weight Alerts: **${s.volumetric_alerts}** | Over €200 Duty Threshold: **${s.over_200_eur}**`,
      ``,
      `| SKU | Risk | OGL Tier | Freight | 2026 Net | 2027 No Hike | Safe Target | Rounds | Box Trim |`,
      `| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- |`,
      ...this.lastAudit.items.map(
        (it) => {
          const md = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
          return `| ${md(it.sku_id)} (${md(it.name)}) | ${it.risk_level} | ${md(it.ogl_tier || "Oversized")} | ¥${it.freight_cny} | ¥${it.profit_2026_cny.toFixed(2)} | ¥${it.profit_2027_no_hike_cny.toFixed(2)} | ¥${it.suggest_price_2027_cny.toFixed(2)} | ${it.hike_rounds_needed} | ${it.box_micro_trim ? `${it.box_micro_trim.current_height_cm}→${it.box_micro_trim.target_height_cm}cm (save ¥${it.box_micro_trim.freight_saved_cny})` : "-"} |`;
        }
      ),
      ``,
      `> Generated deterministically by Ozon Profit Guard (Open Agentic Web v2.0) · Source: https://github.com/jlcglobal/jlc-global-ozon-auto-listing`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ozon-2027-vat-decision-brief.md";
    a.click();
    URL.revokeObjectURL(a.href);
    this.pulseAgent("node-strategist", "EXPORTED: ozon-2027-vat-decision-brief.md");
  }

  applyI18n() {
    const dict = I18N[this.lang] || I18N.en;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (dict[k]) el.textContent = dict[k];
    });
    const st = document.getElementById("assistant-status");
    if (st) {
      const zh = this.lang === "zh";
      if (st.textContent?.includes("Live") || st.textContent?.includes("实时")) {
        st.textContent = zh ? "实时模型已连接" : "Live · LLM Ready";
      } else {
        st.textContent = zh ? "回放免密钥" : "No key needed for Replay";
      }
    }
    const lt = document.getElementById("live-trace");
    if (lt && (lt.textContent?.includes("READY") || lt.textContent?.includes("就绪"))) {
      lt.textContent = this.lang === "zh" ? "就绪 · 8 个本地计算工具" : "READY · 8 deterministic tools";
    }
    this.updateCountdown();
    this.updateAssumptionsSummary();
    this.render();
    this.renderAudit();
    this.renderPeerCard();
  }

  render() {
    const el = document.getElementById("calc-output");
    if (!el) return;
    // Motion bookkeeping (visual only): tween bar widths, flag SKU switches, detect profit sign flips.
    const prevSegWidths = [...el.querySelectorAll(".stack-bar .seg")].map((s) => s.style.width);
    const enterKey = String(this.activeSku.sku_id || "custom");
    const entering = enterKey !== this._lastEnterKey;
    this._lastEnterKey = enterKey;
    const res = calculateProfit(this.withAssumptions(this.activeSku));
    const hike = calculateHikePlan(res.sale_price_cny, res.vat_2027.suggest_price_keep_profit_cny, 9.5);
    const opt = optimizeSkuStrategy(this.withAssumptions(this.activeSku));
    const p27 = res.vat_2027.profit_if_no_hike_cny;
    const zh = this.lang === "zh";

    const optMark = document.getElementById("slider-optimal-mark");
    if (optMark) {
      optMark.textContent = opt.box_micro_trim
        ? (zh ? `压至 ≤${opt.optimal_height_cm}cm 省 ¥${opt.box_micro_trim.freight_saved_cny}` : `≤${opt.optimal_height_cm}cm saves ¥${opt.box_micro_trim.freight_saved_cny}/u`)
        : (zh ? `临界 ≤${opt.optimal_height_cm}cm` : `≤${opt.optimal_height_cm}cm OK`);
    }

    const unshippable = Boolean(res.ogl.size_over || !res.ogl.tier);
    const badgeClass = unshippable || p27 < 0 ? "badge-critical" : p27 / Math.max(1, res.sale_price_cny) < 0.1 ? "badge-warn" : "badge-safe";
    const badgeText = res.ogl.size_over
      ? (zh ? "超限 >200cm" : "OVERSIZED >200CM")
      : !res.ogl.tier
      ? (zh ? "超档位" : "OUT OF RANGE")
      : p27 < 0
      ? (zh ? "2027 转亏" : "2027 LOSS")
      : p27 / Math.max(1, res.sale_price_cny) < 0.1
      ? (zh ? "薄利预警" : "THIN MARGIN")
      : (zh ? "安全" : "SAFE");

    const cogs = res.costs_2026_cny.purchase + res.costs_2026_cny.domestic;
    const freight = res.costs_2026_cny.freight;
    const platform = res.costs_2026_cny.commission + res.costs_2026_cny.elec_service_fee + res.costs_2026_cny.acquiring_and_contract + res.costs_2026_cny.extra;
    const vat = res.vat_2027.vat_cost_at_current_price_cny;
    const profitPos = Math.max(0, p27);
    const denom = Math.max(1, cogs + freight + platform + vat + profitPos);
    const pct = (v) => ((v / denom) * 100).toFixed(1);
    const wrongVat = round2(res.sale_price_cny * (this.assumptions.vat_2027_pct / 100));

    const tierZhMap = {
      "OGL Extra Small": "轻小件",
      "OGL Budget": "经济档",
      "OGL Small": "小件（实重）",
      "OGL Big (Volumetric)": "大件（计抛）",
      "OGL Premium Small": "高价小件",
      "OGL Premium Big (Volumetric)": "高价大件（计抛）",
    };
    const tierLabel = zh ? (tierZhMap[res.ogl.tier] || res.ogl.tier || "超限") : (res.ogl.tier || "N/A");
    const chipsEl = document.getElementById("action-status-chips");
    const hasLedgerFreight = this.activeSku.manual_freight_cny != null;
    if (chipsEl) {
      chipsEl.innerHTML = `<span class="badge ${badgeClass}">${escapeHtml(badgeText)}</span>`
        + `<span>${escapeHtml(tierLabel)} · ¥${freight}${hasLedgerFreight ? (zh ? "（账本）" : " (ledger)") : ""}</span>`
        + (res.ogl.volumetric_triggered ? `<span class="neg">${zh ? "计抛" : "DIM"} ${res.ogl.charge_g}g</span>` : "")
        + `<span>€${res.eur_value}${res.eur_200_threshold_status === "over_200_eur_duty_applies" ? (zh ? " 需交关税" : " duty") : ""}</span>`;
    }

    el.innerHTML = `
      <div class="kpi-row">
        <div class="kpi-card">
          <div class="kpi-label">${zh ? "2026 净利" : "2026 NET"}</div>
          <div class="kpi-val ${res.profit_2026_cny < 0 ? "neg" : ""}">¥${res.profit_2026_cny.toFixed(2)}</div>
          <div class="kpi-sub">${zh ? "保本" : "BE"} ¥${res.breakeven_2026_cny.toFixed(2)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${zh ? "2027 不涨" : "2027 NET"}</div>
          <div class="kpi-val ${p27 < 0 ? "neg" : "pos"}">¥${p27.toFixed(2)}</div>
          <div class="kpi-sub">${zh ? "税额" : "VAT"} −¥${vat.toFixed(2)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${zh ? "2027 保本" : "BREAKEVEN"}</div>
          <div class="kpi-val">¥${res.vat_2027.breakeven_2027_cny.toFixed(2)}</div>
          <div class="kpi-sub">₽${res.vat_2027.breakeven_2027_rub.toLocaleString()}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${zh ? "稳利目标" : "TARGET"}</div>
          <div class="kpi-val">¥${res.vat_2027.suggest_price_keep_profit_cny.toFixed(2)}</div>
          <div class="kpi-sub">${zh ? `分 ${hike.rounds_needed} 轮 · 至少 ${opt.min_lead_days_before_deadline} 天` : `${hike.rounds_needed}r · ≥${opt.min_lead_days_before_deadline}d`}</div>
        </div>
      </div>

      <div class="chart-box">
        <div class="stack-bar">
          <div class="seg seg-cogs" style="width:${pct(cogs)}%"></div>
          <div class="seg seg-freight" style="width:${pct(freight)}%"></div>
          <div class="seg seg-platform" style="width:${pct(platform)}%"></div>
          <div class="seg seg-vat" style="width:${pct(vat)}%"></div>
          ${profitPos > 0 ? `<div class="seg seg-profit" style="width:${pct(profitPos)}%"></div>` : ""}
        </div>
        <div class="chart-legend">
          <span class="leg-item"><i class="leg-dot seg-cogs"></i>${zh ? "货款" : "COGS"} ¥${cogs.toFixed(0)}</span>
          <span class="leg-item"><i class="leg-dot seg-freight"></i>${zh ? "运费" : "OGL"} ¥${freight.toFixed(1)}</span>
          <span class="leg-item"><i class="leg-dot seg-platform"></i>${zh ? "佣金杂费" : "Fees"} ¥${platform.toFixed(1)}</span>
          <span class="leg-item"><i class="leg-dot seg-vat"></i>${zh ? "增值税" : "VAT"} ¥${vat.toFixed(1)}</span>
          <span class="leg-item"><i class="leg-dot seg-profit"></i><strong class="${p27 < 0 ? "neg" : "pos"}">¥${p27.toFixed(2)}</strong></span>
        </div>
      </div>

      <div class="proof-grid">
        <div class="panel-box">
          <div class="opt-title">${zh ? "分轮调价路径" : "RAMP TRAJECTORY"}</div>
          <div class="svg-wrap">${buildRampSvg(res.sale_price_cny, hike, res.vat_2027.breakeven_2027_cny, opt.price_cliff_warning, zh)}</div>
        </div>
        <div class="panel-box">
          <div class="opt-title">${zh ? "直接问 AI vs 本工具" : "CHATBOT VS ARBITER"}</div>
          <table class="compact-vs">
            <thead><tr><th></th><th>${zh ? "直接问 AI" : "Chatbot"}</th><th>${zh ? "本工具" : "Arbiter"}</th></tr></thead>
            <tbody>
              <tr><td>${zh ? "税额" : "VAT"}</td><td class="bad">×22% (¥${wrongVat})</td><td class="good">22/122 (¥${vat})</td></tr>
              <tr><td>${zh ? "体积重" : "DIM"}</td><td class="bad">${zh ? "漏算体积重" : "Missed /12"}</td><td class="good">${opt.box_micro_trim ? (zh ? `压箱省 ¥${opt.box_micro_trim.freight_saved_cny}` : `−¥${opt.box_micro_trim.freight_saved_cny}/u`) : (zh ? "6档已核" : "6 tiers OK")}</td></tr>
              <tr><td>${zh ? "调价" : "Hike"}</td><td class="bad">${zh ? `+${res.vat_2027.required_hike_pct}% 一次猛涨` : `+${res.vat_2027.required_hike_pct}% 1-shot`}</td><td class="good">${zh ? `分 ${hike.rounds_needed} 轮 ≤9.5%` : `${hike.rounds_needed}r ≤9.5%`}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel-box" style="margin-top:12px;">
        <div class="opt-title" style="display:flex;justify-content:space-between;">
          <span>${zh ? "成本 × 税率 测算表" : "COST × VAT MATRIX"}</span>
          <span>${opt.price_cliff_warning ? (zh ? `⚠ 跨过 ¥${opt.price_cliff_warning.cliff_cny} 运费跳档点 (+¥${opt.price_cliff_warning.freight_jump_cny})` : `⚠ Crosses ¥${opt.price_cliff_warning.cliff_cny} (+¥${opt.price_cliff_warning.freight_jump_cny})`) : (zh ? "未触及运费跳档" : "Cliffs clear")}</span>
        </div>
        <table class="stress-table">
          <thead><tr><th>${zh ? "场景" : "COST"}</th><th>0%</th><th>15%</th><th>22%</th></tr></thead>
          <tbody>
            ${opt.stress_matrix.map((row) => `<tr><td class="row-lbl">${zh ? row.label_zh : row.label}</td>${row.cells.map((c) => `<td class="cell-${c.status.toLowerCase()}">¥${c.profit_cny.toFixed(2)}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;

    const sign = p27 < 0 ? -1 : 1;
    if (!entering && this._lastSign !== undefined && this._lastSign !== sign) {
      el.querySelector(".kpi-card:nth-child(2) .kpi-val")?.classList.add("kpi-flip");
    }
    this._lastSign = sign;
    if (entering) {
      el.classList.remove("is-entering");
      void el.offsetWidth;
      el.classList.add("is-entering");
      clearTimeout(this._enterTimer);
      this._enterTimer = setTimeout(() => el.classList.remove("is-entering"), 1100);
    } else if (prevSegWidths.length) {
      const segs = [...el.querySelectorAll(".stack-bar .seg")];
      const targets = segs.map((s) => s.style.width);
      segs.forEach((s, i) => { s.style.width = prevSegWidths[i] || "0%"; });
      void el.offsetWidth;
      segs.forEach((s, i) => { s.style.width = targets[i]; });
    }
  }

  renderAudit() {
    const bar = document.getElementById("audit-summary-bar");
    const tbody = document.getElementById("audit-tbody");
    const s = this.lastAudit.summary;
    const zh = this.lang === "zh";
    const riskZh = { CRITICAL: "亏损", WARNING: "偏薄", SAFE: "安全" };
    const tierZhMap2 = {
      "OGL Extra Small": "轻小件",
      "OGL Budget": "经济档",
      "OGL Small": "小件（实重）",
      "OGL Big (Volumetric)": "大件（计抛）",
      "OGL Premium Small": "高价小件",
      "OGL Premium Big (Volumetric)": "高价大件（计抛）",
    };
    if (bar) {
      bar.innerHTML = zh
        ? `<span>共 ${s.total} 款</span><span class="neg">亏损 ${s.critical}</span><span class="pos">安全 ${s.safe}</span><span class="neg">计抛 ${s.volumetric_alerts}</span><span>超 €200 ${s.over_200_eur}</span>`
        : `<span>TOTAL: ${s.total}</span><span class="neg">CRITICAL: ${s.critical}</span><span class="pos">SAFE: ${s.safe}</span><span class="neg">VOLUMETRIC: ${s.volumetric_alerts}</span><span>OVER €200: ${s.over_200_eur}</span>`;
    }
    if (!tbody) return;
    tbody.innerHTML = this.lastAudit.items
      .map(
        (it, i) => `
        <tr class="sku-row ${it.sku_id && it.sku_id === this.activeSku.sku_id ? "selected" : ""}" data-sku-idx="${i}">
          <td><strong>${escapeHtml(it.sku_id)}</strong><br><span class="muted">${escapeHtml(it.name)}</span></td>
          <td><span class="badge badge-${escapeHtml(it.risk_level.toLowerCase())}">${escapeHtml(zh ? (riskZh[it.risk_level] || it.risk_level) : it.risk_level)}</span></td>
          <td>${escapeHtml(zh ? (tierZhMap2[it.ogl_tier] || it.ogl_tier || "超限禁运 (>200cm)") : (it.ogl_tier || "Oversized (>200cm)"))}<br><span class="muted">${it.ogl_tier ? `¥${it.freight_cny}` : "N/A"}${it.volumetric_triggered ? (zh ? " · 计抛" : " · Vol!") : ""}</span></td>
          <td class="num">¥${it.profit_2026_cny.toFixed(2)}</td>
          <td class="num ${it.profit_2027_no_hike_cny < 0 ? "neg" : "pos"}"><strong>¥${it.profit_2027_no_hike_cny.toFixed(2)}</strong></td>
          <td class="num">¥${it.suggest_price_2027_cny.toFixed(2)}<br><span class="muted">${zh ? `分 ${it.hike_rounds_needed} 轮` : `${it.hike_rounds_needed}r`}</span></td>
        </tr>`
      )
      .join("");
    tbody.querySelectorAll("tr.sku-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        const idx = Number(tr.getAttribute("data-sku-idx"));
        const target = this.lastAudit.items[idx]?.raw;
        if (target) {
          this.activeSku = { ...target };
          this.lastPeerQuote = null;
          this.lastMandate = null;
          this.syncForm();
          this.render();
          this.renderAudit();
          this.renderPeerCard();
          this.pulseAgent("node-coordinator", `INSPECTING ${target.sku_id || "SKU"}`);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  bindDom() {
    this.updateCountdown();
    fetch(new URL("./agent-manifest.json", import.meta.url)).then((r) => r.json()).then((m) => {
      const a = document.getElementById("peer-site-link");
      if (a && m.allowed_peers?.[0]) a.href = new URL("/", m.allowed_peers[0]).href;
    }).catch(() => {});
    const fields = ["purchase_cny", "domestic_cny", "sale_price_cny", "weight_g", "length_cm", "width_cm", "height_cm", "commission_pct"];
    const readInputs = () => {
      const next = {};
      fields.forEach((f) => {
        const input = document.getElementById(`in-${f}`);
        if (input) next[f] = Math.max(0, Number(input.value) || 0);
      });
      return next;
    };

    // Live reactive updates when typing directly into any numeric field
    fields.forEach((f) => {
      const input = document.getElementById(`in-${f}`);
      if (!input) return;
      input.addEventListener("input", () => {
        const hadLedger = this.activeSku.manual_freight_cny != null;
        this.activeSku = { ...this.activeSku, ...readInputs() };
        if (hadLedger && ["sale_price_cny", "weight_g", "length_cm", "width_cm", "height_cm"].includes(f)) {
          delete this.activeSku.manual_freight_cny;
          this.setNotice(
            this.lang === "zh"
              ? "已改动参数，该商品运费已从账本实付切回 OGL 公式实时重算。"
              : "Parameter edited — freight switched from ledger snapshot to the live OGL formula.",
            false
          );
        }
        if (f === "height_cm") {
          const slider = document.getElementById("height-slider");
          const sVal = document.getElementById("height-slider-val");
          if (slider) slider.value = Math.min(40, Math.max(10, Number(this.activeSku.height_cm)));
          if (sVal) sVal.textContent = `${Number(this.activeSku.height_cm).toFixed(1)} cm`;
        }
        this.render();
      });
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
    });

    // Drag-and-drop CSV onto batch table wrapper
    const tableWrap = document.querySelector(".table-wrap");
    if (tableWrap) {
      tableWrap.addEventListener("dragover", (e) => { e.preventDefault(); tableWrap.classList.add("drag-over"); });
      tableWrap.addEventListener("dragleave", () => tableWrap.classList.remove("drag-over"));
      tableWrap.addEventListener("drop", (e) => {
        e.preventDefault();
        tableWrap.classList.remove("drag-over");
        const f = e.dataTransfer?.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => this.importCsvText(String(r.result || ""));
        r.readAsText(f, "utf-8");
      });
    }

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-preset"));
        this.activeSku = { ...SAMPLE_SKUS[idx] };
        this.lastPeerQuote = null;
        this.lastMandate = null;
        this.syncForm();
        this.render();
        this.renderPeerCard();
        this.pulseAgent("node-analyst", `LOADED ${this.activeSku.sku_id}: ${this.activeSku.name}`);
      });
    });

    // Editable FX / EUR / VAT assumptions
    ["fx_rub_per_cny", "eur_to_cny", "vat_2027_pct"].forEach((k) => {
      const inp = document.getElementById(`in-${k}`);
      if (!inp) return;
      inp.addEventListener("input", () => {
        const min = k === "vat_2027_pct" ? 0 : 0.01;
        const max = k === "vat_2027_pct" ? 50 : 1000;
        this.assumptions[k] = safeNum(inp.value, this.assumptions[k], min, max);
        this.updateAssumptionsSummary();
        this.lastAudit = auditSkuBatch(this.withAssumptionsAll(this.batchSkus));
        this.render();
        this.renderAudit();
      });
    });

    // Live 60fps box-height slider: releases ledger freight lock and syncs an open LIVE peer quote.
    document.getElementById("height-slider")?.addEventListener("input", (e) => {
      const val = Number(e.target.value);
      if (this.activeSku.manual_freight_cny != null) {
        delete this.activeSku.manual_freight_cny;
        this.setNotice(
          this.lang === "zh"
            ? "已拖动箱高，运费切回 OGL 公式实时重算。"
            : "Height changed — freight switched from ledger snapshot to the live OGL formula.",
          false
        );
      }
      this.activeSku.height_cm = val;
      const hIn = document.getElementById("in-height_cm");
      const hVal = document.getElementById("height-slider-val");
      if (hIn) hIn.value = val;
      if (hVal) hVal.textContent = `${val.toFixed(1)} cm`;
      this.render();
      if (this.lastPeerQuote && !this.lastPeerQuote.recorded) {
        const baseH = this._peerBaseHeight ?? 25;
        const baseFreight = computeOgl(this.activeSku.sale_price_cny, this.activeSku.weight_g, this.activeSku.length_cm, this.activeSku.width_cm, baseH).freight_cny ?? 0;
        const curFreight = computeOgl(this.activeSku.sale_price_cny, this.activeSku.weight_g, this.activeSku.length_cm, this.activeSku.width_cm, val).freight_cny ?? 0;
        this.runSupplierQuote(
          { current_height_cm: baseH, target_height_cm: val, freight_saved_cny: Math.max(0, round2(baseFreight - curFreight)) },
          { liveSliderSync: true }
        ).catch(() => {});
      }
    });

    document.getElementById("btn-calc")?.addEventListener("click", () => this.runCalculation(readInputs()));
    document.getElementById("btn-quote-peer")?.addEventListener("click", () => this.runSupplierQuote({}).catch((e) => this.pulseAgent("node-peer", `PEER OFFLINE: ${e.message}`)));
    document.getElementById("btn-add-sku")?.addEventListener("click", () => {
      const custom = readInputs();
      const idx = this.batchSkus.length + 1;
      this.batchSkus.push({ sku_id: `CUSTOM-${String(idx).padStart(2, "0")}`, name: `Custom SKU #${idx} (¥${custom.sale_price_cny})`, ...custom });
      this.runBatchAudit(this.batchSkus);
    });
    document.getElementById("btn-load-12")?.addEventListener("click", () => this.runBatchAudit(STORE_12_SKUS));
    document.getElementById("btn-load-real")?.addEventListener("click", () => this.loadRealStore().catch((e) => this.pulseAgent("node-analyst", `REAL CASE LOAD FAILED: ${e.message}`)));
    document.getElementById("btn-audit")?.addEventListener("click", () => this.runBatchAudit(SAMPLE_SKUS));
    document.getElementById("btn-csv-tpl")?.addEventListener("click", () => this.exportCsvTemplate());
    document.getElementById("btn-export-md")?.addEventListener("click", () => this.exportMarkdownReport());
    document.getElementById("btn-replay")?.addEventListener("click", () => this.playInstantReplay());
    document.getElementById("btn-lang")?.addEventListener("click", () => {
      this.lang = this.lang === "en" ? "zh" : "en";
      this.applyI18n();
    });

    document.getElementById("csv-file-input")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => this.importCsvText(String(reader.result || ""));
      reader.onerror = () => this.setNotice(this.lang === "zh" ? "读取 CSV 文件失败。" : "Failed to read CSV file.", true);
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });

    document.querySelectorAll(".qp-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const promptText = btn.getAttribute("data-prompt") || "";
        const box = document.querySelector("#ns-input, #agent-app .ns-input, #agent-app textarea");
        if (box) {
          box.value = promptText;
          box.dispatchEvent(new Event("input", { bubbles: true }));
          box.scrollIntoView({ behavior: "smooth", block: "center" });
          box.focus();
          this.pulseAgent("node-coordinator", "PROMPT LOADED INTO COMPOSER — CLICK SEND");
        }
      });
    });

    this.updateAssumptionsSummary();
    this.syncForm();
    this.render();
    this.renderAudit();
  }
}

export const App = { page: new WorkbenchPage() };

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => App.page.bindDom());
  } else {
    App.page.bindDom();
  }
}
