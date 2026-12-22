import { useEffect, useState } from 'react';
import { MessageCircle, CheckCircle2, Unplug } from 'lucide-react';
import { getWhatsAppStatus, saveWhatsAppSettings, disconnectWhatsApp, WhatsAppStatus } from '../../lib/whatsappAuto';

const TEMPLATE_BODY = 'Hello {{1}}, thank you for your visit. Your bill {{2}} for Rs {{3}} is attached as a PDF. Get well soon!';

export const WhatsAppSetup = () => {
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [templateName, setTemplateName] = useState('bill_pdf');
  const [templateLang, setTemplateLang] = useState('en');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { getWhatsAppStatus(true).then(setStatus); }, []);

  const connect = async () => {
    setBusy(true); setMsg(null);
    try {
      const s = await saveWhatsAppSettings({ phoneNumberId, accessToken, templateName, templateLang });
      setStatus(s); setAccessToken('');
      setMsg({ ok: true, text: `Connected to ${s.displayPhone || 'your number'}. New bills will be sent automatically.` });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || 'Could not connect.' });
    } finally { setBusy(false); }
  };

  const disconnect = async () => {
    if (!confirm('Disconnect automatic sending? Bills will go back to the manual chat-and-attach method.')) return;
    await disconnectWhatsApp();
    setStatus({ connected: false });
    setMsg(null);
  };

  const input = 'w-full p-2.5 border border-slate-200 rounded-xl text-sm outline-none bg-white';

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><MessageCircle className="w-5 h-5 text-emerald-600" />WhatsApp Auto-Send (optional)</h2>
        <p className="text-xs text-slate-500">Connect your own WhatsApp Business API number and the PDF bill goes straight to the customer. Without it, the app opens the customer’s chat and you attach the PDF.</p>
      </div>

      {status?.connected && (
        <div className="flex items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-sm text-emerald-800">
            <CheckCircle2 className="w-5 h-5" />
            <span>Connected: <b>{status.displayPhone || status.phoneNumberId}</b> · template <b>{status.templateName}</b></span>
          </div>
          <button onClick={disconnect} className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700"><Unplug className="w-3.5 h-3.5" />Disconnect</button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h3 className="font-bold text-slate-900 text-sm">One-time setup in Meta (about 30 minutes plus approval time)</h3>
        <ol className="list-decimal pl-5 text-xs text-slate-700 space-y-1.5">
          <li>Create a Meta Business account and verify your business at business.facebook.com.</li>
          <li>In developers.facebook.com create an app, add <b>WhatsApp</b>, and add a phone number that is not used on WhatsApp.</li>
          <li>In WhatsApp Manager → Message templates, create a <b>Utility</b> template named <code className="bg-slate-100 px-1 rounded">bill_pdf</code>, language English, with a <b>Document</b> header and this body:
            <div className="mt-1 p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono">{TEMPLATE_BODY}</div>
          </li>
          <li>Wait until the template shows <b>Approved</b>.</li>
          <li>Create a <b>System User</b> in Business settings, give it your WhatsApp account, and generate a <b>permanent token</b> with the <i>whatsapp_business_messaging</i> permission.</li>
          <li>Copy the <b>Phone number ID</b> (WhatsApp → API setup) and paste it and the token below. Type the token only here, never in chat or email.</li>
        </ol>
        <p className="text-[11px] text-slate-500">Meta bills you directly, roughly Rs 0.115 per bill message (utility rate, can change). The token is stored encrypted on the server and never shown again.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Phone number ID</label>
            <input className={input} value={phoneNumberId} onChange={e => setPhoneNumberId(e.target.value)} placeholder="e.g. 109876543210987" inputMode="numeric" /></div>
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Permanent access token</label>
            <input className={input} type="password" autoComplete="off" value={accessToken} onChange={e => setAccessToken(e.target.value)} placeholder="Paste token here" /></div>
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Template name</label>
            <input className={input} value={templateName} onChange={e => setTemplateName(e.target.value.toLowerCase())} /></div>
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Template language code</label>
            <input className={input} value={templateLang} onChange={e => setTemplateLang(e.target.value)} placeholder="en" /></div>
        </div>
        <button onClick={connect} disabled={busy || !phoneNumberId || !accessToken}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold disabled:opacity-40">
          {busy ? 'Checking with Meta…' : status?.connected ? 'Update connection' : 'Connect & verify'}
        </button>
        {msg && <p className={`text-xs ${msg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{msg.text}</p>}
      </div>
    </div>
  );
};
