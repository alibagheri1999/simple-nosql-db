import { Injectable } from '@nestjs/common';
import { StorageStrategy } from './storage.strategy';

@Injectable()
export class BinaryStorage implements StorageStrategy {
    serialize(data: any): Buffer {
        return Buffer.from(JSON.stringify(data) + '\n');
    }
    deserialize(raw: Buffer): any {
        return JSON.parse(raw.toString());
    }
    fileExtension(): string {
        return 'bin';
    }
    isBinary(): boolean {
        return true;
    }
}
