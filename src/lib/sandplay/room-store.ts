import { create } from 'zustand';
import type { SandplayVersion } from './catalog';

export type RoomPosture = 'stand' | 'side' | 'flat';
export type RoomView = 'persp' | 'top' | 'orbit';

export interface ServerPiece {
  id: string;
  catalogId: string;
  x: number;
  z: number;
  rotation: number;
  scale: number;
  posture: RoomPosture;
  stackOn?: string | null;
  active: boolean;
  createdBy: string;
  createdAt: number;
  lastSeq: number;
  removedAt?: number;
}

export interface ServerEvent {
  seq: number;
  roomId?: string;
  at: number;
  actorId: string;
  actorRole: 'counselor' | 'visitor';
  type: 'place' | 'transform' | 'remove' | 'undo' | 'redo';
  targetId?: string;
  payload?: any;
}

export interface RoomMemberLite {
  userId: string;
  nickname: string;
  role: 'counselor' | 'visitor';
  isOwner?: boolean;
  joinedAt?: number;
}

export interface RoomData {
  id: string;
  title: string;
  version: SandplayVersion;
  status: 'waiting' | 'active' | 'finished';
  ownerId: string;
  inviteCode: string;
  createdAt: number;
  updatedAt: number;
  finishedAt?: number;
  note?: string;
  seq: number;
  members: RoomMemberLite[];
  pieces: ServerPiece[];
  events: ServerEvent[];
}

export interface PresenceItem {
  userId: string;
  nickname: string;
  role: string;
}

type Mutation =
  | { kind: 'set'; id: string; patch: Record<string, unknown> }
  | { kind: 'add'; piece: ServerPiece };

function applyMutation(pieces: ServerPiece[], m: Mutation): ServerPiece[] {
  if (m.kind === 'add') return [...pieces.filter((p) => p.id !== m.piece.id), m.piece];
  return pieces.map((p) => {
    if (p.id !== m.id) return p;
    const next = { ...p, ...m.patch } as ServerPiece;
    if (m.patch.active === true) next.removedAt = undefined;
    return next;
  });
}

interface RoomStore {
  room: RoomData | null;
  connected: boolean;
  presence: PresenceItem[];
  you: { id: string; nickname: string } | null;
  selectedId: string | null;
  view: RoomView;
  /** 别人正在拖的件：instanceId → userId */
  locks: Record<string, string>;
  undoCount: number;
  redoCount: number;

  setRoom: (room: RoomData) => void;
  applySnapshot: (
    room: RoomData,
    you: { id: string; nickname: string },
    presence: PresenceItem[],
    counts?: { undo: number; redo: number },
  ) => void;
  applyEvent: (ev: ServerEvent) => void;
  setPresence: (p: PresenceItem[]) => void;
  setConnected: (v: boolean) => void;
  setCounts: (undo: number, redo: number) => void;
  setLock: (instanceId: string, userId: string | null) => void;
  select: (id: string | null) => void;
  setView: (v: RoomView) => void;
  /** 拖动中的乐观更新（不重建 undo 栈；服务端负责） */
  optimisticUpdate: (id: string, patch: Partial<ServerPiece>) => void;
  reset: () => void;
}

export const useSandplayRoom = create<RoomStore>((set, get) => ({
  room: null,
  connected: false,
  presence: [],
  you: null,
  selectedId: null,
  view: 'persp',
  locks: {},
  undoCount: 0,
  redoCount: 0,

  setRoom: (room) => set({ room }),

  applySnapshot: (room, you, presence, counts) =>
    set((s) => ({
      room,
      you,
      presence,
      connected: true,
      undoCount: counts ? counts.undo : s.undoCount,
      redoCount: counts ? counts.redo : s.redoCount,
      selectedId: room.pieces.some((p) => p.id === s.selectedId) ? s.selectedId : null,
    })),

  applyEvent: (ev) => {
    const room = get().room;
    if (!room) return;
    if (ev.seq <= room.seq) return;
    let pieces = room.pieces;
    if (ev.type === 'place') {
      const p = ev.payload ?? {};
      pieces = [
        ...pieces,
        {
          id: ev.targetId as string,
          catalogId: p.catalogId,
          x: p.x ?? 0,
          z: p.z ?? 0,
          rotation: p.rotation ?? 0,
          scale: p.scale ?? 1,
          posture: p.posture ?? 'stand',
          stackOn: p.stackOn ?? null,
          active: true,
          createdBy: ev.actorId,
          createdAt: ev.at,
          lastSeq: ev.seq,
        },
      ];
    } else if (ev.type === 'transform') {
      const after = (ev.payload?.after ?? {}) as Record<string, unknown>;
      pieces = pieces.map((p) => (p.id === ev.targetId ? ({ ...p, ...after } as ServerPiece) : p));
    } else if (ev.type === 'remove') {
      pieces = pieces.map((p) =>
        p.id === ev.targetId ? { ...p, active: false, removedAt: ev.at } : p,
      );
    } else if (ev.type === 'undo' || ev.type === 'redo') {
      const mutation = (ev.type === 'undo' ? ev.payload?.inverse : ev.payload?.forward) as
        | Mutation
        | undefined;
      if (mutation) pieces = applyMutation(pieces, mutation);
    }

    set((s) => ({
      room: {
        ...room,
        pieces,
        seq: ev.seq,
        updatedAt: ev.at,
        events: [...room.events, ev],
      },
      ...(ev.type === 'place' && ev.actorId === s.you?.id
        ? { selectedId: ev.targetId ?? s.selectedId }
        : {}),
    }));
  },

  setPresence: (presence) => set({ presence }),
  setConnected: (connected) => set({ connected }),
  setCounts: (undo, redo) => set({ undoCount: undo, redoCount: redo }),
  setLock: (instanceId, userId) =>
    set((s) => {
      const locks = { ...s.locks };
      if (userId) locks[instanceId] = userId;
      else delete locks[instanceId];
      return { locks };
    }),
  select: (selectedId) => set({ selectedId }),
  setView: (view) => set({ view }),
  optimisticUpdate: (id, patch) =>
    set((s) => {
      if (!s.room) return {};
      return {
        room: {
          ...s.room,
          pieces: s.room.pieces.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        },
      };
    }),
  reset: () =>
    set({
      room: null,
      connected: false,
      presence: [],
      you: null,
      selectedId: null,
      view: 'persp',
      locks: {},
      undoCount: 0,
      redoCount: 0,
    }),
}));
