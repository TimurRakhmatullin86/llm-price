#!/usr/bin/env node
"use strict";
// Builds site/index.html: a searchable LLM token price table and cost calculator from src/prices.json.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const prices = require(path.join(root, "src", "prices.json"));
const today = process.argv[2] || new Date().toISOString().slice(0, 10);

const rows = Object.entries(prices).map(([id, v]) => [
  id,
  v.litellm_provider || id.split(/[/.]/)[0],
  +(v.input_cost_per_token * 1e6).toPrecision(5),
  +(v.output_cost_per_token * 1e6).toPrecision(5),
  v.cache_read_input_token_cost != null ? +(v.cache_read_input_token_cost * 1e6).toPrecision(5) : null,
  v.deprecation_date || null,
]);
// Embedded as JSON inside a script tag: escape "<" so no value can close the tag.
const data = JSON.stringify(rows).replace(/</g, "\\u003c");

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LLM API prices for ${rows.length.toLocaleString("en")} models · llm-price</title>
<meta name="description" content="Input, output and cached token prices for ${rows.length} LLM models (OpenAI, Anthropic, Google, Mistral, DeepSeek and more), with a cost calculator. Updated ${today}.">
<style>
:root{--fg:#1b1b1f;--muted:#666;--bg:#fff;--line:#e5e5ea;--accent:#0f766e;--warn:#b45309}
@media (prefers-color-scheme:dark){:root{--fg:#ececf1;--muted:#a1a1aa;--bg:#111114;--line:#2a2a30;--accent:#2dd4bf;--warn:#f59e0b}}
body{font:15px/1.5 system-ui,-apple-system,sans-serif;color:var(--fg);background:var(--bg);max-width:1100px;margin:0 auto;padding:24px}
h1{font-size:28px;margin:0 0 4px}p.lead{color:var(--muted);margin-top:0}a{color:var(--accent)}
.controls{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:20px 0}
label{font-size:13px;color:var(--muted);display:flex;flex-direction:column;gap:4px}
input,select{padding:6px 10px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line)}
th{position:sticky;top:0;background:var(--bg);cursor:pointer;user-select:none}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.dep{color:var(--warn)}pre{background:var(--line);padding:12px;border-radius:8px;overflow:auto}
</style></head><body>
<h1>LLM API prices</h1>
<p class="lead">${rows.length.toLocaleString("en")} models, USD per 1M tokens. Updated ${today}. Raw data: <a href="prices.json">prices.json</a>. Which models shut down next: <a href="https://timurrakhmatullin86.github.io/modelbot/">model shutdown calendar</a>.</p>
<div class="controls">
<label>Search<input id="q" placeholder="gpt-6, claude, gemini…" autofocus></label>
<label>Provider<select id="prov"><option value="">All</option></select></label>
<label>Input tokens<input id="tin" type="number" min="0" value="1000000"></label>
<label>Output tokens<input id="tout" type="number" min="0" value="200000"></label>
</div>
<table><thead><tr><th data-k="0">Model</th><th data-k="1">Provider</th><th class="n" data-k="2">Input</th><th class="n" data-k="3">Output</th><th class="n" data-k="4">Cached input</th><th class="n" data-k="6">Your cost</th><th data-k="5">Deprecation</th></tr></thead><tbody id="tb"></tbody></table>
<p id="more" class="lead"></p>
<h2>Use it in code</h2>
<pre>npm install @timur.rakhmatullin86/llm-price
const { calculateCost } = require("@timur.rakhmatullin86/llm-price");
calculateCost("gpt-6-luna", { input: 12000, output: 800 });</pre>
<p class="lead">Open source: <a href="https://github.com/TimurRakhmatullin86/llm-price">llm-price</a>. Prices from the public LiteLLM table. Retired models in your repo? <a href="https://github.com/TimurRakhmatullin86/modelbot">modelbot</a> finds them.</p>
<script id="data" type="application/json">${data}</script>
<script>
const rows = JSON.parse(document.getElementById("data").textContent);
const $ = (id) => document.getElementById(id);
const provs = [...new Set(rows.map((r) => r[1]))].sort();
for (const p of provs) { const o = document.createElement("option"); o.value = p; o.textContent = p; $("prov").appendChild(o); }
let sortKey = 0, asc = true;
const money = (n) => n == null ? "" : "$" + (n < 0.01 && n > 0 ? n.toPrecision(2) : n.toFixed(2));
function render() {
  const q = $("q").value.toLowerCase(), pv = $("prov").value;
  const tin = +$("tin").value || 0, tout = +$("tout").value || 0;
  let list = rows.filter((r) => (!pv || r[1] === pv) && (!q || r[0].toLowerCase().includes(q)))
    .map((r) => [...r, (r[2] * tin + r[3] * tout) / 1e6]);
  list.sort((a, b) => { const x = a[sortKey], y = b[sortKey]; const c = x == null ? 1 : y == null ? -1 : x < y ? -1 : x > y ? 1 : 0; return asc ? c : -c; });
  const tb = $("tb"); tb.textContent = "";
  for (const r of list.slice(0, 300)) {
    const tr = document.createElement("tr");
    const cells = [r[0], r[1], r[2], r[3], r[4], money(r[6]), r[5] || ""];
    cells.forEach((v, i) => {
      const td = document.createElement("td");
      td.textContent = i >= 2 && i <= 4 ? (v == null ? "" : "$" + v) : v;
      if (i >= 2 && i <= 5) td.className = "n";
      if (i === 6 && v) td.className = "dep";
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  }
  $("more").textContent = list.length > 300 ? "Showing 300 of " + list.length + ". Narrow the search to see more." : list.length + " models";
}
for (const th of document.querySelectorAll("th")) th.addEventListener("click", () => { const k = +th.dataset.k; asc = sortKey === k ? !asc : true; sortKey = k; render(); });
for (const id of ["q", "prov", "tin", "tout"]) $(id).addEventListener("input", render);
render();
</script>
</body></html>
`;

fs.mkdirSync(path.join(root, "site"), { recursive: true });
fs.writeFileSync(path.join(root, "site", "index.html"), html);
fs.copyFileSync(path.join(root, "src", "prices.json"), path.join(root, "site", "prices.json"));
console.log(`site/index.html: ${rows.length} models`);
