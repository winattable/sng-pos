import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Barcode, Receipt } from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import { formatInr, parseRupeesToPaise } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Input, Modal, PageHeader, Panel } from '../../components/ui';

export function FashionHub() {
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);

  const variants = useLiveQuery(() => db.fashion_variants.toArray()) || [];
  const taxRules = useLiveQuery(() => db.garment_tax_rules.toArray()) || [];
  const alterations = useLiveQuery(() => db.fashion_alteration_jobs.toArray()) || [];

  const [tab, setTab] = useState<'CATALOGUE' | 'TAX' | 'ALTERATIONS'>('CATALOGUE');
  const [addOpen, setAddOpen] = useState(false);
  const [styleName, setStyleName] = useState('');
  const [size, setSize] = useState('L');
  const [colour, setColour] = useState('Navy');
  const [fit, setFit] = useState('Regular');
  const [priceStr, setPriceStr] = useState('999');
  const [stockStr, setStockStr] = useState('12');

  const addVariant = async () => {
    if (!styleName.trim()) return;
    const style = {
      ...baseMeta(),
      styleCode: `STY-${Date.now().toString().slice(-4)}`,
      name: styleName.trim(),
      brand: '',
      category: 'Apparel',
      fabric: 'Cotton',
      hsnCode: '6205',
      mrpPaise: parseRupeesToPaise(priceStr),
      salePaise: parseRupeesToPaise(priceStr),
      costPaise: 0,
    };
    await db.transaction('rw', [db.fashion_styles, db.fashion_variants], async () => {
      await db.fashion_styles.add(style);
      await db.fashion_variants.add({
        ...baseMeta(),
        styleId: style.id,
        styleName: style.name,
        size,
        colour,
        fit,
        sku: `${style.styleCode}-${size}`,
        barcode: `VAR-${Date.now().toString().slice(-6)}`,
        mrpPaise: style.mrpPaise,
        salePaise: style.salePaise,
        stockQty: Number(stockStr) || 0,
        reorderLevel: 3,
      });
    });
    setStyleName('');
    setAddOpen(false);
    pushToast({ message: 'Fashion style & variant added.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fashion Retail Suite"
        subtitle="Style matrix (size × colour × fit), hang-tag barcodes, garment GST slabs, and alterations."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/barcodes')}>
              <Barcode size={14} /> Hang-Tag Barcodes
            </Button>
            <Button variant="secondary" onClick={() => navigate('/new-bill')}>
              <Receipt size={14} /> Fashion Billing
            </Button>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Add Style Variant
            </Button>
          </>
        }
      />

      <div className="flex items-center gap-2 border-b border-[var(--border-default)]">
        {(
          [
            ['CATALOGUE', `Style Matrix (${variants.length})`],
            ['TAX', `Garment GST Slabs (${taxRules.length})`],
            ['ALTERATIONS', `Alterations (${alterations.length})`],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px cursor-pointer ${
              tab === k
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <Panel className="overflow-hidden">
        {tab === 'CATALOGUE' && (
          <table className="sng-table">
            <thead>
              <tr>
                <th>Style</th>
                <th>Size · Colour · Fit</th>
                <th>Barcode</th>
                <th className="text-right">Price</th>
                <th className="text-right">Stock</th>
              </tr>
            </thead>
            <tbody>
              {variants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                    No fashion variants added yet.
                  </td>
                </tr>
              ) : (
                variants.map((v) => (
                  <tr key={v.id}>
                    <td className="font-medium">{v.styleName}</td>
                    <td>{v.size} · {v.colour} · {v.fit}</td>
                    <td className="font-mono-code text-[12px]">{v.barcode}</td>
                    <td className="text-right tabular-nums">{formatInr(v.salePaise)}</td>
                    <td className="text-right">
                      <Badge tone={v.stockQty <= v.reorderLevel ? 'warning' : 'positive'}>
                        {v.stockQty}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {tab === 'TAX' && (
          <div className="p-4 text-[13px] text-[var(--text-secondary)]">
            Default garment GST threshold rules: 5% GST up to ₹1,000 per piece, 12% / 18% above threshold.
          </div>
        )}

        {tab === 'ALTERATIONS' && (
          <div className="p-4 text-[13px] text-[var(--text-muted)]">
            No pending alteration jobs.
          </div>
        )}
      </Panel>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Fashion Variant" footer={<Button variant="primary" onClick={addVariant}>Save</Button>}>
        <div className="space-y-3">
          <Input label="Style Name *" placeholder="Linen Slim Shirt" value={styleName} onChange={(e) => setStyleName(e.target.value)} autoFocus />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Size" value={size} onChange={(e) => setSize(e.target.value)} />
            <Input label="Colour" value={colour} onChange={(e) => setColour(e.target.value)} />
            <Input label="Fit" value={fit} onChange={(e) => setFit(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Price (₹)" value={priceStr} onChange={(e) => setPriceStr(e.target.value)} />
            <Input label="Stock Qty" type="number" value={stockStr} onChange={(e) => setStockStr(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
