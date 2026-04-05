import { Controller, Post, Get, Query, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RATE_LIMITS, ANALYTICS_DEFAULTS } from '../common/config/constants';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { JwtRefreshGuard } from '../common/guards/jwt-refresh.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: RATE_LIMITS.LOGIN })
  @ApiOperation({ summary: 'Login with email and password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @UseGuards(JwtRefreshGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: RATE_LIMITS.REFRESH })
  @ApiOperation({ summary: 'Refresh access token' })
  refresh(@CurrentUser() user: AuthenticatedUser & { jti: string }, @Body() _dto: RefreshDto) {
    return this.authService.refresh(user.id, user.email, user.jti);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout (revoke refresh token)' })
  logout(@CurrentUser() user: AuthenticatedUser & { jti?: string }, @Body() _dto: RefreshDto) {
    return this.authService.logout(user.id, user.jti ?? '');
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user.id);
  }

  @Get('me/stats')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user delivery stats' })
  getStats(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getStats(user.id);
  }

  @Get('me/analytics')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get detailed analytics with date range' })
  getAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const now = new Date();
    const fromDate = from ? new Date(from) : new Date(now.getTime() - ANALYTICS_DEFAULTS.DEFAULT_RANGE_DAYS * ANALYTICS_DEFAULTS.MS_PER_DAY);
    const toDate = to ? new Date(to) : now;
    return this.authService.getAnalytics(user.id, fromDate, toDate);
  }
}
