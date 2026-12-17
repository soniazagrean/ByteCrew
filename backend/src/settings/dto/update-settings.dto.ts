import { ApiPropertyOptional } from '@nestjs/swagger';
import { AppLanguage, AppTheme } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

const normalizeLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class UpdateSettingsDto {
  @ApiPropertyOptional({ enum: AppLanguage, example: AppLanguage.ro })
  @IsOptional()
  @Transform(normalizeLower)
  @IsIn([AppLanguage.ro, AppLanguage.en], { message: 'Language must be either "ro" or "en".' })
  language?: AppLanguage;

  @ApiPropertyOptional({ enum: AppTheme, example: AppTheme.dark })
  @IsOptional()
  @Transform(normalizeLower)
  @IsIn([AppTheme.light, AppTheme.dark], { message: 'Theme must be either "light" or "dark".' })
  theme?: AppTheme;
}