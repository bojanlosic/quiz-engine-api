import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApplication } from './configure-application';
import { configureSwagger } from './configure-swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  configureApplication(app);
  configureSwagger(app, configService.getOrThrow<string>('NODE_ENV'));

  await app.listen(configService.getOrThrow<number>('PORT'));
}
void bootstrap();
