import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';

export class DeleteAccountDto {
    @ApiProperty({
        description: 'Current password used to confirm account deletion',
        format: 'password',
        writeOnly: true,
    })
    @IsString()
    @MinLength(1)
    @MaxLength(1024)
    password!: string;
}
