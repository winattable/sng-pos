import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, UtensilsCrossed, ChefHat, Receipt, Send } from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import { formatInr, formatTime, nowMs } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, EmptyState, Input, Modal, PageHeader, Panel } from '../../components/ui';

export function TablesPage() {
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);

  const areas = useLiveQuery(() => db.dining_areas.orderBy('sortOrder').toArray()) || [];
  const tables = useLiveQuery(() => db.dining_tables.toArray()) || [];

  const [addOpen, setAddOpen] = useState(false);
  const [tableName, setTableName] = useState('');
  const [areaName, setAreaName] = useState('Main Hall');
  const [capacity, setCapacity] = useState('4');

  const addTable = async () => {
    if (!tableName.trim()) return;
    let area = areas.find((a) => a.name.toLowerCase() === areaName.trim().toLowerCase());
    if (!area) {
      area = { ...baseMeta(), name: areaName.trim() || 'Main Hall', sortOrder: areas.length + 1 };
      await db.dining_areas.add(area);
    }
    await db.dining_tables.add({
      ...baseMeta(),
      areaId: area.id,
      name: tableName.trim(),
      capacity: Math.max(1, Number(capacity) || 4),
      status: 'FREE',
    });
    setTableName('');
    setAddOpen(false);
    pushToast({ message: 'Table added.' });
  };

  const openTable = async (tableId: string, existingOrderId?: string) => {
    if (existingOrderId) {
      navigate(`/order/${existingOrderId}`);
      return;
    }
    const table = await db.dining_tables.get(tableId);
    if (!table) return;
    const order = {
      ...baseMeta(),
      tableId: table.id,
      tableName: table.name,
      orderType: 'DINE_IN' as const,
      status: 'OPEN' as const,
      totalPaise: 0,
    };
    await db.transaction('rw', [db.orders, db.dining_tables], async () => {
      await db.orders.add(order);
      await db.dining_tables.update(table.id, {
        status: 'OCCUPIED',
        activeOrderId: order.id,
        openedAt: nowMs(),
        updatedAt: nowMs(),
      });
    });
    navigate(`/order/${order.id}`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dining Tables"
        subtitle="Manage dining areas, open table orders, send KOTs, and settle bills."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/kitchen')}>
              <ChefHat size={15} /> Kitchen (KDS)
            </Button>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={15} /> Add Table
            </Button>
          </>
        }
      />

      {tables.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<UtensilsCrossed size={18} />}
            title="No dining tables configured"
            description="Add tables for your Hall, AC Room, or Garden to manage dine-in orders and KOTs."
            action={
              <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
                <Plus size={14} /> Add Table
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {tables.map((tbl) => {
            const occupied = tbl.status === 'OCCUPIED';
            return (
              <button
                key={tbl.id}
                onClick={() => openTable(tbl.id, tbl.activeOrderId)}
                className={`p-4 rounded-[8px] border text-left sng-transition cursor-pointer ${
                  occupied
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[16px] font-semibold">{tbl.name}</span>
                  <Badge tone={occupied ? 'accent' : 'positive'}>{tbl.status}</Badge>
                </div>
                <div className="text-[12px] text-[var(--text-secondary)] mt-2">
                  Seats {tbl.capacity}
                  {tbl.openedAt ? ` · Since ${formatTime(tbl.openedAt)}` : ''}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Dining Table"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={addTable}>
              Save Table
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Table Name *"
            placeholder="e.g. T1, AC-2"
            value={tableName}
            onChange={(e) => setTableName(e.target.value)}
            autoFocus
          />
          <Input
            label="Dining Area"
            placeholder="Main Hall"
            value={areaName}
            onChange={(e) => setAreaName(e.target.value)}
          />
          <Input
            label="Seating Capacity"
            type="number"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}

export function TakeOrderPage() {
  const { orderId = '' } = useParams();
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);

  const order = useLiveQuery(() => db.orders.get(orderId), [orderId]);
  const orderItems =
    useLiveQuery(() => db.order_items.where('orderId').equals(orderId).toArray(), [orderId]) || [];
  const menuItems = useLiveQuery(() => db.items.toArray()) || [];
  const [note, setNote] = useState('');

  const addMenuItem = async (itemId: string) => {
    const it = menuItems.find((m) => m.id === itemId);
    if (!it) return;
    const existing = orderItems.find((ol) => ol.itemId === it.id);
    if (existing) {
      await db.order_items.update(existing.id, { quantity: existing.quantity + 1, updatedAt: nowMs() });
    } else {
      await db.order_items.add({
        ...baseMeta(),
        orderId,
        itemId: it.id,
        itemName: it.name,
        quantity: 1,
        sentQty: 0,
        unitPricePaise: it.salePricePaise,
        gstRateBps: it.gstRateBps,
        kitchenNote: note.trim() || undefined,
      });
    }
    setNote('');
  };

  const sendKot = async () => {
    const deltas = orderItems
      .map((ol) => ({ itemName: ol.itemName, qty: ol.quantity - ol.sentQty, note: ol.kitchenNote, id: ol.id, newSent: ol.quantity }))
      .filter((d) => d.qty > 0);
    if (deltas.length === 0) {
      pushToast({ message: 'No new items to send to kitchen.', tone: 'warning' });
      return;
    }
    const kotCount = await db.kots.count();
    await db.transaction('rw', [db.kots, db.order_items], async () => {
      await db.kots.add({
        ...baseMeta(),
        kotNumber: kotCount + 1,
        orderId,
        tableName: order?.tableName || 'Takeaway',
        kotType: 'KOT',
        status: 'NEW',
        linesJson: JSON.stringify(deltas.map((d) => ({ itemName: d.itemName, qty: d.qty, note: d.note }))),
      });
      for (const d of deltas) {
        await db.order_items.update(d.id, { sentQty: d.newSent, updatedAt: nowMs() });
      }
    });
    pushToast({ message: `KOT #${kotCount + 1} sent to Kitchen.` });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Order · ${order?.tableName || 'Table'}`}
        actions={
          <>
            <Button variant="secondary" onClick={sendKot}>
              <Send size={14} /> Send KOT
            </Button>
            <Button variant="primary" onClick={() => navigate(`/new-bill/${orderId}`)}>
              <Receipt size={14} /> Bill Table
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7 p-4 space-y-3">
          <Input
            placeholder="Kitchen note for next added dish (e.g. Less spicy, No onion)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {menuItems.map((m) => (
              <button
                key={m.id}
                onClick={() => addMenuItem(m.id)}
                className="p-3 rounded-[8px] border border-[var(--border-default)] hover:border-[var(--accent)] text-left cursor-pointer"
              >
                <div className="text-[13px] font-medium truncate">{m.name}</div>
                <div className="text-[12px] text-[var(--text-secondary)] tabular-nums mt-1">
                  {formatInr(m.salePricePaise)}
                </div>
              </button>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-5 p-4 space-y-3">
          <div className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
            Order Items ({orderItems.length})
          </div>
          {orderItems.length === 0 ? (
            <div className="text-[13px] text-[var(--text-muted)] py-6 text-center">
              Tap dishes on the left to add them to this table.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-default)]">
              {orderItems.map((ol) => (
                <div key={ol.id} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-medium">
                      {ol.itemName} × {ol.quantity}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      Sent to kitchen: {ol.sentQty}
                      {ol.kitchenNote ? ` · ${ol.kitchenNote}` : ''}
                    </div>
                  </div>
                  <span className="tabular-nums font-medium">
                    {formatInr(ol.unitPricePaise * ol.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

export function KitchenDisplayPage() {
  const kots = useLiveQuery(() => db.kots.orderBy('createdAt').reverse().toArray()) || [];

  const updateStatus = async (id: string, status: 'PREPARING' | 'READY' | 'SERVED') => {
    await db.kots.update(id, { status, updatedAt: nowMs() });
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Kitchen Display (KDS)" subtitle="Live kitchen order tickets by status." />
      {kots.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<ChefHat size={18} />}
            title="No kitchen tickets yet"
            description="Open a table and press Send KOT to display tickets here."
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {kots.map((k) => {
            const lines = JSON.parse(k.linesJson || '[]') as Array<{ itemName: string; qty: number; note?: string }>;
            return (
              <Panel key={k.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-code font-semibold">
                    KOT #{k.kotNumber} · {k.tableName}
                  </span>
                  <Badge tone={k.status === 'READY' ? 'positive' : 'warning'}>{k.status}</Badge>
                </div>
                <div className="divide-y divide-[var(--border-default)] text-[13px]">
                  {lines.map((l, i) => (
                    <div key={i} className="py-1.5 flex justify-between">
                      <span>
                        {l.itemName}
                        {l.note && <span className="text-[11px] text-[var(--text-secondary)] block">{l.note}</span>}
                      </span>
                      <strong className="tabular-nums">× {l.qty}</strong>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  {k.status === 'NEW' && (
                    <Button variant="secondary" size="sm" onClick={() => updateStatus(k.id, 'PREPARING')}>
                      Start Preparing
                    </Button>
                  )}
                  {k.status !== 'READY' && k.status !== 'SERVED' && (
                    <Button variant="primary" size="sm" onClick={() => updateStatus(k.id, 'READY')}>
                      Mark Ready
                    </Button>
                  )}
                  {k.status === 'READY' && (
                    <Button variant="secondary" size="sm" onClick={() => updateStatus(k.id, 'SERVED')}>
                      Mark Served
                    </Button>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
