import { Injectable } from '@nestjs/common';
import { AppLanguage, AppTheme } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { SettingsResponseDto, toSettingsResponse } from './dto/settings-response.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(userId: string): Promise<SettingsResponseDto> {
    const settings = await this.prisma.userSettings.findUnique({
      where: { userId },
    });
    return toSettingsResponse(settings);
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto): Promise<SettingsResponseDto> {
    const updated = await this.prisma.userSettings.upsert({
      where: { userId },
      create: {
        userId,
        language: dto.language ?? AppLanguage.ro,
        theme: dto.theme ?? AppTheme.light,
      },
      update: {
        ...(dto.language !== undefined ? { language: dto.language } : {}),
        ...(dto.theme !== undefined ? { theme: dto.theme } : {}),
      },
    });

    return toSettingsResponse(updated);
  }
}