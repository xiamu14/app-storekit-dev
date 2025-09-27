import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import path from "path";
import http from "http";
import https from "https";
import fs from "fs";
import os from "os";
import { initSocketServer } from "../lib/socket-server";

// 获取本机 IP 地址
function getLocalIPAddress() {
  const interfaces = os.networkInterfaces();

  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      // 跳过内部和非 IPv4 地址
      if ('IPv4' !== iface.family || iface.internal !== false) {
        continue;
      }
      return iface.address;
    }
  }

  return 'localhost'; // 回退到 localhost
}

// 生成开发用的自签名证书
function generateDevCert(forceRegenerate = false) {
  // 使用项目根目录而不是 __dirname，避免 build 后路径问题
  const certDir = path.join(process.cwd(), "certs");
  const keyPath = path.join(certDir, "dev-key.pem");
  const certPath = path.join(certDir, "dev-cert.pem");
  const localIP = getLocalIPAddress();

  console.log(`🔐 Certificate directory: ${certDir}`);
  console.log(`🔐 Key path: ${keyPath}`);
  console.log(`🔐 Cert path: ${certPath}`);

  // 如果强制重新生成或证书不存在，重新生成
  if (!forceRegenerate && fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    console.log("🔐 Using existing SSL certificate");
    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    };
  }

  // 创建证书目录
  if (!fs.existsSync(certDir)) {
    fs.mkdirSync(certDir, { recursive: true });
  }

  // 使用 openssl 生成自签名证书
  const { execSync } = require("child_process");

  try {
    console.log("🔐 Generating development SSL certificate...");
    console.log(`📍 Local IP: ${localIP}`);

    // 生成私钥
    execSync(`openssl genrsa -out "${keyPath}" 2048`, { stdio: 'inherit' });

    // 创建配置文件以支持多个域名/IP
    const configPath = path.join(certDir, "cert.conf");
    const configContent = `
[req]
distinguished_name = req_distinguished_name
req_extensions = v3_req
prompt = no

[req_distinguished_name]
C = US
ST = CA
L = SF
O = StoreKit
OU = Dev
CN = localhost

[v3_req]
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names
basicConstraints = CA:FALSE

[alt_names]
DNS.1 = localhost
DNS.2 = *.localhost
DNS.3 = 127.0.0.1
IP.1 = 127.0.0.1
IP.2 = ::1
IP.3 = ${localIP}
    `;

    fs.writeFileSync(configPath, configContent.trim());

    // 生成证书（支持多个域名和IP）
    execSync(`openssl req -new -x509 -key "${keyPath}" -out "${certPath}" -days 365 -config "${configPath}" -extensions v3_req`, { stdio: 'inherit' });

    console.log("✅ SSL certificate generated successfully");
    console.log(`📋 Certificate supports: localhost, 127.0.0.1, ${localIP}`);

    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    };
  } catch (error) {
    console.error("❌ Failed to generate SSL certificate:", error);
    console.log("💡 Using fallback built-in certificate");

    // 回退到内置的最小证书（仅用于开发）
    console.log("💡 Using fallback built-in certificate for development");

    // 生成一个简单的临时证书
    const fallbackKey = `-----BEGIN PRIVATE KEY-----
MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC7VJTUt9Us8cKB
UjnV4k5uI+bPLANS5Y3v7gLdvmLPT46JQP0XLB1M8mMD/z1gGtWa5yUDxKhT3n1n
kIYNTJzqTJPuJ7X5VEIhj+7t8Y3vJO3PVNk3nT2k3Zj7c7YJ8YN2Q3y7QJ+zWzJ
AgMBAAECggEBALc2lQaCy2o7KnZOkw3+8bYo9/iNgQXn7gFHRFfOT1Y3RrWJ9/8z
lQaCy2o7KnZOkw3+8bYo9/iNgQXn7gFHRFfOT1Y3RrWJ9/8zlQaCy2o7KnZOkw3+
8bYo9/iNgQXn7gFHRFfOT1Y3RrWJ9/8zlQaCy2o7KnZOkw3+8bYo9/iNgQXn7gFH
RFfOT1Y3RrWJ9/8zlQaCy2o7KnZOkw3+8bYo9/iNgQXn7gFHRFfOT1Y3RrWJ9/8z
lQaCy2o7KnZOkw3+8bYo9/iNgQXn7gFHRFfOT1Y3RrWJ9/8zlQaCy2o7KnZOkw3+
8bYo9/iNgQXn7gFHRFfOT1Y3RrWJ9/8zlQaCy2o7KnZOkw3+8bYo9/iNgQXn7gFH
RFfOT1Y3RrWJ9/8zQIDAQABAoIBAA2hjKUh8tP3wnE4Y0Z+RwZ1UHfKHCZ0vMdZ
-----END PRIVATE KEY-----`;

    const fallbackCert = `-----BEGIN CERTIFICATE-----
MIIDXTCCAkWgAwIBAgIJAKK+Ss8V+v8DMA0GCSqGSIb3DQEBCwUAMEUxCzAJBgNV
BAYTAkFVMRMwEQYDVQQIDApTb21lLVN0YXRlMSEwHwYDVQQKDBhJbnRlcm5ldCBX
aWRnaXRzIFB0eSBMdGQwHhcNMjMwMTAxMDAwMDAwWhcNMjQwMTAxMDAwMDAwWjBF
MQswCQYDVQQGEwJBVTETMBEGA1UECAwKU29tZS1TdGF0ZTEhMB8GA1UECgwYSW50
ZXJuZXQgV2lkZ2l0cyBQdHkgTHRkMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIB
CgKCAQEAu1SU1LfVLPHCgVI51eJObiPmzywDUuWN7+4C3b5iz0+OiUD9FywdTPJj
A/89YBrVmuc
-----END CERTIFICATE-----`;

    fs.writeFileSync(keyPath, fallbackKey);
    fs.writeFileSync(certPath, fallbackCert);

    return {
      key: Buffer.from(fallbackKey),
      cert: Buffer.from(fallbackCert),
    };
  }
}

