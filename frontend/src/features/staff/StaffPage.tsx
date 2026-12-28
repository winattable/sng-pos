import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, ShieldCheck, KeyRound, Edit3 } from 'lucide-react';
import { db, baseMeta, hashPin } from '../../db/database';
import type { StaffRole, User } from '../../db/types';
import {
  VISIBILITY_FIELDS,
  getDefaultVisibilityForRole,
  getStaffVisibility,
  saveStaffVisibility,
  summarizeVisibility,
  type StaffVisibility,
} from '../../domain/staffVisibility';
import { formatDateTime, newId, nowMs } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  Input,
  Modal,
  PageHeader,
  Panel,
  SegmentedTabs,
  Select,
} from '../../components/ui';

export function StaffPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const setActiveUserId = useUiStore((s) => s.setActiveUserId);
  const activeUserId = useUiStore((s) => s.activeUserId);

  const users = useLiveQuery(() => db.users.toArray()) || [];
  const logs =
    useLiveQuery(() => db.audit_logs.orderBy('createdAt').reverse().limit(50).toArray()) || [];

  const [tab, setTab] = useState<'STAFF' | 'AUDIT'>('STAFF');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<StaffRole>('CASHIER');
  const [maxDiscount, setMaxDiscount] = useState('10');
  const [pin, setPin] = useState('');
  const [visibility, setVisibility] = useState<StaffVisibility>(
    getDefaultVisibilityForRole('CASHIER')
  );
  const [visVersion, setVisVersion] = useState(0);

  // PIN verification switch modal
  const [verifyUser, setVerifyUser] = useState<User | null>(null);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState('');

  const openAdd = () => {
    setEditingUser(null);
    setName('');
    setPhone('');
    setRole('CASHIER');
    setMaxDiscount('10');
    setPin('');
    setVisibility(getDefaultVisibilityForRole('CASHIER'));
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setName(u.name);
    setPhone(u.phone);
    setRole(u.role);
    setMaxDiscount(String(u.maxDiscountPercent));
    setPin('');
    setVisibility(getStaffVisibility(u.id, u.role));
    setModalOpen(true);
  };

  const handleRoleChange = (nextRole: StaffRole) => {
    setRole(nextRole);
    setVisibility(getDefaultVisibilityForRole(nextRole));
  };

  const saveStaff = async () => {
    if (!name.trim()) {
      pushToast({ message: 'Enter staff name.', tone: 'warning' });
      return;
    }
    if (!editingUser && !/^\d{6}$/.test(pin)) {
      pushToast({ message: 'Enter a 6-digit PIN for new staff.', tone: 'warning' });
      return;
    }
    if (editingUser) {
      const updates: Partial<User> = {
        name: name.trim(),
        phone: phone.trim(),
        role,
        maxDiscountPercent: Math.min(100, Math.max(0, Number(maxDiscount) || 0)),
        updatedAt: nowMs(),
      };
      if (/^\d{6}$/.test(pin)) {
        const salt = newId();
        updates.pinSalt = salt;
        updates.pinHash = await hashPin(pin, salt);
      }
      await db.users.update(editingUser.id, updates);
      saveStaffVisibility(editingUser.id, role === 'OWNER' ? getDefaultVisibilityForRole('OWNER') : visibility);
      setVisVersion((v) => v + 1);
      pushToast({ message: `Updated ${updates.name}` });
    } else {
      const salt = newId();
      const pinHash = await hashPin(pin, salt);
      const userRecord: User = {
        ...baseMeta(),
        name: name.trim(),
        phone: phone.trim(),
        role,
        pinSalt: salt,
        pinHash,
        maxDiscountPercent: Math.min(100, Math.max(0, Number(maxDiscount) || 0)),
        isActive: true,
        failedPinAttempts: 0,
      };
      await db.users.add(userRecord);
      saveStaffVisibility(userRecord.id, role === 'OWNER' ? getDefaultVisibilityForRole('OWNER') : visibility);
      setVisVersion((v) => v + 1);
      pushToast({ message: `Added ${userRecord.name}` });
    }
    setModalOpen(false);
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
    <div className="space-y-5" data-vis-version={visVersion}>
      <PageHeader
        title="Staff, PINs & Visibility Controls"
        subtitle="Control exactly which screens each staff member can see and authenticate with 6-digit PINs."
        actions={
          <Button variant="primary" onClick={openAdd} data-testid="add_staff_btn">
            <Plus size={15} /> Add Staff
          </Button>
        }
      />

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'STAFF', label: `Staff (${users.length})` },
          { value: 'AUDIT', label: `Audit Logs (${logs.length})` },
        ]}
      />

      {tab === 'STAFF' ? (
        <Panel className="overflow-hidden">
          <div className="divide-y divide-[var(--border-subtle)]">
            {users.map((u) => {
              const vis = getStaffVisibility(u.id, u.role);
              const summary = summarizeVisibility(u.role, vis);
              return (
                <div
                  key={u.id}
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-[15.5px] font-bold text-[var(--text-primary)]">
                        {u.name}
                      </span>
                      <Badge tone="accent">{u.role}</Badge>
                      {u.id === activeUserId && <Badge tone="positive">Active</Badge>}
                    </div>
                    <div className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                      {summary} · Max discount {u.maxDiscountPercent}%
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => openEdit(u)}>
                      <Edit3 size={13} /> Visibility & Edit
                    </Button>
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
                  </div>
                </div>
              );
            })}
          </div>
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
                  <td colSpan={4} className="text-center py-8 text-[var(--text-secondary)]">
                    No audit events logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="tabular-nums text-[var(--text-secondary)]">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="font-semibold">{l.staffName}</td>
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

      {/* Add / Edit Staff + Visibility Controls Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Edit ${editingUser.name}` : 'Add Staff Member'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={saveStaff} data-testid="save_staff_btn">
              <ShieldCheck size={15} /> Save Staff
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Name *" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Input
              label="Max Discount %"
              type="number"
              min={0}
              max={100}
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Role Preset"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value as StaffRole)}
            >
              <option value="OWNER">Owner (Full Access)</option>
              <option value="MANAGER">Manager</option>
              <option value="CASHIER">Cashier</option>
              <option value="CAPTAIN">Captain</option>
              <option value="KITCHEN">Kitchen</option>
            </Select>
            <Input
              label={editingUser ? 'New 6-Digit PIN (optional)' : '6-Digit PIN *'}
              type="password"
              maxLength={6}
              placeholder="6 digits"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>

          {role === 'OWNER' ? (
            <div className="p-3.5 rounded-[14px] bg-[var(--primary-soft)] text-[var(--primary)] text-[13px] font-semibold">
              Owners always have full access to all screens and settings.
            </div>
          ) : (
            <div className="p-4 rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12.5px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  What can {name.trim() || 'this staff member'} see?
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVisibility(getDefaultVisibilityForRole('CASHIER'))}
                    className="h-6 px-2.5 rounded-full text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary)] cursor-pointer"
                  >
                    Billing Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility(getDefaultVisibilityForRole('OWNER'))}
                    className="h-6 px-2.5 rounded-full text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--primary)] hover:border-[var(--primary)] cursor-pointer"
                  >
                    Allow All
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility(getDefaultVisibilityForRole('KITCHEN'))}
                    className="h-6 px-2.5 rounded-full text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--danger)] cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {VISIBILITY_FIELDS.map((f) => (
                  <label
                    key={f.key}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] border text-[13px] font-semibold cursor-pointer sng-transition ${
                      visibility[f.key]
                        ? 'bg-[var(--primary-soft)]/50 border-[var(--highlight-border)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span>{f.label}</span>
                    <input
                      type="checkbox"
                      data-testid={`staff_vis_${f.key}`}
                      checked={visibility[f.key]}
                      onChange={(e) =>
                        setVisibility((prev) => ({ ...prev, [f.key]: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* PIN Switch Modal */}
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
