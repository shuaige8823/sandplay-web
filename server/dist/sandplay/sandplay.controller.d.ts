import { SandplayService } from './sandplay.service';
import type { SandplayRole, SandplayVersion } from './sandplay.types';
export declare class SandplayController {
    private readonly sandplay;
    constructor(sandplay: SandplayService);
    private requireUser;
    devLogin(body: {
        nickname?: string;
    }): {
        status: string;
        data: {
            token: string;
            user: {
                id: string;
                nickname: string;
                avatarUrl: string | undefined;
                createdAt: number;
            };
        };
    };
    wechatLogin(body: {
        code?: string;
    }): Promise<{
        status: string;
        data: {
            token: string;
            user: {
                id: string;
                nickname: string;
                avatarUrl: string | undefined;
                createdAt: number;
            };
        };
    }>;
    wechatUrl(redirect?: string): {
        status: string;
        data: {
            url: string | null;
        };
    };
    me(auth?: string): {
        status: string;
        data: {
            id: string;
            nickname: string;
            avatarUrl: string | undefined;
            createdAt: number;
        };
    };
    createRoom(auth: string | undefined, body: {
        version?: SandplayVersion;
        role?: SandplayRole;
        title?: string;
    }): {
        status: string;
        data: {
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
            members: import("./sandplay.types").SandplayMember[];
            pieces: import("./sandplay.types").SandplayPiece[];
            events: import("./sandplay.types").SandplayEvent[];
        };
    };
    listRooms(auth?: string): {
        status: string;
        data: {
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
    };
    joinRoom(auth: string | undefined, body: {
        code?: string;
        role?: SandplayRole;
    }): {
        status: string;
        data: {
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
            members: import("./sandplay.types").SandplayMember[];
            pieces: import("./sandplay.types").SandplayPiece[];
            events: import("./sandplay.types").SandplayEvent[];
        };
    };
    getRoom(id: string, auth?: string): {
        status: string;
        data: {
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
            members: import("./sandplay.types").SandplayMember[];
            pieces: import("./sandplay.types").SandplayPiece[];
            events: import("./sandplay.types").SandplayEvent[];
        };
    };
    updateRoom(id: string, auth: string | undefined, body: {
        title?: string;
        note?: string;
    }): {
        status: string;
        data: {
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
            members: import("./sandplay.types").SandplayMember[];
            pieces: import("./sandplay.types").SandplayPiece[];
            events: import("./sandplay.types").SandplayEvent[];
        };
    };
    finishRoom(id: string, auth?: string): {
        status: string;
        data: {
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
            members: import("./sandplay.types").SandplayMember[];
            pieces: import("./sandplay.types").SandplayPiece[];
            events: import("./sandplay.types").SandplayEvent[];
        };
    };
}
