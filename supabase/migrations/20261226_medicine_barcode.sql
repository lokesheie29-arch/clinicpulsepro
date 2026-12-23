-- Barcode / QR printed on the pack, scanned at the billing counter to add the medicine to the bill.
ALTER TABLE public.medicines ADD COLUMN IF NOT EXISTS barcode TEXT;
