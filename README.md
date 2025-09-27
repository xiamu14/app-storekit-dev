# StoreKit DevTools

StoreKit DevTools 是一个用于监控和调试 StoreKit 数据变化的开发工具，支持 Web 和 React Native 应用。

## 功能特性

- 🔍 实时监控 StoreKit 数据变化日志
- 💾 查看持久化数据内容
- 🌐 支持 Web 浏览器开发
- 📱 支持 React Native 开发调试
- 🔒 支持 HTTP/HTTPS 和 WS/WSS 协议
- 🎯 自动 IP 检测，无需手动配置

## 快速开始

### 安装

```bash
npm install @storekit/devtools
# 或
yarn add @storekit/devtools
# 或
bun add @storekit/devtools
```

### 启动服务器

```bash
# Web 浏览器开发 (推荐 HTTPS)
storekit-dev dev --ssl

# React Native 开发 (推荐 HTTP)
storekit-dev dev

# 自定义端口
storekit-dev dev --port 3010 --wsPort 3020

# 重新生成 SSL 证书
storekit-dev dev --ssl --regenerate-cert
```

## 浏览器使用

### HTTPS 证书接受步骤

1. 访问 `https://localhost:3010`
2. 看到证书警告时：
   - **Chrome**: 点击 "高级" → "继续前往 localhost（不安全）"
   - **Firefox**: 点击 "高级" → "接受风险并继续"
   - **Safari**: 点击 "显示详细信息" → "访问此网站"
   - **快捷方式**: Chrome 中直接输入 `thisisunsafe`

3. 接受证书后即可正常访问本机 IP 地址

## React Native 配置

### Android 网络安全配置

创建文件 `android/app/src/main/res/xml/network_security_config.xml`：

```xml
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
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system"/>
            <certificates src="user"/>
        </trust-anchors>
    </base-config>
</network-security-config>
```

然后在 `android/app/src/main/AndroidManifest.xml` 中添加：

```xml
<application android:networkSecurityConfig="@xml/network_security_config" ...>
```

### React Native 代码示例

```javascript
// React Native 中推荐使用 HTTP + WS (无证书问题)
const getDevServerConfig = () => {
  if (__DEV__) {
    return {
      httpUrl: 'http://192.168.1.10:3010',    // HTTP 无需证书
      wsUrl: 'ws://192.168.1.10:3020',        // WebSocket 无需证书
    };
  }
  return {
    httpUrl: 'https://your-production-server.com',
    wsUrl: 'wss://your-production-server.com/ws',
  };
};

// 在 useStoreKitDevtools 中使用
const { httpUrl, wsUrl } = getDevServerConfig();
```

## 支持的协议

### React Native 支持

✅ **HTTP**: `http://192.168.1.10:3010` (无需证书，推荐)
✅ **WebSocket**: `ws://192.168.1.10:3020` (无需证书，推荐)
✅ **HTTPS**: `https://192.168.1.10:3010` (需要自签名证书)
✅ **WSS**: `wss://192.168.1.10:3020` (需要自签名证书)

### 网络范围支持

配置一次后永久有效，支持：

- 🏠 **10.x.x.x** - 家庭/办公网络
- 🏢 **172.16.x.x - 172.31.x.x** - 企业网络
- 📱 **192.168.x.x** - 常见家庭网络
- 🔄 **动态 IP 分配** - 自动适应

## 推荐使用方式

| 开发环境 | 命令 | 协议 | 优势 |
|---------|------|------|------|
| React Native | `storekit-dev dev` | HTTP + WS | 简单，无证书问题 |
| Web 浏览器 | `storekit-dev dev --ssl` | HTTPS + WSS | 避免混合内容警告 |

## 命令行选项

```bash
storekit-dev dev [options]

Options:
  -p, --port <port>     HTTP 服务器端口 (默认: 3010)
  --wsPort <wsPort>     WebSocket 服务器端口 (默认: 3020)
  --ssl                 启用 HTTPS/WSS (React Native Android 兼容)
  --regenerate-cert     强制重新生成 SSL 证书
  --no-open            不自动打开浏览器
  -h, --help           显示帮助信息
```

## 特性说明

### 实时日志监控
- 监控所有 StoreKit 数据变化
- 支持按 store name、ID、操作类型筛选
- 时间戳精确到毫秒
- 可展开/收起 JSON 数据

### 持久化数据查看
- 查看所有持久化存储的数据
- 实时同步数据变化
- 支持 JSON 格式化显示

### 自动网络检测
- 自动检测本机 IP 地址
- 智能选择可用的服务器配置
- 支持多网络环境切换

## 故障排除

### 无法连接服务器
1. 确保服务器正在运行
2. 检查端口是否被占用
3. 验证防火墙设置
4. React Native 确保已配置网络安全策略

### 证书问题
1. 使用 `--regenerate-cert` 重新生成证书
2. 确保在浏览器中接受了证书
3. React Native 推荐使用 HTTP 模式避免证书问题

### IP 地址变化
配置了网络安全策略后，无需手动修改，自动支持所有私有网络范围。

## 开发

```bash
# 开发模式
npm run dev

# 构建
npm run build

# 代码检查
npm run lint

# 代码格式化
npm run format
```

## 技术栈

- **服务器**: Bun + Hono + Socket.IO
- **客户端**: React + Vite + TailwindCSS
- **构建工具**: TypeScript + Biome