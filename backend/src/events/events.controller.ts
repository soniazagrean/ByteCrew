import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EventQueryDto } from './dto/event-query.dto';
import { EventsService } from './events.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
    constructor(private readonly eventsService: EventsService) {}

    @Get()
    @ApiOperation({
        summary:
            'Fetch upcoming events, hackathons, and social gatherings filtered by type and date',
    })
    findUpcoming(@Query() query: EventQueryDto) {
        return this.eventsService.findUpcoming(query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get details for a single event' })
    findOne(@Param('id') id: string) {
        return this.eventsService.findOne(id);
    }
}