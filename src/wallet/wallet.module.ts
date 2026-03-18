import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WalletBalance } from './entities/wallet-balance.entity';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { FxRateModule } from '../fx-rate/fx-rate.module';
import { TransactionEntity } from '../transactions/entities/transaction.entity';
import { UsersModule } from '../users/users.module';
import { VerifiedUserGuard } from '../common/guards/verified-user.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([WalletBalance, TransactionEntity]),
    FxRateModule,
    UsersModule,
  ],
  providers: [WalletService, VerifiedUserGuard],
  controllers: [WalletController],
})
export class WalletModule {}
