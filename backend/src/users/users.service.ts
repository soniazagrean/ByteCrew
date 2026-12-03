import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { toUserResponse, UserResponseDto } from './dto/user-response.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<UserResponseDto | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? toUserResponse(user) : null;
  }
}