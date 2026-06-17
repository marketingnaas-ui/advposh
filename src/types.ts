export type UserRole = 'employee' | 'accountant' | 'approver';

export interface Employee {
  id: string;
  name: string;
  department: string;
  password?: string;
  role?: UserRole;
}

export interface EmployeeBankAccount {
  employeeId: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
}

export interface Approver {
  id: string;
  name: string;
  role: string;
  pin: string;
  password?: string;
}

export interface AdvItem {
  id: string;
  description: string;
  amount: number;
  category?: 'ค่าเดินทาง' | 'ค่าที่พัก' | 'ค่าอาหาร' | 'ค่าแรง' | 'อื่นๆ';
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  description: string;
  amount: number;
  vat: number;
  image: string | null;
  status: 'pending' | 'approved' | 'rejected';
  name?: string;
  quantity?: number;
  unitPrice?: number;
  isVat?: boolean;
  whtRate?: number;
  discount?: number;
  otherAmount?: number;
  otherDescription?: string;
  netTotal?: number;
  projectId?: string;
  imageUrl?: string | null;
  driveUrl?: string | null;
  docStatus?: 'waiting' | 'approved' | 'rejected';
  vendorName?: string;
  taxId?: string;
  branch?: string;
  vendorPhone?: string;
  vendorBankAccount?: string;
  docType?: string;
  docId?: string;
  docDate?: string;
  additionalDocs?: {
    fileName: string;
    imageUrl: string;
  }[];
}

export interface AdvRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  project: string;
  requestDate: string;
  totalAmount: number;
  items: AdvItem[];
  bankAccount: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected';
  approvedBy: string | null;
  approvedDate: string | null;
  accountStatus: 'open' | 'closed';
  actualSpend: number;
  receipts: Receipt[];
  projectIds?: string[];
  attachments?: string[];
  transferSlip?: string | null;
  finalApprovedTotal?: number;
  balance?: number;
  clearanceStatus?: 'none' | 'partial' | 'cleared';
  accountingConclusion?: 'คืนพนักงาน' | 'คืนบริษัท' | string;
  closedAt?: string;
  clearedAt?: string;
  notes?: string;
}

export interface SystemConfig {
  approvers: Approver[];
  execPin: string;
  accPin: string;
  employees: Employee[];
  employeeBankAccounts: EmployeeBankAccount[];
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  type: 'LINE' | 'Sheets' | 'System';
  message: string;
  details?: string;
}

export interface AppState {
  advRequests: AdvRequest[];
  systemConfigs: SystemConfig;
  activityLogs: ActivityLog[];
}
