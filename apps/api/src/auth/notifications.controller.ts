import { createHash, timingSafeEqual } from 'node:crypto';
import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import * as webpush from 'web-push';
import { AuthGuard } from '../common/guards/auth.guard';
import { AdminGuard } from '../common/guards/admin.guard';
import { NotificationsService } from './notifications.service';
import type { RequestWithUser } from '../common/interfaces/request.interface';
import type { Request } from 'express';

/** Takes equally long for every wrong value, so none can be guessed. */
const sameSecret = (given: unknown, secret: string): boolean => {
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return (
    typeof given === 'string' && timingSafeEqual(hash(given), hash(secret))
  );
};

@Controller('auth/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('vapid-public-key')
  getVapidPublicKey() {
    return { publicKey: this.notificationsService.getPublicKey() };
  }

  @Post('subscribe')
  @UseGuards(AuthGuard)
  async subscribe(
    @Req() req: RequestWithUser,
    @Body() subscription: webpush.PushSubscription,
  ) {
    return this.notificationsService.saveSubscription(
      req.user.uid,
      subscription,
    );
  }

  @Post('unsubscribe')
  @UseGuards(AuthGuard)
  async unsubscribe(@Req() req: RequestWithUser) {
    return this.notificationsService.removeSubscription(req.user.uid);
  }

  @Post('test')
  @UseGuards(AuthGuard)
  async sendTestNotification(@Req() req: RequestWithUser) {
    return this.notificationsService.sendNotification(req.user.uid, {
      title: 'Notifications work',
      body: 'You will get reminders on this device.',
      url: '/dashboard',
    });
  }

  @Post('dispatch-daily')
  @UseGuards(AuthGuard, AdminGuard)
  async dispatchDaily() {
    return this.notificationsService.dispatchDailyNotifications();
  }

  @Get('cron/daily')
  async cronDaily(@Req() req: Request) {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers['authorization'];
    const customHeader = req.headers['x-cron-secret'];
    const isLocal =
      req.hostname === 'localhost' || req.hostname === '127.0.0.1';

    const bearerToken =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : undefined;
    const providedSecret = bearerToken || customHeader;

    // With CRON_SECRET set, only its holder may run this. Without it, a Vercel
    // schedule still works, and the once-a-day limit prevents repeat sends.
    const isAuthorized = cronSecret
      ? sameSecret(providedSecret, cronSecret)
      : req.headers['x-vercel-cron'] === '1' ||
        (process.env.NODE_ENV !== 'production' && isLocal);

    if (!isAuthorized) {
      throw new UnauthorizedException(
        'Invalid or missing cron secret authorization',
      );
    }

    return this.notificationsService.dispatchDailyNotifications();
  }
}
