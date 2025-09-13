import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '../../src/pipes/validation.pipe';
import * as fs from 'fs';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
    .overrideProvider(ConfigService)
    .useValue({
      get: jest.fn((key: string) => {
        if (key === 'SDD_DATA_PATH') return './data_test';
        if (key === 'SDD_INDEX_PATH') return './data_test';
        if (key === 'SDD_STORE_TYPE') return 'json';
        return undefined;
      }),
    })
    .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
  });

  it('/collections/users (POST)', () => {
    return request(app.getHttpServer())
      .post('/collections/users')
      .expect(201)
      .expect(res => {
        expect(res.body.message).toContain('created');
      });
  });

  it('/users (POST) JSON', async () => {
    if (fs.existsSync('data_test/users.log')) fs.rmSync('data_test/users.log', { force: true });
    if (fs.existsSync('data_test/users.index.json')) fs.rmSync('data_test/users.index.json', { force: true });
    
    await request(app.getHttpServer())
      .post('/collections/users')
      .expect(201);
    
    await request(app.getHttpServer())
      .post('/users')
      .send({ body: { name: 'Bob' } })
      .expect(201);
  });

  it('/nonexistent (POST) should return error for non-existent collection', () => {
    return request(app.getHttpServer())
      .post('/nonexistent')
      .send({ body: { name: 'Test' } })
      .expect(404)
      .expect(res => {
        expect(res.body.message).toContain('Not found');
      });
  });

  it('/files/binary (POST) Binary', () => {
    fs.writeFileSync('sample.bin', Buffer.from('binary-content'));
    return request(app.getHttpServer())
      .post('/collections/files')
      .expect(201)
      .then(() => {
        return request(app.getHttpServer())
          .post('/files/binary')
          .attach('file', 'sample.bin')
          .expect(201);
      })
      .then(() => {
        if (fs.existsSync('sample.bin')) fs.unlinkSync('sample.bin');
      });
  });

  it('/users/:id (GET) JSON record', async () => {
    if (fs.existsSync('data_test/users.log')) fs.rmSync('data_test/users.log', { force: true });
    if (fs.existsSync('data_test/users.index.json')) fs.rmSync('data_test/users.index.json', { force: true });
    
    await request(app.getHttpServer())
      .post('/collections/users')
      .expect(201);
    
    const insertRes = await request(app.getHttpServer())
      .post('/users')
      .send({ body: { name: 'Charlie' } });
    const id = insertRes.body.id;
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const getRes = await request(app.getHttpServer())
      .get(`/users/${id}`)
      .expect(200);
    
    expect(getRes.body).not.toBeNull();
    expect(getRes.body).toBeDefined();
    expect(getRes.body.id).toBe(id);
    expect(getRes.body.name).toBe('Charlie');
  });

  it('/users/:id (GET) should return 404 for non-existent record', async () => {
    await request(app.getHttpServer())
      .get('/users/nonexistent-id')
      .expect(404)
      .expect(res => {
        expect(res.body.message).toContain('Not found');
      });
  });

  it('/users/:id (PUT) update keeps history', async () => {
    const insertRes = await request(app.getHttpServer())
      .post('/users')
      .send({ body: { name: 'Dave' } });
    const id = insertRes.body.id;
    await request(app.getHttpServer())
      .put(`/users/${id}`)
      .send({ body: { name: 'DaveUpdated' } })
      .expect(200);
    const index = JSON.parse(fs.readFileSync('data_test/users.index.json', 'utf8'));
    expect(index.offsets[id].length).toBeGreaterThan(1);
  });

  it('/users/:id (DELETE) mark as deleted', async () => {
    const insertRes = await request(app.getHttpServer())
      .post('/users')
      .send({ body: { name: 'Eve' } });
    const id = insertRes.body.id;
    await request(app.getHttpServer())
      .delete(`/users/${id}`)
      .expect(200);
    const index = JSON.parse(fs.readFileSync('data_test/users.index.json', 'utf8'));
    expect(index.order.includes(id)).toBe(true);
    expect(index.offsets[id][index.offsets[id].length - 1].deleted).toBe(true);
  });

  it('/users (GET) pagination', async () => {
    if (fs.existsSync('data_test/users.log')) fs.rmSync('data_test/users.log', { force: true });
    if (fs.existsSync('data_test/users.index.json')) fs.rmSync('data_test/users.index.json', { force: true });
    
    await request(app.getHttpServer()).post('/collections/users').expect(201);

    const names = ['p1', 'p2', 'p3', 'p4'];
    for (const name of names) {
      await request(app.getHttpServer())
        .post('/users')
        .send({ body: { name } });
    }

    await new Promise(resolve => setTimeout(resolve, 100));

    const pageRes = await request(app.getHttpServer())
      .get('/users?limit=2&skip=1')
      .expect(200);

    expect(pageRes.body.data.length).toBe(2);
    expect(pageRes.body.data[0].name).toBe('p2');
    expect(pageRes.body.data[1].name).toBe('p3');
  });

  afterAll(async () => {
    await app.close();
    if (fs.existsSync('data_test')) fs.rmSync('data_test', { recursive: true, force: true });
  });
});
