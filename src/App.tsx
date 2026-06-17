import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, BarChart3, CheckCircle, CreditCard, Database, Download, FileSpreadsheet,
  FileText, LayoutDashboard, Lock, LogOut, Plus, Printer, RefreshCw, Save, Search,
  Settings, ShieldCheck, Table2, Upload, Users
} from 'lucide-react';
import { DEFAULT_APP_STATE } from './data';
import { ActivityLog, AdvRequest, AppState, Employee, Receipt, SystemConfig, UserRole } from './types';
import AdvForm from './components/AdvForm';
import BatchApprovals from './components/BatchApprovals';
import TransferManager from './components/TransferManager';
import OCRScannerDesk from './components/OCRScannerDesk';
import VoucherPreview from './components/VoucherPreview';
import FinancialReports from './components/FinancialReports';

type TabKey = 'dashboard' | 'adv_list' | 'create_adv' | 'batch_approvals' | 'transfer_manager' | 'clearance' | 'reports' | 'settings';

const menuItems: { key: TabKey; label: string; icon: React.ElementType; roles: UserRole[] }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['employee', 'accountant', 'approver'] },
  { key: 'adv_list', label: 'รายการ ADV', icon: FileText, roles: ['employee', 'accountant', 'approver'] },
  { key: 'create_adv', label: 'สร้างใบเบิก', icon: Plus, roles: ['employee', 'accountant'] },
  { key: 'batch_approvals', label: 'อนุมัติ', icon: ShieldCheck, roles: ['approver', 'accountant'] },
  { key: 'transfer_manager', label: 'โอนเงิน', icon: CreditCard, roles: ['accountant'] },
  { key: 'clearance', label: 'เคลียร์เงิน', icon: Upload, roles: ['employee', 'accountant'] },
  { key: 'reports', label: 'รีพอร์ต', icon: Table2, roles: ['accountant', 'approver'] },
  { key: 'settings', label: 'ตั้งค่า', icon: Settings, roles: ['accountant'] }
];

function formatMoney(value: number) {
  return value.toLocaleString('th-TH', { maximumFractionDigits: 0 });
}

function todayText() {
  return new Date().toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
}

function roleLabel(role: UserRole) {
  if (role === 'accountant') return 'ฝ่ายบัญชี';
  if (role === 'approver') return 'ผู้อนุมัติ';
  return 'พนักงาน';
}

function getRole(user: Employee | null): UserRole {
  return user?.role || (user?.id === 'EMP04' ? 'accountant' : 'employee');
}

