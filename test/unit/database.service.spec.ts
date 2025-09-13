import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../src/database/database.service';
import { IndexManager } from '../../src/database/index-manager';
import { StorageService } from '../../src/storage/storage.factory';
import { JsonStorage } from '../../src/storage/strategies/json.storage';
import { YamlStorage } from '../../src/storage/strategies/yaml.storage';
import { BinaryStorage } from '../../src/storage/strategies/binary.storage';
import * as fs from 'fs';

describe('DatabaseService', () => {
  let db: DatabaseService;
  let module: TestingModule;

  beforeEach(async () => {
    if (fs.existsSync('data_test')) fs.rmSync('data_test', { recursive: true, force: true });
    
    module = await Test.createTestingModule({
      providers: [
        DatabaseService,
        IndexManager,
        StorageService,
        JsonStorage,
        YamlStorage,
        BinaryStorage,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'SDD_DATA_PATH') return './data_test';
              if (key === 'SDD_INDEX_PATH') return './data_test';
              if (key === 'SDD_STORE_TYPE') return 'json';
              return undefined;
            }),
          },
        },
      ],
    }).compile();

    db = module.get<DatabaseService>(DatabaseService);
  });

  afterEach(async () => {
    await module.close();
    if (fs.existsSync('data_test')) fs.rmSync('data_test', { recursive: true, force: true });
  });

  it('should insert and retrieve a JSON record', async () => {
    db.createCollection('users');
    const { id } = await db.insertRecord('users', { name: 'Alice' });
    const rec = await db.getRecord('users', id) as any;
    expect(rec).not.toBeNull();
    expect(rec).toBeDefined();
    expect(rec.name).toBe('Alice');
  });

  it('should throw error when inserting to non-existent collection', async () => {
    await expect(db.insertRecord('nonexistent', { name: 'Alice' }))
      .rejects.toThrow("Not found: collection 'nonexistent'");
  });

  it('should return null when getting non-existent record', async () => {
    db.createCollection('users');
    const rec = await db.getRecord('users', 'nonexistent-id');
    expect(rec).toBeNull();
  });

  it('should throw error when getting record from non-existent collection', async () => {
    await expect(db.getRecord('nonexistent', 'some-id'))
      .rejects.toThrow("Not found: collection 'nonexistent'");
  });


  it('should update and keep history', async () => {
    db.createCollection('users_update');
    const { id } = await db.insertRecord('users_update', { name: 'v1' });
    
    await db.updateRecord('users_update', id, { name: 'v2' });
    
    const indexManager = module.get<IndexManager>(IndexManager);
    const history = indexManager.loadIndex('users_update').offsets[id];
    expect(history.length).toBe(2);
  });

  it('should mark record as deleted without removing from order', async () => {
    db.createCollection('users_delete');
    const { id } = await db.insertRecord('users_delete', { test: true });
    
    db.deleteRecord('users_delete', id);
    const indexManager = module.get<IndexManager>(IndexManager);
    const index = indexManager.loadIndex('users_delete');
    expect(index.offsets[id][0].deleted).toBe(true);
    expect(index.order.includes(id)).toBe(true);
  });

  it('should compact records (remove deleted)', async () => {
    db.createCollection('users_compact');
    const { id } = await db.insertRecord('users_compact', { name: 'remove-me' });
    
    db.deleteRecord('users_compact', id);
    db.compactCollection('users_compact');
    const indexManager = module.get<IndexManager>(IndexManager);
    const index = indexManager.loadIndex('users_compact');
    expect(index.offsets[id]).toBeUndefined();
  });

  it('should return records in order with pagination', async () => {
    db.createCollection('users_pagination');
    
    const id1 = (await db.insertRecord('users_pagination', { name: 'u1' })).id;
    const id2 = (await db.insertRecord('users_pagination', { name: 'u2' })).id;
    const id3 = (await db.insertRecord('users_pagination', { name: 'u3' })).id;
    
    const page = await db.getRecords('users_pagination', 2, 1) as any[];
    expect(page.length).toBe(2);
    
    expect(page[0].name).toBe('u2');
    expect(page[0].id).toBe(id2);
    expect(page[1].name).toBe('u3');
    expect(page[1].id).toBe(id3);
  });

  it('should serialize and deserialize JSON data correctly', async () => {
    db.createCollection('json_test');
    
    const testData = {
      name: 'John Doe',
      age: 30,
      email: 'john@example.com',
      nested: {
        address: '123 Main St',
        city: 'New York'
      },
      array: [1, 2, 3, 'test']
    };

    const { id } = await db.insertRecord('json_test', testData);
    const retrieved = await db.getRecord('json_test', id) as any;

    expect(retrieved).toBeDefined();
    expect(retrieved.id).toBe(id);
    expect(retrieved.name).toBe(testData.name);
    expect(retrieved.age).toBe(testData.age);
    expect(retrieved.email).toBe(testData.email);
    expect(retrieved.nested).toEqual(testData.nested);
    expect(retrieved.array).toEqual(testData.array);
  });

  it('should handle special characters and unicode in JSON', async () => {
    db.createCollection('json_unicode');
    
    const testData = {
      unicode: 'Hello',
      special: 'Special chars',
      emoji: '😀'
    };

    const { id } = await db.insertRecord('json_unicode', testData);
    const retrieved = await db.getRecord('json_unicode', id) as any;

    expect(retrieved.unicode).toBe(testData.unicode);
    expect(retrieved.special).toBe(testData.special);
    expect(retrieved.emoji).toBe(testData.emoji);
  });

  it('should handle null and undefined values in JSON', async () => {
    db.createCollection('json_null');
    
    const testData = {
      nullValue: null,
      undefinedValue: undefined,
      emptyString: '',
      zero: 0,
      falseValue: false
    };

    const { id } = await db.insertRecord('json_null', testData);
    const retrieved = await db.getRecord('json_null', id) as any;

    expect(retrieved.nullValue).toBeNull();
    expect(retrieved.undefinedValue).toBeUndefined();
    expect(retrieved.emptyString).toBe('');
    expect(retrieved.zero).toBe(0);
    expect(retrieved.falseValue).toBe(false);
  });

  it('should handle large JSON objects', async () => {
    db.createCollection('json_large');
    
    const largeData = {
      id: 1,
      data: Array.from({ length: 1000 }, (_, i) => ({
        index: i,
        value: `item-${i}`,
        timestamp: new Date().toISOString()
      }))
    };

    const { id } = await db.insertRecord('json_large', largeData);
    const retrieved = await db.getRecord('json_large', id) as any;

    expect(retrieved.id).toBe(largeData.id);
    expect(retrieved.data).toHaveLength(1000);
    expect(retrieved.data[0].index).toBe(0);
    expect(retrieved.data[999].index).toBe(999);
  });
});
