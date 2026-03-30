import jwt, { Secret, SignOptions } from 'jsonwebtoken';

export const generateToken = (id: string): string => {
  const secret: Secret = process.env.JWT_SECRET || 'your_super_secret_jwt_key';
  const expiresIn = (process.env.JWT_EXPIRE || '30d') as SignOptions['expiresIn'];

  return jwt.sign({ id }, secret, {
    expiresIn,
  });
};
