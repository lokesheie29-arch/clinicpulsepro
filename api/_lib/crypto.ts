import crypto from 'crypto';
import { requireEnv } from './env.js';

/**
 * AES-256-GCM encryption for stored third-party credentials (gateway keys).
 * CONFIG_ENCRYPTION_KEY must be 32 bytes, base64-encoded:
 *   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
 * Format: v1:<iv>:<authTag>:<ciphertext> (all base64)
 */
function getKey(): Buffer {
  const key = Buffer.from(requireEnv('CONFIG_ENCRYPTION_KEY'), 'base64');
  if (key.length !== 32) {
    throw new Error('Server misconfiguration: CONFIG_ENCRYPTION_KEY must decode to exactly 32 bytes.');
  }
  return key;
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), ct.toString('base64')].join(':');
}

export function decryptSecret(payload: string): string {
  const [version, iv, tag, ct] = payload.split(':');
  if (version !== 'v1' || !iv || !tag || !ct) throw new Error('Unsupported secret format.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ct, 'base64')), decipher.final()]).toString('utf8');
}
