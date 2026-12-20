# 小物件摆台 · 独立 H5 网站

一个独立的小物件摆台网站：输入名字进入大厅 → 新建/加入沙盘（邀请码）→ 3D 房间 → 完成 → 记录、回放、导出。

- 前端：Taro 4 + React 18 + React Three Fiber + three + zustand（H5）
- 后端：NestJS + 原生 WebSocket（`/ws/sandplay`）+ JSON 文件存储
- 数据：每个房间的事件日志（seq），各人撤销各人的（服务端按用户分栈）
- 只记录，不判断：没有评分 / 标签 / 解读

## 本地运行

要求：Node.js **22**（不要用 24）、pnpm 9。

```bash
pnpm install
pnpm dev              # 前端 http://localhost:5181 ，API http://localhost:3100
```

或生产构建：

```bash
pnpm build:web        # → dist-web
pnpm build:server     # → server/dist
pnpm --filter server start:prod   # 同时提供 H5 + /api + /ws，端口 SERVER_PORT
```

production 时 `server` 会在根路径托管 `dist-web/`（同源，不需要额外代理）。

## 环境变量（.env.local）

| 变量 | 说明 |
|---|---|
| `SERVER_PORT` | API 端口，默认 3100 |
| `PORT` | Taro dev 端口，默认 5181 |
| `PROJECT_DOMAIN` | 打包时写死；**本地开发留空**（走相对路径 + Vite 代理）。线上填公网 https 地址，如 `https://sandplay.example.com`，然后重新 build:web |
| `IDENTITY_SECRET` | 登录 token 签名密钥 |

## 部署

1. 一台有公网 IP 的服务器（2 核 2G 足够）+ 已备案域名 + HTTPS 证书
2. `pnpm install && pnpm build:web && pnpm build:server`
3. `.env.local` 里 `PROJECT_DOMAIN=https://你的域名`（然后**重新** `pnpm build:web`）
4. `pnpm --filter server start:prod`（或用 systemd / pm2 常驻），Nginx 反代到 `SERVER_PORT`，并反代 `/ws`
5. 浏览器打开 `https://你的域名/` → 输入名字 → 新建沙盘 → 邀请

> 微信登录（公众号 OAuth）在独立站里默认关闭：现在用「输入名字 + 邀请码」即可。
> 如需恢复，原 `WECHAT_APPID` / `WECHAT_APP_SECRET` 相关代码还在，但需要已认证公众号 + 网页授权域名。

## 数据

- `server/data/sandplay.json`：用户、房间、事件、撤销栈（**部署/升级前请备份**）
- `server/uploads/`：预留（本独立版基本不用）

## 目录

- `src/pages/sandplay` — 大厅（登录、房间列表、创建/加入）
- `src/pages/sandplay-room` — 3D 房间
- `src/pages/sandplay-record` — 记录 / 回放 / 导出
- `src/components/sandplay` — 3D 场景与木偶
- `src/lib/sandplay` — 零件库、room store、socket、replay
- `server/src/sandplay` — 后端房间与事件服务 + WebSocket
