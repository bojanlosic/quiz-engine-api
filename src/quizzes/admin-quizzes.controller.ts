import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { ApiProblemResponses } from '../common/http/api-problem-responses.decorator';
import { PaginatedResponse } from '../common/pagination/paginated-response';
import { UserRole } from '../users/entities/user.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { ListQuizzesQueryDto } from './dto/list-quizzes-query.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import {
  AdminQuestionResponse,
  AdminQuizListResponse,
  AdminQuizResponse,
} from './dto/quiz-response.dto';
import { Question } from './entities/question.entity';
import { Quiz } from './entities/quiz.entity';
import { QuizzesService } from './quizzes.service';

@ApiTags('Admin quizzes')
@ApiBearerAuth('bearer')
@ApiProblemResponses(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.CONFLICT,
)
@Roles(UserRole.ADMIN)
@Controller('admin/quizzes')
export class AdminQuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a draft quiz' })
  @ApiCreatedResponse({ type: AdminQuizResponse })
  createQuiz(@Body() dto: CreateQuizDto): Promise<Quiz> {
    return this.quizzesService.createQuiz(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List quizzes for administration' })
  @ApiOkResponse({ type: AdminQuizListResponse })
  listQuizzes(
    @Query() query: ListQuizzesQueryDto,
  ): Promise<PaginatedResponse<Quiz>> {
    return this.quizzesService.listQuizzes(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a quiz with ordered questions' })
  @ApiOkResponse({ type: AdminQuizResponse })
  getQuiz(@Param('id', ParseUUIDPipe) id: string): Promise<Quiz> {
    return this.quizzesService.getQuiz(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update mutable quiz metadata' })
  @ApiOkResponse({ type: AdminQuizResponse })
  updateQuiz(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQuizDto,
  ): Promise<Quiz> {
    return this.quizzesService.updateQuiz(id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete a quiz' })
  @ApiNoContentResponse()
  async deleteQuiz(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.quizzesService.deleteQuiz(id);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/publish')
  @ApiOperation({ summary: 'Publish a valid draft quiz' })
  @ApiOkResponse({ type: AdminQuizResponse })
  publishQuiz(@Param('id', ParseUUIDPipe) id: string): Promise<Quiz> {
    return this.quizzesService.publishQuiz(id);
  }

  @Post(':quizId/questions')
  @ApiOperation({ summary: 'Append a question to a quiz' })
  @ApiCreatedResponse({ type: AdminQuestionResponse })
  createQuestion(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Body() dto: CreateQuestionDto,
  ): Promise<Question> {
    return this.quizzesService.createQuestion(quizId, dto);
  }

  @Patch(':quizId/questions/:questionId')
  @ApiOperation({ summary: 'Update question content and correctness' })
  @ApiOkResponse({ type: AdminQuestionResponse })
  updateQuestion(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: UpdateQuestionDto,
  ): Promise<Question> {
    return this.quizzesService.updateQuestion(quizId, questionId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':quizId/questions/:questionId')
  @ApiOperation({ summary: 'Delete a mutable question' })
  @ApiNoContentResponse()
  async deleteQuestion(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
  ): Promise<void> {
    await this.quizzesService.deleteQuestion(quizId, questionId);
  }
}
