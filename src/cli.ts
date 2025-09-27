#!/usr/bin/env node

import { Command } from "commander";
import { startServer } from "./server";

const program = new Command();

program.name("storekit").description("StoreKit DevTools CLI").version("0.1.0");

program
  .command("dev")
  .description("Start the StoreKit development server")
  .option("-p, --port <port>", "Port to run the HTTP server on", "3010")
  .option("--wsPort <wsPort>", "Port to run the WebSocket server on", "3020")
  .option("--ssl", "Enable HTTPS/WSS for React Native compatibility")
  .option("--no-open", "Do not open browser automatically")
  .option("--regenerate-cert", "Force regenerate SSL certificate")
  .action(async (options) => {
    try {
      // 如果要重新生成证书，先删除现有证书
      if (options.regenerateCert && options.ssl) {
        const fs = require("fs");
        const path = require("path");
        const certDir = path.join(process.cwd(), "certs");
        const keyPath = path.join(certDir, "dev-key.pem");
        const certPath = path.join(certDir, "dev-cert.pem");

        if (fs.existsSync(keyPath)) fs.unlinkSync(keyPath);
        if (fs.existsSync(certPath)) fs.unlinkSync(certPath);
        console.log("🗑️  Removed existing certificates");
      }

      await startServer({
        port: parseInt(options.port),
        wsPort: parseInt(options.wsPort),
        ssl: options.ssl,
      });
    } catch (error) {
      console.error("Failed to start dev server:", error);
      process.exit(1);
    }
  });

program.parse();
