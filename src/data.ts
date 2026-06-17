import { AdvRequest, AppState, Approver, Employee, EmployeeBankAccount, SystemConfig } from './types';

export const DEFAULT_EMPLOYEES: Employee[] = [
  { id: 'EMP01', name: 'เจษฎา คำดี', department: 'Engineering', password: '123456', role: 'employee' },
  { id: 'EMP02', name: 'กัญญาฉัตร เลิศวิไล', department: 'Marketing', password: '123456', role: 'employee' },
  { id: 'EMP03', name: 'สุรศักดิ์ เอื้ออารี', department: 'Operations', password: '123456', role: 'employee' },
  { id: 'EMP04', name: 'ฝ่ายบัญชีการเงิน', department: 'Finance & Accounting', password: '123456', role: 'accountant' }
];

export const DEFAULT_BANK_ACCOUNTS: EmployeeBankAccount[] = [
  { employeeId: 'EMP01', bankName: 'SCB (ไทยพาณิชย์)', accountNumber: '408-9-87654-3', accountName: 'เจษฎา คำดี', isDefault: true },
  { employeeId: 'EMP01', bankName: 'KBANK (กสิกรไทย)', accountNumber: '012-3-45678-9', accountName: 'เจษฎา คำดี', isDefault: false },
  { employeeId: 'EMP02', bankName: 'BBL (กรุงเทพ)', accountNumber: '109-2-34567-8', accountName: 'กัญญาฉัตร เลิศวิไล', isDefault: true },
  { employeeId: 'EMP03', bankName: 'KTB (กรุงไทย)', accountNumber: '002-1-98765-4', accountName: 'สุรศักดิ์ เอื้ออารี', isDefault: true }
];

export const DEFAULT_APPROVERS: Approver[] = [
  { id: 'APP01', name: 'คุณสมชาย รักชาติ', role: 'CEO', pin: '111111', password: '123456' },
  { id: 'APP02', name: 'คุณปิยะพันธ์ อนันต์', role: 'CFO', pin: '222222', password: '123456' },
  { id: 'APP03', name: 'คุณนภาพร สดใส', role: 'COO', pin: '333333', password: '123456' }
];

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  approvers: DEFAULT_APPROVERS,
  execPin: '999999',
  accPin: '000000',
  employees: DEFAULT_EMPLOYEES,
  employeeBankAccounts: DEFAULT_BANK_ACCOUNTS
};

export const PROJECTS_LIST = [
  'ติดตั้งระบบเครือข่ายสำนักงานใหญ่',
  'จัดซื้อพร็อพและอุปกรณ์ถ่ายภาพสินค้าใหม่',
  'ซ่อมบำรุงห้องปฏิบัติการ IT',
  'กิจกรรม CSR จังหวัดสมุทรปราการ',
  'สัมมนาพัฒนาทักษะทีมวิศวกร Q3'
];

