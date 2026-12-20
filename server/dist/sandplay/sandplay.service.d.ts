import type { SandplayCommand, SandplayCommandResult, SandplayEvent, SandplayMember, SandplayPiece, SandplayRole, SandplayRoom, SandplayUser, SandplayVersion } from './sandplay.types';
export declare class SandplayService {
    private readonly store;
    private readonly secret;
    private sign;
    issueToken(userId: string): string;
    verifyToken(authHeader?: string): SandplayUser | null;
    devLogin(nickname: string): {
        user: SandplayUser;
        token: string;
    };
    wechatLogin(code: string): Promise<{
        user: SandplayUser;
        token: string;
    }>;
    wechatAuthorizeUrl(redirectUri: string): string | null;
    private code;
    createRoom(userId: string, input: {
        version: SandplayVersion;
        role: SandplayRole;
        title?: string;
    }): SandplayRoom;
    listRooms(userId: string): {
        id: string;
        title: string;
        version: SandplayVersion;
        status: import("./sandplay.types").SandplayStatus;
        createdAt: number;
        updatedAt: number;
        finishedAt: number | undefined;
        ownerId: string;
        inviteCode: string;
        note: string | undefined;
        memberCount: number;
        pieceCount: number;
        members: {
            userId: string;
            nickname: string;
            role: SandplayRole;
        }[];
    }[];
    getRoom(roomId: string): SandplayRoom | null;
    findRoomByInvite(code: string): SandplayRoom | null;
    getMember(room: SandplayRoom, userId: string): SandplayMember | undefined;
    joinRoom(userId: string, inviteCode: string, role?: SandplayRole): SandplayRoom;
    updateMeta(roomId: string, userId: string, patch: {
        title?: string;
        note?: string;
    }): SandplayRoom;
    finishRoom(roomId: string, userId: string): SandplayRoom;
    private applyMutation;
    private pushEntry;
    applyCommand(roomId: string, userId: string, cmd: SandplayCommand): SandplayCommandResult;
    snapshot(room: SandplayRoom): {
        id: string;
        title: string;
        version: SandplayVersion;
        status: import("./sandplay.types").SandplayStatus;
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
    };
}
