import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(process.env.PORT ?? 3001);
}

bootstrap().catch((error: unknown) => {
  new Logger('Bootstrap').error(
    'The API could not start',
    error instanceof Error ? error.stack : String(error),
  );
  process.exit(1);
});
