import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.js';

export const hasRole = (...roles: ('farmer' | 'organization' | 'expert')[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const userRoles = req.user.roles || [];
    const hasRequiredRole = roles.some(role => userRoles.includes(role));

    if (!hasRequiredRole) {
      res.status(403).json({
        success: false,
        message: `User does not have required role. Required: ${roles.join(', ')}`,
      });
      return;
    }

    next();
  };
};

