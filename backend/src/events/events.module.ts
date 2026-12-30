import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { RsvpService } from './rsvp.service';

@Module({
    imports: [DatabaseModule],
    controllers: [EventsController],
    providers: [EventsService, RsvpService],
    exports: [EventsService, RsvpService],
})
export class EventsModule {}
