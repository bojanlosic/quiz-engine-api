import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProblemDetails {
  @ApiProperty({ example: 'about:blank' })
  type!: string;

  @ApiProperty({ example: 'Bad Request' })
  title!: string;

  @ApiProperty({ example: 400 })
  status!: number;

  @ApiProperty({ example: 'Request validation failed' })
  detail!: string;

  @ApiProperty({ example: '/api/auth/register' })
  instance!: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['email must be an email'],
  })
  errors?: string[];
}
