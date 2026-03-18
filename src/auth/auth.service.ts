import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomInt } from 'crypto';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { MailerService } from '../mailer/mailer.service';
import { RegisterDto } from './dto/register.dto';
import { VerifyDto } from './dto/verify.dto';
import { LoginDto } from './dto/login.dto';
import { User } from '../users/entities/user.entity';
import type { SignOptions } from 'jsonwebtoken';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly mailerService: MailerService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto) {
    const passwordHash = await bcrypt.hash(registerDto.password, 10);
    const otpCode = this.generateOtp();
    const ttlMinutes = Number(this.configService.get<string>('OTP_TTL_MINUTES', '10'));
    const otpExpiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    const user = await this.usersService.createOrRefreshUnverifiedUser(
      registerDto.email,
      passwordHash,
      otpCode,
      otpExpiresAt,
    );

    await this.mailerService.sendOtpEmail(user.email, otpCode);

    return {
      message: 'Registration successful. Please verify the OTP sent to your email.',
      email: user.email,
    };
  }

  async verifyOtp(verifyDto: VerifyDto) {
    const user = await this.usersService.findByEmail(verifyDto.email);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.isVerified) {
      return {
        message: 'Account is already verified.',
      };
    }

    if (!user.otpCode || !user.otpExpiresAt) {
      throw new BadRequestException('No pending OTP for this account');
    }

    if (new Date() > user.otpExpiresAt) {
      throw new BadRequestException('OTP has expired. Please register again.');
    }

    if (user.otpCode !== verifyDto.otp) {
      throw new BadRequestException('Invalid OTP');
    }

    const verifiedUser = await this.usersService.markAsVerified(user);
    const accessToken = await this.signToken(verifiedUser);

    return {
      message: 'Account verified successfully.',
      accessToken,
    };
  }

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findByEmail(loginDto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatch = await bcrypt.compare(loginDto.password, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isVerified) {
      throw new ForbiddenException('Please verify your account before logging in');
    }

    const accessToken = await this.signToken(user);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        isVerified: user.isVerified,
      },
    };
  }

  private signToken(user: Pick<User, 'id' | 'email' | 'isVerified'>): Promise<string> {
    const secret = this.configService.get<string>('JWT_SECRET') ?? 'change-me';
    const expiresIn = (this.configService.get<string>('JWT_EXPIRES_IN') ?? '1d') as SignOptions['expiresIn'];

    return this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        isVerified: user.isVerified,
      },
      {
        secret,
        expiresIn,
      },
    );
  }

  private generateOtp(): string {
    return randomInt(100000, 1_000_000).toString();
  }
}
