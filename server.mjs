import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { handleApi } from "./api.mjs";
export function createStorage(path) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS trips (token TEXT PRIMARY KEY, version INTEGER NOT NULL, payload TEXT NOT NULL)",
  );
  return {
    create(key, trip) {
      db.prepare("INSERT INTO trips VALUES (?,1,?)").run(key, JSON.stringify(trip));
    },
    read(key) {
      const row = db.prepare("SELECT version,payload FROM trips WHERE token=?").get(key);
      return row ? { version: row.version, trip: JSON.parse(row.payload) } : null;
    },
    update(key, version, trip) {
      const res = db
        .prepare("UPDATE trips SET version=version+1,payload=? WHERE token=? AND version=?")
        .run(JSON.stringify(trip), key, version);
      return res.changes
        ? "ok"
        : db.prepare("SELECT 1 FROM trips WHERE token=?").get(key)
          ? "conflict"
          : "missing";
    },
    close() {
      db.close();
    },
  };
}
const publicDir = new URL("./public/", import.meta.url);
const files = {
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
  "/core.js": "core.js",
};
const mime = { html: "text/html", js: "text/javascript", css: "text/css" };
export function createApp(storage) {
  return createServer(async (req, res) => {
    try {
      const origin = "http://" + (req.headers.host || "localhost");
      const url = new URL(req.url, origin);
      if (url.pathname.startsWith("/api/")) {
        let body,
          received = 0,
          chunks = [];
        if (req.method !== "GET" && req.method !== "HEAD") {
          for await (const chunk of req) {
            received += chunk.length;
            if (received > 512000) {
              res.writeHead(413);
              res.end();
              return;
            }
            chunks.push(chunk);
          }
          body = Buffer.concat(chunks);
        }
        const result = await handleApi(
          new Request(url, { method: req.method, headers: req.headers, body }),
          storage,
        );
        res.writeHead(result.status, Object.fromEntries(result.headers));
        res.end(Buffer.from(await result.arrayBuffer()));
        return;
      }
      const file = files[url.pathname];
      if (!file) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": mime[file.split(".").at(-1)] + "; charset=utf-8",
        "Cache-Control": "no-cache",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(readFileSync(new URL(file, publicDir)));
    } catch (error) {
      console.error(error);
      if (!res.headersSent) res.writeHead(500);
      res.end("Internal server error");
    }
  });
}
if (process.argv[1] && resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const storage = createStorage(process.env.TRIPSPLIT_DB || "data/trips.sqlite");
  const app = createApp(storage);
  const port = Number(process.env.PORT || 3000),
    host = process.env.HOST || "127.0.0.1";
  app.listen(port, host, () => console.log("TripSplit running at http://" + host + ":" + port));
}
