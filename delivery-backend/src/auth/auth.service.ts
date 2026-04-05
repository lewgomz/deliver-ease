import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { JWT_DEFAULTS } from '../common/config/constants';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto): Promise<TokenPair & { user: object }> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException({ code: 'invalid_credentials', message: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) {
      throw new UnauthorizedException({ code: 'invalid_credentials', message: 'Invalid email or password' });
    }

    const tokens = await this.issueTokens(user.id, user.email);
    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    };
  }

  async refresh(userId: string, _email: string, jti: string): Promise<TokenPair> {
    const tokenRecord = await this.prisma.refreshToken.findFirst({
      where: { userId, token: this.hashToken(jti), revokedAt: null },
    });

    if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
      // If already revoked, treat as compromise: revoke all tokens
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({ code: 'invalid_refresh_token', message: 'Refresh token is invalid or expired' });
    }

    // Rotate: revoke old token
    await this.prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return this.issueTokens(user.id, user.email);
  }

  async logout(userId: string, jti: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, token: this.hashToken(jti), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(userId: string): Promise<object> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, phone: true, isActive: true, createdAt: true },
    });
    return user;
  }

  async getStats(userId: string): Promise<object> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [completedToday, completedTotal, earningsToday, earningsTotal] = await Promise.all([
      this.prisma.job.count({ where: { assignedToId: userId, status: 'COMPLETED', completedAt: { gte: today } } }),
      this.prisma.job.count({ where: { assignedToId: userId, status: 'COMPLETED' } }),
      this.prisma.job.aggregate({ where: { assignedToId: userId, status: 'COMPLETED', completedAt: { gte: today } }, _sum: { payAmount: true } }),
      this.prisma.job.aggregate({ where: { assignedToId: userId, status: 'COMPLETED' }, _sum: { payAmount: true } }),
    ]);

    return {
      completedToday,
      completedTotal,
      earningsToday: earningsToday._sum.payAmount ?? 0,
      earningsTotal: earningsTotal._sum.payAmount ?? 0,
    };
  }

  async getAnalytics(userId: string, from: Date, to: Date) {
    // Ensure 'to' covers the entire end day
    const toEnd = new Date(to);
    toEnd.setHours(23, 59, 59, 999);

    const jobs = await this.prisma.job.findMany({
      where: {
        assignedToId: userId,
        status: { in: ['COMPLETED', 'DROPPED', 'EXPIRED'] },
        scheduledStart: { gte: from, lte: toEnd },
      },
      select: {
        status: true,
        payAmount: true,
        totalStops: true,
        totalPackages: true,
        startedAt: true,
        completedAt: true,
        scheduledStart: true,
      },
    });

    const completed = jobs.filter((j) => j.status === 'COMPLETED');
    const dropped = jobs.filter((j) => j.status === 'DROPPED');
    const expired = jobs.filter((j) => j.status === 'EXPIRED');

    const totalEarnings = completed.reduce((s, j) => s + j.payAmount, 0);
    const droppedEarnings = dropped.reduce((s, j) => s + j.payAmount, 0);

    const durations = completed
      .filter((j) => j.startedAt && j.completedAt)
      .map((j) => (j.completedAt!.getTime() - j.startedAt!.getTime()) / 60000);
    const avgDuration = durations.length > 0
      ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length)
      : 0;

    const summary = {
      totalJobs: jobs.length,
      completedJobs: completed.length,
      droppedJobs: dropped.length,
      expiredJobs: expired.length,
      totalEarnings,
      droppedEarnings,
      avgEarningsPerJob: completed.length > 0 ? Math.round(totalEarnings / completed.length) : 0,
      totalStops: completed.reduce((s, j) => s + j.totalStops, 0),
      totalPackages: completed.reduce((s, j) => s + j.totalPackages, 0),
      avgDurationMinutes: avgDuration,
      completionRate: jobs.length > 0 ? completed.length / jobs.length : 0,
    };

    const statusBreakdown = [
      { status: 'COMPLETED', count: completed.length },
      { status: 'DROPPED', count: dropped.length },
      { status: 'EXPIRED', count: expired.length },
    ];

    // Build daily timeline
    const timelineMap = new Map<string, { completed: number; dropped: number; expired: number; earnings: number }>();
    const cursor = new Date(from);
    while (cursor <= toEnd) {
      timelineMap.set(cursor.toISOString().slice(0, 10), { completed: 0, dropped: 0, expired: 0, earnings: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }

    for (const job of jobs) {
      const day = job.scheduledStart.toISOString().slice(0, 10);
      const entry = timelineMap.get(day);
      if (!entry) continue;
      if (job.status === 'COMPLETED') { entry.completed++; entry.earnings += job.payAmount; }
      else if (job.status === 'DROPPED') { entry.dropped++; }
      else if (job.status === 'EXPIRED') { entry.expired++; }
    }

    const timeline = Array.from(timelineMap.entries()).map(([date, data]) => ({ date, ...data }));

    return { summary, statusBreakdown, timeline };
  }

  private async issueTokens(userId: string, email: string): Promise<TokenPair> {
    const jti = crypto.randomUUID();
    const accessExpiry = this.config.get<string>('JWT_ACCESS_EXPIRY', JWT_DEFAULTS.ACCESS_EXPIRY);
    const refreshExpiry = this.config.get<string>('JWT_REFRESH_EXPIRY', JWT_DEFAULTS.REFRESH_EXPIRY);

    const accessOpts: JwtSignOptions = {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.parseExpiryToMs(accessExpiry) / 1000,
    };
    const accessToken = this.jwt.sign({ sub: userId, email }, accessOpts);

    const refreshOpts: JwtSignOptions = {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.parseExpiryToMs(refreshExpiry) / 1000,
    };
    const refreshToken = this.jwt.sign({ sub: userId, email, jti }, refreshOpts);

    const expiresAt = new Date(
      Date.now() + this.parseExpiryToMs(refreshExpiry),
    );

    await this.prisma.refreshToken.create({
      data: { userId, token: this.hashToken(jti), expiresAt },
    });

    const accessExpiresInSeconds = Math.floor(
      this.parseExpiryToMs(accessExpiry) / 1000,
    );

    return { accessToken, refreshToken, expiresIn: accessExpiresInSeconds };
  }

  private parseExpiryToMs(expiry: string): number {
    const match = expiry.match(/^(\d+)\s*(s|m|h|d)$/);
    if (!match) {
      throw new Error(`Invalid expiry format: ${expiry}`);
    }
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return value * multipliers[unit];
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
