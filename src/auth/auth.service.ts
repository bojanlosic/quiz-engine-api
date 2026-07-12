import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthCredentialsDto } from './dto/auth-credentials.dto';
import { AuthResponse } from './interfaces/auth-response.interface';
import { JwtPayload } from './interfaces/jwt-payload.interface';

// A valid Argon2id hash used only to keep failed-login work comparable when the
// email is unknown. Without it, unknown accounts return before password
// verification and are easier to distinguish through response timing.
const UNKNOWN_USER_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$vBmilGEY4oOcB6eQK2o/Tg$5rZhpF5NdBdvfMYLHsabm8/IZxvMwX12xpfmGHr0LOk';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(credentials: AuthCredentialsDto): Promise<AuthResponse> {
    const existingUser = await this.usersService.findByEmail(credentials.email);
    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await argon2.hash(credentials.password, {
      type: argon2.argon2id,
    });
    const user = await this.usersService.createUser(
      credentials.email,
      passwordHash,
    );

    return this.buildAuthResponse(user);
  }

  async login(credentials: AuthCredentialsDto): Promise<AuthResponse> {
    const user = await this.usersService.findByEmailWithPassword(
      credentials.email,
    );
    const isValidPassword = await argon2.verify(
      user?.passwordHash ?? UNKNOWN_USER_PASSWORD_HASH,
      credentials.password,
    );

    if (!user || !isValidPassword) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(user);
  }

  private async buildAuthResponse(user: User): Promise<AuthResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }
}
