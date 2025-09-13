import { StorageStrategy } from './storage.strategy';
import { Injectable } from '@nestjs/common';

@Injectable()
export class JsonStorage implements StorageStrategy {
    serialize(data: any): Buffer {
        return Buffer.from(JSON.stringify(data) + '\n');
    }
    deserialize(raw: Buffer): any {
        return JSON.parse(raw.toString());
    }
    fileExtension(): string {
        return 'json';
    }
    isBinary(): boolean {
        return false;
    }
}
