import "dotenv/config";
import { existsSync } from "node:fs";
import { createServer as createViteServer } from "vite";
import { createApp } from "./app";

const port = Number(process.env.PORT ?? 5173);
const host = process.env.HOST ?? "127.0.0.1";
const app = createApp();

if (process.env.NODE_ENV === "production" && existsSync("dist/client")) {
  const express = await import("express");
  app.use(express.default.static("dist/client"));
} else {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa"
  });
  app.use(vite.middlewares);
}

app.listen(port, host, () => {
  console.log(`Xiaoyuzhou Transcript running at http://${host}:${port}`);
});
