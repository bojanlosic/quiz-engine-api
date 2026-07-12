import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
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
  AttemptResponse,
  PublishedQuizListResponse,
  PublishedQuizSummary,
} from './interfaces/attempt-responses.interface';
import { AttemptsService } from './attempts.service';

@ApiTags('Quizzes')
@ApiBearerAuth('bearer')
@ApiProblemResponses(400, 401, 403, 404, 409)
@Roles(UserRole.USER)
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly attemptsService: AttemptsService) {}

  @Get()
  @ApiOperation({ summary: 'List published quizzes without answer data' })
  @ApiOkResponse({ type: PublishedQuizListResponse })
  listPublishedQuizzes(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponse<PublishedQuizSummary>> {
    return this.attemptsService.listPublishedQuizzes(query);
  }

  @Post(':quizId/attempts')
  @ApiOperation({ summary: 'Start a new quiz attempt' })
  @ApiCreatedResponse({ type: AttemptResponse })
  startAttempt(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AttemptResponse> {
    return this.attemptsService.startAttempt(quizId, user.userId);
  }
}
