// Zero-dependency server: static files + a same-origin proxy for the
// GradBuddy Plan API. The proxy exists because the API asks automated
// clients to send their own User-Agent (Cloudflare 403s some defaults)
// and CORS is undocumented.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT) || 8791;
const PLAN_API = process.env.GRADBUDDY_PLAN_API || "https://plan.gradbuddy.io/v1/plan";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

async function proxyPlan(req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const upstream = await fetch(PLAN_API, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "KnapsackCampus/0.1 (Cosmo Hacks 2026)",
    },
    body: Buffer.concat(chunks),
  });
  const text = await upstream.text();
  res.writeHead(upstream.status, { "content-type": "application/json" });
  res.end(text);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/plan" && req.method === "POST") {
      return await proxyPlan(req, res);
    }
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) throw new Error("outside root");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found");
  }
});

server.listen(PORT, () => {
  console.log(`Knapsack Campus listening on http://127.0.0.1:${PORT}`);
});
