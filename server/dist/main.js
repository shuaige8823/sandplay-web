"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const express = require("express");
const sandplay_service_1 = require("./sandplay/sandplay.service");
const sandplay_ws_1 = require("./sandplay/sandplay.ws");
const dotenv = require("dotenv");
const fs = require("node:fs");
const path = require("node:path");
function loadEnv() {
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
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    app.enableCors({ origin: true, credentials: true });
    app.setGlobalPrefix('api');
    app.use(express.json({ limit: '50mb' }));
    app.use(express.urlencoded({ limit: '50mb', extended: true }));
    const h5Dir = path.resolve(__dirname, '../../dist-web');
    if (fs.existsSync(h5Dir)) {
        app.use(express.static(h5Dir, { index: 'index.html', maxAge: 0 }));
        console.log(`[h5] 已挂载 ${h5Dir}`);
    }
    const port = parseInt(process.env.SERVER_PORT || process.env.PORT || '', 10) || 3100;
    await app.listen(port);
    (0, sandplay_ws_1.attachSandplayWebSocket)(app.getHttpServer(), app.get(sandplay_service_1.SandplayService));
    console.log(`小物件摆台服务已启动: http://localhost:${port}`);
}
bootstrap();
//# sourceMappingURL=main.js.map