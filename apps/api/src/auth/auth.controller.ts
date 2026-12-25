import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { SignupDto, LoginDto, ResetPasswordDto } from './dto/auth.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import type { RequestWithUser } from '../common/interfaces/request.interface';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({ summary: 'Register a new user' })
  @UseGuards(RateLimitGuard)
  @Post('signup')
  signup(@Body() data: SignupDto, @Req() req: Request) {
    const userAgent = req.headers['user-agent'];
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip;
    return this.authService.signup(data, { userAgent, ipAddress });
  }

  @ApiOperation({ summary: 'Login and get a JWT token' })
  @UseGuards(RateLimitGuard)
  @Post('login')
  login(@Body() data: LoginDto, @Req() req: Request) {
    const userAgent = req.headers['user-agent'];
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip;
    return this.authService.login(data, { userAgent, ipAddress });
  }

  @ApiOperation({ summary: 'Reset user password' })
  @UseGuards(RateLimitGuard)
  @Post('reset-password')
  resetPassword(@Body() data: ResetPasswordDto) {
    return this.authService.resetPassword(data);
  }

  @ApiOperation({ summary: 'Refresh an existing or expired JWT token' })
  @Post('refresh')
  async refresh(@Req() req: Request, @Body('token') bodyToken?: string) {
    const authHeader = req.headers.authorization;
    const headerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : undefined;
    const token = bodyToken || headerToken;
    if (!token) {
      throw new UnauthorizedException('No token provided for refresh');
    }
    const userAgent = req.headers['user-agent'];
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip;
    return this.authService.refreshToken(token, { userAgent, ipAddress });
  }

  @ApiOperation({ summary: 'Logout and revoke JWT token' })
  @UseGuards(AuthGuard)
  @Post('logout')
  async logout(@Req() req: RequestWithUser) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    if (token) {
      await this.authService.logout(token);
    }
    return { message: 'Logged out successfully' };
  }

  @ApiOperation({ summary: 'Get all active sessions for current user' })
  @UseGuards(AuthGuard)
  @Get('sessions')
  async getSessions(@Req() req: RequestWithUser) {
    const currentToken = req.headers.authorization?.split(' ')[1];
    return this.authService.getSessionsForUser(req.user.uid, currentToken);
  }

  @ApiOperation({ summary: 'Revoke a specific session' })
  @UseGuards(AuthGuard)
  @Post('sessions/revoke')
  async revokeSession(
    @Req() req: RequestWithUser,
    @Body('id') sessionId?: string,
    @Body('token') targetToken?: string,
  ) {
    return this.authService.revokeSession(req.user.uid, sessionId, targetToken);
  }

  @ApiOperation({ summary: 'Revoke all other sessions except current' })
  @UseGuards(AuthGuard)
  @Post('sessions/revoke-others')
  async revokeOtherSessions(@Req() req: RequestWithUser) {
    const authHeader = req.headers.authorization;
    const currentToken = authHeader?.split(' ')[1];
    if (!currentToken) {
      throw new UnauthorizedException('No active token found');
    }
    return this.authService.revokeOtherSessions(req.user.uid, currentToken);
  }
}
