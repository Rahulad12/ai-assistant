import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { JwtPayload } from '../interfaces/jwt-playload.interface';

export const generateAccessToken = (
  jwtService: JwtService,
  payload: JwtPayload,
) => {
  return jwtService.sign(payload, {
    secret: process.env.JWT_ACCESS_SECRET,
    expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN ?? '15m',
  } as JwtSignOptions);
};

export const generateRefreshToken = (
  jwtService: JwtService,
  payload: JwtPayload,
) => {
  return jwtService.sign(payload, {
    secret: process.env.JWT_REFRESH_SECRET,
    expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN ?? '30d',
  } as JwtSignOptions);
};

export const verifyRefreshToken = (
  jwtService: JwtService,
  token: string,
): JwtPayload => {
  return jwtService.verify(token, {
    secret: process.env.JWT_REFRESH_SECRET,
  });
};
