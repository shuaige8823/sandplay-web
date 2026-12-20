"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SandplayController = void 0;
const common_1 = require("@nestjs/common");
const sandplay_service_1 = require("./sandplay.service");
function publicUser(u) {
    return { id: u.id, nickname: u.nickname, avatarUrl: u.avatarUrl, createdAt: u.createdAt };
}
let SandplayController = class SandplayController {
    constructor(sandplay) {
        this.sandplay = sandplay;
    }
    requireUser(auth) {
        const user = this.sandplay.verifyToken(auth);
        if (!user)
            throw new common_1.UnauthorizedException('请先登录');
        return user;
    }
    devLogin(body) {
        const { user, token } = this.sandplay.devLogin(body?.nickname ?? '');
        return { status: 'success', data: { token, user: publicUser(user) } };
    }
    async wechatLogin(body) {
        if (!body?.code)
            throw new common_1.BadRequestException('缺少 code');
        try {
            const { user, token } = await this.sandplay.wechatLogin(body.code);
            return { status: 'success', data: { token, user: publicUser(user) } };
        }
        catch (err) {
            throw new common_1.BadRequestException(err.message || '微信登录失败');
        }
    }
    wechatUrl(redirect) {
        const url = this.sandplay.wechatAuthorizeUrl(redirect || '');
        return { status: 'success', data: { url } };
    }
    me(auth) {
        const u = this.requireUser(auth);
        return { status: 'success', data: publicUser(u) };
    }
    createRoom(auth, body) {
        const u = this.requireUser(auth);
        const room = this.sandplay.createRoom(u.id, {
            version: body?.version === 'teen' ? 'teen' : 'family',
            role: body?.role === 'visitor' ? 'visitor' : 'counselor',
            title: body?.title,
        });
        return { status: 'success', data: this.sandplay.snapshot(room) };
    }
    listRooms(auth) {
        const u = this.requireUser(auth);
        return { status: 'success', data: this.sandplay.listRooms(u.id) };
    }
    joinRoom(auth, body) {
        const u = this.requireUser(auth);
        try {
            const room = this.sandplay.joinRoom(u.id, body?.code ?? '', body?.role);
            return { status: 'success', data: this.sandplay.snapshot(room) };
        }
        catch (e) {
            throw new common_1.BadRequestException(e.message);
        }
    }
    getRoom(id, auth) {
        const u = this.requireUser(auth);
        const room = this.sandplay.getRoom(id);
        if (!room)
            throw new common_1.NotFoundException('房间不存在');
        if (!this.sandplay.getMember(room, u.id))
            throw new common_1.UnauthorizedException('不在这个沙盘里');
        return { status: 'success', data: this.sandplay.snapshot(room) };
    }
    updateRoom(id, auth, body) {
        const u = this.requireUser(auth);
        try {
            const room = this.sandplay.updateMeta(id, u.id, body ?? {});
            return { status: 'success', data: this.sandplay.snapshot(room) };
        }
        catch (e) {
            throw new common_1.BadRequestException(e.message);
        }
    }
    finishRoom(id, auth) {
        const u = this.requireUser(auth);
        try {
            const room = this.sandplay.finishRoom(id, u.id);
            return { status: 'success', data: this.sandplay.snapshot(room) };
        }
        catch (e) {
            throw new common_1.BadRequestException(e.message);
        }
    }
};
exports.SandplayController = SandplayController;
__decorate([
    (0, common_1.Post)('auth/dev'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "devLogin", null);
__decorate([
    (0, common_1.Post)('auth/wechat'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SandplayController.prototype, "wechatLogin", null);
__decorate([
    (0, common_1.Get)('auth/wechat/url'),
    __param(0, (0, common_1.Query)('redirect')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "wechatUrl", null);
__decorate([
    (0, common_1.Get)('me'),
    __param(0, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "me", null);
__decorate([
    (0, common_1.Post)('rooms'),
    __param(0, (0, common_1.Headers)('authorization')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "createRoom", null);
__decorate([
    (0, common_1.Get)('rooms'),
    __param(0, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "listRooms", null);
__decorate([
    (0, common_1.Post)('rooms/join'),
    __param(0, (0, common_1.Headers)('authorization')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "joinRoom", null);
__decorate([
    (0, common_1.Get)('rooms/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "getRoom", null);
__decorate([
    (0, common_1.Patch)('rooms/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Headers)('authorization')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "updateRoom", null);
__decorate([
    (0, common_1.Post)('rooms/:id/finish'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], SandplayController.prototype, "finishRoom", null);
exports.SandplayController = SandplayController = __decorate([
    (0, common_1.Controller)('sandplay'),
    __metadata("design:paramtypes", [sandplay_service_1.SandplayService])
], SandplayController);
//# sourceMappingURL=sandplay.controller.js.map