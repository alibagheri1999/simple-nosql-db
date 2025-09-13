import * as fs from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface IndexFile {
    order: string[];
    offsets: Record<string, { pos: number; len: number; deleted?: boolean; type: string }[]>;
}

@Injectable()
export class IndexManager {
    constructor() { }

    private indexPath(collection: string): string {
        const isTestMode = process.env.NODE_ENV === 'test';
        const dataDir = isTestMode ? 'data_test' : 'data';
        return path.join(path.join(process.cwd(), dataDir), `${collection}.index.json`);
    }

    loadIndex(collection: string): IndexFile {
        const p = this.indexPath(collection);
        return fs.existsSync(p)
            ? JSON.parse(fs.readFileSync(p, 'utf8'))
            : { order: [], offsets: {} };
    }

    saveIndex(collection: string, index: IndexFile) {
        const indexPath = this.indexPath(collection);
        const indexDir = path.dirname(indexPath);
        if (!fs.existsSync(indexDir)) {
            fs.mkdirSync(indexDir, { recursive: true });
        }
        fs.writeFileSync(indexPath, JSON.stringify(index));
    }
}
