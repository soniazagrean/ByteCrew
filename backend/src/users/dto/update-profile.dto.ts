import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({
    nullable: true,
    example: 'Facultatea de Matematică și Informatică',
    maxLength: 150,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  faculty?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: 3,
    minimum: 1,
    maximum: 6,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  studyYear?: number | null;

  @ApiPropertyOptional({
    nullable: true,
    example: 'Matematică-Informatică (Română)',
    maxLength: 150,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  specialization?: string | null;
}