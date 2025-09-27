import React from "react";
import {
  useStoreKitDevtools,
  LogEntry,
  PersistData,
} from "./hooks/useStoreKitDevtools";
import { useState, useMemo } from "react";

function LogsPanel() {
  const { logs, connected } = useStoreKitDevtools();
  const [displayLogs, setDisplayLogs] = useState<LogEntry[]>([]);
  const [nameFilter, setNameFilter] = useState("");
  const [idFilter, setIdFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [expandedLogs, setExpandedLogs] = useState<Set<number>>(new Set());

  // 同步服务器日志到显示日志
  React.useEffect(() => {
    setDisplayLogs(logs);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return displayLogs
      .filter((log) => {
        if (
          nameFilter &&
          !log.storeName.toLowerCase().includes(nameFilter.toLowerCase())
        ) {
          return false;
        }
        if (
          idFilter &&
          !log.id.toLowerCase().includes(idFilter.toLowerCase())
        ) {
          return false;
        }
        if (actionFilter && log.action !== actionFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()); // 按时间降序排序
  }, [displayLogs, nameFilter, idFilter, actionFilter]);

  const formatLogEntry = (log: LogEntry, index: number) => {
    const date = new Date(log.ts);
    const timestamp =
      date.toLocaleString() +
      "." +
      date.getMilliseconds().toString().padStart(3, "0");
    const isExpanded = expandedLogs.has(index);
    const dataStr = JSON.stringify(log.data, null, isExpanded ? 2 : 0);

    const toggleExpand = () => {
      const newExpanded = new Set(expandedLogs);
      if (isExpanded) {
        newExpanded.delete(index);
      } else {
        newExpanded.add(index);
      }
      setExpandedLogs(newExpanded);
    };

    return (
      <div className="border-b-2 border-gray-500 pb-3 mb-3 last:border-b-0 last:pb-3 last:mb-0 bg-gray-800/30 p-3 rounded">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className="text-cyan-400 font-mono text-xs">[{timestamp}]</span>
          <span className="text-yellow-400 font-bold">[{log.storeName}]</span>
          <span className="text-purple-400 font-mono">[{log.id}]</span>
          <span
            className={`font-bold px-2 py-1 rounded text-xs ${
              log.action === "create"
                ? "bg-green-600 text-white"
                : log.action === "update"
                ? "bg-blue-600 text-white"
                : log.action === "remove"
                ? "bg-red-600 text-white"
                : "bg-gray-600 text-white"
            }`}
          >
            {log.action.toUpperCase()}
          </span>
          <span
            className={`px-2 py-1 rounded text-xs ${
              log.storage === "persist"
                ? "bg-orange-600 text-white"
                : "bg-gray-700 text-gray-300"
            }`}
          >
            {log.storage}
          </span>
        </div>
        <div className="flex items-center gap-2 mb-2">
          <button
            onClick={toggleExpand}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              isExpanded ? "bg-blue-600" : "bg-gray-600"
            }`}
          >
            <span
              className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                isExpanded ? "translate-x-5" : "translate-x-1"
              }`}
            />
          </button>
          <span className="text-xs text-gray-400">
            {isExpanded ? "展开" : "收起"}
          </span>
        </div>
        <pre
          className={`text-green-300 font-mono text-sm p-2 rounded  ${
            isExpanded ? "" : "whitespace-pre-wrap break-words"
          }`}
        >
          {dataStr}
        </pre>
        {log.commitId && (
          <div className="text-gray-400 text-xs mt-1">
            commitId:{" "}
            <span className="text-pink-400 font-mono">{log.commitId}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-shrink-0 mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
        <h2 className="text-xl font-bold mb-3">StoreKit 日志</h2>
        <div className="flex justify-between items-center gap-3 mb-3">
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="筛选 store name..."
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              className="px-3 py-1 border rounded text-sm"
            />
            <input
              type="text"
              placeholder="筛选 ID..."
              value={idFilter}
              onChange={(e) => setIdFilter(e.target.value)}
              className="px-3 py-1 border rounded text-sm"
            />
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3 py-1 border rounded text-sm"
            >
              <option value="">所有操作</option>
              <option value="create">create</option>
              <option value="update">update</option>
              <option value="remove">remove</option>
              <option value="rollback">rollback</option>
            </select>
          </div>
          <button
            onClick={() => setDisplayLogs([])}
            className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm rounded transition-colors"
          >
            Clear
          </button>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`w-3 h-3 rounded-full ${
              connected ? "bg-green-500" : "bg-red-500"
            }`}
          ></div>
          <span className="text-sm text-gray-600">
            {connected ? "已连接" : "未连接"} | 共 {filteredLogs.length} 条日志
          </span>
        </div>
      </div>

      <div className="flex-1 bg-gray-900 text-white p-4 rounded-lg overflow-y-auto scrollbar-thin">
        {filteredLogs.length === 0 ? (
          <div className="text-gray-500">暂无日志数据...</div>
        ) : (
          <div className="space-y-2">
            {filteredLogs.map((log, index) => (
              <div key={index}>{formatLogEntry(log, index)}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PersistPanel() {
  const { persistData, connected } = useStoreKitDevtools();

  return (
    <div className="flex flex-col h-full">
      <div className="flex-shrink-0 mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
        <h2 className="text-xl font-bold mb-3">持久化数据</h2>
        <div className="flex items-center gap-2">
          <div
            className={`w-3 h-3 rounded-full ${
              connected ? "bg-green-500" : "bg-red-500"
            }`}
          ></div>
          <span className="text-sm text-gray-600">
            {connected ? "已连接" : "未连接"} | 共 {persistData.length} 条数据
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {persistData.length === 0 ? (
          <div className="text-gray-500 text-center py-8">
            暂无持久化数据...
          </div>
        ) : (
          <div className="space-y-3">
            {persistData
              .sort(
                (a, b) =>
                  new Date(b.createdTs).getTime() -
                  new Date(a.createdTs).getTime()
              )
              .map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg p-4 bg-white dark:bg-gray-900"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className="font-mono text-sm bg-blue-100 dark:bg-blue-900 px-2 py-1 rounded">
                        {item.id}
                      </span>
                      {item.name && (
                        <span className="ml-2 text-sm text-gray-600">
                          {item.name}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      {new Date(item.updatedTs).toLocaleString()}
                    </div>
                  </div>
                  <pre className="bg-gray-100 dark:bg-gray-800 p-3 rounded text-sm overflow-auto">
                    {JSON.stringify(item.data, null, 2)}
                  </pre>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <div className="min-h-screen p-4 bg-gray-100 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-center mb-6">
          StoreKit DevTools
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-[calc(100vh-10rem)]">
            <LogsPanel />
          </div>
          <div className="h-[calc(100vh-10rem)]">
            <PersistPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
