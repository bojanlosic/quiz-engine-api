import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import {
  AttemptHistoryItem,
  PaginatedResponse,
} from './interfaces/attempt-responses.interface';
import { AttemptsService } from './attempts.service';

@Roles(UserRole.USER)
@Controller('me/attempts')
export class MyAttemptsController {
  constructor(private readonly attemptsService: AttemptsService) {}

  @Get()
  listHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponse<AttemptHistoryItem>> {
    return this.attemptsService.listHistory(user.userId, query);
  }
}
