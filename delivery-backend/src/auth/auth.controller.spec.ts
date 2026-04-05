import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

const mockAuthService = {
  login: jest.fn(),
  refresh: jest.fn(),
  logout: jest.fn(),
  getMe: jest.fn(),
  getStats: jest.fn(),
  getAnalytics: jest.fn(),
};

const mockUser = { id: 'user-1', email: 'driver@example.com' };

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  describe('login()', () => {
    it('delegates to AuthService.login with dto', async () => {
      const dto = { email: 'driver@example.com', password: 'Test1234!' };
      const expected = { accessToken: 'at', refreshToken: 'rt', expiresIn: 900, user: mockUser };
      mockAuthService.login.mockResolvedValue(expected);

      const result = await controller.login(dto);

      expect(mockAuthService.login).toHaveBeenCalledWith(dto);
      expect(result).toEqual(expected);
    });
  });

  describe('refresh()', () => {
    it('delegates to AuthService.refresh with user id, email, and jti', async () => {
      const user = { ...mockUser, jti: 'jti-123' };
      const expected = { accessToken: 'new-at', refreshToken: 'new-rt', expiresIn: 900 };
      mockAuthService.refresh.mockResolvedValue(expected);

      const result = await controller.refresh(user, {} as never);

      expect(mockAuthService.refresh).toHaveBeenCalledWith('user-1', 'driver@example.com', 'jti-123');
      expect(result).toEqual(expected);
    });
  });

  describe('logout()', () => {
    it('delegates to AuthService.logout with user id and jti', async () => {
      const user = { ...mockUser, jti: 'jti-456' };
      mockAuthService.logout.mockResolvedValue(undefined);

      await controller.logout(user, {} as never);

      expect(mockAuthService.logout).toHaveBeenCalledWith('user-1', 'jti-456');
    });

    it('passes empty string when jti is undefined', async () => {
      mockAuthService.logout.mockResolvedValue(undefined);

      await controller.logout(mockUser as never, {} as never);

      expect(mockAuthService.logout).toHaveBeenCalledWith('user-1', '');
    });
  });

  describe('getMe()', () => {
    it('delegates to AuthService.getMe with user id', async () => {
      mockAuthService.getMe.mockResolvedValue(mockUser);

      const result = await controller.getMe(mockUser as never);

      expect(mockAuthService.getMe).toHaveBeenCalledWith('user-1');
      expect(result).toEqual(mockUser);
    });
  });

  describe('getStats()', () => {
    it('delegates to AuthService.getStats with user id', async () => {
      const stats = { completedToday: 5 };
      mockAuthService.getStats.mockResolvedValue(stats);

      const result = await controller.getStats(mockUser as never);

      expect(mockAuthService.getStats).toHaveBeenCalledWith('user-1');
      expect(result).toEqual(stats);
    });
  });

  describe('getAnalytics()', () => {
    it('delegates to AuthService.getAnalytics with parsed dates', async () => {
      const analytics = { summary: {} };
      mockAuthService.getAnalytics.mockResolvedValue(analytics);

      const result = await controller.getAnalytics(mockUser as never, '2025-03-01', '2025-03-31');

      expect(mockAuthService.getAnalytics).toHaveBeenCalledWith(
        'user-1',
        new Date('2025-03-01'),
        new Date('2025-03-31'),
      );
      expect(result).toEqual(analytics);
    });

    it('uses default date range when no params provided', async () => {
      mockAuthService.getAnalytics.mockResolvedValue({});

      await controller.getAnalytics(mockUser as never);

      expect(mockAuthService.getAnalytics).toHaveBeenCalledWith(
        'user-1',
        expect.any(Date),
        expect.any(Date),
      );
    });
  });
});
