import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { ApiProblemResponses } from '../common/http/api-problem-responses.decorator';
import { PaginatedResponse } from '../common/pagination/paginated-response';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto';
import { UserRole } from '../users/entities/user.entity';
import {
  AttemptHistoryItem,
  AttemptHistoryListResponse,
} from './interfaces/attempt-responses.interface';
import { AttemptsService } from './attempts.service';

@ApiTags('Attempt history')
@ApiBearerAuth('bearer')
@ApiProblemResponses(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
)
@Roles(UserRole.USER)
@Controller('me/attempts')
export class MyAttemptsController {
  constructor(private readonly attemptsService: AttemptsService) {}

  @Get()
  @ApiOperation({ summary: 'List the current user’s quiz attempt history' })
  @ApiOkResponse({ type: AttemptHistoryListResponse })
  listHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponse<AttemptHistoryItem>> {
    return this.attemptsService.listHistory(user.userId, query);
  }
}
