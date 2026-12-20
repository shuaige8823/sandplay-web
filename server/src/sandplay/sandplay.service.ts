import { Injectable } from '@nestjs/common';
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { JsonStore } from '@/common/json-store';
import type {
  SandMutation,
  SandplayCommand,
  SandplayCommandResult,
  SandplayEvent,
  SandplayMember,
  SandplayPiece,
  SandplayRole,
  SandplayRoom,
  SandplayState,
  SandplayUndoEntry,
  SandplayUser,
  SandplayVersion,
} from './sandplay.types';

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_MEMBERS = 5;
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PIECE_FIELDS = ['x', 'z', 'rotation', 'scale', 'posture', 'stackOn'] as const;

function mmddTitle(now: number): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `未命名 · ${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

@Injectable()
export class SandplayService {
  private readonly store = new JsonStore<SandplayState>('data/sandplay.json', () => ({
    users: [],
    rooms: [],
  }));
  private readonly secret = process.env.IDENTITY_SECRET || 'zhixing-course-smart-agent-secret';

  /* ---------------- token / 用户 ---------------- */

  private sign(payload: string): string {
    return createHmac('sha256', this.secret).update(payload).digest('base64url');
  }

  issueToken(userId: string): string {
    const payload = Buffer.from(
      JSON.stringify({ uid: userId, exp: Date.now() + TOKEN_TTL_MS }),
    ).toString('base64url');
    return `${payload}.${this.sign(payload)}`;
  }

  verifyToken(authHeader?: string): SandplayUser | null {
    if (!authHeader) return null;
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return null;
    const expect = this.sign(payload);
    const a = Buffer.from(signature);
    const b = Buffer.from(expect);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        uid?: string;
        exp?: number;
      };
      if (!data.uid || !data.exp || data.exp < Date.now()) return null;
      return this.store.read().users.find((u) => u.id === data.uid) ?? null;
    } catch {
      return null;
    }
  }

  /** 开发登录：按昵称建（或复用）一个本地用户 */
  devLogin(nickname: string): { user: SandplayUser; token: string } {
    const name = (nickname || '').trim().slice(0, 24) || '体验者';
    const state = this.store.read();
    const openid = `dev:${name}`;
    let user = state.users.find((u) => u.openid === openid);
    if (!user) {
      user = { id: `u-${randomUUID()}`, nickname: name, openid, createdAt: Date.now() };
      state.users.push(user);
    }
    user.lastLoginAt = Date.now();
    this.store.write(state);
    return { user, token: this.issueToken(user.id) };
  }

  /** 真·微信 OAuth 换 openid（需 WECHAT_APPID / WECHAT_APP_SECRET） */
  async wechatLogin(code: string): Promise<{ user: SandplayUser; token: string }> {
    const appid = process.env.WECHAT_APPID;
    const secret = process.env.WECHAT_APP_SECRET;
    if (!appid || !secret) throw new Error('WECHAT_LOGIN_NOT_CONFIGURED');
    const tokenRes = await fetch(
      `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${appid}&secret=${secret}&code=${encodeURIComponent(
        code,
      )}&grant_type=authorization_code`,
    );
    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      openid?: string;
      errcode?: number;
      errmsg?: string;
    };
    if (!tokenJson.openid || !tokenJson.access_token) {
      throw new Error(tokenJson.errmsg || 'WECHAT_OAUTH_FAILED');
    }
    let nickname = '微信用户';
    let avatarUrl: string | undefined;
    try {
      const infoRes = await fetch(
        `https://api.weixin.qq.com/sns/userinfo?access_token=${tokenJson.access_token}&openid=${tokenJson.openid}&lang=zh_CN`,
      );
      const info = (await infoRes.json()) as { nickname?: string; headimgurl?: string };
      if (info.nickname) nickname = info.nickname;
      if (info.headimgurl) avatarUrl = info.headimgurl;
    } catch {
      /* 取不到昵称就留默认 */
    }
    const state = this.store.read();
    let user = state.users.find((u) => u.openid === tokenJson.openid);
    if (!user) {
      user = {
        id: `u-${randomUUID()}`,
        nickname,
        avatarUrl,
        openid: tokenJson.openid,
        createdAt: Date.now(),
      };
      state.users.push(user);
    }
    user.nickname = nickname;
    if (avatarUrl) user.avatarUrl = avatarUrl;
    user.lastLoginAt = Date.now();
    this.store.write(state);
    return { user, token: this.issueToken(user.id) };
  }

  wechatAuthorizeUrl(redirectUri: string): string | null {
    const appid = process.env.WECHAT_APPID;
    if (!appid) return null;
    return (
      'https://open.weixin.qq.com/connect/oauth2/authorize?appid=' +
      appid +
      '&redirect_uri=' +
      encodeURIComponent(redirectUri) +
      '&response_type=code&scope=snsapi_userinfo&state=sandplay#wechat_redirect'
    );
  }

  /* ---------------- 房间 ---------------- */

  private code(): string {
    const bytes = randomBytes(6);
    let s = '';
    for (let i = 0; i < 6; i++) s += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
    return s;
  }

  createRoom(
    userId: string,
    input: { version: SandplayVersion; role: SandplayRole; title?: string },
  ): SandplayRoom {
    const state = this.store.read();
    const user = state.users.find((u) => u.id === userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    const now = Date.now();
    let inviteCode = this.code();
    while (state.rooms.some((r) => r.inviteCode === inviteCode)) inviteCode = this.code();
    const room: SandplayRoom = {
      id: `r-${randomUUID()}`,
      title: (input.title || '').trim() || mmddTitle(now),
      version: input.version === 'teen' ? 'teen' : 'family',
      status: 'waiting',
      ownerId: userId,
      inviteCode,
      createdAt: now,
      updatedAt: now,
      note: '',
      seq: 0,
      members: [
        {
          userId,
          nickname: user.nickname,
          role: input.role === 'visitor' ? 'visitor' : 'counselor',
          isOwner: true,
          joinedAt: now,
        },
      ],
      pieces: [],
      events: [],
      undo: {},
      redo: {},
    };
    state.rooms.push(room);
    this.store.write(state);
    return room;
  }

  listRooms(userId: string) {
    const state = this.store.read();
    return state.rooms
      .filter((r) => r.members.some((m) => m.userId === userId))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((r) => ({
        id: r.id,
        title: r.title,
        version: r.version,
        status: r.status,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        finishedAt: r.finishedAt,
        ownerId: r.ownerId,
        inviteCode: r.inviteCode,
        note: r.note,
        memberCount: r.members.length,
        pieceCount: r.pieces.filter((p) => p.active).length,
        members: r.members.map((m) => ({ userId: m.userId, nickname: m.nickname, role: m.role })),
      }));
  }

  getRoom(roomId: string): SandplayRoom | null {
    return this.store.read().rooms.find((r) => r.id === roomId) ?? null;
  }

  findRoomByInvite(code: string): SandplayRoom | null {
    const c = (code || '').trim().toUpperCase();
    return this.store.read().rooms.find((r) => r.inviteCode === c) ?? null;
  }

  getMember(room: SandplayRoom, userId: string): SandplayMember | undefined {
    return room.members.find((m) => m.userId === userId);
  }

  joinRoom(userId: string, inviteCode: string, role?: SandplayRole): SandplayRoom {
    const state = this.store.read();
    const user = state.users.find((u) => u.id === userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    const c = (inviteCode || '').trim().toUpperCase();
    const room = state.rooms.find((r) => r.inviteCode === c);
    if (!room) throw new Error('ROOM_NOT_FOUND');
    if (room.members.some((m) => m.userId === userId)) return room;
    if (room.members.length >= MAX_MEMBERS) throw new Error('ROOM_FULL');
    if (room.status === 'finished') throw new Error('ROOM_FINISHED');
    const hasCounselor = room.members.some((m) => m.role === 'counselor');
    const finalRole: SandplayRole =
      role === 'counselor' || role === 'visitor'
        ? role
        : hasCounselor
          ? 'visitor'
          : 'counselor';
    room.members.push({
      userId,
      nickname: user.nickname,
      role: finalRole,
      isOwner: false,
      joinedAt: Date.now(),
    });
    if (room.members.length >= 2) room.status = 'active';
    room.updatedAt = Date.now();
    this.store.write(state);
    return room;
  }

  updateMeta(
    roomId: string,
    userId: string,
    patch: { title?: string; note?: string },
  ): SandplayRoom {
    const state = this.store.read();
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('ROOM_NOT_FOUND');
    if (!room.members.some((m) => m.userId === userId)) throw new Error('NOT_MEMBER');
    if (typeof patch.title === 'string') room.title = patch.title.trim() || room.title;
    if (typeof patch.note === 'string') room.note = patch.note.slice(0, 5000);
    room.updatedAt = Date.now();
    this.store.write(state);
    return room;
  }

  finishRoom(roomId: string, userId: string): SandplayRoom {
    const state = this.store.read();
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('ROOM_NOT_FOUND');
    if (!room.members.some((m) => m.userId === userId)) throw new Error('NOT_MEMBER');
    if (room.status !== 'finished') {
      room.status = 'finished';
      room.finishedAt = Date.now();
      room.updatedAt = Date.now();
      this.store.write(state);
    }
    return room;
  }

  /* ---------------- 事件 / 撤销 ---------------- */

  private applyMutation(room: SandplayRoom, m: SandMutation): void {
    if (m.kind === 'add') {
      room.pieces.push(m.piece);
      return;
    }
    const p = room.pieces.find((x) => x.id === m.id);
    if (!p) return;
    for (const [k, v] of Object.entries(m.patch)) {
      (p as unknown as Record<string, unknown>)[k] = v;
    }
    if (m.patch.active === true) delete p.removedAt;
  }

  private pushEntry(room: SandplayRoom, userId: string, entry: SandplayUndoEntry): void {
    if (!room.undo[userId]) room.undo[userId] = [];
    room.undo[userId].push(entry);
    if (room.undo[userId].length > 200) room.undo[userId].shift();
    room.redo[userId] = [];
  }

  applyCommand(roomId: string, userId: string, cmd: SandplayCommand): SandplayCommandResult {
    const state = this.store.read();
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room) return { error: 'ROOM_NOT_FOUND' };
    const member = room.members.find((m) => m.userId === userId);
    if (!member) return { error: 'NOT_MEMBER' };
    if (room.status === 'finished') return { error: 'ROOM_FINISHED' };
    const now = Date.now();
    let type: SandplayEvent['type'] = 'transform';
    let targetId: string | undefined;
    let payload: Record<string, unknown> = {};

    if (cmd.type === 'place') {
      const p = cmd.payload;
      const pieceId = p.id || `p-${randomUUID()}`;
      if (room.pieces.some((x) => x.id === pieceId)) return { error: 'PIECE_EXISTS' };
      const piece: SandplayPiece = {
        id: pieceId,
        catalogId: p.catalogId,
        x: p.x,
        z: p.z,
        rotation: p.rotation ?? 0,
        scale: p.scale ?? 1,
        posture: p.posture ?? 'stand',
        stackOn: p.stackOn ?? null,
        active: true,
        createdBy: userId,
        createdAt: now,
        lastSeq: 0,
      };
      room.pieces.push(piece);
      type = 'place';
      targetId = pieceId;
      payload = {
        catalogId: p.catalogId,
        x: piece.x,
        z: piece.z,
        rotation: piece.rotation,
        scale: piece.scale,
        posture: piece.posture,
        stackOn: piece.stackOn ?? null,
      };
      this.pushEntry(room, userId, {
        seq: 0,
        inverse: { kind: 'set', id: pieceId, patch: { active: false } },
        forward: { kind: 'set', id: pieceId, patch: { active: true } },
      });
    } else if (cmd.type === 'transform') {
      const piece = room.pieces.find((p) => p.id === cmd.targetId);
      if (!piece) return { error: 'PIECE_NOT_FOUND' };
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const f of PIECE_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(cmd.payload, f)) {
          const val = (cmd.payload as Record<string, unknown>)[f];
          before[f] = (piece as unknown as Record<string, unknown>)[f] ?? null;
          after[f] = val;
        }
      }
      if (!Object.keys(after).length) return { error: 'EMPTY_TRANSFORM' };
      for (const [k, v] of Object.entries(after)) {
        (piece as unknown as Record<string, unknown>)[k] = v;
      }
      type = 'transform';
      targetId = piece.id;
      payload = { before, after };
      this.pushEntry(room, userId, {
        seq: 0,
        inverse: { kind: 'set', id: piece.id, patch: before },
        forward: { kind: 'set', id: piece.id, patch: after },
      });
    } else if (cmd.type === 'remove') {
      const piece = room.pieces.find((p) => p.id === cmd.targetId);
      if (!piece) return { error: 'PIECE_NOT_FOUND' };
      piece.active = false;
      piece.removedAt = now;
      type = 'remove';
      targetId = piece.id;
      payload = {};
      this.pushEntry(room, userId, {
        seq: 0,
        inverse: { kind: 'set', id: piece.id, patch: { active: true } },
        forward: { kind: 'set', id: piece.id, patch: { active: false, removedAt: now } },
      });
    } else if (cmd.type === 'undo') {
      const stack = room.undo[userId] || [];
      const entry = stack.pop();
      if (!entry) return { error: 'NOTHING_TO_UNDO' };
      this.applyMutation(room, entry.inverse);
      type = 'undo';
      targetId = entry.inverse.kind === 'set' ? entry.inverse.id : entry.inverse.piece.id;
      payload = { refSeq: entry.seq, inverse: entry.inverse, forward: entry.forward };
      if (!room.redo[userId]) room.redo[userId] = [];
      room.redo[userId].push(entry);
    } else if (cmd.type === 'redo') {
      const stack = room.redo[userId] || [];
      const entry = stack.pop();
      if (!entry) return { error: 'NOTHING_TO_REDO' };
      this.applyMutation(room, entry.forward);
      type = 'redo';
      targetId = entry.forward.kind === 'set' ? entry.forward.id : entry.forward.piece.id;
      payload = { refSeq: entry.seq, inverse: entry.inverse, forward: entry.forward };
      if (!room.undo[userId]) room.undo[userId] = [];
      room.undo[userId].push(entry);
    }

    const ev: SandplayEvent = {
      seq: 0,
      roomId: room.id,
      at: now,
      actorId: userId,
      actorRole: member.role,
      type,
      targetId,
      payload,
    };
    room.seq += 1;
    ev.seq = room.seq;
    if (type === 'place' || type === 'transform' || type === 'remove') {
      // 事件对应的 undo 条目的 seq
      const undoStack = room.undo[userId];
      if (undoStack?.length) undoStack[undoStack.length - 1].seq = ev.seq;
    }
    if (targetId) {
      const piece = room.pieces.find((p) => p.id === targetId);
      if (piece) piece.lastSeq = ev.seq;
    }
    room.events.push(ev);
    room.updatedAt = now;
    this.store.write(state);
    return { event: ev };
  }

  /** 给客户端的 room 快照（去掉内部 undo 栈） */
  snapshot(room: SandplayRoom) {
    const { undo: _undo, redo: _redo, ...rest } = room;
    return rest;
  }
}
