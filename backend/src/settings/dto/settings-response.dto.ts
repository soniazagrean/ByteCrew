import { ApiProperty } from '@nestjs/swagger';
import { AppLanguage, AppTheme, UserSettings } from '@prisma/client';

export class SettingsResponseDto {
  @ApiProperty({ enum: AppLanguage, example: AppLanguage.ro })
  language!: AppLanguage;

  @ApiProperty({ enum: AppTheme, example: AppTheme.light })
  theme!: AppTheme;

  @ApiProperty({ nullable: true, type: Date })
  updatedAt!: Date | null;
}

export function toSettingsResponse(settings: UserSettings | null): SettingsResponseDto {
  if (!settings) {
    return {
      language: AppLanguage.ro,
      theme: AppTheme.light,
      updatedAt: null,
    };
  }

  return {
    language: settings.language,
    theme: settings.theme,
    updatedAt: settings.updatedAt,
  };
}