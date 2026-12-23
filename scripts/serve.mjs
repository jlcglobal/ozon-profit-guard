// Local static server for this site. Every file here is public, so every response gets CORS.
// Hardened against path traversal, null bytes, dotfiles, and non-read HTTP methods.
// Usage: node scripts/serve.mjs [port]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.argv[2] || 8787);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".csv": "text/csv; charset=utf-8",
};

function resolveSafeFile(rawUrl) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(rawUrl || "/").split("?")[0].split("#")[0]);
  } catch {
    return null;
  }
  if (!decoded.startsWith("/") || decoded.includes("\0") || decoded.includes("\\")) return null;
  const relParts = decoded.split("/").filter(Boolean);
  // Allow /.well-known/* per Open Agentic Web spec; block all other dotfiles (.git, .env, etc.).
  if (relParts.some((part, i) => part === ".." || (part.startsWith(".") && !(i === 0 && part === ".well-known")))) {
    return null;
  }
  const target = decoded.endsWith("/") ? `${decoded}index.html` : decoded;
  const resolved = path.resolve(root, `.${target}`);
  const rel = path.relative(root, resolved);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return resolved;
}

http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); res.end("Method Not Allowed"); return; }
  const filePath = resolveSafeFile(req.url);
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404); res.end("Not Found"); return;
  }
  res.writeHead(200, { "Content-Type": mime[path.extname(filePath)] || "application/octet-stream", "Cache-Control": "no-store" });
  if (req.method === "HEAD") { res.end(); return; }
  fs.createReadStream(filePath).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`Serving http://127.0.0.1:${port}/`));
