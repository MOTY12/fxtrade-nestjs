<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# FX Trading App Backend

NestJS backend for an FX trading app with PostgreSQL, TypeORM, JWT auth, email OTP verification, wallet balances, FX conversion/trading, cached live rates, and transaction history.

## Database Choice

This implementation uses **PostgreSQL**.

## Features

- User registration with OTP email verification
- Login for verified users
- Multi-currency wallet balances
- Wallet funding for NGN and other currencies
- Real-time FX rate lookup via third-party API
- In-memory FX rate caching with TTL
- Retry + fallback to last known rate if provider fails
- NGN-to-foreign and foreign-to-NGN conversion/trade endpoints
- Atomic wallet balance updates with database transactions
- Transaction history for funding, conversion, and trade activity
- Swagger docs at `/docs`

## Tech Stack

- NestJS
- TypeORM
- PostgreSQL
- JWT + Passport
- Nodemailer (SMTP / Gmail app password style setup)
- Decimal.js for currency precision
- Swagger / OpenAPI

## Project Structure

```text
src/
  auth/
  common/
  fx-rate/
  mailer/
  transactions/
  users/
  wallet/
```

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy [.env.example](.env.example) to `.env` and fill in real values.

Important values:

- `DB_*`: PostgreSQL connection
- `JWT_SECRET`: JWT signing secret
- `SMTP_USER` / `SMTP_PASS`: SMTP credentials
- `FX_API_KEY`: optional ExchangeRate API key

If `FX_API_KEY` is empty, the app falls back to `https://open.er-api.com/v6/latest`.

### 3. Start PostgreSQL

Create a database named `fxtrade` or update `DB_NAME` in your `.env`.

### 4. Run the app

```bash
npm run start:dev
```

App base URL: `http://localhost:3000`

Swagger docs: `http://localhost:3000/docs`

## Environment Variables

See [.env.example](.env.example) for the full list.

## API Summary

### Auth

- `POST /auth/register` - create account and send OTP
- `POST /auth/verify` - verify OTP and activate account
- `POST /auth/login` - login verified user

### Wallet

All wallet endpoints require:

- Bearer token
- verified account

Endpoints:

- `GET /wallet` - fetch balances by currency
- `POST /wallet/fund` - fund wallet
- `POST /wallet/convert` - convert NGN <-> foreign currency
- `POST /wallet/trade` - trade NGN <-> foreign currency

### Transactions

- `GET /transactions` - get authenticated user transaction history

## Example Requests

### Register

```json
{
  "email": "user@example.com",
  "password": "StrongPass123"
}
```

### Verify OTP

```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

### Fund Wallet

```json
{
  "currency": "NGN",
  "amount": "50000.00",
  "idempotencyKey": "fund-001"
}
```

### Convert

```json
{
  "fromCurrency": "NGN",
  "toCurrency": "USD",
  "amount": "10000.00",
  "idempotencyKey": "convert-001"
}
```

### Trade

```json
{
  "fromCurrency": "USD",
  "toCurrency": "NGN",
  "amount": "50.00",
  "idempotencyKey": "trade-001"
}
```

## Architecture Notes

### OTP Verification

- Registration creates or refreshes an unverified account
- OTP is stored on the user record with an expiry timestamp
- Wallet and trade endpoints are blocked until verification succeeds

### Wallet Model

- One row per user/currency in `wallet_balances`
- Uses decimal database columns for money values
- Arithmetic is handled with Decimal.js to avoid float issues

### FX Rates

- Live rates are fetched per currency pair
- Successful fetches are cached in memory with TTL
- API fetch uses retry logic
- If the provider fails, the service falls back to the last known rate if it is not stale
- If no valid cached/fallback rate exists, a clear `503` error is returned

### Atomic Balance Updates

- Funding, conversion, and trading use database transactions
- Wallet rows are read with write locks where possible
- Insufficient balance is checked inside the transaction

### Idempotency

- `POST /wallet/fund`
- `POST /wallet/convert`
- `POST /wallet/trade`

Each accepts an optional `idempotencyKey`.

If the same authenticated user replays the same key for the same action type, the existing transaction is returned instead of applying a duplicate update.

## Assumptions

- Trading is modeled as currency exchange between NGN and one foreign currency per request
- Supported currencies are driven by the FX provider and wallet funding input
- `synchronize=true` is intended for local development only
- Redis caching is not added here; the current implementation uses Nest cache manager in memory

## Testing

Starter controller tests were updated to match the new root response.

```bash
npm test
npm run test:e2e
```

## Production Notes

Before production use:

- turn off `DB_SYNC`
- add migrations
- move FX cache to Redis
- add rate limiting
- add refresh tokens / stronger auth flows
- replace funding mock behavior with payment gateway integration
