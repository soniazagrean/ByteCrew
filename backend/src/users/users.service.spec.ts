import { NotFoundException } from '@nestjs/common';
import { User, UserRole } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ProfileService } from './profile.service';
import { UsersService } from './users.service';

const baseUser: User = {
  id: '11111111-1111-1111-1111-111111111111',
  email: 'ana.pop@stud.ubbcluj.ro',
  passwordHash: '$2a$10$hashedpassword',
  role: UserRole.student,
  emailVerifiedAt: null,
  bannedAt: null,
  faculty: null,
  studyYear: 2,
  specialization: 'Informatică (Română)',
  createdAt: new Date('2026-11-30T12:00:00.000Z'),
  updatedAt: new Date('2026-11-30T12:00:00.000Z'),
};

describe('UsersService & ProfileService', () => {
  let prisma: {
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let usersService: UsersService;
  let profileService: ProfileService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    usersService = new UsersService(prisma as unknown as PrismaService);
    profileService = new ProfileService(prisma as unknown as PrismaService);
  });

  describe('UsersService.findById', () => {
    it('returns sanitized user without passwordHash when found', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);

      const result = await usersService.findById(baseUser.id);

      expect(result).toEqual({
        id: baseUser.id,
        email: baseUser.email,
        role: UserRole.student,
        faculty: null,
        studyYear: 2,
        specialization: 'Informatică (Română)',
        emailVerified: false,
        createdAt: baseUser.createdAt,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('returns null when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(usersService.findById('missing-id')).resolves.toBeNull();
    });
  });

  describe('ProfileService.getProfile', () => {
    it('returns the user profile when user exists', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...baseUser,
        faculty: 'Facultatea de Matematică și Informatică',
      });

      const result = await profileService.getProfile(baseUser.id);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: baseUser.id } });
      expect(result.faculty).toBe('Facultatea de Matematică și Informatică');
      expect(result.studyYear).toBe(2);
      expect(result.specialization).toBe('Informatică (Română)');
    });

    it('throws NotFoundException when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(profileService.getProfile(baseUser.id)).rejects.toThrow(NotFoundException);
    });
  });

  describe('ProfileService.updateProfile', () => {
    it('updates faculty, studyYear, and specialization', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      prisma.user.update.mockResolvedValue({
        ...baseUser,
        faculty: 'Facultatea de Matematică și Informatică',
        studyYear: 3,
        specialization: 'Matematică-Informatică (Română)',
      });

      const result = await profileService.updateProfile(baseUser.id, {
        faculty: 'Facultatea de Matematică și Informatică',
        studyYear: 3,
        specialization: 'Matematică-Informatică (Română)',
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: baseUser.id },
        data: {
          faculty: 'Facultatea de Matematică și Informatică',
          studyYear: 3,
          specialization: 'Matematică-Informatică (Română)',
        },
      });
      expect(result).toMatchObject({
        faculty: 'Facultatea de Matematică și Informatică',
        studyYear: 3,
        specialization: 'Matematică-Informatică (Română)',
      });
    });

    it('performs a partial update when only one field is provided', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      prisma.user.update.mockResolvedValue({
        ...baseUser,
        faculty: 'FMI UBB',
      });

      await profileService.updateProfile(baseUser.id, { faculty: 'FMI UBB' });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: baseUser.id },
        data: { faculty: 'FMI UBB' },
      });
    });

    it('allows clearing nullable fields with null', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      prisma.user.update.mockResolvedValue({
        ...baseUser,
        studyYear: null,
        specialization: null,
      });

      const result = await profileService.updateProfile(baseUser.id, {
        studyYear: null,
        specialization: null,
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: baseUser.id },
        data: {
          studyYear: null,
          specialization: null,
        },
      });
      expect(result.studyYear).toBeNull();
      expect(result.specialization).toBeNull();
    });

    it('throws NotFoundException when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        profileService.updateProfile(baseUser.id, { faculty: 'FMI' }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});