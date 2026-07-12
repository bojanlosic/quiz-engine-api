import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Question } from '../quizzes/entities/question.entity';
import { Quiz } from '../quizzes/entities/quiz.entity';
import { AttemptAnswer } from './entities/attempt-answer.entity';
import { Attempt } from './entities/attempt.entity';
import { AttemptsController } from './attempts.controller';
import { AttemptsService } from './attempts.service';
import { MyAttemptsController } from './my-attempts.controller';
import { QuizzesController } from './quizzes.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Attempt, AttemptAnswer, Quiz, Question])],
  controllers: [QuizzesController, AttemptsController, MyAttemptsController],
  providers: [AttemptsService],
})
export class AttemptsModule {}
