import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ description: 'Raw email verification token from the link' })
  @IsString()
  @IsNotEmpty()
  token!: string;
}

