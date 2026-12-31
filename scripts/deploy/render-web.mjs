import { createReadStream } from "node:fs";
import { stat, realpath } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = await realpath(fileURLToPath(new URL("../../", import.meta.url)));
const deploymentPrefix = "/cse122-anatomar-team404";
const contentTypes = new Map(Object.entries({
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".ico": "image/x-icon", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".mp4": "video/mp4", ".glb": "model/gltf-binary", ".woff2": "font/woff2",
}));

function publicFile(path) {
  if (["index.html", "favicon.ico"].includes(path)) return true;
  if (path.startsWith("assets/models/heart/")) return path === "assets/models/heart/heart_full_animated.glb";
  if (path.startsWith("assets/data/")) return path === "assets/data/open-anatomy-catalog.json";
  if (path.startsWith("pages/")) return extname(path) === ".html";
  if (path.startsWith("js/")) return extname(path) === ".js" && !path.endsWith(".local.js");
  if (path.startsWith("css/")) return extname(path) === ".css";
  return path.startsWith("assets/") && contentTypes.has(extname(path)) && extname(path) !== ".json";
}

function requestedRange(header, size) {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return false;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start < size && start <= end ? { start, end } : false;
}

const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.writeHead(405, { Allow: "GET, HEAD" }).end();
  }
  if (req.url === "/healthz") return res.writeHead(200).end(req.method === "GET" ? "ok\n" : "");
  try {
    let path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (path === deploymentPrefix || path.startsWith(deploymentPrefix + "/")) path = path.slice(deploymentPrefix.length);
    path = path === "/" || !path ? "index.html" : path.replace(/^\//, "");
    if (path.split("/").some((part) => !part || part.startsWith(".")) || !publicFile(path)) {
      return res.writeHead(404).end();
    }
    const filename = await realpath(resolve(root, path));
    if (!filename.startsWith(root + sep)) return res.writeHead(404).end();
    const info = await stat(filename);
    if (!info.isFile()) return res.writeHead(404).end();
    const type = contentTypes.get(extname(filename));
    if (!type) return res.writeHead(404).end();

    const cacheControl = type.startsWith("text/") ? "no-cache" : "public, max-age=3600";
    const etag = `W/"${info.size}-${Math.trunc(info.mtimeMs)}"`;
    const validators = (req.headers["if-none-match"] || "").split(",").map((tag) => tag.trim());
    if (!req.headers.range && (validators.includes(etag) || validators.includes("*"))) {
      return res.writeHead(304, { ETag: etag, "Cache-Control": cacheControl }).end();
    }

    const range = requestedRange(req.headers.range, info.size);
    if (range === false) return res.writeHead(416, { "Content-Range": "bytes */" + info.size }).end();
    const headers = {
      "Accept-Ranges": "bytes", "Content-Type": type,
      "Content-Length": range ? range.end - range.start + 1 : info.size,
      ETag: etag, "Cache-Control": cacheControl,
      ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${info.size}` } : {}),
    };
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(filename, range || {});
    res.on("close", () => stream.destroy());
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch (error) {
    const status = error instanceof URIError ? 400 : error.code === "ENOENT" ? 404 : 500;
    res.writeHead(status).end();
  }
});

server.listen(Number(process.env.PORT || 8000), "0.0.0.0");
