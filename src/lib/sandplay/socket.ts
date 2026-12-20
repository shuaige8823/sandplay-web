/** 沙盘房间 WebSocket 单例（H5） */
let socket: WebSocket | null = null;
let counter = 0;

export const sandplaySocket = {
  attach(ws: WebSocket | null) {
    socket = ws;
  },
  send(msg: unknown): boolean {
    if (!socket || socket.readyState !== 1) return false;
    socket.send(JSON.stringify(msg));
    return true;
  },
  cmd(cmd: unknown): string {
    const clientOpId = `c-${Date.now()}-${counter++}`;
    this.send({ type: 'cmd', clientOpId, cmd });
    return clientOpId;
  },
  lock(instanceId: string, on: boolean) {
    this.send({ type: 'lock', instanceId, on });
  },
  close() {
    try {
      socket?.close();
    } catch {
      /* ignore */
    }
    socket = null;
  },
};

/** 触屏手势共享状态：双指时暂停单指拖动 */
export const sandplayTouches = { count: 0, pinched: false };
