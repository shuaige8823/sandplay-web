import { NestFactory } from '@nestjs/core';
import { AppModule } from '@/app.module';
import * as express from 'express';
import { SandplayService } from '@/sandplay/sandplay.service';
import { attachSandplayWebSocket } from '@/sandplay/sandplay.ws';
import * as dotenv from 'dotenv';
import * as fs from 'node:fs';
import * as path from 'node:path';

// 加载项目根目录的 .env.local（Taro 构建配置也读同一份文件）
function loadEnv(): void {
  const candidates = [
    path.resolve(__dirname, '../../.env.local'),
    path.resolve(process.cwd(), '../.env.local'),
    path.resolve(process.cwd(), '.env.local'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      dotenv.config({ path: candidate });
      console.log(`[env] 已加载 ${candidate}`);
      return;
    }
  }
}
loadEnv();

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: true, credentials: true });
  app.setGlobalPrefix('api');
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // 生产版 H5（dist-web）与 API/WS 同源
  const h5Dir = path.resolve(__dirname, '../../dist-web');
  if (fs.existsSync(h5Dir)) {
    app.use(express.static(h5Dir, { index: 'index.html', maxAge: 0 }));
    console.log(`[h5] 已挂载 ${h5Dir}`);
  }

  const port = parseInt(process.env.SERVER_PORT || process.env.PORT || '', 10) || 3100;
  await app.listen(port);
  attachSandplayWebSocket(app.getHttpServer(), app.get(SandplayService));
  console.log(`小物件摆台服务已启动: http://localhost:${port}`);
}
bootstrap();
