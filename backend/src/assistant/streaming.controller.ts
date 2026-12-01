import {
  Body,
  Controller,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AssistantService, ChatStreamEvent } from './assistant.service';
import { SendMessageDto } from './dto/send-message.dto';
import { AssistantRateLimitGuard } from './rate-limit.guard';

const HEARTBEAT_INTERVAL_MS = 15_000;

@ApiTags('assistant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('assistant')
export class StreamingController {
  private readonly logger = new Logger(StreamingController.name);

  constructor(private readonly assistantService: AssistantService) {}

  @Post('conversations/:id/messages')
  @UseGuards(AssistantRateLimitGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @ApiProduces('text/event-stream')
  @ApiOkResponse({
    description:
      'Server-sent events: "start" (saved student message), "delta" (reply text chunks), ' +
      '"done" (saved assistant message) or "error"',
  })
  async sendMessage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) conversationId: string,
    @Body() dto: SendMessageDto,
    @Res() res: Response,
  ): Promise<void> {
    const abort = new AbortController();
    const events = this.assistantService.streamReply(user.id, conversationId, dto.content, abort.signal);
    const first = await events.next();

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.on('close', () => {
      if (!res.writableFinished) {
        abort.abort();
      }
    });

    const write = (chunk: string) => {
      if (!res.writableEnded && !res.destroyed) {
        res.write(chunk);
      }
    };
    const send = (event: ChatStreamEvent) => write(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`);
    const heartbeat = setInterval(() => write(': ping\n\n'), HEARTBEAT_INTERVAL_MS);

    try {
      if (!first.done) {
        send(first.value);
      }
      for await (const event of events) {
        send(event);
      }
    } catch (error) {
      this.logger.error(`Streaming failed: ${error instanceof Error ? error.message : String(error)}`);
      send({ event: 'error', data: { statusCode: 500, message: 'Something went wrong while generating the reply.' } });
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  }
}
