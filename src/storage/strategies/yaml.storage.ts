import { StorageStrategy } from './storage.strategy';
import * as yaml from 'js-yaml';
import { Injectable } from '@nestjs/common';

@Injectable()
export class YamlStorage implements StorageStrategy {
    serialize(data: any): Buffer {
        return Buffer.from(yaml.dump(data) + '\n');
    }
    deserialize(raw: Buffer): any {
        return yaml.load(raw.toString());
    }
    fileExtension(): string {
        return 'yaml';
    }
    isBinary(): boolean {
        return false;
    }
}