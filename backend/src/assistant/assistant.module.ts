import { Module } from '@nestjs/common';
import { LlmService } from '../integrations/llm/llm.service';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { AssistantRateLimitGuard } from './rate-limit.guard';
import { AssistantRateLimiter } from './rate-limiter.service';

@Module({
  controllers: [AssistantController],
  providers: [AssistantService, LlmService, AssistantRateLimiter, AssistantRateLimitGuard],
})
export class AssistantModule {}
