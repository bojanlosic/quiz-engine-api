import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from './decorators/public.decorator';
import { AuthCredentialsDto } from './dto/auth-credentials.dto';
import { AuthResponse } from './interfaces/auth-response.interface';
import { AuthService } from './auth.service';

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() credentials: AuthCredentialsDto): Promise<AuthResponse> {
    return this.authService.register(credentials);
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() credentials: AuthCredentialsDto): Promise<AuthResponse> {
    return this.authService.login(credentials);
  }
}
