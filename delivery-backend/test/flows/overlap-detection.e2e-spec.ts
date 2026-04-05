import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createE2EApp, truncateAll, seedUser, seedJob, seedOverlappingJob } from '../setup-e2e';

describe('Overlap Detection (e2e)', () => {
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

  it('should reject accepting a job with HARD overlap (>50%)', async () => {
    // Seed job A: 2 hours from now
    const now = new Date();
    const start = new Date(now.getTime() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

    const jobA = await seedJob(prisma, { scheduledStart: start, scheduledEnd: end });

    // Accept job A
    await request(app.getHttpServer())
      .post(`/jobs/${jobA.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Seed job B with 75% overlap (same start, ends 30 min earlier)
    const jobB = await seedOverlappingJob(prisma, start, new Date(end.getTime() - 30 * 60 * 1000));

    // Attempt to accept job B - should fail with time_overlap
    const res = await request(app.getHttpServer())
      .post(`/jobs/${jobB.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(409);

    expect(res.body.code).toBe('time_overlap');
    expect(res.body.conflict.severity).toBe('HARD');
  });

  it('should reject accepting a job with SOFT overlap (<50%)', async () => {
    const now = new Date();
    const start = new Date(now.getTime() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

    const jobA = await seedJob(prisma, { scheduledStart: start, scheduledEnd: end });

    await request(app.getHttpServer())
      .post(`/jobs/${jobA.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Job B starts 90 min into job A (25% overlap of job B's 2hr window)
    const overlapStart = new Date(start.getTime() + 90 * 60 * 1000);
    const overlapEnd = new Date(overlapStart.getTime() + 2 * 60 * 60 * 1000);
    const jobB = await seedOverlappingJob(prisma, overlapStart, overlapEnd);

    const res = await request(app.getHttpServer())
      .post(`/jobs/${jobB.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(409);

    expect(res.body.code).toBe('time_overlap');
    expect(res.body.conflict.severity).toBe('SOFT');
  });

  it('should allow accepting a job with no overlap', async () => {
    const now = new Date();
    const startA = new Date(now.getTime() + 60 * 60 * 1000);
    const endA = new Date(startA.getTime() + 2 * 60 * 60 * 1000);

    const jobA = await seedJob(prisma, { scheduledStart: startA, scheduledEnd: endA });

    await request(app.getHttpServer())
      .post(`/jobs/${jobA.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Job B starts after job A ends
    const startB = new Date(endA.getTime() + 30 * 60 * 1000);
    const endB = new Date(startB.getTime() + 2 * 60 * 60 * 1000);
    const jobB = await seedOverlappingJob(prisma, startB, endB);

    const res = await request(app.getHttpServer())
      .post(`/jobs/${jobB.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.status).toBe('ACCEPTED');
  });
});
