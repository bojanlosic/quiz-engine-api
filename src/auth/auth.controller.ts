import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetails } from '../common/http/problem-details.model';
import { Public } from './decorators/public.decorator';
import { AuthCredentialsDto } from './dto/auth-credentials.dto';
import { AuthResponse } from './interfaces/auth-response.interface';
import { AuthService } from './auth.service';

@ApiTags('Authentication')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a regular user account' })
  @ApiCreatedResponse({ type: AuthResponse })
  @ApiConflictResponse({
    description: 'Email is already registered',
    type: ProblemDetails,
  })
  register(@Body() credentials: AuthCredentialsDto): Promise<AuthResponse> {
    return this.authService.register(credentials);
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Exchange valid credentials for an access token' })
  @ApiOkResponse({ type: AuthResponse })
  @ApiUnauthorizedResponse({
    description: 'Email or password is invalid',
    type: ProblemDetails,
  })
  login(@Body() credentials: AuthCredentialsDto): Promise<AuthResponse> {
    return this.authService.login(credentials);
  }
}
