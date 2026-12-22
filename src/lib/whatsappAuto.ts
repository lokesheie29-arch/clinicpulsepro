import { authedJson } from './api';

export interface WhatsAppStatus {
  connected: boolean;
  phoneNumberId?: string;
  displayPhone?: string;
  templateName?: string;
  templateLang?: string;
}

let cache: { at: number; status: WhatsAppStatus } | null = null;

export const getWhatsAppStatus = async (force = false): Promise<WhatsAppStatus> => {
  if (!force && cache && Date.now() - cache.at < 5 * 60 * 1000) return cache.status;
  try {
    const status = await authedJson<WhatsAppStatus>('/api/whatsapp/settings');
    cache = { at: Date.now(), status };
    return status;
  } catch {
    return { connected: false };
  }
};

export const saveWhatsAppSettings = async (v: { phoneNumberId: string; accessToken: string; templateName: string; templateLang: string }) => {
  const status = await authedJson<WhatsAppStatus>('/api/whatsapp/settings', { method: 'PUT', body: JSON.stringify(v) });
  cache = { at: Date.now(), status };
  return status;
};

export const disconnectWhatsApp = async () => {
  await authedJson('/api/whatsapp/settings', { method: 'DELETE' });
  cache = { at: Date.now(), status: { connected: false } };
};

export const sendBillAutomatically = (v: { phone: string; customerName: string; billNo: string; amount: string; filename: string; pdfBase64: string }) =>
  authedJson<{ sent: boolean }>('/api/whatsapp/send-bill', { method: 'POST', body: JSON.stringify(v) });
