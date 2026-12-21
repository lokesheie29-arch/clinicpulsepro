import { verifyToken, createClerkClient } from '@clerk/backend';
import type { VercelRequest, VercelResponse } from '../_types.js';
import { getAdminEmails, requireEnv } from './env.js';

export interface AuthedUser {
  userId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  createdAt: Date;
  isAdmin: boolean;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Verifies the Clerk session token sent as `Authorization: Bearer <token>`
 * and loads the user from Clerk. Admin status comes from the ADMIN_EMAILS
 * server env var (verified primary email only), never from the client.
 */
export async function requireUser(req: VercelRequest): Promise<AuthedUser> {
  const header = (req.headers['authorization'] as string) || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Authentication required.');

  const secretKey = requireEnv('CLERK_SECRET_KEY');
  let userId: string;
  try {
    const payload = await verifyToken(token, { secretKey });
    userId = payload.sub;
  } catch {
    throw new HttpError(401, 'Invalid or expired session.');
  }

  const clerk = createClerkClient({ secretKey });
  const user = await clerk.users.getUser(userId);
  const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
  const email = primary?.emailAddress || '';
  const emailVerified = primary?.verification?.status === 'verified';
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Healthcare Practitioner';

  return {
    userId,
    email,
    emailVerified,
    name,
    createdAt: new Date(user.createdAt),
    isAdmin: emailVerified && !!email && getAdminEmails().includes(email.toLowerCase())
  };
}

export async function requireAdmin(req: VercelRequest): Promise<AuthedUser> {
  const user = await requireUser(req);
  if (!user.isAdmin) throw new HttpError(403, 'Administrator access required.');
  return user;
}

/** Maps thrown errors to JSON responses without leaking internals. */
export function sendError(res: VercelResponse, err: unknown) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('[API ERROR]', err);
  return res.status(500).json({ error: 'Internal server error.' });
}
