import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { DatabaseService } from './database/database.service';
import { JsonStorage } from './storage/strategies/json.storage';
import { IndexManager } from './database/index-manager';
import { StorageService } from './storage/storage.factory';
import { YamlStorage } from './storage/strategies/yaml.storage';
import { BinaryStorage } from './storage/strategies/binary.storage';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  controllers: [AppController],
  providers: [DatabaseService, IndexManager, StorageService, JsonStorage, YamlStorage, BinaryStorage],
})
export class AppModule { }
