import { io, Socket } from "socket.io-client";
import { useEffect, useState } from "react";

export type LogEntry = {
  ts: string;
  action: "create" | "update" | "remove" | "rollback";
  storeName: string;
  id: string;
  data: any;
  commitId?: string;
  storage: "memory" | "persist";
};

export type PersistData = {
  id: string;
  name?: string;
  data: any;
  createdTs: number;
  updatedTs: number;
};

export function useStoreKitDevtools() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [persistData, setPersistData] = useState<PersistData[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    // 从服务器获取 WebSocket 端口或使用环境变量
    const getSocketConfig = async (): Promise<{
      ports: number[];
      ssl: boolean;
      protocol: string;
      hosts: string[];
    }> => {
      // 优先使用环境变量
      const envPort =
        // @ts-ignore
        import.meta.env?.VITE_STOREKIT_WS_PORT ||
        // @ts-ignore
        import.meta.env?.VITE_STOREKIT_PORT;
      if (envPort) {
        const port = parseInt(envPort);
        console.log(`📋 Using socket port from env: ${port}`);
        return {
          ports: [port],
          ssl: false,
          protocol: 'ws',
          hosts: ['localhost']
        };
      }

      // 尝试从多个可能的服务器地址获取配置
      const possibleHosts = [
        'localhost',
        '127.0.0.1',
        // 自动检测当前页面的主机名（如果是 IP）
        ...(window.location.hostname !== 'localhost' &&
            window.location.hostname !== '127.0.0.1'
            ? [window.location.hostname] : [])
      ];

      for (const host of possibleHosts) {
        try {
          const protocol = window.location.protocol;
          const response = await fetch(`${protocol}//${host}:${window.location.port || (protocol === 'https:' ? 443 : 80)}/ws-config`);
          if (response.ok) {
            const config = await response.json();
            if (config.wsPort) {
              console.log(
                `📋 Found server config from ${host}: ${config.wsPort} (${config.protocol || 'ws'})`
              );
              console.log(`📋 Available hosts: ${config.hosts?.join(', ') || 'localhost'}`);
              return {
                ports: [config.wsPort],
                ssl: config.ssl || false,
                protocol: config.protocol || 'ws',
                hosts: config.hosts || [host]
              };
            }
          }
        } catch (error) {
          console.log(`📋 Could not fetch config from ${host}`);
        }
      }

      // 回退到默认配置
      console.log("📋 Using default socket configuration");
      return {
        ports: [3020, 3021, 3022],
        ssl: false,
        protocol: 'ws',
        hosts: ['localhost']
      };
    };

    const initConnection = async () => {
      try {
        const socketConfig = await getSocketConfig();
        const { ports: tryPorts, ssl, protocol } = socketConfig;

        let connectionAttempt = 0;
        let socketConnection: Socket;

        let hostAttempt = 0;
        const { hosts } = socketConfig;

        const tryConnect = () => {
          if (connectionAttempt >= tryPorts.length) {
            if (hostAttempt >= hosts.length - 1) {
              console.error("Could not connect to StoreKit devtools server on any host/port combination");
              return;
            }
            // 尝试下一个 host，重置 port 尝试
            hostAttempt++;
            connectionAttempt = 0;
          }

          const port = tryPorts[connectionAttempt];
          const host = hosts[hostAttempt];
          const socketUrl = `${protocol === 'wss' ? 'https' : 'http'}://${host}:${port}`;

          console.log(`🔌 Attempting to connect to ${socketUrl} (${protocol})`);

          socketConnection = io(socketUrl, {
            transports: ["websocket", "polling"],
            timeout: 3000,
            // 对于 React Native 和 SSL 的特殊配置
            ...(ssl && {
              rejectUnauthorized: false, // 允许自签名证书
              secure: true,
              upgrade: true,
            }),
          });

          let connectionSuccessful = false;

          socketConnection.on("connect", () => {
            connectionSuccessful = true;
            setConnected(true);
            console.log(`Connected to StoreKit devtools server on ${host}:${port}`);
          });

          socketConnection.on("disconnect", () => {
            setConnected(false);
            console.log("Disconnected from StoreKit devtools server");
          });

          socketConnection.on("connect_error", () => {
            if (!connectionSuccessful) {
              console.log(`${host}:${port} failed, trying next...`);
              socketConnection.disconnect();
              connectionAttempt++;
              setTimeout(tryConnect, 500);
            }
          });

          socketConnection.on("logs", (initialLogs: LogEntry[]) => {
            setLogs(initialLogs);
          });

          socketConnection.on(
            "persist-data",
            (initialPersistData: PersistData[]) => {
              setPersistData(initialPersistData);
            }
          );

          socketConnection.on("new-log", (newLog: LogEntry) => {
            setLogs((prev) => [...prev, newLog]);
          });

          socketConnection.on("persist-data-update", (data: PersistData) => {
            setPersistData((prev) => {
              const index = prev.findIndex((item) => item.id === data.id);
              if (index >= 0) {
                const updated = [...prev];
                updated[index] = data;
                return updated;
              }
              return [...prev, data];
            });
          });

          socketConnection.on("persist-data-remove", (id: string) => {
            setPersistData((prev) => prev.filter((item) => item.id !== id));
          });

          socketConnection.on("logs-cleared", () => {
            setLogs([]);
          });

          if (connectionSuccessful || connectionAttempt === 0) {
            setSocket(socketConnection);
          }
        };

        tryConnect();

        cleanup = () => {
          if (socketConnection) {
            socketConnection.disconnect();
          }
        };
      } catch (error) {
        console.error("Error initializing connection:", error);
      }
    };

    // 异步初始化，不阻塞组件渲染
    initConnection();

    return () => {
      if (cleanup) {
        cleanup();
      }
    };
  }, []);

  return {
    socket,
    logs,
    persistData,
    connected,
  };
}
