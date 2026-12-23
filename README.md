# Ozon Profit Guard: an agent website for Russia's 22% cross-border VAT

[![CI](https://github.com/jlcglobal/ozon-profit-guard/actions/workflows/ci.yml/badge.svg)](https://github.com/jlcglobal/ozon-profit-guard/actions/workflows/ci.yml)

Live site: https://ozon-profit-guard.pages.dev · Supplier peer: https://carton-supplier-peer.pages.dev · Source: https://github.com/jlcglobal/ozon-profit-guard

![Cross-Site Open Agentic Web Architecture](https://raw.githubusercontent.com/jlcglobal/ozon-profit-guard/main/docs/architecture.svg)

Since **January 1, 2027**, orders shipped into Russia carry **22% VAT**, taken out of the tax-inclusive price (22/122, about 18% of what the buyer pays). Add OGL freight that jumps by tier and by volumetric weight, plus a marketplace rule that drops the green price badge when a price rises more than about 10% in one step, and many listings that made money in December lose money in January.

General chatbots get this wrong in three ways: they apply 22% to cost instead of price, they guess freight tiers, and they recommend one big price jump that kills the badge.

Ozon Profit Guard is a static Open Agentic Web site. Three agents work on top of eight deterministic browser tools, so every number on screen comes from code, not from the model.

## Real store case

We ran it on a cleaned, de-identified sample from our own OZON stores: purchase cost and real freight from our ledger (26 Oct–2 Dec 2026), prices from 2 Dec 2026, package size from the OZON Seller API (read-only). We dropped 5 SKUs with default 10×10×10 cm placeholder sizes and 1 exact duplicate, leaving **25 unique SKUs**. Store names and SKU IDs are removed. Click **Real Store · 25** on the page to load them.

| | |
|---|---|
| SKUs checked | 25 |
| Average net profit per unit, 2026 (organic, ¥0 domestic) | ¥63.07 |
| Same price under 22% VAT | ¥29.22 |
| Turn from profit to loss | 2 (plus 1 already losing) |
| Price rise needed to keep 2026 profit | 29.2% on average; all 25 need 3+ safe steps |
| Heavy items where freight is over half the landed cost | 7 (avg 54.9%) |

Note: keeping unit profit at 12% commission (16.08% total fee) mathematically multiplies price by `(1 − 0.1608) / (1 − 0.1608 − 22/122) = 1.2737` (+27.37%) for every profitable SKU, and +31.15% at 20% commission. Already-losing SKUs need a bigger jump to reach breakeven. Editing a real SKU's dimensions or price switches freight from the historical ledger value to the live OGL formula.

The browser engine and the Python engine in the QwenPaw plugin give the same result on all 25 SKUs (max difference ¥0.00).

## What the page does

- **Carton height slider.** On the sample lantern (45×35×25 cm, 2.2 kg) drag the height from 25 cm to 16.7 cm and 2027 net profit goes from −¥10.10 to +¥7.63, because volumetric weight drops below real weight.
- **Ramp chart.** Safe steps of at most 9.5% plotted against the 2027 breakeven line and the ¥135 / ¥635 OGL tier cliffs.
- **Plain chatbot vs this site.** Side by side, the three mistakes and the correct numbers.
- **Batch audit.** Real store, a 12-SKU sample store, or your own CSV. Click any row to inspect it. Export the result as Markdown.
- **Replay without a key.** A recorded trace of a real `qwen3.8-flash` run (2026-12-23), completely offline — no request is sent to the supplier peer during replay.
- **Visitor consent on every peer call.** Both the AI agent path (official runtime consent card) and the page's **Supplier Quote** button ask before contacting the separate Carton Supplier Desk. Declining sends nothing.
- **VAT status.** Shows days left before January 1, then `22% VAT LIVE · DAY N` automatically once the rule takes effect.
- **Wildberries (WB) note.** Russia's 22% inclusive VAT (22/122 of retail price) applies to cross-border WB orders as well; edit the commission and freight fields above to check WB SKUs with the same engine.

## Linked site: Carton Supplier Desk

Cutting a carton only pays if the box costs less than the freight it saves. So the assistant asks a separate site, the **Carton Supplier Desk** (its own repository and its own origin), for MOQ 50 / 200 / 500 quotes.

- Network URL: `https://carton-supplier-peer.pages.dev/carton_supplier_peer` (live HTTPS site, separate origin and repository). It is listed in `allowed_peers`, in the calling agents' `tools` and in `link_labels`.
- Before anything is sent, the chat shows the official consent card with the partner's host and the first 140 characters of the request. **Always allow** skips the card for that host until the page is reloaded.
- The request holds only carton sizes and the freight saved. The assistant is told never to include names, emails or order codes; the runtime does not filter it, so the visitor checks it on the card.
- The partner's network runs in this browser on the visitor's own key, with only the two read actions its bridge shares (`get_moq_rate_card`, `quote_flatpack_repack`). A call costs more tokens than the card's estimate (about 2,500 in our tests).
- The page's own quote card loads the supplier's public rate-card module from the supplier's origin, so both paths use the supplier's numbers.
- The carton rates are a demo price list, and the "repack mandate" button only produces a demo receipt. No order or payment happens.

## Run it locally

```bash
# this site
node scripts/serve.mjs                     # http://127.0.0.1:8787/
# the supplier site, from its own repo, on a second host name
node serve.mjs                             # http://localhost:8790/
# official Stage 1 check (from the cognizant-ai-labs/agentic-web repo)
node conformance/check_site.mjs http://127.0.0.1:8787/ --local-site --scripted-only
```

Two host names (127.0.0.1 and localhost) are needed so the two sites do not share the runtime's key cookie, as the Open Agentic Web linking guide describes.

## Sources and assumptions

- VAT: 22% from 1 January 2027, applied as 22/122 of the tax-inclusive price. Check OZON's own notices for your category.
- Fees: category commission (default 12%), acquiring 1.75%, contract 0.33%, other 2%, OGL electronic service fee 2% (₽15 to ₽200).
- Freight: OGL six-tier tariff, volumetric weight = L×W×H / 12 on the Big tiers.
- FX: 12.32 RUB per CNY, 7.85 CNY per EUR. These move; the inputs on the page can be changed.

## Open source

- Listing pipeline and local MCP: https://github.com/jlcglobal/jlc-global-ozon-auto-listing
- QwenPaw plugin with the same engine: see `qwenpaw-ozon-profit-guard`
- `runtime/` and `bridge/action-bridge.html` are from cognizant-ai-labs/agentic-web (Apache-2.0, see `runtime/LICENSE.txt` and `NOTICE`). Everything else is MIT.
