import {
  App,
  CROSSBORDER_RULES,
  SAMPLE_SKUS,
  calculateHikePlan,
} from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_workbench_state",
      description: "Read the current active SKU inputs, calculated 2026/2027 VAT profit, safe price-hike plan, and loaded batch SKU catalog.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });

    actions.register({
      name: "calc_ogl_profit",
      description: "Calculate OZON OGL 6-tier freight, volumetric weight trigger, 2026 net profit, 2027 22% VAT breakeven floor, EUR 200 duty threshold, and safe target price.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          purchase_cny: { type: "number", description: "Unit sourcing cost in CNY" },
          domestic_cny: { type: "number", description: "Domestic shipping & labeling in CNY (default 3)" },
          sale_price_cny: { type: "number", description: "Current retail price in CNY (default 100)" },
          target_cost_margin_pct: { type: "number", description: "Optional target cost margin %" },
          weight_g: { type: "number", description: "Actual parcel weight in grams (default 300)" },
          length_cm: { type: "number", description: "Parcel length in cm (default 20)" },
          width_cm: { type: "number", description: "Parcel width in cm (default 20)" },
          height_cm: { type: "number", description: "Parcel height in cm (default 10)" },
          commission_pct: { type: "number", description: "Marketplace category commission % (default 12)" },
        },
        required: ["purchase_cny"],
        additionalProperties: false,
      },
      execute: (args) => App.page.runCalculation(args),
    });

    actions.register({
      name: "plan_price_hike",
      description: "Generate a multi-round green-badge safe price-hike schedule capped at <= 9.5% per round.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          current_price: { type: "number", description: "Current retail price" },
          target_price: { type: "number", description: "Target retail price" },
          max_step_pct: { type: "number", description: "Max increase per round % (default 9.5)" },
        },
        required: ["current_price", "target_price"],
        additionalProperties: false,
      },
      execute: (args) => calculateHikePlan(args.current_price, args.target_price, args.max_step_pct ?? 9.5),
    });

    actions.register({
      name: "audit_sku_batch",
      description: "Run a batch 2027 22% VAT survival audit across all currently loaded SKUs (includes box_micro_trim savings, volumetric alerts, EUR 200 status, and <=9.5% hike rounds).",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          skus: {
            type: "array",
            description: "Optional list of SKU objects to audit",
            items: {
              type: "object",
              properties: {
                sku_id: { type: "string", description: "SKU identifier" },
                name: { type: "string", description: "Product name" },
                purchase_cny: { type: "number", description: "Unit sourcing cost in CNY" },
                domestic_cny: { type: "number", description: "Domestic shipping in CNY" },
                sale_price_cny: { type: "number", description: "Current retail price in CNY" },
                weight_g: { type: "number", description: "Actual weight in grams" },
                length_cm: { type: "number", description: "Length in cm" },
                width_cm: { type: "number", description: "Width in cm" },
                height_cm: { type: "number", description: "Height in cm" },
                commission_pct: { type: "number", description: "Category commission %" },
                manual_freight_cny: { type: "number", description: "Real freight per unit in CNY, if known (overrides the tariff estimate)" },
              },
              required: ["purchase_cny", "sale_price_cny"],
              additionalProperties: false,
            },
          },
        },
        additionalProperties: false,
      },
      execute: (args) => App.page.runBatchAudit(args?.skus?.length ? args.skus : App.page.batchSkus || SAMPLE_SKUS),
    });

    actions.register({
      name: "lookup_crossborder_rules",
      description: "Look up battle-tested OZON/WB guardrails: vat_2027, green_badge, ads_sop, ogl_volumetric, or all.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          topic: {
            type: "string",
            enum: ["all", "vat_2027", "green_badge", "ads_sop", "ogl_volumetric"],
            description: "Rule topic to retrieve",
          },
        },
        additionalProperties: false,
      },
      execute: (args) => {
        const key = String(args?.topic || "all");
        return key === "all" ? CROSSBORDER_RULES : (CROSSBORDER_RULES[key] || CROSSBORDER_RULES);
      },
    });

    actions.register({
      name: "optimize_sku_strategy",
      description: "Run cross-domain deterministic optimization: (1) box-compression micro-trim savings, (2) OGL price-tier cliff detection (135/635 CNY jumps) & minimum lead-days, and (3) 3x3 cost/FX vs VAT stress matrix.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          purchase_cny: { type: "number", description: "Unit sourcing cost in CNY" },
          domestic_cny: { type: "number", description: "Domestic shipping in CNY (default 3)" },
          sale_price_cny: { type: "number", description: "Current retail price in CNY (default 100)" },
          weight_g: { type: "number", description: "Actual weight in grams (default 300)" },
          length_cm: { type: "number", description: "Box length in cm (default 20)" },
          width_cm: { type: "number", description: "Box width in cm (default 20)" },
          height_cm: { type: "number", description: "Box height in cm (default 10)" },
          commission_pct: { type: "number", description: "Category commission % (default 12)" },
        },
        required: ["purchase_cny"],
        additionalProperties: false,
      },
      execute: (args) => App.page.runOptimization(args),
    });

    actions.register({
      name: "request_supplier_repack_quote",
      description: "After asking visitor consent, load the Carton Supplier Desk's published rate card from its own site and pin MOQ 50/200/500 compressed-carton quotes on this page. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          current_height_cm: { type: "number", description: "Current carton height (cm)" },
          target_height_cm: { type: "number", description: "Target compressed height (cm)" },
          length_cm: { type: "number", description: "Carton length (cm)" },
          width_cm: { type: "number", description: "Carton width (cm)" },
          freight_saved_cny: { type: "number", description: "Expected shipping saved per unit (CNY)" },
        },
        required: ["target_height_cm"],
        additionalProperties: false,
      },
      execute: (args) => App.page.runSupplierQuote(args),
    });

    actions.register({
      name: "commit_repack_mandate",
      description: "Commit a SIMULATED carton-repack purchase mandate after visitor confirmation (no payment, no real factory order; emits an auditable receipt).",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        properties: {
          sku_id: { type: "string", description: "SKU identifier" },
          moq: { type: "number", description: "Selected MOQ tier (50, 200, or 500)" },
          target_height_cm: { type: "number", description: "Approved compressed box height (cm)" },
        },
        required: ["sku_id", "moq", "target_height_cm"],
        additionalProperties: false,
      },
      execute: (args) => App.page.commitDemoMandate(args),
    });
  }
}

export function registerActions(actions) {
  return SiteActions.registerActions(actions);
}
export default SiteActions;
