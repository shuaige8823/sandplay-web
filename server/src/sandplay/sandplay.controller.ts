import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { SandplayService } from './sandplay.service';
import type { SandplayRole, SandplayUser, SandplayVersion } from './sandplay.types';

function publicUser(u: SandplayUser) {
  return { id: u.id, nickname: u.nickname, avatarUrl: u.avatarUrl, createdAt: u.createdAt };
}

@Controller('sandplay')
export class SandplayController {
  constructor(private readonly sandplay: SandplayService) {}

  private requireUser(auth?: string): SandplayUser {
    const user = this.sandplay.verifyToken(auth);
    if (!user) throw new UnauthorizedException('请先登录');
    return user;
  }

  /* ---------- 登录 ---------- */

  /** 开发登录（本地无微信 AppID 时用；正式用微信 OAuth） */
  @Post('auth/dev')
  devLogin(@Body() body: { nickname?: string }) {
    const { user, token } = this.sandplay.devLogin(body?.nickname ?? '');
    return { status: 'success', data: { token, user: publicUser(user) } };
  }

  /** 微信 OAuth：用 code 换 token */
  @Post('auth/wechat')
  async wechatLogin(@Body() body: { code?: string }) {
    if (!body?.code) throw new BadRequestException('缺少 code');
    try {
      const { user, token } = await this.sandplay.wechatLogin(body.code);
      return { status: 'success', data: { token, user: publicUser(user) } };
    } catch (err) {
      throw new BadRequestException((err as Error).message || '微信登录失败');
    }
  }

  /** 微信 OAuth 授权地址（配置了 WECHAT_APPID 才有） */
  @Get('auth/wechat/url')
  wechatUrl(@Query('redirect') redirect?: string) {
    const url = this.sandplay.wechatAuthorizeUrl(redirect || '');
    return { status: 'success', data: { url } };
  }

  @Get('me')
  me(@Headers('authorization') auth?: string) {
    const u = this.requireUser(auth);
    return { status: 'success', data: publicUser(u) };
  }

  /* ---------- 房间 ---------- */

  @Post('rooms')
  createRoom(
    @Headers('authorization') auth: string | undefined,
    @Body() body: { version?: SandplayVersion; role?: SandplayRole; title?: string },
  ) {
    const u = this.requireUser(auth);
    const room = this.sandplay.createRoom(u.id, {
      version: body?.version === 'teen' ? 'teen' : 'family',
      role: body?.role === 'visitor' ? 'visitor' : 'counselor',
      title: body?.title,
    });
    return { status: 'success', data: this.sandplay.snapshot(room) };
  }

  @Get('rooms')
  listRooms(@Headers('authorization') auth?: string) {
    const u = this.requireUser(auth);
    return { status: 'success', data: this.sandplay.listRooms(u.id) };
  }

  @Post('rooms/join')
  joinRoom(
    @Headers('authorization') auth: string | undefined,
    @Body() body: { code?: string; role?: SandplayRole },
  ) {
    const u = this.requireUser(auth);
    try {
      const room = this.sandplay.joinRoom(u.id, body?.code ?? '', body?.role);
      return { status: 'success', data: this.sandplay.snapshot(room) };
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  @Get('rooms/:id')
  getRoom(@Param('id') id: string, @Headers('authorization') auth?: string) {
    const u = this.requireUser(auth);
    const room = this.sandplay.getRoom(id);
    if (!room) throw new NotFoundException('房间不存在');
    if (!this.sandplay.getMember(room, u.id)) throw new UnauthorizedException('不在这个沙盘里');
    return { status: 'success', data: this.sandplay.snapshot(room) };
  }

  @Patch('rooms/:id')
  updateRoom(
    @Param('id') id: string,
    @Headers('authorization') auth: string | undefined,
    @Body() body: { title?: string; note?: string },
  ) {
    const u = this.requireUser(auth);
    try {
      const room = this.sandplay.updateMeta(id, u.id, body ?? {});
      return { status: 'success', data: this.sandplay.snapshot(room) };
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  @Post('rooms/:id/finish')
  finishRoom(@Param('id') id: string, @Headers('authorization') auth?: string) {
    const u = this.requireUser(auth);
    try {
      const room = this.sandplay.finishRoom(id, u.id);
      return { status: 'success', data: this.sandplay.snapshot(room) };
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }
}
