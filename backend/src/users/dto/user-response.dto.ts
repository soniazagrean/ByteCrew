import { ApiProperty } from '@nestjs/swagger';
import { User, UserRole } from '@prisma/client';

/** A user as returned by the API. Never contains the password hash. */
export class UserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana.pop@stud.ubbcluj.ro' })
  email!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.student })
  role!: UserRole;

  @ApiProperty({ nullable: true, example: 'Facultatea de Matematică și Informatică', type: String })
  faculty!: string | null;

  @ApiProperty({ nullable: true, example: 2, type: Number })
  studyYear!: number | null;

  @ApiProperty({ nullable: true, example: 'Informatică (Română)', type: String })
  specialization!: string | null;

  @ApiProperty({ description: 'Whether the email address was verified' })
  emailVerified!: boolean;

  @ApiProperty()
  createdAt!: Date;
}

export function toUserResponse(user: User): UserResponseDto {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    faculty: user.faculty,
    studyYear: user.studyYear,
    specialization: user.specialization,
    emailVerified: user.emailVerifiedAt !== null,
    createdAt: user.createdAt,
  };
}