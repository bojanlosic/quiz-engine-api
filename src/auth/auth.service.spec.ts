import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { User, UserRole } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const user: User = {
    id: '9ae031d8-67c6-44cc-ac52-2b30101d6e14',
    email: 'user@example.com',
    passwordHash: '',
    role: UserRole.USER,
    attempts: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  let usersService: {
    findByEmail: jest.MockedFunction<(email: string) => Promise<User | null>>;
    findByEmailWithPassword: jest.MockedFunction<
      (email: string) => Promise<User | null>
    >;
    createUser: jest.MockedFunction<
      (email: string, passwordHash: string) => Promise<User>
    >;
  };
  let jwtService: {
    signAsync: jest.MockedFunction<(payload: unknown) => Promise<string>>;
  };
  let authService: AuthService;

  beforeEach(() => {
    usersService = {
      findByEmail: jest.fn(),
      findByEmailWithPassword: jest.fn(),
      createUser: jest.fn(),
    };
    jwtService = { signAsync: jest.fn().mockResolvedValue('signed-token') };
    authService = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
    );
  });

  it('hashes a password with Argon2id and signs expected claims on registration', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    usersService.createUser.mockImplementation(
      (email: string, passwordHash: string) =>
        Promise.resolve({
          ...user,
          email,
          passwordHash,
        }),
    );

    const response = await authService.register({
      email: user.email,
      password: 'correct-horse-battery-staple',
    });

    const savedHash = usersService.createUser.mock.calls[0][1];
    expect(savedHash.startsWith('$argon2id$')).toBe(true);
    await expect(
      argon2.verify(savedHash, 'correct-horse-battery-staple'),
    ).resolves.toBe(true);
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
      role: UserRole.USER,
    });
    expect(response).toEqual({
      accessToken: 'signed-token',
      user: { id: user.id, email: user.email, role: UserRole.USER },
    });
  });

  it('rejects duplicate registration', async () => {
    usersService.findByEmail.mockResolvedValue(user);

    await expect(
      authService.register({ email: user.email, password: 'password123' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(usersService.createUser).not.toHaveBeenCalled();
  });

  it('logs in with valid credentials', async () => {
    const passwordHash = await argon2.hash('password123', {
      type: argon2.argon2id,
    });
    usersService.findByEmailWithPassword.mockResolvedValue({
      ...user,
      passwordHash,
    });

    await expect(
      authService.login({ email: user.email, password: 'password123' }),
    ).resolves.toMatchObject({ accessToken: 'signed-token' });
  });

  it('returns a generic error for an unknown email', async () => {
    usersService.findByEmailWithPassword.mockResolvedValue(null);

    await expect(
      authService.login({ email: user.email, password: 'password123' }),
    ).rejects.toMatchObject({
      constructor: UnauthorizedException,
      message: 'Invalid email or password',
    });
  });

  it('returns the same generic error for an incorrect password', async () => {
    const passwordHash = await argon2.hash('correct-password', {
      type: argon2.argon2id,
    });
    usersService.findByEmailWithPassword.mockResolvedValue({
      ...user,
      passwordHash,
    });

    await expect(
      authService.login({ email: user.email, password: 'incorrect-password' }),
    ).rejects.toMatchObject({
      constructor: UnauthorizedException,
      message: 'Invalid email or password',
    });
  });
});
