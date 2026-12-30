import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'student@ubbcluj.ro' })
  @IsEmail()
  email!: string;
}
