import 'express';

export interface AuthUser {
  id: string;
  username: string;
  retentionDays: number;
  instagramFilterOnly: boolean;
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
    }
  }
}
