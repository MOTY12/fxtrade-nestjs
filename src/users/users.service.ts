import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: email.toLowerCase() },
    });
  }

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async createOrRefreshUnverifiedUser(
    email: string,
    passwordHash: string,
    otpCode: string,
    otpExpiresAt: Date,
  ): Promise<User> {
    const normalizedEmail = email.toLowerCase();
    const existingUser = await this.findByEmail(normalizedEmail);

    if (existingUser?.isVerified) {
      throw new ConflictException('An account with this email already exists');
    }

    if (existingUser) {
      existingUser.passwordHash = passwordHash;
      existingUser.otpCode = otpCode;
      existingUser.otpExpiresAt = otpExpiresAt;
      existingUser.isVerified = false;
      return this.usersRepository.save(existingUser);
    }

    const user = this.usersRepository.create({
      email: normalizedEmail,
      passwordHash,
      otpCode,
      otpExpiresAt,
      isVerified: false,
    });

    return this.usersRepository.save(user);
  }

  async markAsVerified(user: User): Promise<User> {
    user.isVerified = true;
    user.otpCode = null;
    user.otpExpiresAt = null;
    return this.usersRepository.save(user);
  }
}
