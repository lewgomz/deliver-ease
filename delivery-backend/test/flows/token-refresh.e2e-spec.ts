import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createE2EApp, truncateAll, seedUser, seedJob } from '../setup-e2e';

describe('Token Refresh During Active Job (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createE2EApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await truncateAll(prisma);
    await seedUser(prisma);
  });

  afterAll(async () => {
    await truncateAll(prisma);
    await app.close();
  });

  it('should refresh token and continue job operations', async () => {
    const job = await seedJob(prisma);

    // 1. Login
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'e2e-driver@example.com', password: 'Test1234!' })
      .expect(200);

    const { accessToken, refreshToken } = loginRes.body;

    // 2. Accept and start job with original token
    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/start`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // 3. Refresh tokens
    const refreshRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${refreshToken}`)
      .send({ refreshToken })
      .expect(200);

    const newAccessToken = refreshRes.body.accessToken;
    const newRefreshToken = refreshRes.body.refreshToken;

    expect(newAccessToken).toBeDefined();
    expect(newRefreshToken).toBeDefined();
    expect(newAccessToken).not.toBe(accessToken);

    // 4. Continue job operations with new token
    const stopsRes = await request(app.getHttpServer())
      .get(`/jobs/${job.id}/stops`)
      .set('Authorization', `Bearer ${newAccessToken}`)
      .expect(200);

    expect(stopsRes.body).toHaveLength(2);

    // 5. Complete stops with force and complete job using new token
    for (const stop of stopsRes.body) {
      await request(app.getHttpServer())
        .post(`/stops/${stop.id}/complete?force=true`)
        .set('Authorization', `Bearer ${newAccessToken}`)
        .expect(200);
    }

    const completeRes = await request(app.getHttpServer())
      .post(`/jobs/${job.id}/complete`)
      .set('Authorization', `Bearer ${newAccessToken}`)
      .expect(200);

    expect(completeRes.body.status).toBe('COMPLETED');

    // 6. Verify old refresh token is now invalid
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${refreshToken}`)
      .send({ refreshToken })
      .expect(401);
  });

  it('should reject operations after logout', async () => {
    const job = await seedJob(prisma);

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'e2e-driver@example.com', password: 'Test1234!' })
      .expect(200);

    const { accessToken, refreshToken } = loginRes.body;

    // Accept job
    await request(app.getHttpServer())
      .post(`/jobs/${job.id}/accept`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Logout
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ refreshToken })
      .expect(204);

    // Refresh should fail after logout
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${refreshToken}`)
      .send({ refreshToken })
      .expect(401);
  });
});
