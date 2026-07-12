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
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { ListQuizzesQueryDto } from './dto/list-quizzes-query.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { Question } from './entities/question.entity';
import { Quiz } from './entities/quiz.entity';
import { PaginatedQuizzes } from './interfaces/paginated-quizzes.interface';
import { QuizzesService } from './quizzes.service';

@Roles(UserRole.ADMIN)
@Controller('admin/quizzes')
export class AdminQuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Post()
  createQuiz(@Body() dto: CreateQuizDto): Promise<Quiz> {
    return this.quizzesService.createQuiz(dto);
  }

  @Get()
  listQuizzes(@Query() query: ListQuizzesQueryDto): Promise<PaginatedQuizzes> {
    return this.quizzesService.listQuizzes(query);
  }

  @Get(':id')
  getQuiz(@Param('id', ParseUUIDPipe) id: string): Promise<Quiz> {
    return this.quizzesService.getQuiz(id);
  }

  @Patch(':id')
  updateQuiz(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQuizDto,
  ): Promise<Quiz> {
    return this.quizzesService.updateQuiz(id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  async deleteQuiz(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.quizzesService.deleteQuiz(id);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/publish')
  publishQuiz(@Param('id', ParseUUIDPipe) id: string): Promise<Quiz> {
    return this.quizzesService.publishQuiz(id);
  }

  @Post(':quizId/questions')
  createQuestion(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Body() dto: CreateQuestionDto,
  ): Promise<Question> {
    return this.quizzesService.createQuestion(quizId, dto);
  }

  @Patch(':quizId/questions/:questionId')
  updateQuestion(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: UpdateQuestionDto,
  ): Promise<Question> {
    return this.quizzesService.updateQuestion(quizId, questionId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':quizId/questions/:questionId')
  async deleteQuestion(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
  ): Promise<void> {
    await this.quizzesService.deleteQuestion(quizId, questionId);
  }
}
