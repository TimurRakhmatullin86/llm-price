#!/usr/bin/env node
"use strict";
// Rebuilds src/prices.json from the public LiteLLM price table.
const fs = require("fs");
const path = require("path");

const URL = "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json";
const KEEP = ["input_cost_per_token", "output_cost_per_token", "cache_read_input_token_cost", "output_cost_per_reasoning_token", "litellm_provider", "deprecation_date"];

async function main() {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
  const raw = await res.json();
  const out = {};
  for (const id of Object.keys(raw).sort()) {
    const v = raw[id];
    if (id === "sample_spec" || v.input_cost_per_token == null || v.output_cost_per_token == null) continue;
    const e = {};
    for (const k of KEEP) if (v[k] != null) e[k] = v[k];
    out[id] = e;
  }
  fs.writeFileSync(path.join(__dirname, "..", "src", "prices.json"), JSON.stringify(out));
  console.log(`prices.json: ${Object.keys(out).length} models`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
