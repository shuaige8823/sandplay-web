#!/usr/bin/env node
/**
 * Local replacement for the missing Coze build wrapper
 * (`.cozeproj/scripts/taro-build.cjs`).
 *
 * Usage:
 *   node scripts/taro-build.mjs weapp|web|h5|tt
 *   node scripts/taro-build.mjs preview weapp
 *
 * `web` is mapped to Taro's platform name `h5`.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Use pnpm's generated bin shim: it also sets NODE_PATH to the pnpm hoisted
// modules (e.g. @babel/plugin-proposal-decorators) that Babel needs at runtime.
const taroBin = path.join(root, 'node_modules/.bin/taro');
if (!fs.existsSync(taroBin)) {
  console.error('未找到 node_modules/.bin/taro，请先执行 pnpm install。');
  process.exit(1);
}

let [mode = 'build', platform = 'weapp', ...rest] = process.argv.slice(2);
if (mode !== 'build' && mode !== 'preview') {
  // allow "node scripts/taro-build.mjs weapp"
  rest = [platform, ...rest];
  platform = mode;
  mode = 'build';
}

const platformMap = { web: 'h5', h5: 'h5', weapp: 'weapp', tt: 'tt' };
const taroType = platformMap[platform];
if (!taroType) {
  console.error(`Unsupported platform "${platform}". Use weapp | web | h5 | tt.`);
  process.exit(1);
}

if (mode === 'preview') {
  console.warn('[taro-build] 扣子平台的小程序二维码预览不可用；这里只构建。请用微信开发者工具打开项目预览。');
}

const result = spawnSync(taroBin, ['build', '--type', taroType, ...rest], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: process.env.NODE_ENV || 'production' },
});
process.exit(result.status ?? 1);
