import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Patch,
    Post,
    Query,
    UseGuards,
    UsePipes,
    ValidationPipe,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { DiscountsService } from './discounts.service';
import { CreateDiscountDto } from './dto/create-discount.dto';
import { DiscountQueryDto } from './dto/discount-query.dto';
import { UpdateDiscountDto } from './dto/update-discount.dto';

@ApiTags('discounts')
@Controller('discounts')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class DiscountsController {
    constructor(private readonly discountsService: DiscountsService) {}

    @Get()
    @ApiOperation({ summary: 'List discounts with category and search filters' })
    findAll(@Query() query: DiscountQueryDto) {
        return this.discountsService.findAll(query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a single discount by ID' })
    findOne(@Param('id') id: string) {
        return this.discountsService.findOne(id);
    }

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.admin)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Create a discount (Admin only)' })
    create(@Body() dto: CreateDiscountDto) {
        return this.discountsService.create(dto);
    }

    @Patch(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.admin)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update a discount (Admin only)' })
    update(@Param('id') id: string, @Body() dto: UpdateDiscountDto) {
        return this.discountsService.update(id, dto);
    }

    @Delete(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.admin)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Delete a discount (Admin only)' })
    remove(@Param('id') id: string) {
        return this.discountsService.remove(id);
    }
}