const db = async () => (await import('./supabase')).supabase;

/** Private per-shop file storage. Files live under <user id>/<kind>/<name>; storage rules enforce that. */
const BUCKET = 'shop-documents';

const currentUserId = (): string => {
  const id = (window as any).Clerk?.user?.id as string | undefined;
  if (!id) throw new Error('Please sign in again to save files.');
  return id;
};

const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80);

/** Shrinks a photo so a phone picture (3-6 MB) becomes about 200-400 KB. PDFs pass through. */
export const prepareUpload = async (file: File): Promise<{ blob: Blob; ext: string; type: string }> => {
  if (file.type === 'application/pdf') return { blob: file, ext: 'pdf', type: file.type };
  if (!file.type.startsWith('image/')) throw new Error('Please choose a photo (JPG, PNG) or a PDF.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob: Blob | null = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.72));
  if (!blob) throw new Error('Could not read that photo.');
  return { blob, ext: 'jpg', type: 'image/jpeg' };
};

export const uploadShopFile = async (kind: 'purchase-bills' | 'invoices', name: string, file: File | Blob, ext?: string, type?: string): Promise<string> => {
  let blob: Blob = file;
  let e = ext, t = type;
  if (file instanceof File) {
    const p = await prepareUpload(file);
    blob = p.blob; e = p.ext; t = p.type;
  }
  const path = `${currentUserId()}/${kind}/${safe(name)}.${e || 'pdf'}`;
  const { error } = await (await db()).storage.from(BUCKET).upload(path, blob, { contentType: t || 'application/pdf', upsert: true });
  if (error) throw new Error(error.message);
  return path;
};

/** A link that opens the stored file for 5 minutes. Returns null when the file does not exist. */
export const openShopFileUrl = async (path: string): Promise<string | null> => {
  const { data, error } = await (await db()).storage.from(BUCKET).createSignedUrl(path, 300);
  if (error || !data) return null;
  return data.signedUrl;
};

export const invoiceFilePath = (invoiceId: string) => `${currentUserId()}/invoices/${safe(invoiceId)}.pdf`;
