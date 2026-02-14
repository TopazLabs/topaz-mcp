#!/usr/bin/env node
import { createMain } from "./lib/create-main.js";
import { createServer } from "./server.js";

createMain(createServer).catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
