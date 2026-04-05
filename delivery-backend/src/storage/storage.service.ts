import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly provider: string;
  private readonly localPath: string;

  constructor(private readonly config: ConfigService) {
    this.provider = config.get<string>('STORAGE_PROVIDER', 'local');
    this.localPath = config.get<string>('STORAGE_LOCAL_PATH', './uploads');
  }

  async uploadFile(buffer: Buffer, filename: string, mimeType: string): Promise<string> {
    if (this.provider === 'local') {
      return this.uploadLocal(buffer, filename);
    }
    return this.uploadSupabase(buffer, filename, mimeType);
  }

  private async uploadLocal(buffer: Buffer, filename: string): Promise<string> {
    const uploadsDir = path.resolve(this.localPath);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const filePath = path.join(uploadsDir, filename);
    fs.writeFileSync(filePath, buffer);
    return `/uploads/${filename}`;
  }

  private async uploadSupabase(buffer: Buffer, filename: string, mimeType: string): Promise<string> {
    // Lazy import to avoid requiring @supabase/supabase-js when using local storage
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createClient } = require('@supabase/supabase-js') as { createClient: (url: string, key: string) => { storage: { from: (b: string) => { upload: (f: string, buf: Buffer, opts: object) => Promise<{ error: { message: string } | null }>; getPublicUrl: (f: string) => { data: { publicUrl: string } } } } } };
    const supabase = createClient(
      this.config.getOrThrow<string>('SUPABASE_URL'),
      this.config.getOrThrow<string>('SUPABASE_SERVICE_KEY'),
    );
    const bucket = this.config.getOrThrow<string>('SUPABASE_BUCKET');
    const { error } = await supabase.storage.from(bucket).upload(filename, buffer, {
      contentType: mimeType,
      upsert: false,
    });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    const { data } = supabase.storage.from(bucket).getPublicUrl(filename);
    return data.publicUrl;
  }
}
