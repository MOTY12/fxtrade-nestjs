import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtUser } from '../types/jwt-user.type';

export const CurrentUser = createParamDecorator(
  (data: keyof JwtUser | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<{ user?: JwtUser }>();

    if (!request.user) {
      return null;
    }

    return data ? request.user[data] : request.user;
  },
);
