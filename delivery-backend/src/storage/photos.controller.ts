import { Controller, Get, Param, Query, Res, Req, NotFoundException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import type { Response, Request } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import { Public } from '../common/decorators/public.decorator';

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

@ApiTags('uploads')
@Controller('uploads')
export class PhotosController {
  private readonly uploadsDir: string;

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {
    this.uploadsDir = path.resolve(
      config.get<string>('STORAGE_LOCAL_PATH', './uploads'),
    );
  }

  @Get(':filename')
  @Public()
  @ApiOperation({ summary: 'Get an uploaded photo (auth via header or query token)' })
  @ApiQuery({ name: 'token', required: false, description: 'JWT access token for image loading' })
  servePhoto(
    @Param('filename') filename: string,
    @Query('token') queryToken: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): void {
    // Authenticate: accept Bearer header OR ?token= query param
    const bearerHeader = req.headers.authorization;
    const token = bearerHeader?.startsWith('Bearer ')
      ? bearerHeader.slice(7)
      : queryToken;

    if (!token) {
      throw new UnauthorizedException({ code: 'unauthorized', message: 'Authentication required' });
    }

    try {
      this.jwt.verify(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new UnauthorizedException({ code: 'invalid_token', message: 'Invalid or expired token' });
    }

    // Validate filename to prevent path traversal
    const sanitized = path.basename(filename);
    if (sanitized !== filename || filename.includes('\0')) {
      throw new BadRequestException({ code: 'invalid_filename', message: 'Invalid filename' });
    }

    const ext = path.extname(sanitized).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new BadRequestException({ code: 'invalid_file_type', message: 'Unsupported file type' });
    }

    const filePath = path.join(this.uploadsDir, sanitized);

    if (!fs.existsSync(filePath)) {
      throw new NotFoundException({ code: 'not_found', message: 'Photo not found' });
    }

    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };

    res.setHeader('Content-Type', mimeMap[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }
}
