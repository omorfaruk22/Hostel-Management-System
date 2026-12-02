import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe, VersioningType, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import { AppModule } from './app.module';

function parseOrigins(value?: string): string[] | boolean {
  if (!value) return ['http://localhost:3000'];
  const list = value.split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : true;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log'],
    rawBody: false,
  });
  // Behind Render/Railway/Vercel proxies: honor X-Forwarded-For so req.ip
  // reflects the real client (correct throttling and auth metadata).
  app.set('trust proxy', 1);
  const config = app.get(ConfigService);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cookieParser());
  app.use(compression());

  app.enableCors({
    origin: parseOrigins(config.get('CLIENT_URL')),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  // Routes: /api/v1/<module>/...
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidUnknownValues: false,
    stopAtFirstError: false,
  }));

  app.enableShutdownHooks();

  // OpenAPI docs at /api/docs — development only (or SWAGGER_ENABLED=true);
  // the schema should not be publicly exposed in production.
  const swaggerEnabled = String(process.env.SWAGGER_ENABLED ?? (config.get('NODE_ENV') === 'production' ? 'false' : 'true')).toLowerCase() === 'true';
  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Hostel Management API')
      .setDescription('Multi-branch Hostel Management System — REST API (v1). Authenticate with POST /api/v1/auth/login then use Bearer accessToken.')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, { swaggerOptions: { persistAuthorization: true } });
    new Logger('Bootstrap').log('📚 Swagger docs enabled at /api/docs');
  }

  const port = Number(config.get('PORT') || 4000);
  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log(`🚀 API listening on http://0.0.0.0:${port}  (docs: /api/docs, health: /api/v1/health)`);
}

bootstrap().catch((err) => {
  console.error('Fatal error during bootstrap:', err);
  process.exit(1);
});
