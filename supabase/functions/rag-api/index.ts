import { createRagHandler } from "./handler.ts";

Deno.serve(createRagHandler({
  supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
  publishableKey: Deno.env.get("ANATOMAR_RAG_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  geminiKey: Deno.env.get("ANATOMAR_RAG_GEMINI_API_KEY") ?? "",
  model: Deno.env.get("ANATOMAR_RAG_GEMINI_MODEL") ?? "gemini-3.5-flash-lite",
  quotaSalt: Deno.env.get("ANATOMAR_RAG_QUOTA_SALT") ?? "",
  origin: "https://vtkh.cloud",
}));
