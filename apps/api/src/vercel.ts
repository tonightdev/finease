import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Request, Response } from 'express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

const server = express();

export const createServer = async (expressInstance: express.Express) => {
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressInstance),
  );
  configureApp(app);
  await app.init();
  return app;
};

// Shared by requests that arrive together during a cold start, so the app is
// only built once. A failed start is retried on the next request.
let starting: Promise<unknown> | undefined;

// Vercel entry point
export default async (req: Request, res: Response) => {
  starting ??= createServer(server).catch((error: unknown) => {
    starting = undefined;
    throw error;
  });
  await starting;
  server(req, res);
};
