import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RequireAuthGuard } from './require-auth.guard';

@Module({
  controllers: [AuthController],
  providers: [AuthService, RequireAuthGuard],
  exports: [AuthService, RequireAuthGuard],
})
export class AuthModule {}
