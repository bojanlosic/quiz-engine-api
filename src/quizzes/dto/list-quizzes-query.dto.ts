import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto';
import { QuizStatus } from '../entities/quiz.entity';

export class ListQuizzesQueryDto extends PaginationQueryDto {
  @IsEnum(QuizStatus)
  @IsOptional()
  status?: QuizStatus;
}
