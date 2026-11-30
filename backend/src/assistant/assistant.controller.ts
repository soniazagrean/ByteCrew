import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AssistantService } from './assistant.service';
import { AskQuestionDto } from './dto/ask-question.dto';
import { AssistantAnswerDto } from './dto/assistant-answer.dto';
import { AssistantRateLimitGuard } from './rate-limit.guard';

@ApiTags('assistant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  @Post('ask')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AssistantRateLimitGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  ask(@CurrentUser() user: AuthUser, @Body() dto: AskQuestionDto): Promise<AssistantAnswerDto> {
    return this.assistantService.ask(user.id, dto);
  }
}
