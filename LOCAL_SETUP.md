# 本地开发与上线说明（脱离扣子之后）

这个项目原来由扣子编程生成，已在 2026-12-19 做过「脱离扣子」改造：
不再依赖 `coze-coding-dev-sdk`，AI 聊天和文件存储改为项目自带的实现。
本文件说明怎么在本机跑起来、怎么配模型、怎么进微信开发者工具。

## 1. 本机环境（已经装好）

- **Node 22 LTS**：`../tools/node-v22`（官方安装包，直接解压，未装到系统全局）
- **pnpm 9.15.9**：`../tools/pnpm-9`
- 依赖已安装：`node_modules/`（约 900 MB）

> 必须用这个 Node 22 跑 Taro。用 DSH 自带的 Node 会报 SWC 原生模块
> `different Team IDs` 加载失败（macOS 代码签名限制）。
> 建议把下面的环境脚本在每次开新终端时先 source 一下。

```bash
cd /Users/a/Documents/deepseek-harness/default-workspace/xwx-psych
. scripts/dev-env.sh        # 把 Node 22 / pnpm 9 加进 PATH
```

如果以后在别的电脑上重新搭环境：装 Node 22 LTS + pnpm 9，然后在项目目录
`pnpm install`（会自动跑 `weapp-tw patch`）。

## 2. 环境变量

项目根目录的 `.env.local` 保存本地配置（已在 `.gitignore`，不会提交）。
模板见 `.env.example`。关键项：

| 变量 | 说明 |
| --- | --- |
| `SERVER_PORT` | NestJS 后端端口，本地默认 3000 |
| `PORT` | H5 开发服务器端口，本地用 5173（macOS 的 5000 被 AirPlay 占用） |
| `PROJECT_DOMAIN` | 前端请求的 API 根地址，本地 `http://localhost:3000`，上线改成 `https://你的域名` |
| `IDENTITY_SECRET` | 登录 token 签名密钥，上线必须换随机长串 |
| `ADMIN_PASSCODE` | 管理后台口令，本地是 `ADMIN-2026`，上线必须改 |
| `LLM_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY` | AI 聊天用的 OpenAI 兼容接口 |
| `LLM_TIMEOUT_MS` | 模型请求超时，默认 60000 |
| `STORAGE_DIR` | 上传文件目录（相对 server 运行目录），默认 `uploads` |
| `PUBLIC_BASE_URL` | 文件访问域名；不填则用 `PROJECT_DOMAIN` |

### 配置 AI 聊天（二选一，拿到 key 后填进 `.env.local`）

DeepSeek：

```dotenv
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat
LLM_API_KEY=sk-你的key
```

火山方舟：

```dotenv
LLM_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
LLM_MODEL=ep-你的推理接入点ID
LLM_API_KEY=你的key
```

改完重启后端（`pnpm dev` 会自动 watch，但改 .env.local 需要手动重开一次）。
没配 key 时聊天接口会返回提示文案「AI 聊天服务还没有配置好…」，不是报错。

## 3. 本地运行

```bash
. scripts/dev-env.sh
pnpm dev
```

- H5 预览：<http://localhost:5173>
- 后端：<http://localhost:3000>（全局前缀 `/api`）
- H5 的 `/api` 由 Vite 代理到后端

只启动一个：

```bash
pnpm dev:web       # 仅 H5
pnpm dev:server    # 仅后端
```

演示口令（来自 `server/data/passcodes.json`，上线前要换成自己的）：

| 身份 | 口令 |
| --- | --- |
| 带督（sdd） | SDD-2026 |
| 三导（sd） | SAND-2026 |
| 弟子（dz） | DZ-2026 |

管理后台口令：`.env.local` 里的 `ADMIN_PASSCODE`（当前为 `ADMIN-2026`）。

## 4. 构建

```bash
pnpm build          # lint + tsc + H5 + 微信小程序 + 后端，全部一起过
pnpm build:weapp    # 微信小程序 → dist/
pnpm build:web      # H5 → dist-web/
pnpm build:server   # NestJS → server/dist/
pnpm tsc
pnpm lint:build
```

`package.json` 里原来指向 `.cozeproj/scripts/taro-build.cjs` 的命令（这个目录
没有随源码一起导出）已经换成项目自带的 `scripts/taro-build.mjs`。

## 5. 进微信开发者工具（上架前的本地验证）

1. `pnpm build:weapp` 生成 `dist/`。
2. 打开「微信开发者工具」→ 导入项目 → 目录选**项目根目录** `xwx-psych`
   （根目录的 `project.config.json` 已把 `miniprogramRoot` 指向 `./dist`）。
3. 现在的 appid 是 `touristappid`（游客模式）。正式开发时把根目录
   `project.config.json` 的 `appid` 改成你自己的小程序 AppID。
4. 本地联调：在开发者工具右上角「详情 → 本地设置」勾选「不校验合法域名…」，
   并保持 `pnpm dev:server` 在本机 3000 端口运行。手机预览连不到 localhost 时，
   打开「真机调试」或把 `PROJECT_DOMAIN` 换成电脑的局域网 IP。
5. 点「上传」之前记得先拉到最新 `pnpm build:weapp` 的结果。

## 6. 上线还需要做的事（需要你提供）

- **微信小程序 AppID**：没注册的话先在 <https://mp.weixin.qq.com> 注册并完成备案。
- **后端服务器 + HTTPS 域名**：微信要求请求域名是 HTTPS 且已 ICP 备案；
  在公众平台「开发管理 → 服务器域名 → request 合法域名」里填后端域名。
- **`PROJECT_DOMAIN=https://你的后端域名`**，在服务器上把 `.env.local` 的
  `IDENTITY_SECRET`、`ADMIN_PASSCODE` 改掉，再 `pnpm build:server` 后启动
  `pnpm --filter server start:prod`。
- 服务器上持久化的目录：`server/data/`（JSON 数据）、`server/uploads/`（上传文件）。
- 把 `.env.local` 里的 `PROJECT_DOMAIN` 配好后重新 `pnpm build:weapp` 再上传。
- 建议补的内容安全（微信 `msgSecCheck`）和 AI/心理类目相关的审核材料。

## 7. 旧扣子对象存储里的文件（源码包里没有）

下面这些 key 存在原扣子对象存储，zip 里没有对应文件。缺的封面现在会自动
回退为色块占位，不影响构建；要恢复原图请在管理后台重新上传，或从扣子下载后
放进 `server/uploads/` 同名路径：

- `course/cover-sdd_add51149.png`、`cover-sd_760cf6a6.png`、`cover-dz_a4df97eb.png`、
  `cover-xy_a0eab5c8.png`、`cover-ds_745b1f28.png`、`cover-qa_4af90a03.png`
- `course/xiaowu-mascot_6ad4c64e.png`、`course/desk-purple_dec92115.jpg`
- `course-resources/file_13b6b93a.pdf`（带督 A 栏目的附件）
