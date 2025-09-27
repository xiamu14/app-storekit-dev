import { Server } from "socket.io";
import type { Server as HTTPServer } from "http";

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

let io: Server | null = null;
const logs: LogEntry[] = [];
const persistData: PersistData[] = [];

export function initSocketServer(server: HTTPServer): Server {
  if (io) {
    console.log("♻️  Reusing existing Socket.IO server");
    return io;
  }

  console.log("🔧 Creating new Socket.IO server...");

  io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  console.log("📡 Socket.IO server configured with CORS");

  io.on("connection", (socket) => {
    console.log("📱 StoreKit client connected:", socket.id);

    // 发送已有的日志和持久化数据
    console.log(`📤 Sending ${logs.length} existing logs to client`);
    socket.emit("logs", logs);
    console.log(`📤 Sending ${persistData.length} persist items to client`);
    socket.emit("persist-data", persistData);

    // 监听数据变化
    socket.on("log-entry", (entry: LogEntry) => {
      logs.push(entry);
      console.log(`📊 New log entry: [${entry.storeName}] ${entry.action} ${entry.id}`);
      // 广播给所有客户端
      io?.emit("new-log", entry);
    });

    // 监听持久化数据更新
    socket.on("persist-update", (data: PersistData) => {
      const existingIndex = persistData.findIndex(item => item.id === data.id);
      if (existingIndex >= 0) {
        persistData[existingIndex] = data;
      } else {
        persistData.push(data);
      }
      console.log(`💾 Persist data updated: ${data.id}`);
      // 广播给所有客户端
      io?.emit("persist-data-update", data);
    });

    // 监听持久化数据删除
    socket.on("persist-remove", (id: string) => {
      const index = persistData.findIndex(item => item.id === id);
      if (index >= 0) {
        persistData.splice(index, 1);
        console.log(`🗑️  Persist data removed: ${id}`);
        io?.emit("persist-data-remove", id);
      }
    });

    // 监听清除日志
    socket.on("clear-logs", () => {
      logs.length = 0; // 清空数组
      console.log("🧹 Logs cleared");
      io?.emit("logs-cleared");
    });

    socket.on("disconnect", () => {
      console.log("📱 StoreKit client disconnected:", socket.id);
    });
  });

  console.log("✅ Socket.IO server initialized successfully");

  return io;
}

export function getSocketServer(): Server | null {
  return io;
}