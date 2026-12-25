import React from 'react';
import { EnhancedInvoice } from '../../types/billing';
import { GEO, COLUMN_TITLES, buildPharmacyBillModel, sheetGeo, BillRow, BillSize } from '../../lib/pharmacyBillLayout';

const LINE = '0.25mm solid #000';
const mm = (n: number) => `${n}mm`;

const colX = GEO.cols.reduce<number[]>((acc, w) => [...acc, (acc[acc.length - 1] || 0) + w], []).slice(0, -1);
const gridCols = GEO.cols.map(mm).join(' ');
const align = ['center', 'left', 'left', 'right', 'left', 'left', 'left', 'right', 'center', 'right'] as const;
const cellKeys: (keyof BillRow)[] = ['sl', 'mfr', 'item', 'qty', 'hsn', 'exp', 'batch', 'rate', 'gst', 'amount'];

/** Vertical column lines for the item table (head and body). */
const ColumnLines = () => (
  <>
    {colX.map((x, i) => (
      <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: mm(x), borderLeft: LINE }} />
    ))}
  </>
);

const Colon = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <div style={{ display: 'flex', lineHeight: 1.35 }}>
    <span style={{ width: mm(18), flexShrink: 0 }}>{label}</span>
    <span style={{ width: mm(2.5), flexShrink: 0 }}>:</span>
    <span style={{ fontWeight: bold ? 700 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
  </div>
);

/**
 * The pharmacy GST tax bill: A5 landscape (12 items a sheet) or A4 portrait (44 items a sheet),
 * with the totals on the last sheet.
 */
export const PharmacyBillSheet: React.FC<{ invoice: EnhancedInvoice; size?: BillSize }> = ({ invoice, size = 'a5' }) => {
  const m = buildPharmacyBillModel(invoice, size);
  const g = sheetGeo(size);
  const footerH = g.footerH;
  const total = m.pages.length;

  return (
    <div className="pharmacy-bill" style={{ background: '#fff', color: '#000', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '8pt' }}>
      {m.pages.map((rows, p) => {
        const last = p === total - 1;
        return (
          <div
            key={p}
            style={{
              position: 'relative', boxSizing: 'border-box', width: mm(GEO.boxW), height: mm(g.boxH),
              border: LINE, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#fff',
              breakAfter: last ? 'auto' : 'page', pageBreakAfter: last ? 'auto' : 'always', margin: '0 auto'
            }}
          >
            {m.cancelled && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', zIndex: 2 }}>
                <span style={{ transform: 'rotate(-20deg)', fontSize: '40pt', fontWeight: 800, color: 'rgba(220,38,38,0.25)', border: '1mm solid rgba(220,38,38,0.25)', padding: '0 6mm' }}>CANCELLED</span>
              </div>
            )}

            {/* Header: shop on the left, licences on the right, title on top */}
            <div style={{ height: mm(GEO.headerH), display: 'flex', borderBottom: LINE, flexShrink: 0 }}>
              <div style={{ width: mm(GEO.headerRightX), position: 'relative', padding: '1.2mm 2mm' }}>
                <div style={{ position: 'absolute', top: '1mm', left: mm(GEO.titleCenterX), transform: 'translateX(-50%)', fontWeight: 700, fontSize: '10pt', textDecoration: 'underline', whiteSpace: 'nowrap' }}>
                  GST TAX BILL{total > 1 ? ` (${p + 1}/${total})` : ''}
                </div>
                <div style={{ paddingTop: '4mm' }}>
                  <div style={{ fontWeight: 800, fontSize: '11pt', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.shopName}</div>
                  {m.addressLines.map((l, i) => (
                    <div key={i} style={{ fontSize: '7pt', lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>
                  ))}
                  {m.email && <div style={{ fontSize: '7pt', lineHeight: 1.25 }}>Email: {m.email}</div>}
                </div>
              </div>
              <div style={{ flex: 1, padding: '1mm 2mm', fontSize: '7pt', lineHeight: 1.3, overflow: 'hidden' }}>
                {m.licenceLines.map(([k, v], i) => (
                  <div key={i} style={{ display: 'flex', gap: '1.5mm', whiteSpace: 'nowrap' }}>
                    <span>{k ? `${k}:` : ''}</span>
                    <span style={{ fontWeight: 600 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Patient, doctor, bill details */}
            <div style={{ height: mm(GEO.partyH), display: 'flex', borderBottom: LINE, flexShrink: 0 }}>
              <div style={{ width: mm(GEO.patientW), borderRight: LINE, padding: '1mm 2mm', overflow: 'hidden' }}>
                <div style={{ fontSize: '6.5pt', textDecoration: 'underline' }}>Patient Name:</div>
                <div style={{ fontWeight: 700, fontSize: '8.5pt', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.patientName}</div>
                <div style={{ fontSize: '7pt', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.patientPlace}</div>
              </div>
              <div style={{ width: mm(GEO.doctorW), borderRight: LINE, padding: '1mm 2mm', overflow: 'hidden' }}>
                <div style={{ fontSize: '7pt' }}>Doctor Name :</div>
                <div style={{ fontWeight: 600, fontSize: '8pt', lineHeight: 1.25, marginTop: '1mm' }}>{m.doctor}</div>
              </div>
              <div style={{ flex: 1, padding: '1mm 2mm', fontSize: '7.5pt', overflow: 'hidden' }}>
                <Colon label="Bill No" value={m.billNo} bold />
                <Colon label="Date" value={m.date} />
                <Colon label="Payment Mode" value={m.payMode} bold />
                {m.user && <Colon label="User" value={m.user} />}
              </div>
            </div>

            {/* Item table head */}
            <div style={{ height: mm(GEO.tableHeadH), position: 'relative', display: 'grid', gridTemplateColumns: gridCols, alignItems: 'center', borderBottom: LINE, fontWeight: 700, fontSize: '7.5pt', flexShrink: 0 }}>
              <ColumnLines />
              {COLUMN_TITLES.map((t, i) => (
                <div key={t} style={{ textAlign: align[i], padding: '0 1mm' }}>{t}</div>
              ))}
            </div>

            {/* Item rows (fixed height, lines run to the bottom like the printed sheet) */}
            <div style={{ height: mm(g.rowsPerPage * GEO.rowH), position: 'relative', borderBottom: LINE, flexShrink: 0, overflow: 'hidden' }}>
              <ColumnLines />
              {rows.map(r => (
                <div key={r.sl} style={{ height: mm(GEO.rowH), display: 'grid', gridTemplateColumns: gridCols, alignItems: 'center', fontSize: '7.5pt' }}>
                  {cellKeys.map((k, i) => (
                    <div key={k} style={{ textAlign: align[i], padding: '0 1mm', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {String(r[k])}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Footer */}
            {!last ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '8pt', fontStyle: 'italic' }}>
                Continued on the next sheet ({p + 1} of {total})
              </div>
            ) : (
              <div style={{ height: mm(footerH), display: 'flex', flexShrink: 0 }}>
                {/* Left: words, GST summary, goods value, terms */}
                <div style={{ width: mm(GEO.footLeftW), borderRight: LINE, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ padding: '1mm 2mm', borderBottom: LINE, height: mm(9), boxSizing: 'border-box' }}>
                    <div style={{ fontSize: '6.5pt', textDecoration: 'underline' }}>Amount in Words:</div>
                    <div style={{ fontSize: '7.5pt', fontWeight: 600, lineHeight: 1.2 }}>{m.words}</div>
                  </div>
                  <div style={{ flex: 1, display: 'flex' }}>
                    <div style={{ width: mm(GEO.gstTableW), borderRight: LINE, fontSize: '7pt' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: m.interState ? '1fr 1fr' : '1fr 1fr 1fr', fontWeight: 700, textDecoration: 'underline', padding: '1mm 2mm 0.5mm' }}>
                        <span>GST%</span>
                        {m.interState ? <span style={{ textAlign: 'right' }}>IGST</span> : <><span style={{ textAlign: 'right' }}>CGST</span><span style={{ textAlign: 'right' }}>SGST</span></>}
                      </div>
                      {m.gstSummary.map(g => (
                        <div key={g.rate} style={{ display: 'grid', gridTemplateColumns: m.interState ? '1fr 1fr' : '1fr 1fr 1fr', padding: '0.3mm 2mm', lineHeight: 1.2 }}>
                          <span>{g.rate}</span>
                          {m.interState ? <span style={{ textAlign: 'right' }}>{g.igst}</span> : <><span style={{ textAlign: 'right' }}>{g.cgst}</span><span style={{ textAlign: 'right' }}>{g.sgst}</span></>}
                        </div>
                      ))}
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1mm 2mm', fontSize: '7.5pt' }}>
                      <div style={{ display: 'flex', gap: '4mm', whiteSpace: 'nowrap' }}>
                        <span>Goods Value : <strong>{m.goodsValue}</strong></span>
                        <span>Total GST Amt: <strong>{m.totalGst}</strong></span>
                      </div>
                      <div style={{ fontSize: '7pt', fontWeight: 600 }}>GOODS ONCE SOLD CANNOT BE TAKEN BACK</div>
                    </div>
                  </div>
                </div>
                {/* Right: bill value, net amount, signature */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ padding: '1mm 2mm', borderBottom: LINE, fontSize: '7.5pt', minHeight: mm(11) }}>
                    <Colon label="Bill Value" value={m.billValue} />
                    {m.adjustments.map(([k, v]) => <Colon key={k} label={k} value={v} />)}
                  </div>
                  <div style={{ padding: '1.5mm 2mm', borderBottom: LINE, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '10pt' }}>Net Amount :</span>
                    <span style={{ fontSize: '12pt', fontWeight: 800 }}>{m.netAmount}</span>
                  </div>
                  <div style={{ flex: 1, padding: '1mm 2mm', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', fontSize: '7.5pt' }}>
                    <span>For <strong>{m.footerShop}</strong></span>
                    <span style={{ fontSize: '6.5pt', textAlign: 'right' }}>Authorised Signatory</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
