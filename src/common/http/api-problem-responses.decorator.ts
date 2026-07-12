import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ProblemDetails } from './problem-details.model';

const descriptions: Partial<Record<HttpStatus, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Request validation or domain input failed',
  [HttpStatus.UNAUTHORIZED]: 'Authentication is required or invalid',
  [HttpStatus.FORBIDDEN]: 'The authenticated role is not allowed',
  [HttpStatus.NOT_FOUND]: 'The requested resource was not found',
  [HttpStatus.CONFLICT]: 'The requested lifecycle transition is invalid',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Unexpected server error',
};

export function ApiProblemResponses(...statuses: HttpStatus[]) {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: descriptions[status],
        type: ProblemDetails,
      }),
    ),
  );
}
