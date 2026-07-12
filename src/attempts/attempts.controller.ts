import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { AttemptResponse } from './interfaces/attempt-responses.interface';
import { AttemptsService } from './attempts.service';

@Roles(UserRole.USER)
@Controller('attempts')
export class AttemptsController {
  constructor(private readonly attemptsService: AttemptsService) {}

  @Get(':id')
  getAttempt(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AttemptResponse> {
    return this.attemptsService.getAttempt(id, user.userId);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/submission')
  submitAttempt(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitAttemptDto,
  ): Promise<AttemptResponse> {
    return this.attemptsService.submitAttempt(id, user.userId, dto);
  }
}
