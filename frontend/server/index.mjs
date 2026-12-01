import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { connectToDatabricks } from "./databricks.mjs";
import { readMonitorData } from "./gold.mjs";
import { createGenieHandler } from "./genie.mjs";

const dist = new URL("../dist/", import.meta.url);
const genie = createGenieHandler();
const cancellation = createGenieHandler({ cancellation: true });
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

const server = createServer(async (req, res) => {
  const path = req.url?.split("?")[0];
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (path === "/api/genie" || path === "/api/cancellation") {
    try {
      await (path === "/api/genie" ? genie : cancellation)(req, res, new URL(req.url, "http://localhost"));
    } catch (error) {
      console.error("Could not handle Genie request:", error.message);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify({ error: "Ask AI couldn’t process the request. Try again." }));
      } else {
        res.end();
      }
    }
    return;
  }
  if (req.method !== "GET") {
    res.writeHead(405, { Allow: "GET" }).end();
    return;
  }

  if (path === "/api/monitor") {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    try {
      const { request, warehouseId } = await connectToDatabricks();
      res.end(JSON.stringify(await readMonitorData(request, warehouseId)));
    } catch (error) {
      console.error("Monitor data unavailable:", error.message);
      res.writeHead(503).end(JSON.stringify({ error: "Subscription data is temporarily unavailable." }));
    }
    return;
  }

  // Vite emits index.html and flat, content-hashed assets.
  const file = path === "/" ? "index.html" : path?.match(/^\/(assets\/[\w.-]+\.(?:js|css))$/)?.[1];
  if (!file) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL(file, dist));
    res.writeHead(200, { "Content-Type": mime[extname(file)] }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});

const appPort = process.env.DATABRICKS_APP_PORT;
const port = Number(appPort ?? process.env.PORT ?? 8000);
server.listen(port, appPort ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`Monitor server listening on port ${port}`);
});
