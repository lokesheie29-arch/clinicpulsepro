const GRAPH = 'https://graph.facebook.com/v21.0';

export interface WhatsAppCreds {
  phoneNumberId: string;
  accessToken: string;
  templateName: string;
  templateLang: string;
}

/** Indian mobile -> international digits without '+' (e.g. 919876543210). */
export function normalizeIndianNumber(raw: string): string | null {
  const digits = String(raw || '').replace(/\D/g, '');
  const last10 = digits.slice(-10);
  if (last10.length !== 10 || !/^[6-9]/.test(last10)) return null;
  return `91${last10}`;
}

export interface BillMessageInput {
  to: string; // already normalised
  mediaId: string;
  filename: string;
  customerName: string;
  billNo: string;
  amount: string;
  templateName: string;
  templateLang: string;
}

/** Template: document header + body variables {{1}} name, {{2}} bill no, {{3}} amount. */
export function buildBillTemplateMessage(i: BillMessageInput) {
  return {
    messaging_product: 'whatsapp',
    to: i.to,
    type: 'template',
    template: {
      name: i.templateName,
      language: { code: i.templateLang },
      components: [
        { type: 'header', parameters: [{ type: 'document', document: { id: i.mediaId, filename: i.filename } }] },
        {
          type: 'body',
          parameters: [i.customerName, i.billNo, i.amount].map((t) => ({ type: 'text', text: t.slice(0, 60) }))
        }
      ]
    }
  };
}

async function graphJson(res: Response): Promise<any> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.error_user_msg || data?.error?.message || `WhatsApp request failed (${res.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data;
}

/** Checks the token and phone number id; returns the display number. */
export async function verifyCredentials(phoneNumberId: string, accessToken: string): Promise<string> {
  const res = await fetch(`${GRAPH}/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  const data = await graphJson(res);
  return data.display_phone_number || '';
}

export async function sendBillPdf(
  creds: WhatsAppCreds,
  msg: { to: string; pdf: Buffer; filename: string; customerName: string; billNo: string; amount: string }
): Promise<string> {
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'application/pdf');
  form.append('file', new Blob([new Uint8Array(msg.pdf)], { type: 'application/pdf' }), msg.filename);
  const up = await graphJson(
    await fetch(`${GRAPH}/${encodeURIComponent(creds.phoneNumberId)}/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.accessToken}` },
      body: form
    })
  );
  const body = buildBillTemplateMessage({
    to: msg.to,
    mediaId: up.id,
    filename: msg.filename,
    customerName: msg.customerName,
    billNo: msg.billNo,
    amount: msg.amount,
    templateName: creds.templateName,
    templateLang: creds.templateLang
  });
  const sent = await graphJson(
    await fetch(`${GRAPH}/${encodeURIComponent(creds.phoneNumberId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  );
  return sent?.messages?.[0]?.id || '';
}
