import { BadRequestException, Injectable } from '@nestjs/common';
import { CalculateGpaDto } from './dto/calculate-gpa.dto';
import { calculateGpa, GpaResult, GpaValidationError } from './gpa-calculation.util';

@Injectable()
export class GpaService {
  calculate(dto: CalculateGpaDto): GpaResult {
    try {
      return calculateGpa(dto.entries);
    } catch (error) {
      if (error instanceof GpaValidationError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }
}
