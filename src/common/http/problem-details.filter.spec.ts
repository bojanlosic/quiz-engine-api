import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ProblemDetailsFilter } from './problem-details.filter';

describe('ProblemDetailsFilter', () => {
  const reply = jest.fn();
  const setHeader = jest.fn();
  const response = {};
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ originalUrl: '/api/example' }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  const filter = new ProblemDetailsFilter({
    httpAdapter: { reply, setHeader },
  } as unknown as HttpAdapterHost);

  beforeEach(() => jest.clearAllMocks());

  it('maps validation messages to the Problem Details extension', () => {
    filter.catch(new BadRequestException(['email must be an email']), host);

    expect(setHeader).toHaveBeenCalledWith(
      response,
      'Content-Type',
      'application/problem+json',
    );
    expect(reply).toHaveBeenCalledWith(
      response,
      {
        type: 'urn:quiz-engine:problem:validation-error',
        title: 'Bad Request',
        status: 400,
        detail: 'Request validation failed',
        instance: '/api/example',
        errors: ['email must be an email'],
      },
      HttpStatus.BAD_REQUEST,
    );
  });

  it('preserves safe messages from known HTTP exceptions', () => {
    filter.catch(new ConflictException('Attempt already submitted'), host);

    expect(reply).toHaveBeenCalledWith(
      response,
      expect.objectContaining({
        type: 'about:blank',
        status: 409,
        detail: 'Attempt already submitted',
      }),
      HttpStatus.CONFLICT,
    );
  });

  it('hides and logs unexpected exceptions', () => {
    const logger = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    filter.catch(new Error('database password leaked'), host);

    expect(reply).toHaveBeenCalledWith(
      response,
      expect.objectContaining({
        status: 500,
        detail: 'An unexpected error occurred',
      }),
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(JSON.stringify(reply.mock.calls[0])).not.toContain(
      'database password leaked',
    );
    expect(logger).toHaveBeenCalled();
    logger.mockRestore();
  });
});
