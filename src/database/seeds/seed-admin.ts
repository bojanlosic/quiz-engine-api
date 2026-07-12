import { NestFactory } from '@nestjs/core';
import * as argon2 from 'argon2';
import { isEmail } from 'class-validator';
import { AppModule } from '../../app.module';
import { UsersService } from '../../users/users.service';

async function seedAdmin(): Promise<void> {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !isEmail(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address');
  }

  if (!password || password.length < 8 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD must contain between 8 and 128 characters');
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const usersService = app.get(UsersService);
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });
    const admin = await usersService.upsertAdmin(email, passwordHash);

    console.log(`Admin account ready: ${admin.email}`);
  } finally {
    await app.close();
  }
}

void seedAdmin().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Admin seed failed: ${message}`);
  process.exitCode = 1;
});
