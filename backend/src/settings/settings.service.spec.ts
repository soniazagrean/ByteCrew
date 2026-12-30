import { AppLanguage, AppTheme, UserSettings } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  let prisma: {
    userSettings: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
    };
  };
  let service: SettingsService;

  beforeEach(() => {
    prisma = {
      userSettings: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
    };
    service = new SettingsService(prisma as unknown as PrismaService);
  });

  describe('getSettings', () => {
    it('returns default ro/light settings when user has no saved preferences yet', async () => {
      prisma.userSettings.findUnique.mockResolvedValue(null);

      const result = await service.getSettings('user-1');

      expect(prisma.userSettings.findUnique).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
      expect(result).toEqual({
        language: AppLanguage.ro,
        theme: AppTheme.light,
        updatedAt: null,
      });
    });

    it('returns saved user settings when present', async () => {
      const saved: UserSettings = {
        userId: 'user-1',
        language: AppLanguage.en,
        theme: AppTheme.dark,
        updatedAt: new Date('2026-12-01T18:00:00.000Z'),
      };
      prisma.userSettings.findUnique.mockResolvedValue(saved);

      const result = await service.getSettings('user-1');

      expect(result).toEqual({
        language: AppLanguage.en,
        theme: AppTheme.dark,
        updatedAt: saved.updatedAt,
      });
    });
  });

  describe('updateSettings', () => {
    it('upserts partial settings with defaults on create', async () => {
      const updated: UserSettings = {
        userId: 'user-1',
        language: AppLanguage.ro,
        theme: AppTheme.dark,
        updatedAt: new Date('2026-12-01T18:05:00.000Z'),
      };
      prisma.userSettings.upsert.mockResolvedValue(updated);

      const result = await service.updateSettings('user-1', { theme: AppTheme.dark });

      expect(prisma.userSettings.upsert).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        create: {
          userId: 'user-1',
          language: AppLanguage.ro,
          theme: AppTheme.dark,
        },
        update: {
          theme: AppTheme.dark,
        },
      });
      expect(result).toEqual({
        language: AppLanguage.ro,
        theme: AppTheme.dark,
        updatedAt: updated.updatedAt,
      });
    });

    it('updates both language and theme when provided', async () => {
      const updated: UserSettings = {
        userId: 'user-1',
        language: AppLanguage.en,
        theme: AppTheme.dark,
        updatedAt: new Date('2026-12-01T18:10:00.000Z'),
      };
      prisma.userSettings.upsert.mockResolvedValue(updated);

      const result = await service.updateSettings('user-1', {
        language: AppLanguage.en,
        theme: AppTheme.dark,
      });

      expect(prisma.userSettings.upsert).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        create: {
          userId: 'user-1',
          language: AppLanguage.en,
          theme: AppTheme.dark,
        },
        update: {
          language: AppLanguage.en,
          theme: AppTheme.dark,
        },
      });
      expect(result.language).toBe(AppLanguage.en);
      expect(result.theme).toBe(AppTheme.dark);
    });
  });
});