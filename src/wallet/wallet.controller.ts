import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WalletService } from './wallet.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { VerifiedUserGuard } from '../common/guards/verified-user.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtUser } from '../common/types/jwt-user.type';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { ConvertCurrencyDto } from './dto/convert-currency.dto';
import { TradeDto } from './dto/trade.dto';

@ApiTags('Wallet')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, VerifiedUserGuard)
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  @ApiOperation({ summary: 'Get wallet balances by currency' })
  getWallet(@CurrentUser() user: JwtUser) {
    return this.walletService.getBalances(user.userId);
  }

  @Post('fund')
  @ApiOperation({ summary: 'Fund wallet in a currency (NGN and others supported)' })
  fund(@CurrentUser() user: JwtUser, @Body() dto: FundWalletDto) {
    return this.walletService.fund(user.userId, dto);
  }

  @Post('convert')
  @ApiOperation({ summary: 'Convert between NGN and another currency using live FX rate' })
  convert(@CurrentUser() user: JwtUser, @Body() dto: ConvertCurrencyDto) {
    return this.walletService.convert(user.userId, dto);
  }

  @Post('trade')
  @ApiOperation({ summary: 'Trade between NGN and another currency using live FX rate' })
  trade(@CurrentUser() user: JwtUser, @Body() dto: TradeDto) {
    return this.walletService.trade(user.userId, dto);
  }
}
