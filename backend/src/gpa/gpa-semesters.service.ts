import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { GpaSemester, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { GpaEntryDto } from './dto/calculate-gpa.dto';
import { GpaOverviewDto, GpaSemesterDto, SavedGpaEntryDto } from './dto/gpa-semester.dto';
import { SaveSemesterDto } from './dto/save-semester.dto';
import { calculateGpa, GpaResult, GpaValidationError } from './gpa-calculation.util';

@Injectable()
export class GpaSemestersService {
  constructor(private readonly prisma: PrismaService) {}

  async save(userId: string, studyYear: number, semester: number, dto: SaveSemesterDto): Promise<GpaSemesterDto> {
    const result = calculateOrBadRequest(dto.entries);
    const entries = filledRows(dto.entries);
    if (entries.length === 0) {
      throw new BadRequestException('Add at least one course before saving.');
    }

    const data = {
      entries: entries as unknown as Prisma.InputJsonValue,
      gpa: result.gpa,
      totalCredits: result.totalCredits,
      earnedCredits: result.earnedCredits,
    };
    const saved = await this.prisma.gpaSemester.upsert({
      where: { userId_studyYear_semester: { userId, studyYear, semester } },
      create: { userId, studyYear, semester, ...data },
      update: data,
    });
    return toSemesterDto(saved);
  }

  async overview(userId: string): Promise<GpaOverviewDto> {
    const rows = await this.prisma.gpaSemester.findMany({
      where: { userId },
      orderBy: [{ studyYear: 'asc' }, { semester: 'asc' }],
    });
    return summarize(rows.map(toSemesterDto));
  }

  async semesterOverview(userId: string, studyYear: number, semester: number): Promise<GpaOverviewDto> {
    const row = await this.prisma.gpaSemester.findUnique({
      where: { userId_studyYear_semester: { userId, studyYear, semester } },
    });
    if (!row) {
      throw new NotFoundException(`No saved GPA for year ${studyYear}, semester ${semester}.`);
    }
    return summarize([toSemesterDto(row)]);
  }

  async yearOverview(userId: string, studyYear: number): Promise<GpaOverviewDto> {
    const rows = await this.prisma.gpaSemester.findMany({
      where: { userId, studyYear },
      orderBy: { semester: 'asc' },
    });
    if (rows.length === 0) {
      throw new NotFoundException(`No saved GPA for year ${studyYear}.`);
    }
    return summarize(rows.map(toSemesterDto));
  }

  async remove(userId: string, studyYear: number, semester: number): Promise<void> {
    const { count } = await this.prisma.gpaSemester.deleteMany({ where: { userId, studyYear, semester } });
    if (count === 0) {
      throw new NotFoundException(`No saved GPA for year ${studyYear}, semester ${semester}.`);
    }
  }
}

function calculateOrBadRequest(entries: readonly GpaEntryDto[]): GpaResult {
  try {
    return calculateGpa(entries);
  } catch (error) {
    if (error instanceof GpaValidationError) {
      throw new BadRequestException(error.message);
    }
    throw error;
  }
}

function filledRows(entries: readonly GpaEntryDto[]): SavedGpaEntryDto[] {
  return entries
    .filter((entry) => entry.grade !== null && entry.grade !== undefined)
    .map((entry) => ({
      course: entry.course?.trim() || null,
      grade: entry.grade as number,
      ects: entry.ects as number,
    }));
}

function toSemesterDto(row: GpaSemester): GpaSemesterDto {
  return {
    studyYear: row.studyYear,
    semester: row.semester,
    entries: row.entries as unknown as SavedGpaEntryDto[],
    gpa: row.gpa,
    totalCredits: row.totalCredits,
    earnedCredits: row.earnedCredits,
    updatedAt: row.updatedAt,
  };
}

export function summarize(semesters: GpaSemesterDto[]): GpaOverviewDto {
  const years = [...new Set(semesters.map((s) => s.studyYear))]
    .sort((a, b) => a - b)
    .map((studyYear) => {
      const ofYear = semesters.filter((s) => s.studyYear === studyYear);
      return {
        studyYear,
        semesters: ofYear.map((s) => s.semester),
        ...calculateGpa(ofYear.flatMap((s) => s.entries)),
      };
    });

  return {
    semesters,
    years,
    overall: calculateGpa(semesters.flatMap((s) => s.entries)),
  };
}
