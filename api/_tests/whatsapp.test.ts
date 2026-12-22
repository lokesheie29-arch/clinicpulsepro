import { describe, it, expect } from 'vitest';
import { normalizeIndianNumber, buildBillTemplateMessage } from '../_lib/whatsapp.js';

describe('whatsapp helpers', () => {
  it('normalises Indian mobiles', () => {
    expect(normalizeIndianNumber('98765 43210')).toBe('919876543210');
    expect(normalizeIndianNumber('+91 98765-43210')).toBe('919876543210');
    expect(normalizeIndianNumber('1234567890')).toBeNull();
    expect(normalizeIndianNumber('98765')).toBeNull();
  });
  it('builds a document-header template message', () => {
    const m: any = buildBillTemplateMessage({ to: '919876543210', mediaId: 'M1', filename: 'a.pdf', customerName: 'Ravi', billNo: 'INV/1', amount: '10.00', templateName: 'bill_pdf', templateLang: 'en' });
    expect(m.template.components[0].parameters[0].document).toEqual({ id: 'M1', filename: 'a.pdf' });
    expect(m.template.components[1].parameters.map((p: any) => p.text)).toEqual(['Ravi', 'INV/1', '10.00']);
  });
});
