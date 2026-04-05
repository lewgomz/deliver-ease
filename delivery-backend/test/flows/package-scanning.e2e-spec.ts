import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createE2EApp, truncateAll, seedUser, seedJob } from '../setup-e2e';

describe('Package Scanning (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let accessToken: string;

  beforeAll(async () => {
    app = await createE2EApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await truncateAll(prisma);
    await seedUser(prisma);

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'e2e-driver@example.com', password: 'Test1234!' });

    accessToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    await truncateAll(prisma);
    await app.close();
  });

  it('should scan packages by barcode within a stop', async () => {
    const job = await seedJob(prisma);
    const stopId = job.stops[0].id;
    const barcode = job.stops[0].packages[0].barcode;

    // Accept and start job
    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/start`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Scan package by barcode
    const scanRes = await request(app.getHttpServer())
      .post('/packages/scan-barcode')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ barcode, stopId })
      .expect(200);

    expect(scanRes.body.status).toBe('SCANNED');

    // Verify packages endpoint shows updated status
    const packagesRes = await request(app.getHttpServer())
      .get(`/stops/${stopId}/packages`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const scannedPkg = packagesRes.body.find(
      (p: { barcode: string }) => p.barcode === barcode,
    );
    expect(scannedPkg.status).toBe('SCANNED');
  });

  it('should scan package by ID', async () => {
    const job = await seedJob(prisma);
    const packageId = job.stops[0].packages[0].id;

    // Accept and start job
    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`);
    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/start`)
      .set('Authorization', `Bearer ${accessToken}`);

    const res = await request(app.getHttpServer())
      .post(`/packages/${packageId}/scan`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.status).toBe('SCANNED');
  });

  it('should reject scanning already-scanned package', async () => {
    const job = await seedJob(prisma);
    const packageId = job.stops[0].packages[0].id;

    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`);
    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/start`)
      .set('Authorization', `Bearer ${accessToken}`);

    // First scan succeeds
    await request(app.getHttpServer())
      .post(`/packages/${packageId}/scan`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Second scan fails
    const res = await request(app.getHttpServer())
      .post(`/packages/${packageId}/scan`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(409);

    expect(res.body.code).toBe('already_scanned');
  });

  it('should upload a delivery photo to a stop', async () => {
    const job = await seedJob(prisma);
    const stopId = job.stops[0].id;

    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`);
    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/start`)
      .set('Authorization', `Bearer ${accessToken}`);

    const res = await request(app.getHttpServer())
      .post(`/stops/${stopId}/photo`)
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('photo', Buffer.from('fake-image-data'), {
        filename: 'delivery.jpg',
        contentType: 'image/jpeg',
      })
      .expect(200);

    expect(res.body.photoUrl).toBeDefined();
    expect(res.body.photoUrl).toContain('/uploads/');
  });
});
