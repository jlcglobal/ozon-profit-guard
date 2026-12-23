// Boots the Open Agentic Web browser runtime inside #agent-app, mirrors live multi-agent trace,
// adds accessible consent focus management, and renders a human-readable confirmation dialog for
// the simulated irreversible mandate action.
import { App } from "./script.js";

export class AssistantMount {
  static GREETING =
    "Ozon Profit Guard ready. Audit built-in or real-store SKUs, compare TC-02 box compression vs hiking price, ask the separate Carton Supplier Desk for MOQ quotes, or preview a simulated repack mandate.";

  static DIALOGS = {
    commit_repack_mandate: {
      title: "Sign simulated repack mandate?",
      sentence:
        "This creates a demo receipt inside this browser tab only. No payment is charged and no real factory order is sent.",
      confirm: "Sign demo mandate",
      decline: "Don't sign",
    },
  };

  static mapEventToNode(ev) {
    const label = `${ev.agent || ""} ${ev.tool || ""}`.toLowerCase();
    if (label.includes("supplier") || label.includes("repack") || label.includes("mandate") || label.includes("carton")) {
      return "node-peer";
    }
    if (label.includes("vat_pricing_analyst") || label.includes("calc_ogl_profit") || label.includes("audit_sku_batch") || label.includes("optimize_sku_strategy")) {
      return "node-analyst";
    }
    if (label.includes("plan_price_hike") || label.includes("lookup_crossborder_rules")) {
      return "node-strategist";
    }
    return "node-coordinator";
  }

  static attachLiveTrace(trace) {
    if (!trace || typeof trace.addEventListener !== "function") return;
    trace.addEventListener("event", (evt) => {
      const ev = evt?.detail;
      if (!ev || ev.phase === "update") return;
      if (ev.kind === "agent" && ev.phase === "start") {
        App.page.pulseAgent(AssistantMount.mapEventToNode(ev), `AGENT ACTIVE: ${ev.agent}`);
      } else if (ev.kind === "tool_call" && ev.phase === "start") {
        App.page.pulseAgent(AssistantMount.mapEventToNode(ev), `TOOL CALL: ${ev.tool}…`);
      } else if (ev.kind === "tool_call" && ev.phase === "end") {
        App.page.pulseAgent(AssistantMount.mapEventToNode(ev), `TOOL DONE: ${ev.tool} (${Math.round(ev.durationMs ?? 0)}ms)`);
      } else if (ev.kind === "model_call" && ev.phase === "end") {
        App.page.pulseAgent("node-coordinator", `LLM STEP OK · ${ev.model || "model"}${ev.toolCalls?.length ? ` → [${ev.toolCalls.join(", ")}]` : ""}`);
      }
    });
  }

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      AssistantMount.attachLiveTrace(booted.engine.trace);
      const needsKey =
        !booted.engine.mockLLM &&
        !booted.engine.publisherFundedLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "No key needed for Replay"
          : `Live · ${booted.engine.modelOverride || "LLM"}`;
      }
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent = "Assistant runtime could not load. The desk & Replay still work.";
      }
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static async consent(info) {
    if (typeof AssistantMount.defaultConsent !== "function") return "decline";
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    try {
      return await answer;
    } finally {
      AssistantMount.keepFocusInChat();
    }
  }

  static focusConsentCard() {
    if (typeof document === "undefined") return;
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) return;
    title.tabIndex = -1;
    title.focus();
  }

  static review(items) {
    const content = AssistantMount.dialogContent(items);
    if (!content) {
      return typeof AssistantMount.defaultReview === "function"
        ? AssistantMount.defaultReview(items)
        : Promise.resolve(false);
    }
    return new Promise((resolve) => AssistantMount.openDialog(content, resolve));
  }

  static dialogContent(items) {
    if (!Array.isArray(items) || items.length !== 1) return null;
    const item = items[0];
    if (item.action !== "commit_repack_mandate") return null;
    const args = item.arguments || {};
    return {
      ...AssistantMount.DIALOGS.commit_repack_mandate,
      details: {
        SKU: args.sku_id || App.page.activeSku?.sku_id || "TC-02",
        "MOQ tier": `${Number(args.moq || 200)} units`,
        "Target height": `${Number(args.target_height_cm || 16.7)} cm`,
        Mode: "Demo simulation (no payment / no order)",
      },
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(args, null, 2)}`,
    };
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    const list = document.createElement("dl");
    for (const [label, value] of Object.entries(content.details)) {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = String(value);
      list.append(dt, dd);
    }
    const exact = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Technical details";
    const pre = document.createElement("pre");
    pre.textContent = content.exact;
    exact.append(summary, pre);
    const actions = document.createElement("div");
    actions.className = "assistant-review-actions";
    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = "btn-solid";
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", () => dialog.close("confirm"));
    const declineButton = document.createElement("button");
    declineButton.type = "button";
    declineButton.className = "btn-ghost assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", () => dialog.close("decline"));
    actions.append(confirmButton, declineButton);
    dialog.addEventListener("close", () => {
      dialog.remove();
      AssistantMount.keepFocusInChat();
      resolve(dialog.returnValue === "confirm");
    });
    dialog.append(heading, sentence, list, exact, actions);
    document.body.append(dialog);
    dialog.showModal();
  }

  static keepFocusInChat() {
    if (typeof document === "undefined") return;
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => AssistantMount.start());
  } else {
    AssistantMount.start();
  }
}