export default function App() {
  const [appState, setAppState] = useState<AppState>(DEFAULT_APP_STATE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [loggedUser, setLoggedUser] = useState<Employee | null>(null);
  const [loginUserId, setLoginUserId] = useState(DEFAULT_APP_STATE.systemConfigs.employees[0].id);
  const [loginPassword, setLoginPassword] = useState('123456');
  const [loginError, setLoginError] = useState('');
  const [selectedClrAdvId, setSelectedClrAdvId] = useState('');
  const [clrFormReceipts, setClrFormReceipts] = useState<Receipt[]>([]);
  const [printActiveId, setPrintActiveId] = useState<'adv' | 'clr' | null>(null);
  const [accountingPreviewTab, setAccountingPreviewTab] = useState<'adv_doc' | 'clr_doc'>('clr_doc');
  const [googleSheetStatus, setGoogleSheetStatus] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const { advRequests, systemConfigs, activityLogs } = appState;
  const activeRole = getRole(loggedUser);

  useEffect(() => {
    fetch('/api/state')
      .then((res) => res.json())
      .then((state: AppState) => {
        setAppState(state);
        setLoginUserId(state.systemConfigs.employees[0]?.id || '');
      })
      .catch(() => setAppState(DEFAULT_APP_STATE))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const activeAdv = advRequests.find((request) => request.id === selectedClrAdvId);
    setClrFormReceipts(activeAdv?.receipts || []);
  }, [selectedClrAdvId, advRequests]);

  const persistState = async (nextState: AppState) => {
    setSaving(true);
    setAppState(nextState);
    try {
      const response = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextState)
      });
      const saved = await response.json();
      setAppState(saved);
    } finally {
      setSaving(false);
    }
  };

  const addLog = (type: ActivityLog['type'], message: string, details = '') => {
    const log: ActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: todayText(),
      type,
      message,
      details
    };
    persistState({ ...appState, activityLogs: [log, ...activityLogs].slice(0, 300) });
  };

  const updateRequests = (nextRequests: AdvRequest[], log?: Omit<ActivityLog, 'id' | 'timestamp'>) => {
    const nextLogs = log
      ? [{ id: `log-${Date.now()}`, timestamp: todayText(), ...log }, ...activityLogs].slice(0, 300)
      : activityLogs;
    persistState({ ...appState, advRequests: nextRequests, activityLogs: nextLogs });
  };

  const dashboard = useMemo(() => {
    const totalAdv = advRequests.reduce((sum, request) => sum + request.totalAmount, 0);
    const totalSpent = advRequests.reduce((sum, request) => sum + (request.receipts || []).reduce((sub, receipt) => sub + receipt.amount, 0), 0);
    const pendingApproval = advRequests.filter((request) => request.status === 'pending_approval').length;
    const openClearance = advRequests.filter((request) => request.status === 'approved' && request.accountStatus === 'open').length;
    const closed = advRequests.filter((request) => request.accountStatus === 'closed').length;
    const outstanding = advRequests.reduce((sum, request) => {
      const spent = (request.receipts || []).reduce((sub, receipt) => sub + receipt.amount, 0);
      return sum + Math.max(request.totalAmount - spent, 0);
    }, 0);
    return { totalAdv, totalSpent, pendingApproval, openClearance, closed, outstanding };
  }, [advRequests]);

  const filteredAdvs = advRequests.filter((request) => {
    const q = searchQuery.toLowerCase();
    return !q || request.id.toLowerCase().includes(q) || request.employeeName.toLowerCase().includes(q) || request.project.toLowerCase().includes(q);
  });

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginError('');
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: loginUserId, password: loginPassword })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setLoginError(data.error || 'เข้าสู่ระบบไม่สำเร็จ');
      return;
    }
    const user = await response.json();
    setLoggedUser(user);
    setActiveTab('dashboard');
  };

  const handleSaveAdvRequest = (newRequest: AdvRequest) => {
    updateRequests([newRequest, ...advRequests], {
      type: 'System',
      message: `สร้างใบเบิก ${newRequest.id}`,
      details: `ยอด ${formatMoney(newRequest.totalAmount)} บาท`
    });
    setActiveTab('adv_list');
  };

  const handleBatchApproval = (action: 'approve' | 'reject', selectedIds: string[], approverName: string) => {
    updateRequests(
      advRequests.map((request) => selectedIds.includes(request.id)
        ? { ...request, status: action === 'approve' ? 'approved' : 'rejected', approvedBy: approverName, approvedDate: todayText() }
        : request),
      { type: 'System', message: `${action === 'approve' ? 'อนุมัติ' : 'ปฏิเสธ'} ${selectedIds.length} รายการ`, details: approverName }
    );
  };

  const handleIndividualApproval = (id: string, action: 'approve' | 'reject', approverName: string) => {
    handleBatchApproval(action, [id], approverName);
  };

  const handleUploadTransferSlip = (advId: string, imageBase64: string) => {
    updateRequests(
      advRequests.map((request) => request.id === advId ? { ...request, transferSlip: imageBase64 } : request),
      { type: 'System', message: `แนบสลิปโอนเงิน ${advId}`, details: 'บันทึกลงฐานข้อมูลแล้ว' }
    );
  };

  const saveActiveClearance = (closeAccount = false) => {
    if (!selectedClrAdvId) return;
    const totalSpend = clrFormReceipts.reduce((sum, receipt) => sum + receipt.amount, 0);
    updateRequests(
      advRequests.map((request) => {
        if (request.id !== selectedClrAdvId) return request;
        const difference = request.totalAmount - totalSpend;
        return {
          ...request,
          receipts: closeAccount ? clrFormReceipts.map((receipt) => ({ ...receipt, status: 'approved', docStatus: 'approved' as const })) : clrFormReceipts,
          actualSpend: totalSpend,
          accountStatus: closeAccount ? 'closed' : request.accountStatus,
          closedAt: closeAccount ? new Date().toISOString() : request.closedAt,
          accountingConclusion: closeAccount ? (difference > 0 ? 'คืนบริษัท' : difference < 0 ? 'คืนพนักงาน' : 'ยอดพอดี') : request.accountingConclusion
        };
      }),
      { type: 'System', message: closeAccount ? `ปิดบัญชี ${selectedClrAdvId}` : `บันทึกเคลียร์เงิน ${selectedClrAdvId}`, details: `ยอดใช้จริง ${formatMoney(totalSpend)} บาท` }
    );
  };

  const handleAccountantVerifyAndCloseRequest = () => {
    if (!selectedClrAdvId) return;
    setPinCode('');
    setPinModalOpen(true);
  };

  const executeCloseWithPin = () => {
    if (pinCode !== systemConfigs.accPin) {
      alert('PIN ฝ่ายบัญชีไม่ถูกต้อง');
      return;
    }
    saveActiveClearance(true);
    setPinModalOpen(false);
  };

  const handlePrintDocument = (type: 'adv' | 'clr') => {
    setPrintActiveId(type);
    setTimeout(() => {
      window.print();
      setPrintActiveId(null);
    }, 250);
  };

  const handleSaveSettings = (nextConfig: SystemConfig) => {
    persistState({ ...appState, systemConfigs: nextConfig });
  };

  const handleResetDatabase = () => {
    if (!confirm('ยืนยันล้างข้อมูลกลับเป็นค่าเริ่มต้น?')) return;
    persistState(DEFAULT_APP_STATE);
    setSelectedClrAdvId('');
    setLoggedUser(null);
  };

  const handleCreateGoogleSheet = async () => {
    setGoogleSheetStatus('กำลังส่งข้อมูลไป Google Sheets...');
    const response = await fetch('/api/reports/google-sheet', { method: 'POST' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setGoogleSheetStatus(result.error || 'สร้าง Google Sheet ไม่สำเร็จ');
      return;
    }
    setGoogleSheetStatus(result.url ? `สร้างสำเร็จ: ${result.url}` : 'ส่งข้อมูลเข้า Google Sheets สำเร็จ');
  };

  if (loading) {
    return <div className="min-h-screen grid place-items-center bg-slate-50 text-slate-700 font-bold">กำลังโหลดระบบการเงิน...</div>;
  }

  if (!loggedUser) {
    return (
      <div className="min-h-screen bg-[linear-gradient(135deg,#f8fafc,#eef7f4)] grid place-items-center p-4">
        <form onSubmit={handleLogin} className="login-panel">
          <div className="login-mark"><Lock className="h-5 w-5" /></div>
          <h1>Integrated Finance & Approval Suite</h1>
          <p>เลือกชื่อผู้ใช้จากรายการตั้งค่า แล้วกรอกรหัสผ่านเพื่อเข้าใช้งานระบบจริง</p>
          <label>ผู้ใช้</label>
          <select value={loginUserId} onChange={(event) => setLoginUserId(event.target.value)}>
            {systemConfigs.employees.map((user) => <option key={user.id} value={user.id}>{user.name} - {roleLabel(user.role || (user.id === 'EMP04' ? 'accountant' : 'employee'))}</option>)}
            {systemConfigs.approvers.map((user) => <option key={user.id} value={user.id}>{user.name} - ผู้อนุมัติ</option>)}
          </select>
          <label>รหัสผ่าน</label>
          <input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} />
          {loginError && <div className="login-error">{loginError}</div>}
          <button type="submit">เข้าสู่ระบบ</button>
        </form>
      </div>
    );
  }

  const visibleMenu = menuItems.filter((item) => item.roles.includes(activeRole));

  return (
    <div className={`app-shell ${printActiveId ? 'print-mode' : ''}`}>
      <aside className="app-sidebar print-hide">
        <div className="brand-block">
          <div className="brand-icon"><Database className="h-5 w-5" /></div>
          <div>
            <strong>ADV Finance</strong>
            <span>Approval & Clearance</span>
          </div>
        </div>
        <nav>
          {visibleMenu.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.key} onClick={() => setActiveTab(item.key)} className={activeTab === item.key ? 'active' : ''}>
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="app-main">
        <header className="topbar print-hide">
          <div>
            <h1>{menuItems.find((item) => item.key === activeTab)?.label}</h1>
            <p>{todayText()} · {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลแล้ว'}</p>
          </div>
          <div className="user-chip">
            <Users className="h-4 w-4" />
            <span>{loggedUser.name}</span>
            <small>{roleLabel(activeRole)}</small>
            <button onClick={() => setLoggedUser(null)} title="ออกจากระบบ"><LogOut className="h-4 w-4" /></button>
          </div>
        </header>

        <main className="content-area">
          {activeTab === 'dashboard' && (
            <section className="space-y-6">
              <div className="kpi-grid">
                <Kpi title="วงเงิน ADV ทั้งหมด" value={`${formatMoney(dashboard.totalAdv)} บาท`} icon={BarChart3} tone="ink" />
                <Kpi title="ยอดใช้จริงจากใบเคลียร์" value={`${formatMoney(dashboard.totalSpent)} บาท`} icon={CheckCircle} tone="teal" />
                <Kpi title="รออนุมัติ" value={`${dashboard.pendingApproval} รายการ`} icon={ShieldCheck} tone="amber" />
                <Kpi title="ยังค้างเคลียร์" value={`${dashboard.openClearance} รายการ`} icon={Activity} tone="rose" />
              </div>

              <div className="dashboard-grid">
                <div className="panel">
                  <div className="panel-head">
                    <h2>งานที่ต้องติดตาม</h2>
                    <button onClick={() => setActiveTab('adv_list')}>ดูทั้งหมด</button>
                  </div>
                  <div className="list-stack">
                    {advRequests.slice(0, 6).map((request) => (
                      <div key={request.id} className="work-row">
                        <div>
                          <strong>{request.id}</strong>
                          <span>{request.employeeName} · {request.project}</span>
                        </div>
                        <div className="text-right">
                          <b>{formatMoney(request.totalAmount)}</b>
                          <StatusBadge request={request} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-head">
                    <h2>แผนธุรกิจจากยอดเงิน</h2>
                    <button onClick={() => setActiveTab('reports')}>รีพอร์ต</button>
                  </div>
                  <div className="finance-bars">
                    <MetricBar label="ยอดเบิกทั้งหมด" value={dashboard.totalAdv} max={Math.max(dashboard.totalAdv, 1)} />
                    <MetricBar label="ใช้จริงแล้ว" value={dashboard.totalSpent} max={Math.max(dashboard.totalAdv, 1)} />
                    <MetricBar label="คงค้างตามงบ" value={dashboard.outstanding} max={Math.max(dashboard.totalAdv, 1)} />
                  </div>
                  <div className="summary-strip">
                    <span>ปิดบัญชีแล้ว <b>{dashboard.closed}</b></span>
                    <span>เปิดเคส <b>{dashboard.openClearance}</b></span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'adv_list' && (
            <section className="panel">
              <div className="panel-head wrap">
                <div>
                  <h2>ทะเบียนใบเบิกและใบเคลียร์</h2>
                  <p>ข้อมูลถูกอ่าน/บันทึกผ่าน backend API และไฟล์ฐานข้อมูลในเครื่อง</p>
                </div>
                <div className="toolbar">
                  <div className="search-box"><Search className="h-4 w-4" /><input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="ค้นหาเลขเอกสาร ชื่อ หรือโครงการ" /></div>
                  <button onClick={() => setActiveTab('create_adv')}><Plus className="h-4 w-4" />สร้างใบเบิก</button>
                </div>
              </div>
              <DataTable requests={filteredAdvs} onOpenClearance={(id) => { setSelectedClrAdvId(id); setActiveTab('clearance'); }} />
            </section>
          )}

          {activeTab === 'create_adv' && (
            <AdvForm systemConfigs={systemConfigs} advRequests={advRequests} onSave={handleSaveAdvRequest} onCancel={() => setActiveTab('adv_list')} currentEmployee={loggedUser} />
          )}

          {activeTab === 'batch_approvals' && (
            <BatchApprovals systemConfigs={systemConfigs} advRequests={advRequests} onBatchAction={handleBatchApproval} onIndividualAction={handleIndividualApproval} addLog={addLog} />
          )}

          {activeTab === 'transfer_manager' && (
            <TransferManager advRequests={advRequests} onUploadTransferSlip={handleUploadTransferSlip} addLog={addLog} />
          )}

          {activeTab === 'clearance' && (
            <section className="space-y-4">
              <div className="panel">
                <div className="panel-head wrap">
                  <div>
                    <h2>จัดทำใบเคลียร์และเอกสารพิมพ์</h2>
                    <p>เลือกใบเบิกที่อนุมัติแล้ว จากนั้นเพิ่มบิลและพิมพ์/บันทึก PDF ผ่าน print dialog</p>
                  </div>
                  <select className="wide-select" value={selectedClrAdvId} onChange={(event) => setSelectedClrAdvId(event.target.value)}>
                    <option value="">เลือกใบเบิก ADV</option>
                    {advRequests.filter((request) => request.status === 'approved').map((request) => (
                      <option key={request.id} value={request.id}>{request.id} · {request.employeeName} · {formatMoney(request.totalAmount)} บาท</option>
                    ))}
                  </select>
                </div>
              </div>
              {selectedClrAdvId ? (
                <div className="clearance-grid">
                  <OCRScannerDesk
                    activeClearanceObj={advRequests.find((request) => request.id === selectedClrAdvId)}
                    activeRole={activeRole}
                    clrFormReceipts={clrFormReceipts}
                    setClrFormReceipts={setClrFormReceipts}
                    onEmployeeSubmitClearance={() => saveActiveClearance(false)}
                    onAccountantSaveDraft={() => saveActiveClearance(false)}
                    onAccountantVerifyAndCloseRequest={handleAccountantVerifyAndCloseRequest}
                    addLog={addLog}
                  />
                  <VoucherPreview
                    activeClrAdv={advRequests.find((request) => request.id === selectedClrAdvId)}
                    clrFormReceipts={clrFormReceipts}
                    printActiveId={printActiveId}
                    handlePrintDocument={handlePrintDocument}
                    accountingPreviewTab={accountingPreviewTab}
                    setAccountingPreviewTab={setAccountingPreviewTab}
                  />
                </div>
              ) : (
                <div className="empty-state">เลือกเอกสาร ADV เพื่อเริ่มเคลียร์เงิน</div>
              )}
            </section>
          )}

          {activeTab === 'reports' && (
            <section className="space-y-4">
              <div className="panel">
                <div className="panel-head wrap">
                  <div>
                    <h2>รีพอร์ตข้อมูลรวม</h2>
                    <p>รูปแบบตาราง 1 ข้อมูลต่อ 1 ช่อง พร้อม export CSV, Excel และ Google Sheets</p>
                  </div>
                  <div className="toolbar">
                    <a className="button-link" href="/api/reports/csv"><Download className="h-4 w-4" />CSV</a>
                    <a className="button-link green" href="/api/reports/excel"><FileSpreadsheet className="h-4 w-4" />Excel</a>
                    <button onClick={handleCreateGoogleSheet}><FileSpreadsheet className="h-4 w-4" />Google Sheet</button>
                  </div>
                </div>
                {googleSheetStatus && <div className="notice">{googleSheetStatus}</div>}
              </div>
              <FinancialReports advRequests={advRequests} />
            </section>
          )}

          {activeTab === 'settings' && (
            <SettingsPanel config={systemConfigs} onSave={handleSaveSettings} onReset={handleResetDatabase} />
          )}

          <ActivityConsole logs={activityLogs} onClear={() => persistState({ ...appState, activityLogs: [] })} />
        </main>
      </div>

      {printActiveId && (
        <div className="print-target-wrapper">
          <VoucherPreview
            activeClrAdv={advRequests.find((request) => request.id === selectedClrAdvId)}
            clrFormReceipts={clrFormReceipts}
            printActiveId={printActiveId}
            handlePrintDocument={() => undefined}
            accountingPreviewTab={printActiveId === 'adv' ? 'adv_doc' : 'clr_doc'}
            setAccountingPreviewTab={() => undefined}
          />
        </div>
      )}

      {pinModalOpen && (
        <div className="modal-backdrop print-hide">
          <div className="modal-panel">
            <Lock className="h-7 w-7 text-teal-700" />
            <h2>ยืนยันปิดบัญชี</h2>
            <p>กรอก PIN ฝ่ายบัญชีเพื่อปิดยอดเอกสารนี้อย่างถาวร</p>
            <input type="password" maxLength={6} value={pinCode} onChange={(event) => setPinCode(event.target.value.replace(/\D/g, ''))} />
            <div className="modal-actions">
              <button onClick={() => setPinModalOpen(false)}>ยกเลิก</button>
              <button onClick={executeCloseWithPin}>ยืนยัน</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({ title, value, icon: Icon, tone }: { title: string; value: string; icon: React.ElementType; tone: string }) {
  return (
    <div className={`kpi-card ${tone}`}>
      <Icon className="h-5 w-5" />
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MetricBar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="metric-bar">
      <div><span>{label}</span><b>{formatMoney(value)}</b></div>
      <div className="bar"><i style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div>
    </div>
  );
}

function StatusBadge({ request }: { request: AdvRequest }) {
  const label = request.status === 'approved' ? (request.accountStatus === 'closed' ? 'ปิดบัญชีแล้ว' : 'อนุมัติแล้ว') : request.status === 'rejected' ? 'ปฏิเสธ' : 'รออนุมัติ';
  return <span className={`status-badge ${request.status} ${request.accountStatus}`}>{label}</span>;
}

function DataTable({ requests, onOpenClearance }: { requests: AdvRequest[]; onOpenClearance: (id: string) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>เลขที่</th>
            <th>วันที่</th>
            <th>ผู้เบิก</th>
            <th>โครงการ</th>
            <th className="right">ยอดเบิก</th>
            <th className="right">ใช้จริง</th>
            <th>สถานะ</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => {
            const spent = (request.receipts || []).reduce((sum, receipt) => sum + receipt.amount, 0);
            return (
              <tr key={request.id}>
                <td><strong>{request.id}</strong></td>
                <td>{request.requestDate}</td>
                <td>{request.employeeName}</td>
                <td>{request.project}</td>
                <td className="right">{formatMoney(request.totalAmount)}</td>
                <td className="right">{formatMoney(spent)}</td>
                <td><StatusBadge request={request} /></td>
                <td><button className="mini-button" onClick={() => onOpenClearance(request.id)}>เปิด</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SettingsPanel({ config, onSave, onReset }: { config: SystemConfig; onSave: (config: SystemConfig) => void; onReset: () => void }) {
  const [draft, setDraft] = useState<SystemConfig>(config);
  useEffect(() => setDraft(config), [config]);

  const updateEmployee = (index: number, field: keyof Employee, value: string) => {
    setDraft((current) => ({
      ...current,
      employees: current.employees.map((employee, i) => i === index ? { ...employee, [field]: value } : employee)
    }));
  };

  const addEmployee = () => {
    setDraft((current) => ({
      ...current,
      employees: [...current.employees, { id: `EMP${String(current.employees.length + 1).padStart(2, '0')}`, name: '', department: '', password: '123456', role: 'employee' }]
    }));
  };

  return (
    <section className="panel">
      <div className="panel-head wrap">
        <div>
          <h2>ตั้งค่าผู้ใช้และรหัสผ่าน</h2>
          <p>รายชื่อในหน้านี้จะถูกใช้ใน dropdown หน้า login ทันทีหลังบันทึก</p>
        </div>
        <div className="toolbar">
          <button onClick={addEmployee}><Plus className="h-4 w-4" />เพิ่มผู้ใช้</button>
          <button className="green" onClick={() => onSave(draft)}><Save className="h-4 w-4" />บันทึก</button>
          <button className="danger" onClick={onReset}><RefreshCw className="h-4 w-4" />รีเซ็ต</button>
        </div>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead><tr><th>รหัส</th><th>ชื่อ</th><th>แผนก</th><th>บทบาท</th><th>รหัสผ่าน</th></tr></thead>
          <tbody>
            {draft.employees.map((employee, index) => (
              <tr key={`${employee.id}-${index}`}>
                <td><input value={employee.id} onChange={(event) => updateEmployee(index, 'id', event.target.value)} /></td>
                <td><input value={employee.name} onChange={(event) => updateEmployee(index, 'name', event.target.value)} /></td>
                <td><input value={employee.department} onChange={(event) => updateEmployee(index, 'department', event.target.value)} /></td>
                <td>
                  <select value={employee.role || 'employee'} onChange={(event) => updateEmployee(index, 'role', event.target.value)}>
                    <option value="employee">พนักงาน</option>
                    <option value="accountant">ฝ่ายบัญชี</option>
                  </select>
                </td>
                <td><input value={employee.password || ''} onChange={(event) => updateEmployee(index, 'password', event.target.value)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ActivityConsole({ logs, onClear }: { logs: ActivityLog[]; onClear: () => void }) {
  return (
    <section className="console-panel print-hide">
      <div className="panel-head">
        <h2>Activity Log</h2>
        <button onClick={onClear}>ล้าง</button>
      </div>
      <div className="console-list">
        {logs.length === 0 && <span>ยังไม่มีรายการบันทึก</span>}
        {logs.slice(0, 8).map((log) => (
          <div key={log.id}>
            <small>{log.timestamp} · {log.type}</small>
            <b>{log.message}</b>
            {log.details && <p>{log.details}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
