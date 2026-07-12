import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { STATUS_CODES } from 'node:http';
import { ProblemDetails } from './problem-details.model';

interface ExceptionResponse {
  message?: string | string[];
}

interface RequestWithUrl {
  originalUrl?: string;
  url?: string;
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const context = host.switchToHttp();
    const request = context.getRequest<RequestWithUrl>();
    const response = context.getResponse<unknown>();
    const status: HttpStatus =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const messages = this.extractMessages(exceptionResponse);
    const isValidationError = Array.isArray(messages);

    if (!(exception instanceof HttpException)) {
      this.logger.error('Unhandled request exception', exception);
    }

    const problem: ProblemDetails = {
      type: isValidationError
        ? 'urn:quiz-engine:problem:validation-error'
        : 'about:blank',
      title: STATUS_CODES[status] ?? 'Error',
      status,
      detail: isValidationError
        ? 'Request validation failed'
        : this.extractDetail(messages, status),
      instance: request.originalUrl ?? request.url ?? '/',
      ...(isValidationError ? { errors: messages } : {}),
    };

    httpAdapter.setHeader(response, 'Content-Type', 'application/problem+json');
    httpAdapter.reply(response, problem, status);
  }

  private extractMessages(
    response: string | object | undefined,
  ): string | string[] | undefined {
    if (typeof response === 'string') return response;
    if (response && 'message' in response) {
      return (response as ExceptionResponse).message;
    }
    return undefined;
  }

  private extractDetail(
    messages: string | string[] | undefined,
    status: HttpStatus,
  ): string {
    if (typeof messages === 'string') return messages;
    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      return 'An unexpected error occurred';
    }
    return STATUS_CODES[status] ?? 'Request failed';
  }
}
