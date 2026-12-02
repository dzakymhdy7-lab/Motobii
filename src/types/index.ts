export type ServiceItemId = 'oli' | 'rem' | 'rantai' | 'gir' | 'ban' | 'aki';

export type ServiceStatus = 'ok' | 'warning' | 'overdue' | 'empty';

export interface ServiceItem {
  id: ServiceItemId;
  name: string;
  sort_order: number;
  last_changed_at: string | null; // YYYY-MM-DD
  interval_months: number;
  notified_warning_due?: string | null;
  notified_overdue_due?: string | null;
  updated_at?: string;
}

export interface ServiceEvaluation {
  item: ServiceItem;
  dueDate: string | null; // YYYY-MM-DD
  daysRemaining: number | null;
  status: ServiceStatus;
  statusTag: '[SYS.OK]' | '[DUE.7D]' | '[OVERDUE]' | '[NO.DATA]';
  statusLabel: string;
  progressRatio: number; // 0..1 for segmented LED bar
}

export type ExpenseCategory = 'bensin' | 'servis & sparepart' | 'pajak/STNK';

export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  notes: string;
  created_at?: string;
  updated_at?: string;
}

export interface DamageItem {
  id: string;
  title: string;
  notes: string;
  is_solved: boolean;
  solved_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Sparepart {
  id: string;
  service_item_id: ServiceItemId | null;
  item_name: string;
  replaced_at: string; // YYYY-MM-DD
  cost: number;
  shop_name: string;
  notes: string;
  receipt_path: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AppBackupPayload {
  app: 'motobi-200-evo-tracker';
  vehicle: 'Benelli Motobi 200 EVO';
  version: 1;
  exported_at: string;
  data: {
    service_items: ServiceItem[];
    expenses: Expense[];
    damages: DamageItem[];
    spareparts: Sparepart[];
  };
}
