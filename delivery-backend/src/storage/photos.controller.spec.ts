import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, NotFoundException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import { PhotosController } from './photos.controller';

jest.mock('fs');

const mockFs = fs as jest.Mocked<typeof fs>;

const mockJwt = {
  verify: jest.fn(),
};

const mockConfig = {
  get: jest.fn().mockReturnValue('./uploads'),
  getOrThrow: jest.fn().mockReturnValue('access-secret'),
};

describe('PhotosController', () => {
  let controller: PhotosController;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockConfig.get.mockReturnValue('./uploads');
    mockConfig.getOrThrow.mockReturnValue('access-secret');

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PhotosController],
      providers: [
        { provide: JwtService, useValue: mockJwt },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    controller = module.get<PhotosController>(PhotosController);
  });

  const mockRes = () => {
    const res = {
      setHeader: jest.fn(),
      pipe: jest.fn(),
    };
    return res as unknown as import('express').Response;
  };

  const mockReq = (bearer?: string) => ({
    headers: { authorization: bearer },
  }) as unknown as import('express').Request;

  describe('servePhoto()', () => {
    it('throws UnauthorizedException when no token provided', () => {
      expect(() =>
        controller.servePhoto('photo.jpg', undefined, mockReq() as never, mockRes()),
      ).toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when JWT verification fails', () => {
      mockJwt.verify.mockImplementation(() => { throw new Error('Invalid'); });

      expect(() =>
        controller.servePhoto('photo.jpg', undefined, mockReq('Bearer bad-token') as never, mockRes()),
      ).toThrow(UnauthorizedException);
    });

    it('accepts token from query param', () => {
      mockJwt.verify.mockReturnValue({});
      mockFs.existsSync.mockReturnValue(true);
      mockFs.createReadStream.mockReturnValue({ pipe: jest.fn() } as never);

      const res = mockRes();
      controller.servePhoto('photo.jpg', 'valid-token', mockReq() as never, res);

      expect(mockJwt.verify).toHaveBeenCalledWith('valid-token', { secret: 'access-secret' });
    });

    it('throws BadRequestException for path traversal attempts', () => {
      mockJwt.verify.mockReturnValue({});

      expect(() =>
        controller.servePhoto('../etc/passwd', undefined, mockReq('Bearer valid') as never, mockRes()),
      ).toThrow(BadRequestException);
    });

    it('throws BadRequestException for unsupported file extensions', () => {
      mockJwt.verify.mockReturnValue({});

      expect(() =>
        controller.servePhoto('file.exe', undefined, mockReq('Bearer valid') as never, mockRes()),
      ).toThrow(BadRequestException);
    });

    it('throws NotFoundException when file does not exist', () => {
      mockJwt.verify.mockReturnValue({});
      mockFs.existsSync.mockReturnValue(false);

      expect(() =>
        controller.servePhoto('photo.jpg', undefined, mockReq('Bearer valid') as never, mockRes()),
      ).toThrow(NotFoundException);
    });

    it('streams file with correct content type for JPEG', () => {
      mockJwt.verify.mockReturnValue({});
      mockFs.existsSync.mockReturnValue(true);
      const mockStream = { pipe: jest.fn() };
      mockFs.createReadStream.mockReturnValue(mockStream as never);

      const res = mockRes();
      controller.servePhoto('photo.jpg', undefined, mockReq('Bearer valid') as never, res);

      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'image/jpeg');
      expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, max-age=3600');
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });

    it('streams file with correct content type for PNG', () => {
      mockJwt.verify.mockReturnValue({});
      mockFs.existsSync.mockReturnValue(true);
      mockFs.createReadStream.mockReturnValue({ pipe: jest.fn() } as never);

      const res = mockRes();
      controller.servePhoto('photo.png', undefined, mockReq('Bearer valid') as never, res);

      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'image/png');
    });
  });
});
