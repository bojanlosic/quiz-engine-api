import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import {
  AttemptResponse,
  PaginatedResponse,
  PublishedQuizSummary,
} from './interfaces/attempt-responses.interface';
import { AttemptsService } from './attempts.service';

@Roles(UserRole.USER)
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly attemptsService: AttemptsService) {}

  @Get()
  listPublishedQuizzes(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponse<PublishedQuizSummary>> {
    return this.attemptsService.listPublishedQuizzes(query);
  }

  @Post(':quizId/attempts')
  startAttempt(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AttemptResponse> {
    return this.attemptsService.startAttempt(quizId, user.userId);
  }
}
