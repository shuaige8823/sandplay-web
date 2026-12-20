export type SandplayVersion = 'teen' | 'family';
export type SandplayRole = 'counselor' | 'visitor';
export type SandplayStatus = 'waiting' | 'active' | 'finished';
export type SandplayPosture = 'stand' | 'side' | 'flat';
export interface SandplayUser {
    id: string;
    nickname: string;
    avatarUrl?: string;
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
export type SandMutation = {
    kind: 'set';
    id: string;
    patch: Record<string, unknown>;
} | {
    kind: 'add';
    piece: SandplayPiece;
};
export interface SandplayUndoEntry {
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
    undo: Record<string, SandplayUndoEntry[]>;
    redo: Record<string, SandplayUndoEntry[]>;
}
export interface SandplayState {
    users: SandplayUser[];
    rooms: SandplayRoom[];
}
export type SandplayCommand = {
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
} | {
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
} | {
    type: 'remove';
    targetId: string;
} | {
    type: 'undo';
} | {
    type: 'redo';
};
export interface SandplayCommandResult {
    event?: SandplayEvent;
    error?: string;
}
