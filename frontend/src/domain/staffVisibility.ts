import type { StaffRole } from '../db/types';

export interface StaffVisibility {
  canBill: boolean;
  canViewInventory: boolean;
  canViewBarcodes: boolean;
  canViewCustomers: boolean;
  canViewSuppliers: boolean;
  canViewReports: boolean;
  canViewExpenses: boolean;
  canManageSettings: boolean;
}

export const VISIBILITY_FIELDS: Array<{ key: keyof StaffVisibility; label: string; shortLabel: string }> = [
  { key: 'canBill', label: 'Billing & New Bills', shortLabel: 'Billing' },
  { key: 'canViewInventory', label: 'Inventory & Stock', shortLabel: 'Inventory' },
  { key: 'canViewBarcodes', label: 'Barcodes', shortLabel: 'Barcodes' },
  { key: 'canViewCustomers', label: 'Customers & Offers', shortLabel: 'Customers' },
  { key: 'canViewSuppliers', label: 'Suppliers & Purchases', shortLabel: 'Suppliers' },
  { key: 'canViewReports', label: 'Reports & Profit', shortLabel: 'Reports' },
  { key: 'canViewExpenses', label: 'Expenses & Money', shortLabel: 'Expenses' },
  { key: 'canManageSettings', label: 'Settings & Printers', shortLabel: 'Settings' },
];

const ALL_TRUE: StaffVisibility = {
  canBill: true,
  canViewInventory: true,
  canViewBarcodes: true,
  canViewCustomers: true,
  canViewSuppliers: true,
  canViewReports: true,
  canViewExpenses: true,
  canManageSettings: true,
};

const ALL_FALSE: StaffVisibility = {
  canBill: false,
  canViewInventory: false,
  canViewBarcodes: false,
  canViewCustomers: false,
  canViewSuppliers: false,
  canViewReports: false,
  canViewExpenses: false,
  canManageSettings: false,
};

export function getDefaultVisibilityForRole(role: StaffRole): StaffVisibility {
  switch (role) {
    case 'OWNER':
      return { ...ALL_TRUE };
    case 'MANAGER':
      return { ...ALL_TRUE, canManageSettings: false };
    case 'CASHIER':
      return {
        ...ALL_FALSE,
        canBill: true,
        canViewBarcodes: true,
        canViewCustomers: true,
      };
    case 'CAPTAIN':
      return {
        ...ALL_FALSE,
        canBill: true,
        canViewCustomers: true,
      };
    case 'KITCHEN':
      return { ...ALL_FALSE };
  }
}

const STORAGE_KEY = 'sng_pos_staff_visibility_v11';

function readAllStored(): Record<string, StaffVisibility> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {};
}

export function saveStaffVisibility(userId: string, visibility: StaffVisibility): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const map = readAllStored();
    map[userId] = { ...visibility };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getStaffVisibility(userId: string, role: StaffRole): StaffVisibility {
  // OWNER always retains full access regardless of any stored override
  if (role === 'OWNER') return { ...ALL_TRUE };
  const map = readAllStored();
  if (map[userId]) {
    return { ...getDefaultVisibilityForRole(role), ...map[userId] };
  }
  return getDefaultVisibilityForRole(role);
}

export function summarizeVisibility(role: StaffRole, vis: StaffVisibility): string {
  if (role === 'OWNER') return 'All screens visible';
  const enabled = VISIBILITY_FIELDS.filter((f) => vis[f.key]).map((f) => f.shortLabel);
  if (enabled.length === VISIBILITY_FIELDS.length) return 'All screens visible';
  if (enabled.length === 0) return 'Kitchen & Orders only';
  return `Can see: ${enabled.join(', ')}`;
}
