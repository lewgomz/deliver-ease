import { Test, TestingModule } from '@nestjs/testing';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

const mockJobsService = {
  findAll: jest.fn(),
  findMine: jest.fn(),
  findCompleted: jest.fn(),
  findOne: jest.fn(),
  accept: jest.fn(),
  start: jest.fn(),
  cancel: jest.fn(),
  complete: jest.fn(),
  getStops: jest.fn(),
};

const mockUser = { id: 'user-1', email: 'driver@example.com' };

describe('JobsController', () => {
  let controller: JobsController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobsController],
      providers: [{ provide: JobsService, useValue: mockJobsService }],
    }).compile();

    controller = module.get<JobsController>(JobsController);
  });

  describe('findAll()', () => {
    it('delegates to JobsService.findAll with query', async () => {
      const query = { page: 1, limit: 10 };
      mockJobsService.findAll.mockResolvedValue({ items: [], meta: {} });

      await controller.findAll(query as never);

      expect(mockJobsService.findAll).toHaveBeenCalledWith(query);
    });
  });

  describe('findMine()', () => {
    it('delegates to JobsService.findMine with user id', async () => {
      mockJobsService.findMine.mockResolvedValue([]);

      await controller.findMine(mockUser as never);

      expect(mockJobsService.findMine).toHaveBeenCalledWith('user-1');
    });
  });

  describe('findCompleted()', () => {
    it('parses page and limit from query strings', async () => {
      mockJobsService.findCompleted.mockResolvedValue({ items: [], meta: {} });

      await controller.findCompleted('2', '15', mockUser as never);

      expect(mockJobsService.findCompleted).toHaveBeenCalledWith('user-1', 2, 15);
    });

    it('defaults to page 1 and limit 20', async () => {
      mockJobsService.findCompleted.mockResolvedValue({ items: [], meta: {} });

      await controller.findCompleted(undefined, undefined, mockUser as never);

      expect(mockJobsService.findCompleted).toHaveBeenCalledWith('user-1', 1, 20);
    });

    it('caps limit at 100', async () => {
      mockJobsService.findCompleted.mockResolvedValue({ items: [], meta: {} });

      await controller.findCompleted('1', '500', mockUser as never);

      expect(mockJobsService.findCompleted).toHaveBeenCalledWith('user-1', 1, 100);
    });
  });

  describe('findOne()', () => {
    it('delegates to JobsService.findOne with id and user', async () => {
      mockJobsService.findOne.mockResolvedValue({ id: 'job-1' });

      await controller.findOne('job-1', mockUser as never);

      expect(mockJobsService.findOne).toHaveBeenCalledWith('job-1', 'user-1');
    });
  });

  describe('accept()', () => {
    it('delegates to JobsService.accept', async () => {
      mockJobsService.accept.mockResolvedValue({ status: 'ACCEPTED' });

      await controller.accept('job-1', mockUser as never);

      expect(mockJobsService.accept).toHaveBeenCalledWith('job-1', 'user-1');
    });
  });

  describe('start()', () => {
    it('delegates to JobsService.start', async () => {
      mockJobsService.start.mockResolvedValue({ status: 'IN_PROGRESS' });

      await controller.start('job-1', mockUser as never);

      expect(mockJobsService.start).toHaveBeenCalledWith('job-1', 'user-1');
    });
  });

  describe('cancel()', () => {
    it('delegates to JobsService.cancel', async () => {
      mockJobsService.cancel.mockResolvedValue({ status: 'DROPPED' });

      await controller.cancel('job-1', mockUser as never);

      expect(mockJobsService.cancel).toHaveBeenCalledWith('job-1', 'user-1');
    });
  });

  describe('complete()', () => {
    it('delegates to JobsService.complete', async () => {
      mockJobsService.complete.mockResolvedValue({ status: 'COMPLETED' });

      await controller.complete('job-1', mockUser as never);

      expect(mockJobsService.complete).toHaveBeenCalledWith('job-1', 'user-1');
    });
  });

  describe('getStops()', () => {
    it('delegates to JobsService.getStops', async () => {
      mockJobsService.getStops.mockResolvedValue([]);

      await controller.getStops('job-1', mockUser as never);

      expect(mockJobsService.getStops).toHaveBeenCalledWith('job-1', 'user-1');
    });
  });
});
