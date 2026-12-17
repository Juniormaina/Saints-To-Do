import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './lib/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { ItemsModule } from './modules/items/items.module';
import { ListsModule } from './modules/lists/lists.module';

@Module({
  imports: [PrismaModule, AuthModule, ListsModule, ItemsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
