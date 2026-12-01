import { Module } from '@nestjs/common';
import { LlmService } from '../integrations/llm/llm.service';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { ChatHistoryService } from './chat-history.service';
import { AssistantRateLimitGuard } from './rate-limit.guard';
import { AssistantRateLimiter } from './rate-limiter.service';
import { StreamingController } from './streaming.controller';

@Module({
  controllers: [AssistantController, StreamingController],
  providers: [AssistantService, ChatHistoryService, LlmService, AssistantRateLimiter, AssistantRateLimitGuard],
})
export class AssistantModule {}
