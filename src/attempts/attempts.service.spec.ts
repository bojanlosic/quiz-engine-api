import { BadRequestException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Question } from '../quizzes/entities/question.entity';
import { Quiz } from '../quizzes/entities/quiz.entity';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { Attempt } from './entities/attempt.entity';
import { SafeQuestion } from './interfaces/attempt-responses.interface';
import { AttemptsService } from './attempts.service';

interface TestableAttemptsService {
  hasExpired(attempt: Attempt, now: Date): boolean;
  toSafeQuestion(question: Question): SafeQuestion;
  validateSubmission(
    questions: Question[],
    dto: SubmitAttemptDto,
  ): Map<string, number>;
}

describe('AttemptsService rules', () => {
  const service = new AttemptsService(
    {} as Repository<Attempt>,
    {} as Repository<Quiz>,
    {} as DataSource,
  ) as unknown as TestableAttemptsService;
  const questions = [
    {
      id: '3315844d-df89-444f-9e87-ccf76d621c46',
      questionText: 'First?',
      options: ['A', 'B'],
      correctOptionIndex: 0,
      position: 0,
    },
    {
      id: '35af6f2b-e0fc-42f8-ac1b-22a64f31f2f2',
      questionText: 'Second?',
      options: ['C', 'D'],
      correctOptionIndex: 1,
      position: 1,
    },
  ] as Question[];

  it('never includes the correct option in a safe question', () => {
    const safeQuestion = service.toSafeQuestion(questions[0]);

    expect(safeQuestion).toEqual({
      id: questions[0].id,
      questionText: 'First?',
      options: ['A', 'B'],
      position: 0,
    });
    expect(safeQuestion).not.toHaveProperty('correctOptionIndex');
  });

  it('treats the exact deadline as expired', () => {
    const deadline = new Date('2026-01-01T12:00:00.000Z');
    const attempt = { expiresAt: deadline } as Attempt;

    expect(service.hasExpired(attempt, deadline)).toBe(true);
    expect(
      service.hasExpired(attempt, new Date('2026-01-01T11:59:59.999Z')),
    ).toBe(false);
    expect(service.hasExpired({ expiresAt: null } as Attempt, deadline)).toBe(
      false,
    );
  });

  it('accepts exactly one valid answer for every question', () => {
    const answers = service.validateSubmission(questions, {
      answers: [
        { questionId: questions[0].id, selectedOptionIndex: 0 },
        { questionId: questions[1].id, selectedOptionIndex: 1 },
      ],
    });

    expect(answers.get(questions[1].id)).toBe(1);
  });

  it.each([
    [
      'missing answers',
      [{ questionId: questions[0].id, selectedOptionIndex: 0 }],
    ],
    [
      'unknown questions',
      [
        { questionId: questions[0].id, selectedOptionIndex: 0 },
        {
          questionId: '93e7a392-2466-4436-aeb4-eea9680b1086',
          selectedOptionIndex: 0,
        },
      ],
    ],
    [
      'out-of-range options',
      [
        { questionId: questions[0].id, selectedOptionIndex: 2 },
        { questionId: questions[1].id, selectedOptionIndex: 1 },
      ],
    ],
  ])('rejects %s', (_case, answers) => {
    expect(() => service.validateSubmission(questions, { answers })).toThrow(
      BadRequestException,
    );
  });
});
