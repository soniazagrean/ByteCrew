import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AssistantService } from './assistant.service';
import { ChatHistoryService, toConversationDto } from './chat-history.service';
import { AskQuestionDto } from './dto/ask-question.dto';
import { AssistantAnswerDto } from './dto/assistant-answer.dto';
import { PaginatedChatMessagesDto } from './dto/chat-message.dto';
import { ConversationDto, PaginatedConversationsDto } from './dto/conversation.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { PageQueryDto } from './dto/page-query.dto';
import { AssistantRateLimitGuard } from './rate-limit.guard';

@ApiTags('assistant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('assistant')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class AssistantController {
  constructor(
    private readonly assistantService: AssistantService,
    private readonly chatHistory: ChatHistoryService,
  ) {}

  @Post('ask')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AssistantRateLimitGuard)
  ask(@CurrentUser() user: AuthUser, @Body() dto: AskQuestionDto): Promise<AssistantAnswerDto> {
    return this.assistantService.ask(user.id, dto);
  }

  @Post('conversations')
  async createConversation(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateConversationDto,
  ): Promise<ConversationDto> {
    return toConversationDto(await this.chatHistory.createConversation(user.id, dto));
  }

  @Get('conversations')
  listConversations(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto): Promise<PaginatedConversationsDto> {
    return this.chatHistory.listConversations(user.id, query);
  }

  @Get('conversations/:id')
  async getConversation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ConversationDto> {
    return toConversationDto(await this.chatHistory.getConversation(user.id, id));
  }

  @Get('conversations/:id/messages')
  listMessages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PageQueryDto,
  ): Promise<PaginatedChatMessagesDto> {
    return this.chatHistory.listMessages(user.id, id, query);
  }

  @Delete('conversations/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteConversation(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.chatHistory.deleteConversation(user.id, id);
  }
}
