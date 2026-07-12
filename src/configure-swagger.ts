import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export function configureSwagger(
  app: INestApplication,
  nodeEnvironment: string,
): OpenAPIObject | null {
  if (nodeEnvironment !== 'development') return null;

  const config = new DocumentBuilder()
    .setTitle('Quiz Engine API')
    .setDescription(
      'Admin quiz management and user quiz attempts with transactional scoring.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'bearer',
    )
    .build();
  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs-json',
    swaggerOptions: { persistAuthorization: true },
  });

  return document;
}
