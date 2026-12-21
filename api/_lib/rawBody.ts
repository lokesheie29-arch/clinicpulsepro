import type { VercelRequest } from '../_types.js';

/**
 * Reads the exact bytes Razorpay signed. Handlers that use this must export
 *   export const config = { api: { bodyParser: false } };
 * otherwise the platform consumes the stream before we can read it.
 */
export async function readRawBody(req: VercelRequest): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  const chunks: Buffer[] = [];
  for await (const chunk of req as any) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
