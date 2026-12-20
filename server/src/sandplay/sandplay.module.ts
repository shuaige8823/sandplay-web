import { Module } from '@nestjs/common';
import { SandplayController } from './sandplay.controller';
import { SandplayService } from './sandplay.service';

@Module({
  controllers: [SandplayController],
  providers: [SandplayService],
  exports: [SandplayService],
})
export class SandplayModule {}
