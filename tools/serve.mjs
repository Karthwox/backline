#!/usr/bin/env node
// Serves a site folder on this computer with the same headers as _headers gives it online. Usage: node tools/serve.mjs dist/tide 8086
import http from "node:http"; import path from "node:path"; import { readFile, realpath } from "node:fs/promises"; import { pathToFileURL } from "node:url";
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".txt": "text/plain; charset=utf-8", ".hocon": "text/plain; charset=utf-8" };
export async function serve(folder, port, host = "localhost") {
  const root = await realpath(folder);
  const server = http.createServer(async (q, r) => {
    const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }; if (q.method === "OPTIONS") return r.writeHead(204, { ...cors, "Access-Control-Allow-Methods": "GET, HEAD", "Access-Control-Allow-Headers": "*" }).end(); if (q.method !== "GET" && q.method !== "HEAD") return r.writeHead(405, cors).end();
    try { let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html"; const file = await realpath(path.join(root, p)); if (!file.startsWith(root + path.sep) || p.split("/").some((x) => x.startsWith(".") && x !== ".well-known")) throw 0; const body = await readFile(file); r.writeHead(200, { ...cors, "Content-Type": TYPE[path.extname(file).toLowerCase()] || "application/octet-stream", ...(p === "/runtime/sandbox-worker.js" ? { "Content-Security-Policy": "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'" } : {}) }); r.end(q.method === "HEAD" ? undefined : body); } catch { r.writeHead(404, { ...cors, "Content-Type": "text/plain" }).end("Not found"); }
  });
  return new Promise((ok, no) => server.once("error", no).listen(port, host, () => ok(server)));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const [, , folder, port = "8086"] = process.argv; if (!folder) { console.error("Usage: node tools/serve.mjs <folder> [port]"); process.exit(1); } await serve(folder, +port); console.log(`Open http://localhost:${port}`); }
