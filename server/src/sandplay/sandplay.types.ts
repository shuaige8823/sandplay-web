/** 小物件摆台：服务端数据模型（对应 docs/sandplay-04-data-model.md） */

export type SandplayVersion = 'teen' | 'family';
export type SandplayRole = 'counselor' | 'visitor';
export type SandplayStatus = 'waiting' | 'active' | 'finished';
export type SandplayPosture = 'stand' | 'side' | 'flat';

export interface SandplayUser {
  id: string;
  nickname: string;
  avatarUrl?: string;
  /** 微信 openid（真·微信登录时才有）；开发登录用 dev:昵称 */
  openid?: string;
  createdAt: number;
  lastLoginAt?: number;
}

export interface SandplayMember {
  userId: string;
  nickname: string;
  role: SandplayRole;
  isOwner: boolean;
  joinedAt: number;
}

export interface SandplayPiece {
  id: string;
  catalogId: string;
  x: number;
  z: number;
  rotation: number;
  scale: number;
  posture: SandplayPosture;
  stackOn?: string | null;
  active: boolean;
  createdBy: string;
  createdAt: number;
  removedAt?: number;
  lastSeq: number;
}

export type SandplayEventType = 'place' | 'transform' | 'remove' | 'undo' | 'redo';

export interface SandplayEvent {
  seq: number;
  roomId: string;
  at: number;
  actorId: string;
  actorRole: SandplayRole;
  type: SandplayEventType;
  targetId?: string;
  payload?: Record<string, unknown>;
  clientOpId?: string;
}

/** 可应用的增量 mutation（撤销/重做都走它，不存快照） */
export type SandMutation =
  | { kind: 'set'; id: string; patch: Record<string, unknown> }
  | { kind: 'add'; piece: SandplayPiece };

export interface SandplayUndoEntry {
  /** 对应的原事件 seq */
  seq: number;
  inverse: SandMutation;
  forward: SandMutation;
}

export interface SandplayRoom {
  id: string;
  title: string;
  version: SandplayVersion;
  status: SandplayStatus;
  ownerId: string;
  inviteCode: string;
  createdAt: number;
  updatedAt: number;
  finishedAt?: number;
  note?: string;
  seq: number;
  members: SandplayMember[];
  pieces: SandplayPiece[];
  events: SandplayEvent[];
  /** 每个用户自己的撤销栈 */
  undo: Record<string, SandplayUndoEntry[]>;
  redo: Record<string, SandplayUndoEntry[]>;
}

export interface SandplayState {
  users: SandplayUser[];
  rooms: SandplayRoom[];
}

export type SandplayCommand =
  | {
      type: 'place';
      payload: {
        id?: string;
        catalogId: string;
        x: number;
        z: number;
        rotation?: number;
        scale?: number;
        posture?: SandplayPosture;
        stackOn?: string | null;
      };
    }
  | {
      type: 'transform';
      targetId: string;
      payload: {
        x?: number;
        z?: number;
        rotation?: number;
        scale?: number;
        posture?: SandplayPosture;
        stackOn?: string | null;
      };
    }
  | { type: 'remove'; targetId: string }
  | { type: 'undo' }
  | { type: 'redo' };

export interface SandplayCommandResult {
  event?: SandplayEvent;
  error?: string;
}
