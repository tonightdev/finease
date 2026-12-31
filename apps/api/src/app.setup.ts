import type { INestApplication } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { BodyPipe } from './common/body.pipe';
import { DatabaseErrorFilter } from './common/database';

/** Shared by the long-running server (main.ts) and the Vercel entry point. */
export function configureApp(app: INestApplication): void {
  const { httpAdapter } = app.get(HttpAdapterHost);
  app.useGlobalFilters(new DatabaseErrorFilter(httpAdapter));
  app.useGlobalPipes(new BodyPipe());

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    // Answers hold personal figures, so no browser or proxy may keep them.
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const allowedOrigins = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map((origin) => origin.trim())
    : ['http://localhost:3000', 'https://finease.app'];

  // On a developer's computer the local website always works, whatever
  // FRONTEND_URL says. This does not apply to the live API.
  const isLocal = process.env.NODE_ENV !== 'production' && !process.env.VERCEL;
  const localhost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      const isAllowedVercel =
        !!origin &&
        origin.startsWith('https://finease') &&
        origin.endsWith('.vercel.app');

      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isAllowedVercel ||
        (isLocal && localhost.test(origin))
      ) {
        callback(null, true);
      } else {
        callback(new Error('Blocked by CORS policy'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'x-cron-secret',
    ],
    // Lets browsers reuse the permission check instead of repeating it before
    // every request.
    maxAge: 86400,
  });

  // The API documentation is a development aid; it stays private in production.
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ENABLE_SWAGGER !== 'true'
  ) {
    return;
  }

  const config = new DocumentBuilder()
    .setTitle('FinEase Wealth Architect API')
    .setDescription(
      'Personal finance management API for tracking wealth, assets, and goals.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter the token returned by /auth/login',
        in: 'header',
      },
      'bearer',
    )
    .build();

  SwaggerModule.setup(
    'api-docs',
    app,
    SwaggerModule.createDocument(app, config),
    {
      customSiteTitle: 'FinEase Wealth Architect API',
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
      },
    },
  );
}
