import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createE2EApp, truncateAll, seedUser, seedJob } from '../setup-e2e';

describe('Job Lifecycle (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let accessToken: string;
  let jobId: string;
  let stopIds: string[];
  let packageIds: string[];

  beforeAll(async () => {
    app = await createE2EApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await truncateAll(prisma);

    // Seed user + job
    await seedUser(prisma);
    const job = await seedJob(prisma);
    jobId = job.id;
    stopIds = job.stops.map((s: { id: string }) => s.id);
    packageIds = job.stops.flatMap((s: { packages: { id: string }[] }) =>
      s.packages.map((p) => p.id),
    );

    // Login to get token
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'e2e-driver@example.com', password: 'Test1234!' });

    accessToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    await truncateAll(prisma);
    await app.close();
  });

  it('should complete full job lifecycle: accept -> start -> scan -> complete stops -> complete job', async () => {
    // 1. Accept job
    const acceptRes = await request(app.getHttpServer())
      .post(`/jobs/${jobId}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(acceptRes.body.status).toBe('ACCEPTED');

    // 2. Start job
    const startRes = await request(app.getHttpServer())
      .post(`/jobs/${jobId}/start`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(startRes.body.status).toBe('IN_PROGRESS');

    // 3. Arrive at stop 1
    await request(app.getHttpServer())
      .post(`/stops/${stopIds[0]}/arrive`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // 4. Scan packages for stop 1
    for (const pkgId of packageIds.slice(0, 2)) {
      await request(app.getHttpServer())
        .post(`/packages/${pkgId}/scan`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    }

    // 5. Complete stop 1
    await request(app.getHttpServer())
      .post(`/stops/${stopIds[0]}/complete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // 6. Complete stop 2 with force (auto-scan remaining packages)
    await request(app.getHttpServer())
      .post(`/stops/${stopIds[1]}/complete?force=true`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // 7. Complete job
    const completeRes = await request(app.getHttpServer())
      .post(`/jobs/${jobId}/complete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(completeRes.body.status).toBe('COMPLETED');

    // 8. Verify stats updated
    const statsRes = await request(app.getHttpServer())
      .get('/auth/me/stats')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(statsRes.body.completedToday).toBeGreaterThanOrEqual(1);
    expect(statsRes.body.earningsToday).toBeGreaterThanOrEqual(50);
  });
});
