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
    const isValidPassword =
      user && (await argon2.verify(user.passwordHash, credentials.password));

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
