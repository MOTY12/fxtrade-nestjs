import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum TransactionType {
  FUND = 'FUND',
  CONVERT = 'CONVERT',
  TRADE = 'TRADE',
}

export enum TransactionStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

@Entity('transactions')
@Unique('uq_transaction_idempotency', ['userId', 'idempotencyKey', 'type'])
export class TransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, (user) => user.transactions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'enum', enum: TransactionType })
  type: TransactionType;

  @Column({ type: 'enum', enum: TransactionStatus, default: TransactionStatus.SUCCESS })
  status: TransactionStatus;

  @Column({ type: 'varchar', length: 3, nullable: true })
  sourceCurrency: string | null;

  @Column({ type: 'varchar', length: 3, nullable: true })
  targetCurrency: string | null;

  @Column({ type: 'decimal', precision: 20, scale: 6, nullable: true })
  sourceAmount: string | null;

  @Column({ type: 'decimal', precision: 20, scale: 6, nullable: true })
  targetAmount: string | null;

  @Column({ type: 'decimal', precision: 20, scale: 10, nullable: true })
  rateUsed: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  idempotencyKey: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
