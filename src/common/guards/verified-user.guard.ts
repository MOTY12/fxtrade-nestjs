import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '../../users/users.service';
import { JwtUser } from '../types/jwt-user.type';

@Injectable()
export class VerifiedUserGuard implements CanActivate {
  constructor(private readonly usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: JwtUser }>();
    const currentUser = request.user;

    if (!currentUser?.userId) {
      throw new UnauthorizedException('Authentication is required');
    }

    const databaseUser = await this.usersService.findById(currentUser.userId);
    if (!databaseUser || !databaseUser.isVerified) {
      throw new ForbiddenException(
        'Please verify your email before accessing wallet or trading endpoints',
      );
    }

    request.user = {
      userId: databaseUser.id,
      email: databaseUser.email,
      isVerified: databaseUser.isVerified,
    };

    return true;
  }
}
