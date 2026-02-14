#!/usr/bin/env node
import { createMain } from "@topazlabs/shared";
import { createServer } from "./server.js";

createMain(createServer).catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});

