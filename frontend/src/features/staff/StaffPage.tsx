import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, ShieldCheck, KeyRound } from 'lucide-react';
import { db, baseMeta, hashPin } from '../../db/database';
import type { StaffRole, User } from '../../db/types';
import { formatDateTime, newId, nowMs } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Input, Modal, PageHeader, Panel, Select } from '../../components/ui';

export function StaffPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const setActiveUserId = useUiStore((s) => s.setActiveUserId);
  const activeUserId = useUiStore((s) => s.activeUserId);

  const users = useLiveQuery(() => db.users.toArray()) || [];
  const logs = useLiveQuery(() => db.audit_logs.orderBy('createdAt').reverse().limit(50).toArray()) || [];

  const [tab, setTab] = useState<'STAFF' | 'AUDIT'>('STAFF');
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<StaffRole>('CASHIER');
  const [maxDiscount, setMaxDiscount] = useState('10');
  const [pin, setPin] = useState('');

  // PIN verification switch modal
  const [verifyUser, setVerifyUser] = useState<User | null>(null);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState('');

  const addStaff = async () => {
    if (!name.trim() || !/^\d{6}$/.test(pin)) {
      pushToast({ message: 'Enter staff name and a 6-digit PIN.', tone: 'warning' });
      return;
    }
    const salt = newId();
    const pinHash = await hashPin(pin, salt);
    await db.users.add({
      ...baseMeta(),
      name: name.trim(),
      phone: phone.trim(),
      role,
      pinSalt: salt,
      pinHash,
      maxDiscountPercent: Math.min(100, Math.max(0, Number(maxDiscount) || 0)),
      isActive: true,
      failedPinAttempts: 0,
    });
    setName('');
    setPhone('');
    setPin('');
    setAddOpen(false);
    pushToast({ message: 'Staff member added.' });
  };

  const handlePinSwitch = async () => {
    if (!verifyUser) return;
    if (verifyUser.lockedUntilMillis && verifyUser.lockedUntilMillis > nowMs()) {
      setPinError('Account locked for 5 minutes after 5 failed attempts.');
      return;
    }
    const attemptedHash = await hashPin(pinAttempt, verifyUser.pinSalt);
    if (attemptedHash === verifyUser.pinHash) {
      await db.users.update(verifyUser.id, { failedPinAttempts: 0, lockedUntilMillis: undefined });
      setActiveUserId(verifyUser.id);
      setVerifyUser(null);
      setPinAttempt('');
      setPinError('');
      pushToast({ message: `Switched to ${verifyUser.name} (${verifyUser.role})` });
    } else {
      const nextFails = verifyUser.failedPinAttempts + 1;
      const lockedUntil = nextFails >= 5 ? nowMs() + 5 * 60 * 1000 : undefined;
      await db.users.update(verifyUser.id, {
        failedPinAttempts: nextFails,
        lockedUntilMillis: lockedUntil,
      });
      setPinError(
        lockedUntil
          ? 'Locked for 5 minutes after 5 failed attempts.'
          : `Incorrect PIN (${nextFails}/5 attempts).`
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff, PINs & Audit Logs"
        subtitle="Role-based counter access with salted 6-digit PIN authentication."
        actions={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={14} /> Add Staff
          </Button>
        }
      />

      <div className="flex items-center gap-2 border-b border-[var(--border-default)]">
        <button
          onClick={() => setTab('STAFF')}
          className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px cursor-pointer ${
            tab === 'STAFF'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-secondary)]'
          }`}
        >
          Staff ({users.length})
        </button>
        <button
          onClick={() => setTab('AUDIT')}
          className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px cursor-pointer ${
            tab === 'AUDIT'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-secondary)]'
          }`}
        >
          Audit Logs ({logs.length})
        </button>
      </div>

      {tab === 'STAFF' ? (
        <Panel className="overflow-hidden">
          <table className="sng-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Phone</th>
                <th className="text-right">Max Discount</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="font-medium">
                    {u.name}
                    {u.id === activeUserId && <Badge tone="accent" className="ml-2">Active</Badge>}
                  </td>
                  <td>{u.role}</td>
                  <td className="tabular-nums text-[var(--text-secondary)]">{u.phone || '—'}</td>
                  <td className="text-right tabular-nums">{u.maxDiscountPercent}%</td>
                  <td>
                    <Badge tone={u.isActive ? 'positive' : 'neutral'}>
                      {u.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setVerifyUser(u);
                        setPinAttempt('');
                        setPinError('');
                      }}
                    >
                      <KeyRound size={13} /> Switch via PIN
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <table className="sng-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Staff</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-[var(--text-muted)]">
                    No audit events logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="tabular-nums text-[var(--text-secondary)]">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="font-medium">{l.staffName}</td>
                    <td>
                      <Badge>{l.action}</Badge>
                    </td>
                    <td className="text-[var(--text-secondary)]">{l.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Staff Member"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={addStaff}>
              <ShieldCheck size={14} /> Save Staff
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input label="Name *" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
              <option value="OWNER">Owner</option>
              <option value="MANAGER">Manager</option>
              <option value="CASHIER">Cashier</option>
              <option value="CAPTAIN">Captain</option>
              <option value="KITCHEN">Kitchen</option>
            </Select>
            <Input
              label="Max Discount %"
              type="number"
              min={0}
              max={100}
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
            />
          </div>
          <Input
            label="6-Digit PIN *"
            type="password"
            maxLength={6}
            placeholder="6 digits"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(verifyUser)}
        onClose={() => setVerifyUser(null)}
        title={`Enter 6-digit PIN · ${verifyUser?.name || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setVerifyUser(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handlePinSwitch}>
              Unlock & Switch
            </Button>
          </>
        }
      >
        <Input
          label="6-Digit PIN"
          type="password"
          maxLength={6}
          value={pinAttempt}
          onChange={(e) => setPinAttempt(e.target.value.replace(/\D/g, '').slice(0, 6))}
          error={pinError}
          helper="Default Owner PIN is 000000 unless changed during onboarding."
          autoFocus
        />
      </Modal>
    </div>
  );
}
