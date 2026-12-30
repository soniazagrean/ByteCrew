import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Param,
    Patch,
    Post,
    Put,
    Query,
    UsePipes,
    ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Auth } from '../common/decorators/auth.decorator';
import {
    AuthUser,
    CurrentUser,
} from '../common/decorators/current-user.decorator';
import { CreateEventDto } from './dto/create-event.dto';
import { EventQueryDto } from './dto/event-query.dto';
import { ReviewEventDto } from './dto/review-event.dto';
import { RsvpDto } from './dto/rsvp.dto';
import { EventsService } from './events.service';
import { RsvpService } from './rsvp.service';

const strictValidation = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
});

@ApiTags('events')
@Controller('events')
export class EventsController {
    constructor(
        private readonly eventsService: EventsService,
        private readonly rsvpService: RsvpService,
    ) {}

    @Get()
    @UsePipes(new ValidationPipe({
        transform: true,
        whitelist: true,
    }))
    @ApiOperation({ summary: 'List approved upcoming events' })
    findUpcoming(@Query() query: EventQueryDto) {
        return this.eventsService.findUpcoming(query);
    }

    @Post()
    @Auth()
    @UsePipes(strictValidation)
    @ApiOperation({ summary: 'Submit an event for approval' })
    submit(
        @CurrentUser() user: AuthUser,
        @Body() dto: CreateEventDto,
    ) {
        return this.eventsService.submitEvent(user.id, dto);
    }

    @Get('mine')
    @Auth()
    @ApiOperation({ summary: 'List own event submissions' })
    findMine(@CurrentUser() user: AuthUser) {
        return this.eventsService.findMySubmissions(user.id);
    }

    @Get('submissions')
    @Auth(UserRole.admin)
    @ApiOperation({ summary: 'List pending event submissions' })
    findSubmissions() {
        return this.eventsService.findPendingSubmissions();
    }

    @Patch(':id/approval')
    @Auth(UserRole.admin)
    @UsePipes(strictValidation)
    @ApiOperation({ summary: 'Approve or reject an event' })
    review(
        @CurrentUser() user: AuthUser,
        @Param('id') id: string,
        @Body() dto: ReviewEventDto,
    ) {
        return this.eventsService.reviewEvent(id, user.id, dto);
    }

    @Put(':id/rsvp')
    @Auth()
    @UsePipes(strictValidation)
    @ApiOperation({ summary: 'Create or update own RSVP' })
    setRsvp(
        @CurrentUser() user: AuthUser,
        @Param('id') id: string,
        @Body() dto: RsvpDto,
    ) {
        return this.rsvpService.setRsvp(id, user.id, dto.status);
    }

    @Get(':id/rsvps')
    @Auth()
    @ApiOperation({ summary: 'Get RSVP counts and own status' })
    getRsvps(
        @CurrentUser() user: AuthUser,
        @Param('id') id: string,
    ) {
        return this.rsvpService.getSummary(id, user.id);
    }

    @Delete(':id/rsvp')
    @Auth()
    @HttpCode(204)
    @ApiOperation({ summary: 'Remove own RSVP' })
    async removeRsvp(
        @CurrentUser() user: AuthUser,
        @Param('id') id: string,
    ) {
        await this.rsvpService.removeRsvp(id, user.id);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get an approved event' })
    findOne(@Param('id') id: string) {
        return this.eventsService.findOne(id);
    }
}
