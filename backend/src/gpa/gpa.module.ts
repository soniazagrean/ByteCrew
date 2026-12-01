import { Module } from '@nestjs/common';
import { GpaExportService } from './gpa-export.service';
import { GpaSemestersController } from './gpa-semesters.controller';
import { GpaSemestersService } from './gpa-semesters.service';
import { GpaController } from './gpa.controller';
import { GpaService } from './gpa.service';

@Module({
  controllers: [GpaController, GpaSemestersController],
  providers: [GpaService, GpaSemestersService, GpaExportService],
})
export class GpaModule {}
