import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
    ArrayMaxSize,
    IsArray,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateDocumentDto {
    @ApiProperty({
        description: 'Titlul documentului / cursului',
        example: 'EDP - Examen Sesiune Iarna 2026',
    })
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    @MinLength(3)
    @MaxLength(150)
    title!: string;

    @ApiProperty({
        description: 'Numele materiei / cursului',
        example: 'Ecuatii cu Derivate Partiale',
    })
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    @MinLength(2)
    @MaxLength(100)
    course!: string;

    @ApiProperty({
        description: 'Anul de studiu caruia ii este destinat materialul (1 - 6)',
        example: 3,
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(6)
    year!: number;

    @ApiProperty({
        description: 'Semestrul destinat materialului (1 / 2)',
        example: 1,
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(2)
    semester!: number;

    @ApiProperty({
        description: 'Specializarea / profilul academic',
        example: 'Matematica Informatica',
    })
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    @MinLength(2)
    @MaxLength(100)
    specialization!: string;

    @ApiProperty({
        description: 'Lista de etichete pentru cautare rapida',
        example: ['examen', 'sesiune', 'edp'],
        required: false,
        type: [String],
    })
    @IsOptional()
    @Transform(({ value }) => {
        // Permite atat trimiterea ca array direct, cat si string separat prin virgula din multipart/form-data
        if (typeof value === 'string') {
            return value
                .split(',')
                .map((tag) => tag.trim())
                .filter((tag) => tag.length > 0);
        }
        return value;
    })
    @IsArray()
    @ArrayMaxSize(8)
    @IsString({ each: true })
    @MaxLength(30, { each: true })
    tags?: string[];
}
