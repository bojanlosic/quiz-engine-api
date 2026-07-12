import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateQuestionDto } from './create-question.dto';
import { CreateQuizDto } from './create-quiz.dto';

describe('Quiz DTOs', () => {
  it('trims valid quiz input', async () => {
    const dto = plainToInstance(CreateQuizDto, {
      title: '  TypeScript Basics  ',
      description: '  Intro quiz  ',
      timeLimitSeconds: 60,
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.title).toBe('TypeScript Basics');
    expect(dto.description).toBe('Intro quiz');
  });

  it('rejects duplicate normalized question options', async () => {
    const dto = plainToInstance(CreateQuestionDto, {
      questionText: 'Pick one',
      options: [' Yes ', 'yes'],
      correctOptionIndex: 0,
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'options')).toBe(true);
  });

  it('rejects invalid quiz timing', async () => {
    const dto = plainToInstance(CreateQuizDto, {
      title: 'Too fast',
      timeLimitSeconds: 5,
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'timeLimitSeconds')).toBe(
      true,
    );
  });
});
