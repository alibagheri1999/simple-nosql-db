import { StorageStrategy } from './strategies/storage.strategy';
import { JsonStorage } from './strategies/json.storage';
import { YamlStorage } from './strategies/yaml.storage';
import { BinaryStorage } from './strategies/binary.storage';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class StorageService {
    private readonly storage: StorageStrategy;

    constructor(
        @Inject(YamlStorage) private readonly storageYaml: YamlStorage,
        @Inject(BinaryStorage) private readonly storageBinary: BinaryStorage,
        @Inject(JsonStorage) private readonly storageJson: JsonStorage,
        private readonly configService: ConfigService) {
        const storeType = (this.configService.get<string>('SDD_STORE_TYPE') || 'json').toLowerCase();
        switch (storeType) {
            case 'yaml':
                this.storage = this.storageYaml;
                break;
            case 'binary':
                this.storage = this.storageBinary;
                break;
            case 'json':
                this.storage = this.storageJson;
                break;
        }
    }

    public getStorage(): StorageStrategy {
        return this.storage;
    }
}