export const SEED_ADV_REQUESTS: AdvRequest[] = [
  {
    id: 'ADV-2026-0001',
    employeeId: 'EMP01',
    employeeName: 'เจษฎา คำดี',
    project: PROJECTS_LIST[0],
    projectIds: [PROJECTS_LIST[0]],
    requestDate: '2026-06-10',
    totalAmount: 15000,
    items: [
      { id: 'item1', description: 'สายเคเบิล CAT6 และหัว RJ45', amount: 3500, category: 'อื่นๆ' },
      { id: 'item2', description: 'สวิตช์เครือข่าย 16-Port', amount: 4500, category: 'อื่นๆ' },
      { id: 'item3', description: 'อุปกรณ์ติดตั้งและปลั๊กกันไฟกระชาก', amount: 7000, category: 'อื่นๆ' }
    ],
    bankAccount: { bankName: 'SCB (ไทยพาณิชย์)', accountNumber: '408-9-87654-3', accountName: 'เจษฎา คำดี' },
    status: 'approved',
    approvedBy: 'คุณปิยะพันธ์ อนันต์',
    approvedDate: '2026-06-11 10:15:30',
    accountStatus: 'open',
    actualSpend: 7900,
    receipts: [
      {
        id: 'rec1',
        receiptNumber: 'INV/2026/9001',
        description: 'ร้านเน็ตเวิร์กโปร - สายแลนและหัวแปลง RJ45',
        amount: 3424,
        vat: 224,
        image: 'https://images.unsplash.com/photo-1544725176-7c40e5a71c5e?w=300&q=80',
        status: 'pending',
        name: 'สายแลนและหัวแปลง RJ45',
        quantity: 1,
        unitPrice: 3200,
        isVat: true,
        whtRate: 0,
        discount: 0,
        otherAmount: 0,
        netTotal: 3424,
        projectId: PROJECTS_LIST[0],
        imageUrl: 'https://images.unsplash.com/photo-1544725176-7c40e5a71c5e?w=300&q=80',
        docStatus: 'waiting',
        vendorName: 'ร้านเน็ตเวิร์กโปร',
        taxId: '0105566000001',
        docType: 'ใบกำกับภาษี',
        docDate: '2026-06-12'
      },
      {
        id: 'rec2',
        receiptNumber: 'INV/2026/9002',
        description: 'โฮมโปร - สวิตช์และสายไฟ',
        amount: 5029,
        vat: 329,
        image: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=300&q=80',
        status: 'pending',
        name: 'สวิตช์และสายไฟ',
        quantity: 1,
        unitPrice: 4700,
        isVat: true,
        whtRate: 0,
        discount: 0,
        otherAmount: 0,
        netTotal: 5029,
        projectId: PROJECTS_LIST[0],
        imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=300&q=80',
        docStatus: 'waiting',
        vendorName: 'โฮมโปร',
        taxId: '0105537000002',
        docType: 'ใบกำกับภาษี',
        docDate: '2026-06-13'
      }
    ]
  },
  {
    id: 'ADV-2026-0002',
    employeeId: 'EMP02',
    employeeName: 'กัญญาฉัตร เลิศวิไล',
    project: PROJECTS_LIST[1],
    projectIds: [PROJECTS_LIST[1]],
    requestDate: '2026-06-15',
    totalAmount: 8500,
    items: [
      { id: 'item4', description: 'เครื่องแต่งกายสำหรับถ่ายรีวิว', amount: 5000, category: 'อื่นๆ' },
      { id: 'item5', description: 'ฉากและพร็อพถ่ายภาพ', amount: 3500, category: 'อื่นๆ' }
    ],
    bankAccount: { bankName: 'BBL (กรุงเทพ)', accountNumber: '109-2-34567-8', accountName: 'กัญญาฉัตร เลิศวิไล' },
    status: 'pending_approval',
    approvedBy: null,
    approvedDate: null,
    accountStatus: 'open',
    actualSpend: 0,
    receipts: []
  },
  {
    id: 'ADV-2026-0003',
    employeeId: 'EMP03',
    employeeName: 'สุรศักดิ์ เอื้ออารี',
    project: PROJECTS_LIST[2],
    projectIds: [PROJECTS_LIST[2]],
    requestDate: '2026-06-05',
    totalAmount: 5000,
    items: [
      { id: 'item6', description: 'ค่าบริการซ่อมแอร์ห้องปฏิบัติการ', amount: 5000, category: 'ค่าแรง' }
    ],
    bankAccount: { bankName: 'KTB (กรุงไทย)', accountNumber: '002-1-98765-4', accountName: 'สุรศักดิ์ เอื้ออารี' },
    status: 'approved',
    approvedBy: 'คุณสมชาย รักชาติ',
    approvedDate: '2026-06-06 14:20:00',
    accountStatus: 'closed',
    actualSpend: 4850,
    closedAt: '2026-06-14T09:30:00.000Z',
    accountingConclusion: 'คืนบริษัท',
    receipts: [
      {
        id: 'rec3',
        receiptNumber: 'RC-9988-A',
        description: 'ช่างอ๊อดบริการ - ซ่อมแอร์พร้อมน้ำยา',
        amount: 4850,
        vat: 0,
        image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=300&q=80',
        status: 'approved',
        name: 'ซ่อมแอร์พร้อมน้ำยา',
        quantity: 1,
        unitPrice: 4850,
        isVat: false,
        whtRate: 3,
        discount: 0,
        otherAmount: 0,
        netTotal: 4850,
        projectId: PROJECTS_LIST[2],
        imageUrl: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=300&q=80',
        docStatus: 'approved',
        vendorName: 'ช่างอ๊อดบริการ',
        taxId: '3101200000000',
        docType: 'บิลเงินสด',
        docDate: '2026-06-07'
      }
    ]
  }
];

export const DEFAULT_APP_STATE: AppState = {
  advRequests: SEED_ADV_REQUESTS,
  systemConfigs: DEFAULT_SYSTEM_CONFIG,
  activityLogs: []
};
