import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Barcode, Receipt } from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import { formatDate, formatInr, nowMs, parseRupeesToPaise } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Input, Modal, PageHeader, Panel, Select } from '../../components/ui';

function HubTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: string[];
  active: number;
  onChange: (i: number) => void;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-[var(--border-default)] overflow-x-auto">
      {tabs.map((lbl, idx) => (
        <button
          key={lbl}
          onClick={() => onChange(idx)}
          className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px whitespace-nowrap cursor-pointer ${
            active === idx
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-secondary)]'
          }`}
        >
          {lbl}
        </button>
      ))}
    </div>
  );
}

// ─── 1. GENERAL STORE / KIRANA HUB ───────────────────────────────────────────

export function GeneralStoreHub() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 0);

  const batches = useLiveQuery(() => db.gs_batches.orderBy('expiryMillis').toArray()) || [];
  const [addOpen, setAddOpen] = useState(false);
  const [itemName, setItemName] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [unit, setUnit] = useState('pkt');
  const [expiryDate, setExpiryDate] = useState('');
  const [retail, setRetail] = useState('');
  const [wholesale, setWholesale] = useState('');
  const [stock, setStock] = useState('10');

  const addBatch = async () => {
    if (!itemName.trim()) return;
    await db.gs_batches.add({
      ...baseMeta(),
      itemName: itemName.trim(),
      batchCode: batchCode.trim() || `BTH-${Date.now().toString().slice(-4)}`,
      unit,
      expiryMillis: expiryDate ? new Date(expiryDate).getTime() : nowMs() + 90 * 86400000,
      mrpPaise: parseRupeesToPaise(retail),
      retailPaise: parseRupeesToPaise(retail),
      wholesalePaise: parseRupeesToPaise(wholesale) || parseRupeesToPaise(retail),
      barcode: '',
      stockQty: Number(stock) || 0,
    });
    setItemName('');
    setBatchCode('');
    setAddOpen(false);
    pushToast({ message: 'Batch added.' });
  };

  const expiring = batches.filter((b) => b.expiryMillis <= nowMs() + 30 * 86400000);

  return (
    <div className="space-y-5">
      <PageHeader
        title="General Store & Kirana"
        subtitle="Multi-unit batches, expiry alerts, and wholesale pricing."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/barcodes')}>
              <Barcode size={14} /> Batch Barcodes
            </Button>
            <Button variant="secondary" onClick={() => navigate('/new-bill')}>
              <Receipt size={14} /> Quick Bill
            </Button>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Add Batch
            </Button>
          </>
        }
      />
      <HubTabs
        tabs={['Products & Batches', `Expiry Alerts (${expiring.length})`, 'Wholesale', 'Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />
      <Panel className="overflow-hidden">
        <table className="sng-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Batch #</th>
              <th>Expiry</th>
              <th className="text-right">Retail</th>
              <th className="text-right">Wholesale</th>
              <th className="text-right">Stock</th>
            </tr>
          </thead>
          <tbody>
            {(tab === 1 ? expiring : batches).length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                  No batches recorded yet.
                </td>
              </tr>
            ) : (
              (tab === 1 ? expiring : batches).map((b) => {
                const isExpired = b.expiryMillis < nowMs();
                const isSoon = !isExpired && b.expiryMillis <= nowMs() + 7 * 86400000;
                return (
                  <tr key={b.id}>
                    <td className="font-medium">{b.itemName}</td>
                    <td className="font-mono-code text-[12px]">{b.batchCode}</td>
                    <td>
                      <Badge tone={isExpired ? 'danger' : isSoon ? 'warning' : 'positive'}>
                        {formatDate(b.expiryMillis)}
                      </Badge>
                    </td>
                    <td className="text-right tabular-nums">{formatInr(b.retailPaise)}</td>
                    <td className="text-right tabular-nums">{formatInr(b.wholesalePaise)}</td>
                    <td className="text-right tabular-nums">
                      {b.stockQty} {b.unit}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Panel>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Batch"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={addBatch}>Save Batch</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input label="Item Name *" value={itemName} onChange={(e) => setItemName(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Batch Code" value={batchCode} onChange={(e) => setBatchCode(e.target.value)} />
            <Input label="Expiry Date" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            <Input label="Retail Price (₹)" value={retail} onChange={(e) => setRetail(e.target.value)} />
            <Input label="Wholesale Price (₹)" value={wholesale} onChange={(e) => setWholesale(e.target.value)} />
            <Input label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
            <Input label="Stock Qty" type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── 2. BAKERY & SWEETS HUB ──────────────────────────────────────────────────

export function BakeryHub() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 0);

  const cakeOrders = useLiveQuery(() => db.bakery_custom_orders.orderBy('pickupMillis').toArray()) || [];
  const wastage = useLiveQuery(() => db.bakery_wastage_logs.orderBy('createdAt').reverse().toArray()) || [];

  const [cakeOpen, setCakeOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [flavour, setFlavour] = useState('Chocolate Truffle');
  const [weight, setWeight] = useState('1 kg');
  const [totalStr, setTotalStr] = useState('');
  const [advStr, setAdvStr] = useState('');

  const addCakeOrder = async () => {
    if (!custName.trim()) return;
    const totalPaise = parseRupeesToPaise(totalStr);
    const advancePaise = parseRupeesToPaise(advStr);
    await db.bakery_custom_orders.add({
      ...baseMeta(),
      customerName: custName.trim(),
      customerPhone: '',
      pickupMillis: nowMs() + 86400000,
      flavour,
      weightLabel: weight,
      layers: 1,
      isEggless: true,
      messageOnCake: '',
      totalPaise,
      advancePaise,
      balancePaise: Math.max(0, totalPaise - advancePaise),
      status: 'BOOKED',
    });
    setCustName('');
    setCakeOpen(false);
    pushToast({ message: 'Custom cake order booked.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bakery & Sweets"
        subtitle="Weight counter, custom cake pre-orders, production, and wastage."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/new-bill')}>
              <Receipt size={14} /> Counter Bill
            </Button>
            <Button variant="primary" onClick={() => setCakeOpen(true)}>
              <Plus size={14} /> Book Custom Cake
            </Button>
          </>
        }
      />
      <HubTabs
        tabs={['Counter', `Custom Cakes (${cakeOrders.length})`, 'Production', `Wastage (${wastage.length})`, 'Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />
      <Panel className="overflow-hidden">
        <table className="sng-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Flavour & Weight</th>
              <th>Pickup</th>
              <th>Status</th>
              <th className="text-right">Total</th>
              <th className="text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {cakeOrders.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                  No custom cake pre-orders yet.
                </td>
              </tr>
            ) : (
              cakeOrders.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium">{c.customerName}</td>
                  <td>{c.flavour} · {c.weightLabel}</td>
                  <td className="tabular-nums text-[var(--text-secondary)]">{formatDate(c.pickupMillis)}</td>
                  <td><Badge tone="accent">{c.status}</Badge></td>
                  <td className="text-right tabular-nums">{formatInr(c.totalPaise)}</td>
                  <td className="text-right tabular-nums font-medium">{formatInr(c.balancePaise)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Panel>

      <Modal
        open={cakeOpen}
        onClose={() => setCakeOpen(false)}
        title="Book Custom Cake"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCakeOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={addCakeOrder}>Save Order</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input label="Customer Name *" value={custName} onChange={(e) => setCustName(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Flavour" value={flavour} onChange={(e) => setFlavour(e.target.value)} />
            <Select label="Weight" value={weight} onChange={(e) => setWeight(e.target.value)}>
              <option value="250 g">250 g</option>
              <option value="500 g">500 g</option>
              <option value="1 kg">1 kg</option>
              <option value="2 kg">2 kg</option>
            </Select>
            <Input label="Total (₹)" value={totalStr} onChange={(e) => setTotalStr(e.target.value)} />
            <Input label="Advance Paid (₹)" value={advStr} onChange={(e) => setAdvStr(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── 3. SALON & SPA HUB ──────────────────────────────────────────────────────

export function SalonHub() {
  const [params, setParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 1);

  const appointments = useLiveQuery(() => db.salon_appointments.orderBy('scheduledMillis').reverse().toArray()) || [];
  const stylists = useLiveQuery(() => db.salon_stylists.toArray()) || [];

  const [bookOpen, setBookOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [serviceName, setServiceName] = useState('Haircut & Styling');
  const [stylistName, setStylistName] = useState('Senior Stylist');
  const [priceStr, setPriceStr] = useState('500');

  const bookAppointment = async () => {
    if (!custName.trim()) return;
    await db.salon_appointments.add({
      ...baseMeta(),
      customerName: custName.trim(),
      customerPhone: '',
      serviceName: serviceName.trim(),
      stylistName: stylistName.trim(),
      scheduledMillis: nowMs(),
      pricePaise: parseRupeesToPaise(priceStr),
      status: 'BOOKED',
    });
    setCustName('');
    setBookOpen(false);
    pushToast({ message: 'Appointment booked.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Salon & Spa"
        subtitle="Services, walk-in & scheduled appointments, stylist commissions, and memberships."
        actions={
          <Button variant="primary" onClick={() => setBookOpen(true)}>
            <Plus size={14} /> Book Appointment
          </Button>
        }
      />
      <HubTabs
        tabs={['Services', `Appointments (${appointments.length})`, `Stylists (${stylists.length})`, 'Memberships', 'Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />
      <Panel className="overflow-hidden">
        <table className="sng-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Service</th>
              <th>Stylist</th>
              <th>Status</th>
              <th className="text-right">Price</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                  No appointments scheduled yet.
                </td>
              </tr>
            ) : (
              appointments.map((a) => (
                <tr key={a.id}>
                  <td className="font-medium">{a.customerName}</td>
                  <td>{a.serviceName}</td>
                  <td className="text-[var(--text-secondary)]">{a.stylistName}</td>
                  <td>
                    <Badge tone={a.status === 'DONE' ? 'positive' : 'accent'}>{a.status}</Badge>
                  </td>
                  <td className="text-right tabular-nums">{formatInr(a.pricePaise)}</td>
                  <td className="text-right">
                    {a.status !== 'DONE' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => db.salon_appointments.update(a.id, { status: 'DONE' })}
                      >
                        Mark Done
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Panel>

      <Modal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Book Appointment"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBookOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={bookAppointment}>Save</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input label="Customer Name *" value={custName} onChange={(e) => setCustName(e.target.value)} autoFocus />
          <Input label="Service" value={serviceName} onChange={(e) => setServiceName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Stylist" value={stylistName} onChange={(e) => setStylistName(e.target.value)} />
            <Input label="Price (₹)" value={priceStr} onChange={(e) => setPriceStr(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── 4. ELECTRONICS & MOBILE HUB ─────────────────────────────────────────────

export function ElectronicsHub() {
  const [params, setParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 0);

  const serials = useLiveQuery(() => db.elec_serials.toArray()) || [];
  const repairs = useLiveQuery(() => db.elec_repairs.orderBy('createdAt').reverse().toArray()) || [];

  const [addOpen, setAddOpen] = useState(false);
  const [deviceName, setDeviceName] = useState('');
  const [imei, setImei] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('12');

  const addSerial = async () => {
    if (!deviceName.trim() || !imei.trim()) return;
    await db.elec_serials.add({
      ...baseMeta(),
      productId: '',
      productName: deviceName.trim(),
      imeiOrSerial: imei.trim(),
      status: 'IN_STOCK',
      warrantyMonths: Number(warrantyMonths) || 12,
    });
    setDeviceName('');
    setImei('');
    setAddOpen(false);
    pushToast({ message: 'IMEI / Serial added to stock.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Electronics & Mobile"
        subtitle="IMEI / Serial inventory, repair job sheets, trade-ins, and EMI tracking."
        actions={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={14} /> Add IMEI / Device
          </Button>
        }
      />
      <HubTabs
        tabs={[`Devices & IMEI (${serials.length})`, `Repairs (${repairs.length})`, 'Trade-In', 'EMI', 'Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />
      <Panel className="overflow-hidden">
        <table className="sng-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>IMEI / Serial</th>
              <th>Warranty</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {serials.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center py-8 text-[var(--text-muted)]">
                  No IMEI / serial units added yet.
                </td>
              </tr>
            ) : (
              serials.map((s) => (
                <tr key={s.id}>
                  <td className="font-medium">{s.productName}</td>
                  <td className="font-mono-code text-[12px]">{s.imeiOrSerial}</td>
                  <td className="tabular-nums">{s.warrantyMonths} months</td>
                  <td>
                    <Badge tone={s.status === 'IN_STOCK' ? 'positive' : 'neutral'}>{s.status}</Badge>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Panel>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Device IMEI / Serial"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={addSerial}>Save</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input label="Device Model *" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} autoFocus />
          <Input label="IMEI / Serial Number *" value={imei} onChange={(e) => setImei(e.target.value)} className="font-mono-code" />
          <Input label="Warranty (Months)" type="number" value={warrantyMonths} onChange={(e) => setWarrantyMonths(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
