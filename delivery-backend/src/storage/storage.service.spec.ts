import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import { StorageService } from './storage.service';

jest.mock('fs');

const mockFs = fs as jest.Mocked<typeof fs>;

describe('StorageService', () => {
  // -------------------------------------------------------------------------
  // Local provider
  // -------------------------------------------------------------------------
  describe('local provider', () => {
    let service: StorageService;

    beforeEach(async () => {
      jest.clearAllMocks();

      const mockConfig = {
        get: jest.fn((key: string, fallback?: string) => {
          const map: Record<string, string> = {
            STORAGE_PROVIDER: 'local',
            STORAGE_LOCAL_PATH: './uploads',
          };
          return map[key] ?? fallback;
        }),
        getOrThrow: jest.fn(),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          StorageService,
          { provide: ConfigService, useValue: mockConfig },
        ],
      }).compile();

      service = module.get<StorageService>(StorageService);
    });

    it('writes buffer to disk and returns path', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.writeFileSync.mockReturnValue(undefined);

      const buffer = Buffer.from('test-image');
      const result = await service.uploadFile(buffer, 'photo.jpg', 'image/jpeg');

      expect(result).toBe('/uploads/photo.jpg');
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        expect.stringContaining('photo.jpg'),
        buffer,
      );
    });

    it('creates upload directory if missing', async () => {
      mockFs.existsSync.mockReturnValue(false);
      mockFs.mkdirSync.mockReturnValue(undefined as unknown as string);
      mockFs.writeFileSync.mockReturnValue(undefined);

      await service.uploadFile(Buffer.from('data'), 'file.jpg', 'image/jpeg');

      expect(mockFs.mkdirSync).toHaveBeenCalledWith(
        expect.any(String),
        { recursive: true },
      );
    });

    it('does not recreate directory when it exists', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.writeFileSync.mockReturnValue(undefined);

      await service.uploadFile(Buffer.from('data'), 'file.jpg', 'image/jpeg');

      expect(mockFs.mkdirSync).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Supabase provider
  // -------------------------------------------------------------------------
  describe('supabase provider', () => {
    let service: StorageService;
    let mockUpload: jest.Mock;
    let mockGetPublicUrl: jest.Mock;

    beforeEach(async () => {
      jest.clearAllMocks();

      mockUpload = jest.fn().mockResolvedValue({ error: null });
      mockGetPublicUrl = jest.fn().mockReturnValue({ data: { publicUrl: 'https://cdn.example.com/photo.jpg' } });

      jest.mock('@supabase/supabase-js', () => ({
        createClient: () => ({
          storage: {
            from: () => ({
              upload: mockUpload,
              getPublicUrl: mockGetPublicUrl,
            }),
          },
        }),
      }), { virtual: true });

      const mockConfig = {
        get: jest.fn((key: string, fallback?: string) => {
          const map: Record<string, string> = {
            STORAGE_PROVIDER: 'supabase',
            STORAGE_LOCAL_PATH: './uploads',
          };
          return map[key] ?? fallback;
        }),
        getOrThrow: jest.fn((key: string) => {
          const map: Record<string, string> = {
            SUPABASE_URL: 'https://project.supabase.co',
            SUPABASE_SERVICE_KEY: 'service-key',
            SUPABASE_BUCKET: 'photos',
          };
          if (!map[key]) throw new Error(`Missing ${key}`);
          return map[key];
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          StorageService,
          { provide: ConfigService, useValue: mockConfig },
        ],
      }).compile();

      service = module.get<StorageService>(StorageService);
    });

    it('uploads to supabase bucket and returns public URL', async () => {
      const buffer = Buffer.from('test-image');
      const result = await service.uploadFile(buffer, 'photo.jpg', 'image/jpeg');

      expect(result).toBe('https://cdn.example.com/photo.jpg');
    });

    it('throws on supabase upload failure', async () => {
      mockUpload.mockResolvedValue({ error: { message: 'Bucket not found' } });

      await expect(
        service.uploadFile(Buffer.from('data'), 'file.jpg', 'image/jpeg'),
      ).rejects.toThrow('Storage upload failed: Bucket not found');
    });
  });
});
