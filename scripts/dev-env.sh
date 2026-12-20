#!/bin/sh
# 把本机安装的 Node 22 LTS 与 pnpm 9 加入当前 shell 的 PATH。
# 用法： . scripts/dev-env.sh   (bash/zsh 都可以)
ROOT="/Users/a/Documents/deepseek-harness/default-workspace/xwx-psych"
TOOLS="/Users/a/Documents/deepseek-harness/default-workspace/tools"
export PATH="$TOOLS/node-v22/bin:$TOOLS/pnpm-9/bin:$PATH"
export PNPM_HOME="/tmp/pnpm-home9"
export XDG_DATA_HOME="/tmp/xdgdata"
