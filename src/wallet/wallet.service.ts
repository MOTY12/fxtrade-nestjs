import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { WalletBalance } from './entities/wallet-balance.entity';
import {
  TransactionEntity,
  TransactionStatus,
  TransactionType,
} from '../transactions/entities/transaction.entity';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { ConvertCurrencyDto } from './dto/convert-currency.dto';
import { TradeDto } from './dto/trade.dto';
import { FxRateService } from '../fx-rate/fx-rate.service';
import { toDecimal, toMoney } from '../common/utils/money.util';

type WalletActionResult = {
  idempotentReplay: boolean;
  transaction: TransactionEntity;
  balances: Record<string, string>;
};

@Injectable()
export class WalletService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly fxRateService: FxRateService,
    @InjectRepository(WalletBalance)
    private readonly walletRepository: Repository<WalletBalance>,
    @InjectRepository(TransactionEntity)
    private readonly transactionsRepository: Repository<TransactionEntity>,
  ) {}

  async getBalances(userId: string): Promise<Record<string, string>> {
    const balances = await this.walletRepository.find({
      where: { userId },
      order: { currency: 'ASC' },
    });

    const response: Record<string, string> = {};
    for (const balance of balances) {
      response[balance.currency] = toMoney(balance.balance);
    }

    return response;
  }

  async fund(userId: string, dto: FundWalletDto): Promise<WalletActionResult> {
    const currency = dto.currency.toUpperCase();
    const amount = toDecimal(dto.amount);

    if (amount.lte(0)) {
      throw new BadRequestException('Funding amount must be greater than 0');
    }

    if (dto.idempotencyKey) {
      const existing = await this.findIdempotentTransaction(
        userId,
        dto.idempotencyKey,
        TransactionType.FUND,
      );
      if (existing) {
        return {
          idempotentReplay: true,
          transaction: existing,
          balances: await this.getBalances(userId),
        };
      }
    }

    const transaction = await this.dataSource.transaction(async (manager) => {
      const walletBalance = await this.getOrCreateBalance(manager, userId, currency);
      walletBalance.balance = toMoney(toDecimal(walletBalance.balance).plus(amount));
      await manager.save(walletBalance);

      const tradeTransaction = manager.create(TransactionEntity, {
        userId,
        type: TransactionType.FUND,
        status: TransactionStatus.SUCCESS,
        sourceCurrency: null,
        targetCurrency: currency,
        sourceAmount: null,
        targetAmount: toMoney(amount),
        rateUsed: toMoney(1),
        idempotencyKey: dto.idempotencyKey ?? null,
      });

      return manager.save(tradeTransaction);
    });

    return {
      idempotentReplay: false,
      transaction,
      balances: await this.getBalances(userId),
    };
  }

  async convert(userId: string, dto: ConvertCurrencyDto): Promise<WalletActionResult> {
    this.ensureNgnPair(dto.fromCurrency, dto.toCurrency, 'Conversion');
    return this.executeExchange(userId, dto, TransactionType.CONVERT);
  }

  async trade(userId: string, dto: TradeDto): Promise<WalletActionResult> {
    this.ensureNgnPair(dto.fromCurrency, dto.toCurrency, 'Trade');
    return this.executeExchange(userId, dto, TransactionType.TRADE);
  }

  private async executeExchange(
    userId: string,
    dto: ConvertCurrencyDto | TradeDto,
    type: TransactionType,
  ): Promise<WalletActionResult> {
    const fromCurrency = dto.fromCurrency.toUpperCase();
    const toCurrency = dto.toCurrency.toUpperCase();

    if (fromCurrency === toCurrency) {
      throw new BadRequestException('Source and target currencies must be different');
    }

    const sourceAmount = toDecimal(dto.amount);
    if (sourceAmount.lte(0)) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    if (dto.idempotencyKey) {
      const existing = await this.findIdempotentTransaction(userId, dto.idempotencyKey, type);
      if (existing) {
        return {
          idempotentReplay: true,
          transaction: existing,
          balances: await this.getBalances(userId),
        };
      }
    }

    const rate = await this.fxRateService.getRate(fromCurrency, toCurrency);
    const targetAmount = sourceAmount.mul(rate);

    const transaction = await this.dataSource.transaction(async (manager) => {
      const fromBalance = await this.getOrCreateBalance(manager, userId, fromCurrency);
      const toBalance = await this.getOrCreateBalance(manager, userId, toCurrency);

      const available = toDecimal(fromBalance.balance);
      if (available.lt(sourceAmount)) {
        throw new BadRequestException(`Insufficient balance in ${fromCurrency}`);
      }

      fromBalance.balance = toMoney(available.minus(sourceAmount));
      toBalance.balance = toMoney(toDecimal(toBalance.balance).plus(targetAmount));

      await manager.save(fromBalance);
      await manager.save(toBalance);

      const tradeTransaction = manager.create(TransactionEntity, {
        userId,
        type,
        status: TransactionStatus.SUCCESS,
        sourceCurrency: fromCurrency,
        targetCurrency: toCurrency,
        sourceAmount: toMoney(sourceAmount),
        targetAmount: toMoney(targetAmount),
        rateUsed: rate.toFixed(10),
        idempotencyKey: dto.idempotencyKey ?? null,
      });

      return manager.save(tradeTransaction);
    });

    return {
      idempotentReplay: false,
      transaction,
      balances: await this.getBalances(userId),
    };
  }

  private async getOrCreateBalance(
    manager: EntityManager,
    userId: string,
    currency: string,
  ): Promise<WalletBalance> {
    let walletBalance = await manager.findOne(WalletBalance, {
      where: { userId, currency },
      lock: { mode: 'pessimistic_write' },
    });

    if (!walletBalance) {
      walletBalance = manager.create(WalletBalance, {
        userId,
        currency,
        balance: toMoney(0),
      });
      walletBalance = await manager.save(walletBalance);
    }

    return walletBalance;
  }

  private async findIdempotentTransaction(
    userId: string,
    idempotencyKey: string,
    type: TransactionType,
  ): Promise<TransactionEntity | null> {
    return this.transactionsRepository.findOne({
      where: {
        userId,
        idempotencyKey,
        type,
      },
    });
  }

  private ensureNgnPair(fromCurrency: string, toCurrency: string, actionName: string): void {
    const from = fromCurrency.toUpperCase();
    const to = toCurrency.toUpperCase();

    if (from !== 'NGN' && to !== 'NGN') {
      throw new BadRequestException(
        `${actionName} supports NGN <-> foreign currency pairs only.`,
      );
    }
  }
}
