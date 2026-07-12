import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User, UserRole } from './entities/user.entity';

interface PostgresDriverError {
  code?: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOneBy({
      email: this.normalizeEmail(email),
    });
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: this.normalizeEmail(email) })
      .getOne();
  }

  async createUser(email: string, passwordHash: string): Promise<User> {
    const user = this.usersRepository.create({
      email: this.normalizeEmail(email),
      passwordHash,
      role: UserRole.USER,
    });

    try {
      return await this.usersRepository.save(user);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as PostgresDriverError).code === '23505'
      ) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }

      throw error;
    }
  }

  async upsertAdmin(email: string, passwordHash: string): Promise<User> {
    const normalizedEmail = this.normalizeEmail(email);
    const existingUser = await this.usersRepository.findOneBy({
      email: normalizedEmail,
    });
    const admin = existingUser ?? this.usersRepository.create();

    admin.email = normalizedEmail;
    admin.passwordHash = passwordHash;
    admin.role = UserRole.ADMIN;

    return this.usersRepository.save(admin);
  }
}
