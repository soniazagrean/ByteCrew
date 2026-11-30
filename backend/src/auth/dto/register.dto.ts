import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ALLOWED_EMAIL_DOMAIN, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../auth.constants';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const STUDENT_EMAIL = new RegExp(`@${escapeRegExp(ALLOWED_EMAIL_DOMAIN)}$`);

export const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Body of POST /auth/register. A `role` field, if sent, is dropped: new accounts are always students. */
export class RegisterDto {
  @ApiProperty({ example: `ana.pop@${ALLOWED_EMAIL_DOMAIN}` })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Enter a valid email address.' })
  @Matches(STUDENT_EMAIL, { message: `Use your student email (@${ALLOWED_EMAIL_DOMAIN}).` })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH, maxLength: PASSWORD_MAX_LENGTH })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH, { message: `Password must have at least ${PASSWORD_MIN_LENGTH} characters.` })
  @MaxLength(PASSWORD_MAX_LENGTH, { message: `Password must have at most ${PASSWORD_MAX_LENGTH} characters.` })
  password!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 6, example: 2 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  studyYear?: number;

  @ApiPropertyOptional({ example: 'Informatică (Română)' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  specialization?: string;
}
