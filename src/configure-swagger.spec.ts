import { INestApplication } from '@nestjs/common';
import { configureSwagger } from './configure-swagger';

describe('configureSwagger', () => {
  it.each(['production', 'test'])('is disabled in %s', (environment) => {
    expect(configureSwagger({} as INestApplication, environment)).toBeNull();
  });
});
