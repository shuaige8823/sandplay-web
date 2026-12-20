"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attachSandplayWebSocket = attachSandplayWebSocket;
const ws_1 = require("ws");
function attachSandplayWebSocket(httpServer, service) {
    const wss = new ws_1.WebSocketServer({ noServer: true });
    const byRoom = new Map();
    const clients = new Map();
    const locks = new Map();
    const send = (ws, msg) => {
        try {
            if (ws.readyState === ws_1.WebSocket.OPEN)
                ws.send(JSON.stringify(msg));
        }
        catch {
        }
    };
    const broadcast = (roomId, msg, except) => {
        const set = byRoom.get(roomId);
        if (!set)
            return;
        for (const ws of set) {
            if (ws !== except)
                send(ws, msg);
        }
    };
    const presenceOf = (roomId) => {
        const set = byRoom.get(roomId);
        const room = service.getRoom(roomId);
        if (!set || !room)
            return [];
        return [...set]
            .map((ws) => clients.get(ws))
            .filter(Boolean)
            .map((c) => {
            const m = room.members.find((mm) => mm.userId === c.userId);
            return {
                userId: c.userId,
                nickname: m?.nickname ?? '',
                role: m?.role ?? 'visitor',
            };
        });
    };
    const broadcastPresence = (roomId) => {
        broadcast(roomId, { type: 'presence', online: presenceOf(roomId) });
    };
    httpServer.on('upgrade', (req, socket, head) => {
        const url = new URL(req.url || '/', 'http://localhost');
        if (url.pathname !== '/ws/sandplay')
            return;
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
    });
    wss.on('connection', (ws, req) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const roomId = url.searchParams.get('roomId') || '';
        const token = url.searchParams.get('token') || '';
        const user = service.verifyToken(token);
        if (!user) {
            send(ws, { type: 'error', error: 'UNAUTHORIZED' });
            ws.close(4001, 'unauthorized');
            return;
        }
        const room = service.getRoom(roomId);
        if (!room || !service.getMember(room, user.id)) {
            send(ws, { type: 'error', error: 'ROOM_NOT_FOUND_OR_NOT_MEMBER' });
            ws.close(4003, 'forbidden');
            return;
        }
        clients.set(ws, { userId: user.id, roomId });
        if (!byRoom.has(roomId))
            byRoom.set(roomId, new Set());
        byRoom.get(roomId).add(ws);
        send(ws, {
            type: 'snapshot',
            room: service.snapshot(room),
            you: { id: user.id, nickname: user.nickname },
            presence: presenceOf(roomId),
            counts: {
                undo: room.undo[user.id]?.length ?? 0,
                redo: room.redo[user.id]?.length ?? 0,
            },
        });
        broadcastPresence(roomId);
        ws.on('message', (raw) => {
            let msg;
            try {
                msg = JSON.parse(String(raw));
            }
            catch {
                return;
            }
            if (!msg || typeof msg !== 'object')
                return;
            const info = clients.get(ws);
            if (!info)
                return;
            if (msg.type === 'ping') {
                send(ws, { type: 'pong' });
                return;
            }
            if (msg.type === 'lock') {
                const instanceId = String(msg.instanceId || '');
                const on = !!msg.on;
                if (!instanceId)
                    return;
                const roomLocks = locks.get(roomId) ?? new Map();
                locks.set(roomId, roomLocks);
                if (on) {
                    const holder = roomLocks.get(instanceId);
                    if (holder && holder !== user.id) {
                        send(ws, { type: 'lock', instanceId, on: true, userId: holder, conflict: true });
                        return;
                    }
                    roomLocks.set(instanceId, user.id);
                    broadcast(roomId, { type: 'lock', instanceId, on: true, userId: user.id });
                }
                else {
                    if (roomLocks.get(instanceId) === user.id) {
                        roomLocks.delete(instanceId);
                        broadcast(roomId, { type: 'lock', instanceId, on: false, userId: user.id });
                    }
                }
                return;
            }
            if (msg.type === 'cmd') {
                const clientOpId = String(msg.clientOpId || '');
                const cmd = msg.cmd;
                if (!cmd || typeof cmd !== 'object' || !cmd.type)
                    return;
                if (cmd.type === 'transform' && cmd.targetId) {
                    const holder = locks.get(roomId)?.get(cmd.targetId);
                    if (holder && holder !== user.id) {
                        send(ws, { type: 'error', clientOpId, error: 'LOCKED_BY_OTHER' });
                        return;
                    }
                }
                const res = service.applyCommand(roomId, user.id, cmd);
                if (res.error) {
                    send(ws, { type: 'error', clientOpId, error: res.error });
                    return;
                }
                if (res.event) {
                    broadcast(roomId, { type: 'event', event: res.event });
                    const latest = service.getRoom(roomId);
                    send(ws, {
                        type: 'ack',
                        clientOpId,
                        seq: res.event.seq,
                        undoCount: latest?.undo[user.id]?.length ?? 0,
                        redoCount: latest?.redo[user.id]?.length ?? 0,
                    });
                }
            }
        });
        ws.on('close', () => {
            const info = clients.get(ws);
            if (!info)
                return;
            clients.delete(ws);
            byRoom.get(info.roomId)?.delete(ws);
            locks.forEach((roomLocks) => {
                for (const [k, v] of roomLocks)
                    if (v === info.userId)
                        roomLocks.delete(k);
            });
            broadcastPresence(info.roomId);
        });
    });
}
//# sourceMappingURL=sandplay.ws.js.map