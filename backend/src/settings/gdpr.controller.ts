import {
    Body,
    Controller,
    Delete,
    Get,
    Header,
    HttpCode,
    HttpStatus,
    UseGuards,
    ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AccountDeletionService } from './account-deletion.service';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { GdprService } from './gdpr.service';

@ApiTags('privacy')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users/me')
export class GdprController {
    constructor(
        private readonly gdprService: GdprService,
        private readonly accountDeletion: AccountDeletionService,
    ) {}

    @Get('export')
    @Header('Cache-Control', 'no-store')
    @Header('Content-Disposition', 'attachment; filename="bytecrew-data.json"')
    @ApiOperation({ summary: 'Export current user personal data as JSON' })
    exportMyData(@CurrentUser() user: AuthUser) {
        return this.gdprService.exportMyData(user.id);
    }

    @Delete()
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Permanently delete current user account' })
    async deleteAccount(
        @CurrentUser() user: AuthUser,
        @Body(new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }))
        dto: DeleteAccountDto,
    ): Promise<void> {
        await this.accountDeletion.deleteAccount(user.id, dto.password);
    }
}