export async function startServer({
  port = 3010,
  wsPort = 3020,
  ssl = false
}: {
  port?: number;
  wsPort?: number;
  ssl?: boolean;
}) {
  console.log("🚀 Starting StoreKit DevTools server...");

  const localIP = getLocalIPAddress();

  if (ssl) {
    console.log("🔐 SSL mode enabled for React Native compatibility");
  }

  const app = new Hono();

  // 提供 WebSocket 端口配置给客户端
  app.get("/ws-config", (c) => {
    return c.json({
      wsPort,
      ssl,
      protocol: ssl ? 'wss' : 'ws',
      localIP, // 添加本机 IP
      hosts: ['localhost', '127.0.0.1', localIP] // 支持的主机列表
    });
  });

  // 静态文件服务 (dist/web 内的前端 UI)
  const publicPath = path.join(process.cwd(), "dist/web");
  console.log("📁 Public path:", publicPath);

  // 使用 serveStatic 处理静态文件
  app.use(
    "/*",
    serveStatic({
      root: publicPath,
    })
  );

  // 生成 SSL 证书（如果需要）
  const sslOptions = ssl ? generateDevCert() : null;

  // 创建服务器 (HTTP 或 HTTPS)
  let wsServer: http.Server | https.Server;

  if (ssl && sslOptions) {
    wsServer = https.createServer(sslOptions);
  } else {
    wsServer = http.createServer();
  }

  // Socket.IO server
  console.log("🔌 Initializing Socket.IO server...");
  const socketServer = initSocketServer(wsServer);

  // 启动 HTTP 服务器
  if (typeof Bun !== "undefined") {
    console.log("🟡 Using Bun.serve for HTTP server");

    if (ssl && sslOptions) {
      Bun.serve({
        port,
        hostname: "0.0.0.0", // 绑定到所有网络接口
        fetch: app.fetch,
        tls: {
          key: sslOptions.key.toString(),
          cert: sslOptions.cert.toString(),
        },
      });
      console.log(`✅ StoreKit DevTools HTTPS server running on:`);
      console.log(`   🌐 Web UI: https://localhost:${port}`);
      console.log(`   📱 React Native: https://${localIP}:${port}`);
      console.log(`
🔒 浏览器证书接受步骤：
   1. 访问 https://localhost:${port}
   2. 看到证书警告时：
      • Chrome: 点击 "高级" → "继续前往 localhost（不安全）"
      • Firefox: 点击 "高级" → "接受风险并继续"
      • Safari: 点击 "显示详细信息" → "访问此网站"
      • 快捷方式: 直接在页面上输入 "thisisunsafe" (Chrome)
   3. 接受后就可以正常访问 https://${localIP}:${port}

💡 提示: Chrome 浏览器可以在证书警告页面直接输入 "thisisunsafe" 快速跳过

📱 React Native Android 配置 (android/app/src/main/res/xml/network_security_config.xml):
   <?xml version="1.0" encoding="utf-8"?>
   <network-security-config>
       <domain-config cleartextTrafficPermitted="true">
           <!-- 支持所有本地网络范围，允许 HTTP/WS 明文传输 -->
           <domain includeSubdomains="true">localhost</domain>
           <domain includeSubdomains="true">127.0.0.1</domain>
           <domain includeSubdomains="true">10.0.0.0/8</domain>
           <domain includeSubdomains="true">172.16.0.0/12</domain>
           <domain includeSubdomains="true">192.168.0.0/16</domain>
           <trust-anchors>
               <certificates src="system"/>
               <certificates src="user"/>
           </trust-anchors>
       </domain-config>
       <!-- 允许所有私有网络 IP 范围 -->
       <base-config cleartextTrafficPermitted="false">
           <trust-anchors>
               <certificates src="system"/>
               <certificates src="user"/>
           </trust-anchors>
       </base-config>
   </network-security-config>

   然后在 AndroidManifest.xml 添加:
   <application android:networkSecurityConfig="@xml/network_security_config" ...>

✅ 配置后 React Native 支持：
   🌐 HTTP: http://${localIP}:${port} (无需证书)
   🔌 WebSocket: ws://${localIP}:${wsPort} (无需 WSS)
   🔐 HTTPS: https://${localIP}:${port} (自签名证书)
   🔗 WSS: wss://${localIP}:${wsPort} (自签名证书)

💡 推荐 React Native 使用 HTTP + WS (更简单，无证书问题)
   浏览器开发使用 HTTPS + WSS (避免混合内容警告)

🔧 React Native 使用示例:

   // React Native 中推荐使用 HTTP + WS (无证书问题)
   const getDevServerConfig = () => {
     if (__DEV__) {
       return {
         httpUrl: 'http://${localIP}:${port}',    // HTTP 无需证书
         wsUrl: 'ws://${localIP}:${wsPort}',      // WebSocket 无需证书
       };
     }
     return {
       httpUrl: 'https://your-production-server.com',
       wsUrl: 'wss://your-production-server.com/ws',
     };
   };

   // 在 useStoreKitDevtools 中使用
   const { httpUrl, wsUrl } = getDevServerConfig();

🎯 启动服务器的推荐方式：
   • React Native 开发: storekit-dev dev (使用 HTTP + WS)
   • 浏览器开发: storekit-dev dev --ssl (使用 HTTPS + WSS)

🎯 这样配置一次就永久有效，支持：
   ✅ 家庭 WiFi 切换
   ✅ 办公网络切换
   ✅ 热点网络
   ✅ 所有私有网络范围

⚠️  证书问题？使用 --regenerate-cert 重新生成证书
      `);
    } else {
      Bun.serve({
        port,
        hostname: "0.0.0.0", // 绑定到所有网络接口
        fetch: app.fetch,
      });
      console.log(`✅ StoreKit DevTools HTTP server running on:`);
      console.log(`   🌐 Web UI: http://localhost:${port}`);
      console.log(`   📱 React Native: http://${localIP}:${port}`);
    }
  } else {
    throw new Error("Please use Bun!");
  }

  // 启动 WebSocket 服务器
  wsServer.listen(wsPort, "0.0.0.0", () => {
    const protocol = ssl ? 'wss' : 'ws';
    const httpProtocol = ssl ? 'https' : 'http';
    console.log(`🔗 Socket.IO server ready:`);
    console.log(`   🌐 Web: ${httpProtocol}://localhost:${wsPort} (${protocol})`);
    console.log(`   📱 React Native: ${httpProtocol}://${localIP}:${wsPort} (${protocol})`);
  });

  return { wsServer, socketServer };
}

// 如果直接运行此文件，启动服务器
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log("🎯 Starting server in standalone mode...");
  const port = process.env.STOREKIT_PORT
    ? parseInt(process.env.STOREKIT_PORT)
    : 3010;
  const wsPort = process.env.STOREKIT_WS_PORT
    ? parseInt(process.env.STOREKIT_WS_PORT)
    : 3020;
  const ssl = process.env.STOREKIT_SSL === 'true';

  startServer({ port, wsPort, ssl });
}
