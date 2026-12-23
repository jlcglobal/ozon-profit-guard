// Reads this site shares with other agent sites through its action bridge.
// They are pure pricing math and public rules, with no visitor data, so every site may use them.
// Page-only actions (workbench state, batch audit of the visitor's SKUs, supplier quote card,
// demo mandate) are not shared: they depend on what one visitor did on this page.
import { CROSSBORDER_RULES, calculateHikePlan, calculateProfit } from "../script.js";

const EVERY_SITE = ["*"];
const num = (description) => ({ type: "number", description });

export function registerActions(actions) {
  actions.register({
    name: "calc_ogl_profit",
    description: "Calculate OZON OGL freight, volumetric weight, 2026 net profit and the 2027 22% VAT breakeven for one SKU. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: "object",
      properties: {
        purchase_cny: num("Unit sourcing cost in CNY"),
        domestic_cny: num("Domestic shipping in CNY (default 3)"),
        sale_price_cny: num("Current retail price in CNY (default 100)"),
        target_cost_margin_pct: num("Optional target cost margin %"),
        weight_g: num("Parcel weight in grams (default 300)"),
        length_cm: num("Parcel length in cm (default 20)"),
        width_cm: num("Parcel width in cm (default 20)"),
        height_cm: num("Parcel height in cm (default 10)"),
        commission_pct: num("Category commission % (default 12)"),
      },
      required: ["purchase_cny"],
      additionalProperties: false,
    },
    execute: (args) => calculateProfit(args || {}),
  });
  actions.register({
    name: "plan_price_hike",
    description: "Green-badge safe price-hike ladder, at most 9.5% per round. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: "object",
      properties: { current_price: num("Current retail price"), target_price: num("Target retail price"), max_step_pct: num("Max rise per round % (default 9.5)") },
      required: ["current_price", "target_price"],
      additionalProperties: false,
    },
    execute: (args) => calculateHikePlan(args.current_price, args.target_price, args.max_step_pct ?? 9.5),
  });
  actions.register({
    name: "lookup_crossborder_rules",
    description: "OZON/WB guardrails: vat_2027, green_badge, ads_sop, ogl_volumetric, or all. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: "object",
      properties: { topic: { type: "string", enum: ["all", "vat_2027", "green_badge", "ads_sop", "ogl_volumetric"], description: "Rule topic" } },
      additionalProperties: false,
    },
    execute: (args) => {
      const key = String(args?.topic || "all");
      return key === "all" ? CROSSBORDER_RULES : (CROSSBORDER_RULES[key] || CROSSBORDER_RULES);
    },
  });
}
