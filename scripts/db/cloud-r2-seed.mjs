import { createHash } from "node:crypto";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({ options: {
  apply: { type: "boolean" },
  asset: { type: "string", multiple: true },
} });
const files = JSON.parse(readFileSync(new URL(
  "../../supabase/functions/r2-resource-signer/curated-media.json", import.meta.url,
), "utf8"));
const seed = JSON.parse(readFileSync(new URL("../../db.json", import.meta.url), "utf8"));
const selected = args.asset?.length ? files.filter((file) => args.asset.includes(file.id)) : files;
if (!selected.length || (args.asset && selected.length !== new Set(args.asset).size)) {
  throw new Error("Choose only IDs from curated-media.json.");
}

const endpoint = URL.parse(process.env.SUPABASE_URL || "");
const serverKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const publishToken = process.env.R2_CURATED_PUBLISH_TOKEN;
const local = endpoint?.protocol === "http:" && ["localhost", "127.0.0.1"].includes(endpoint.hostname);
if (args.apply && (!endpoint || endpoint.username || endpoint.password || endpoint.pathname !== "/" ||
  !(local || (endpoint.protocol === "https:" && endpoint.hostname.endsWith(".supabase.co"))) || !serverKey)) {
  throw new Error("Set a trusted SUPABASE_URL and server-only SUPABASE_SERVICE_ROLE_KEY.");
}

async function edge(action, id) {
  let response;
  try {
    response = await fetch(new URL("/functions/v1/r2-resource-signer", endpoint), {
      method: "POST",
      headers: {
        apikey: serverKey,
        Authorization: "Bearer " + serverKey,
        "Content-Type": "application/json",
        ...(publishToken ? { "X-R2-Curated-Publish-Token": publishToken } : {}),
      },
      body: JSON.stringify({ action, id }), redirect: "error", signal: AbortSignal.timeout(120000),
    });
  } catch {
    throw new Error(action + " could not reach the Edge Function for " + id + ".");
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    const message = typeof detail?.message === "string" ? " " + detail.message : "";
    throw new Error(action + " failed for " + id + " (HTTP " + response.status + ")." + message);
  }
  return response.json();
}

// Validate the whole requested set before any upload.
for (const file of selected) {
  const reference = seed.organModels.find((entry) =>
    entry.id === (file.id === "asset.cloud.thorax" ? "asset.thorax" : file.id));
  if (reference?.path !== file.path || reference.license !== file.license || !reference.publicUseAllowed) {
    throw new Error("Missing source, license, or distribution permission for " + file.id);
  }
  file.localFile = new URL("../../" + file.path, import.meta.url);
  file.canonicalSvg = file.mime === "image/svg+xml"
    ? Buffer.from(readFileSync(file.localFile, "utf8").replaceAll("\r\n", "\n"), "utf8")
    : null;
  const hash = createHash("sha256");
  if (file.canonicalSvg) hash.update(file.canonicalSvg);
  else for await (const bytes of createReadStream(file.localFile)) hash.update(bytes);
  const size = file.canonicalSvg?.length ?? statSync(file.localFile).size;
  if (size !== file.size || hash.digest("hex") !== file.sha256) throw new Error("File differs from allowlist: " + file.id);
  console.log(file.id + " · " + file.mime + " · " + size + " bytes · SHA-256 OK");
}

if (args.apply) {
  for (const file of selected) {
    const ticket = await edge("curated-ticket", file.id);
    if (!ticket.published) {
      const putUrl = URL.parse(ticket.uploadUrl);
      if (putUrl?.protocol !== "https:" || !putUrl.hostname.endsWith(".r2.cloudflarestorage.com") ||
        putUrl.username || putUrl.password || ticket.mime !== file.mime) {
        throw new Error("Unexpected R2 ticket for " + file.id);
      }
      let upload;
      try {
        upload = await fetch(putUrl, {
          method: "PUT", redirect: "error", duplex: "half",
          headers: { "Content-Type": file.mime, "Content-Length": String(file.size), "If-None-Match": "*" },
          body: file.canonicalSvg || createReadStream(file.localFile), signal: AbortSignal.timeout(300000),
        });
      } catch {
        throw new Error("R2 upload did not finish for " + file.id + ".");
      }
      if (!upload.ok && upload.status !== 412) {
        throw new Error("R2 upload failed for " + file.id + " (HTTP " + upload.status + ").");
      }
    }
    const verified = await edge("curated-verify", file.id);
    if (!verified.published || verified.sha256 !== file.sha256) throw new Error("R2 read-back failed for " + file.id);
    console.log("Published and verified " + file.id + " · " + verified.key);
  }
} else {
  console.log("Dry run: " + selected.length + " files match the approved manifest.");
}
