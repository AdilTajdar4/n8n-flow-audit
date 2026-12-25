import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script, runInNewContext } from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const scripts = Array.from(
  html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),
  (m) => m[1],
);
assert.equal(scripts.length, 2);
for (const source of scripts) new Script(source);
console.log("Both inline scripts compiled with zero syntax errors");
const { validate, sanitize, estimate, mermaid, edges } = runInNewContext(
  scripts[0] + ";({validate,sanitize,estimate,mermaid,edges})",
);
let count = 0;
function check(name, fn) {
  fn();
  console.log("PASS", name);
  count++;
}
const node = (name, type = "n8n-nodes-base.set", parameters = {}) => ({
  name,
  type,
  parameters,
});
const flow = (...nodes) => ({ nodes, connections: {} });
const scrub = (w) => JSON.stringify(sanitize(w).workflow);
check("Nested credentials and private metadata", () => {
  const w = flow(
    node("A", "set", {
      nested: [
        { credentials: { api: { id: "private-id", name: "private-name" } } },
      ],
    }),
  );
  Object.assign(w, {
    meta: { instanceId: "private" },
    pinData: { A: "private" },
    owner: "private",
    shared: ["private"],
    staticData: "private",
  });
  const before = JSON.stringify(w);
  assert.doesNotMatch(scrub(w), /private|credentials/);
  assert.equal(JSON.stringify(w), before);
  assert.equal(
    sanitize(w).changes[0].path,
    "/nodes/0/parameters/nested/0/credentials",
  );
});
check("Webhook paths and unrelated file paths", () => {
  const w = flow(
    node("Hook", "n8n-nodes-base.webhook", {
      path: "secret-route",
      webhookUrl: "secret-url",
    }),
    node("Read", "file", { path: "/tmp/public" }),
  );
  assert.doesNotMatch(scrub(w), /secret-/);
  assert.match(scrub(w), /tmp\/public/);
});
check("Headers, query parameters, keys and embedded secrets", () => {
  const w = flow(
    node("HTTP", "httpRequest", {
      headers: [{ name: "X-API-Key", value: "private1" }],
      access_token: "private2",
      text: "Bearer private3 sk-proj-private4 api_key=private5 https://private6.org/a private7@org.com",
      password: "private8",
    }),
  );
  assert.doesNotMatch(JSON.stringify(sanitize(w)), /private/);
});
check("JSON pointer escaping and special property names", () => {
  const w = JSON.parse('{"nodes":[],"__proto__":{"a/b~":"me@site.com"}}');
  assert.equal(sanitize(w).changes[0].path, "/__proto__/a~1b~0");
  assert.doesNotMatch(scrub(w), /site.com/);
});
check("Distinct sanitized names retain their connections", () => {
  const w = flow(node("one@test.org"), node("two@test.org"));
  w.connections["one@test.org"] = { main: [[{ node: "two@test.org" }]] };
  const safe = sanitize(w).workflow;
  assert.doesNotMatch(JSON.stringify(safe), /@/);
  assert.equal(edges(safe)[0][1], 1);
});
check("Provider rates, HTTP detection, disabled and non-LLM nodes", () => {
  const w = flow(
    node("A", "lmChatOpenAi", { modelId: { value: "gpt-4.1-mini" } }),
    node("B", "lmChatAnthropic", { model: "claude-sonnet-4" }),
    node("C", "lmChatGoogleGemini", { modelName: "models/gemini-2.5-flash" }),
    node("D", "httpRequest", {
      url: "https://api.openai.com/v1/chat/completions",
      model: "gpt-4o-mini",
    }),
    node("E", "httpRequest", { url: "https://example.org" }),
    { ...node("F", "openAi"), disabled: true },
  );
  const r = estimate(w, 1000, 1000, 1000);
  assert.equal(r.models.length, 4);
  assert.equal(r.total, 23.55);
  assert.equal(estimate(w, 0, 100, 100).total, 0);
});
check("Assumptions and retry warnings", () => {
  const r = estimate(
    flow(
      { ...node("A", "openAi"), retryOnFail: true },
      node("B", "langchain.agent"),
      node("C", "splitInBatches"),
    ),
    1,
    1,
    1,
  );
  assert.ok(r.models[0].assumed);
  assert.equal(r.risks.length, 3);
});
check("Branching, cyclic, AI and dangling edges", () => {
  const w = flow(node("A"), node("B"), node("C"));
  w.connections = {
    A: { main: [[{ node: "B" }], [{ node: "C" }]] },
    B: { main: [[{ node: "A" }, { node: "missing" }]] },
    C: { ai_languageModel: [[{ node: "B" }]] },
  };
  const s = mermaid(w);
  assert.match(s, /^flowchart LR/);
  assert.match(s, /N0 -->\|Output 2\| N2/);
  assert.match(s, /N1 --> N0/);
  assert.match(s, /N2 -.->\|ai_languageModel\| N1/);
  assert.equal(edges(w).length, 4);
  assert.match(estimate(w, 1, 1, 1).risks[0], /Cycle/);
});
check("Mermaid labels cannot inject extra lines", () => {
  const s = mermaid(flow(node('"]\nclick X "https://example.org"')));
  assert.equal(s.split("\n").length, 2);
  assert.match(s, /#34;/);
});
check("Empty workflow", () => {
  const w = validate({ nodes: [] });
  assert.equal(mermaid(w), "flowchart LR");
  assert.equal(estimate(w, 10, 20, 30).total, 0);
  assert.equal(sanitize(w).changes.length, 0);
});
check("Malformed workflows rejected", () => {
  for (const x of [
    null,
    {},
    [{}, {}],
    { nodes: [null] },
    flow(node("A"), node("A")),
  ])
    assert.throws(() => validate(x));
});
console.log(count + "/" + count + " passed (100%)");
