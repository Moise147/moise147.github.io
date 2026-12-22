import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const PUBLIC_FILES = new Set([
  "/index.html",
  "/data.json",
  "/archive.json",
  "/digest.json",
  "/sources.json",
  "/tema.html",
  "/preferate.html",
  "/preferate.txt",
  "/fav.js",
  "/topics.json",
  "/news_feed.json",
  "/news_archive.txt",
]);

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return next();
  }
  const reqPath = path.posix.normalize(req.path);
  if (PUBLIC_FILES.has(reqPath)) {
    const filePath = path.join(__dirname, reqPath.slice(1));
    if (fs.existsSync(filePath)) {
      res.setHeader("Cache-Control", "no-store");
      return res.sendFile(filePath);
    }
    return res.status(404).end();
  }
  return next();
});

app.use((_req, res) => {
  res.status(404).send("Not found");
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
