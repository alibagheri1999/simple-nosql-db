import * as fs from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { IndexManager, IndexFile } from './index-manager';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../storage/storage.factory';
import { StorageStrategy } from 'src/storage/strategies/storage.strategy';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class DatabaseService {
    private readonly baseDir: string;
    private readonly storage: StorageStrategy;
    constructor(
        private readonly configService: ConfigService,
        private readonly indexManager: IndexManager,
        private readonly storageService: StorageService
    ) {
        const isTestMode = process.env.NODE_ENV === 'test';        
        this.baseDir = path.join(process.cwd(), isTestMode ? "data_test" : "data");
        if (!fs.existsSync(this.baseDir)) fs.mkdirSync(this.baseDir, { recursive: true });
        this.storage = this.storageService.getStorage();
    }

    private logPath(collection: string): string {
        return path.join(this.baseDir, `${collection}.log`);
    }

    createCollection(collection: string): boolean {
        const logPath = this.logPath(collection);
        const dir = path.dirname(logPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        if (!fs.existsSync(logPath)) {
            fs.writeFileSync(logPath, '');
            this.indexManager.saveIndex(collection, { order: [], offsets: {} });
            return true;
        }
        return false;
    }

    private collectionExists(collection: string): boolean {
        const logPath = this.logPath(collection);
        return fs.existsSync(logPath);
    }

    async insertRecord(collection: string, record: any): Promise<{ id: string }> {
        if (!this.collectionExists(collection)) {
            throw new Error(`Not found: collection '${collection}'`);
        }

        const id = uuidv4();

        const dataToSerialize = this.storage.isBinary() ? { id, data: record } : { id, ...record };
        const buffer = this.storage.serialize(dataToSerialize);

        const logPath = this.logPath(collection);
        const dir = path.dirname(logPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        const pos = fs.existsSync(logPath)
            ? fs.statSync(logPath).size
            : 0;

        await new Promise<void>((resolve, reject) => {
            const ws = fs.createWriteStream(logPath, { flags: 'a' });
            ws.write(buffer);
            ws.end();
            ws.on('finish', resolve);
            ws.on('error', reject);
        });

        const index = this.indexManager.loadIndex(collection);
        index.order.push(id);
        if (!index.offsets[id]) index.offsets[id] = [];
        index.offsets[id].push({ pos, len: buffer.length, type: this.storage.fileExtension() });
        this.indexManager.saveIndex(collection, index);
        return { id };
    }

    async getRecord(collection: string, id: string): Promise<any> {
        if (!this.collectionExists(collection)) {
            throw new Error(`Not found: collection '${collection}'`);
        }

        const index = this.indexManager.loadIndex(collection);
        const versions = index.offsets[id];
        if (!versions) return null;
        const meta = versions[versions.length - 1];
        if (meta.deleted) return null;
        return new Promise((resolve, reject) => {
            const rs = fs.createReadStream(this.logPath(collection), {
                start: meta.pos,
                end: meta.pos + meta.len - 1
            });
            const chunks: Buffer[] = [];
            rs.on('data', (chunk: Buffer) => chunks.push(chunk));
            rs.on('end', () => {
                const storage = this.storageService.getStorage();
                resolve(storage.deserialize(Buffer.concat(chunks)));
            });
            rs.on('error', reject);
        });
    }

    getRecords(collection: string, limit: number, skip: number): Promise<any[]> {
        if (!this.collectionExists(collection)) {
            throw new Error(`Not found: collection '${collection}'`);
        }

        const { uniqueIds } = this.getUniqueNonDeletedIds(collection);

        const paginatedIds = uniqueIds.slice(skip, skip + limit);
        return Promise.all(paginatedIds.map(id => this.getRecord(collection, id)));
    }

    getRecordCount(collection: string): number {
        if (!this.collectionExists(collection)) {
            throw new Error(`Not found: collection '${collection}'`);
        }

        const { uniqueIds } = this.getUniqueNonDeletedIds(collection);
        return uniqueIds.length;
    }

    private getUniqueNonDeletedIds(collection: string): { uniqueIds: string[], uniqueSet: Set<string> } {
        const index = this.indexManager.loadIndex(collection);

        const uniqueSet = new Set<string>();
        const uniqueIds: string[] = [];

        for (const id of index.order) {
            if (!index.offsets[id] || index.offsets[id].length === 0) {
                continue;
            }

            const lastEntry = index.offsets[id][index.offsets[id].length - 1];
            if (!lastEntry?.deleted && !uniqueSet.has(id)) {
                uniqueSet.add(id);
                uniqueIds.push(id);
            }
        }

        return { uniqueIds, uniqueSet };
    }

    async updateRecord(collection: string, id: string, newData: any): Promise<boolean> {
        if (!this.collectionExists(collection)) {
            throw new Error(`Not found: collection '${collection}'`);
        }

        const dataToSerialize = this.storage.isBinary() ? { id, data: newData } : { id, ...newData };
        const buffer = this.storage.serialize(dataToSerialize);

        const logPath = this.logPath(collection);
        const dir = path.dirname(logPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        const pos = fs.statSync(logPath).size;

        await new Promise<void>((resolve, reject) => {
            const ws = fs.createWriteStream(logPath, { flags: 'a' });
            ws.write(buffer);
            ws.end();
            ws.on('finish', resolve);
            ws.on('error', reject);
        });
        const index = this.indexManager.loadIndex(collection);
        if (!index.offsets[id]) index.offsets[id] = [];
        index.offsets[id].push({ pos, len: buffer.length, type: this.storage.fileExtension() });
        index.order.push(id);
        this.indexManager.saveIndex(collection, index);
        return true;
    }

    deleteRecord(collection: string, id: string): boolean {
        if (!this.collectionExists(collection)) {
            throw new Error(`Not found: collection '${collection}'`);
        }

        const index = this.indexManager.loadIndex(collection);
        if (!index.offsets[id]) return false;
        const last = index.offsets[id][index.offsets[id].length - 1];
        last.deleted = true;
        this.indexManager.saveIndex(collection, index);
        return true;
    }

    compactCollection(collection: string): void {
        if (!this.collectionExists(collection)) {
            throw new Error(`Not found: collection '${collection}'`);
        }

        const logPath = this.logPath(collection);
        const tempPath = logPath + '.tmp';
        const index = this.indexManager.loadIndex(collection);

        const fdOld = fs.openSync(logPath, 'r');
        const fdNew = fs.openSync(tempPath, 'w');

        let newOffsets: IndexFile['offsets'] = {};
        let newOrder: string[] = [];
        let currentPos = 0;

        for (const id of index.order) {
            const versions = index.offsets[id];
            if (!versions) continue;
            const last = versions[versions.length - 1];
            if (last.deleted) continue;

            const buf = Buffer.alloc(last.len);
            fs.readSync(fdOld, buf, 0, last.len, last.pos);

            fs.writeSync(fdNew, buf, 0, buf.length, currentPos);

            if (!newOffsets[id]) newOffsets[id] = [];
            newOffsets[id].push({ pos: currentPos, len: buf.length, type: last.type });
            newOrder.push(id);
            currentPos += buf.length;
        }
        fs.closeSync(fdOld);
        fs.closeSync(fdNew);

        fs.renameSync(tempPath, logPath);
        this.indexManager.saveIndex(collection, { order: newOrder, offsets: newOffsets });
    }
}
