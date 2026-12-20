import { Module } from '@nestjs/common';
import { SandplayModule } from '@/sandplay/sandplay.module';

@Module({
  imports: [SandplayModule],
})
export class AppModule {}
