import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { firstValueFrom } from 'rxjs';

interface LastKnownRate {
  rate: number;
  updatedAt: number;
}

@Injectable()
export class FxRateService {
  private readonly logger = new Logger(FxRateService.name);
  private readonly lastKnownRates = new Map<string, LastKnownRate>();
  private readonly retryAttempts: number;
  private readonly cacheTtlSeconds: number;
  private readonly maxStaleSeconds: number;

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.retryAttempts = Number(this.configService.get<string>('FX_RETRY_ATTEMPTS', '3'));
    this.cacheTtlSeconds = Number(this.configService.get<string>('FX_CACHE_TTL_SECONDS', '60'));
    this.maxStaleSeconds = Number(this.configService.get<string>('FX_STALE_TTL_SECONDS', '900'));
  }

  async getRate(baseCurrency: string, quoteCurrency: string): Promise<number> {
    const base = baseCurrency.toUpperCase();
    const quote = quoteCurrency.toUpperCase();

    if (base === quote) {
      return 1;
    }

    const cacheKey = `fx:${base}:${quote}`;
    const cachedRate = await this.cacheManager.get<number>(cacheKey);
    if (typeof cachedRate === 'number') {
      return cachedRate;
    }

    try {
      const liveRate = await this.fetchRateWithRetry(base, quote);
      await this.cacheManager.set(cacheKey, liveRate, this.cacheTtlSeconds);

      this.lastKnownRates.set(cacheKey, {
        rate: liveRate,
        updatedAt: Date.now(),
      });

      return liveRate;
    } catch (error) {
      const fallbackRate = this.lastKnownRates.get(cacheKey);

      if (fallbackRate) {
        const ageSeconds = Math.floor((Date.now() - fallbackRate.updatedAt) / 1000);
        if (ageSeconds <= this.maxStaleSeconds) {
          this.logger.warn(
            `Using fallback rate for ${base}/${quote}. Age: ${ageSeconds}s (fetch failed).`,
          );
          return fallbackRate.rate;
        }

        throw new ServiceUnavailableException(
          `FX rate fetch failed and fallback rate is stale (${ageSeconds}s old).`,
        );
      }

      throw new ServiceUnavailableException(
        'FX rate provider unavailable and no fallback rate exists.',
      );
    }
  }

  private async fetchRateWithRetry(base: string, quote: string): Promise<number> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= this.retryAttempts; attempt += 1) {
      try {
        return await this.fetchLiveRate(base, quote);
      } catch (error) {
        lastError = error;

        if (attempt < this.retryAttempts) {
          const delayMs = attempt * 350;
          await this.delay(delayMs);
        }
      }
    }

    throw lastError;
  }

  private async fetchLiveRate(base: string, quote: string): Promise<number> {
    const apiKey = this.configService.get<string>('FX_API_KEY');
    const timeout = Number(this.configService.get<string>('FX_API_TIMEOUT_MS', '5000'));

    if (apiKey) {
      const apiUrl = `https://v6.exchangerate-api.com/v6/${apiKey}/latest/${base}`;
      const response = await firstValueFrom(this.httpService.get(apiUrl, { timeout }));
      const rate = response.data?.conversion_rates?.[quote];

      if (typeof rate !== 'number' || rate <= 0) {
        throw new Error(`Rate missing in keyed API response for ${base}/${quote}`);
      }

      return rate;
    }

    const baseUrl = this.configService.get<string>(
      'FX_API_BASE_URL',
      'https://open.er-api.com/v6/latest',
    );

    const response = await firstValueFrom(this.httpService.get(`${baseUrl}/${base}`, { timeout }));
    const rate = response.data?.rates?.[quote];

    if (typeof rate !== 'number' || rate <= 0) {
      throw new Error(`Rate missing in open API response for ${base}/${quote}`);
    }

    return rate;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
