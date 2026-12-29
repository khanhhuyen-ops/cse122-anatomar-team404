import { buildCatalog, findSources, retrievalQuestion } from "./catalog.ts";
import { createRagHandler } from "./handler.ts";

const origin = "https://vtkh.cloud";
const base = "https://fixtures.supabase.co";
const systems = [{ id: "circulatory", name_vi: "Hệ tuần hoàn", summary: "Hệ tuần hoàn vận chuyển máu." }];
const organs = [
  { id: "organ.heart", name_vi: "Tim", name_en: "Heart", system_id: "circulatory", description_vi: "Tim bơm máu.", location_vi: "Trung thất giữa.", function_vi: null },
  { id: "organ.brain", name_vi: "Não", name_en: "Brain", system_id: "nervous", description_vi: "Não thuộc hệ thần kinh.", location_vi: null, function_vi: null },
];

function assert(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}

Deno.test("Vietnamese terms resolve organs, follow-up references and unrelated questions", () => {
  const catalog = buildCatalog(systems, organs);
  assert(findSources(catalog, "Tim nằm ở đâu?")[0]?.id === "organ.heart", "heart");
  assert(findSources(catalog, "Não làm gì?")[0]?.id === "organ.brain", "brain");
  assert(findSources(catalog, "What does the heart do?")[0]?.id === "organ.heart", "English name");
  const followUp = retrievalQuestion("Nó nằm ở đâu?", "Tim có chức năng gì?");
  assert(findSources(catalog, followUp)[0]?.id === "organ.heart", "follow-up");
  assert(findSources(catalog, "Ai vô địch Euro?").length === 0, "out of scope");
});

function fixture({ allow = true, citations = [1] }: { allow?: boolean; citations?: number[] } = {}) {
  const calls = { auth: 0, budget: 0, gemini: 0, catalog: 0 };
  const fakeFetch = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      calls.auth++;
      const user = new Headers(init?.headers).get("Authorization") === "Bearer fixture-session";
      return Promise.resolve(Response.json(user ? { id: "user-1", role: "authenticated" } : {}, { status: user ? 200 : 401 }));
    }
    if (url.pathname === "/rest/v1/body_systems" || url.pathname === "/rest/v1/organs") {
      calls.catalog++;
      assert(new Headers(init?.headers).get("apikey") === "fixture-public", "catalog uses public privileges");
      return Promise.resolve(Response.json(url.pathname.endsWith("organs") ? organs : systems));
    }
    if (url.pathname === "/rest/v1/rpc/anatomar_rag_take_budget") {
      calls.budget++;
      const body = JSON.parse(String(init?.body));
      assert(/^[0-9a-f]{64}$/.test(body.p_caller), "caller is hashed");
      assert(new Headers(init?.headers).get("apikey") === "fixture-service", "budget uses server privileges");
      return Promise.resolve(Response.json(allow));
    }
    if (url.hostname === "generativelanguage.googleapis.com") {
      calls.gemini++;
      const payload = JSON.parse(String(init?.body));
      const context = JSON.parse(payload.contents[0].parts[0].text);
      assert(context.sources[0].title === "Tim", "grounded context");
      return Promise.resolve(Response.json({
        candidates: [{ content: { parts: [{ text: JSON.stringify({
          answer: "Tim nằm ở trung thất giữa [1].", citations, sufficient_evidence: true,
        }) }] } }],
      }));
    }
    throw new Error("Unexpected fetch");
  };
  const handle = createRagHandler({
    supabaseUrl: base, publishableKey: "fixture-public", serviceKey: "fixture-service",
    geminiKey: "fixture-key", model: "gemini-fixture", quotaSalt: "fixture-salt", origin,
  }, fakeFetch);
  return { handle, calls };
}

function ask(mode: string, authorization?: string, requestOrigin = origin) {
  const headers = new Headers({ "Content-Type": "application/json", Origin: requestOrigin });
  if (authorization) headers.set("Authorization", authorization);
  return new Request(base + "/functions/v1/rag-api/api/rag/ask", {
    method: "POST", headers, body: JSON.stringify({ question: "Tim nằm ở đâu?", mode }),
  });
}

Deno.test("Demo can ask and receives a public catalog citation", async () => {
  const { handle, calls } = fixture();
  const response = await handle(ask("demo"));
  const payload = await response.json();
  assert(response.status === 200 && payload.status === "answered", "demo answer");
  assert(payload.sources[0].source_url.includes("organ=organ.heart"), "link to actual organ");
  assert(calls.auth === 0 && calls.budget === 1 && calls.gemini === 1, "demo budget then Gemini");
});

Deno.test("Cloud validates its session and does not fall back to Demo", async () => {
  const { handle, calls } = fixture();
  assert((await handle(ask("cloud"))).status === 401, "missing token");
  assert((await handle(ask("cloud", "Bearer invalid-session"))).status === 401, "invalid token");
  assert(calls.auth === 1 && calls.catalog === 0 && calls.gemini === 0, "invalid sessions stop early");
  const result = await handle(ask("cloud", "Bearer fixture-session"));
  assert(result.status === 200 && (await result.json()).status === "answered", "authenticated answer");
});

Deno.test("Wrong origin and exhausted budgets prevent generation", async () => {
  const { handle, calls } = fixture({ allow: false });
  assert((await handle(ask("demo", undefined, "https://other.example"))).status === 403, "unapproved origin");
  assert((await handle(ask("demo"))).status === 429, "budget spent");
  assert(calls.gemini === 0, "no Gemini call");
});

Deno.test("Provider references outside the retrieved sources are discarded", async () => {
  const { handle } = fixture({ citations: [99] });
  const response = await handle(ask("demo"));
  assert((await response.json()).status === "insufficient_evidence", "unknown citation");
});
