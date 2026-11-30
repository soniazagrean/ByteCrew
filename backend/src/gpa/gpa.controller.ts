import { Body, Controller, HttpCode, HttpStatus, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CalculateGpaDto } from './dto/calculate-gpa.dto';
import { GpaResultDto } from './dto/gpa-result.dto';
import { GpaService } from './gpa.service';

@ApiTags('gpa')
@Controller('gpa')
export class GpaController {
  constructor(private readonly gpaService: GpaService) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  calculate(@Body() dto: CalculateGpaDto): GpaResultDto {
    return this.gpaService.calculate(dto);
  }
}
