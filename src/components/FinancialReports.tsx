import { useMemo, useState } from 'react';
import { Filter, Search } from 'lucide-react';
import { AdvRequest } from '../types';

interface FinancialReportsProps {
  advRequests: AdvRequest[];
}

interface ReportRow {
  advId: string;
  advDate: string;
  employeeId: string;
  employeeName: string;
  project: string;
  advTotal: number;
  advStatus: string;
  approvedBy: string;
  approvedDate: string;
  accountStatus: string;
  receiptNo: string;
  receiptDate: string;
  vendorName: string;
  taxId: string;
  receiptDescription: string;
  receiptNet: number;
  vat: number;
  whtRate: number;
  receiptStatus: string;
  totalSpent: number;
  difference: number;
  settlement: string;
  closedAt: string;
}

function money(value: number) {
  return value.toLocaleString('th-TH', { maximumFractionDigits: 2 });
}

function advStatus(status: AdvRequest['status']) {
  if (status === 'approved') return 'อนุมัติแล้ว';
  if (status === 'rejected') return 'ปฏิเสธ';
  if (status === 'draft') return 'ร่าง';
  return 'รออนุมัติ';
}

export default function FinancialReports({ advRequests }: FinancialReportsProps) {
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const rows = useMemo<ReportRow[]>(() => {
    return advRequests.flatMap((adv) => {
      const totalSpent = (adv.receipts || []).reduce((sum, receipt) => sum + Number(receipt.amount || 0), 0);
      const difference = Number(adv.totalAmount || 0) - totalSpent;
      const settlement = adv.accountStatus !== 'closed'
        ? 'รอปิดบัญชี'
        : difference > 0
          ? 'คืนบริษัท'
          : difference < 0
            ? 'คืนพนักงาน'
            : 'ยอดพอดี';
      const base = {
        advId: adv.id,
        advDate: adv.requestDate,
        employeeId: adv.employeeId,
        employeeName: adv.employeeName,
        project: adv.project,
        advTotal: adv.totalAmount,
        advStatus: advStatus(adv.status),
        approvedBy: adv.approvedBy || '-',
        approvedDate: adv.approvedDate || '-',
        accountStatus: adv.accountStatus === 'closed' ? 'ปิดบัญชีแล้ว' : 'ยังเปิดอยู่',
        totalSpent,
        difference,
        settlement,
        closedAt: adv.closedAt || '-'
      };

      if (!adv.receipts?.length) {
        return [{
          ...base,
          receiptNo: '-',
          receiptDate: '-',
          vendorName: '-',
          taxId: '-',
          receiptDescription: '-',
          receiptNet: 0,
          vat: 0,
          whtRate: 0,
          receiptStatus: '-'
        }];
      }

      return adv.receipts.map((receipt) => ({
        ...base,
        receiptNo: receipt.receiptNumber || receipt.docId || '-',
        receiptDate: receipt.docDate || '-',
        vendorName: receipt.vendorName || '-',
        taxId: receipt.taxId || '-',
        receiptDescription: receipt.description || receipt.name || '-',
        receiptNet: receipt.amount || 0,
        vat: receipt.vat || 0,
        whtRate: receipt.whtRate || 0,
        receiptStatus: receipt.status === 'approved' ? 'ตรวจผ่าน' : receipt.status === 'rejected' ? 'ปฏิเสธ' : 'รอตรวจ'
      }));
    });
  }, [advRequests]);

  const projects = Array.from(new Set(advRequests.map((request) => request.project)));
  const filteredRows = rows.filter((row) => {
    const text = `${row.advId} ${row.employeeName} ${row.project} ${row.receiptNo} ${row.vendorName} ${row.receiptDescription}`.toLowerCase();
    return (projectFilter === 'all' || row.project === projectFilter)
      && (statusFilter === 'all' || row.accountStatus === statusFilter || row.advStatus === statusFilter)
      && (!query || text.includes(query.toLowerCase()));
  });

  return (
    <section className="report-panel">
      <div className="report-filters">
        <div className="filter-title"><Filter className="h-4 w-4" /> ตัวกรองรีพอร์ต</div>
        <select value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)}>
          <option value="all">ทุกโครงการ</option>
          {projects.map((project) => <option key={project} value={project}>{project}</option>)}
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">ทุกสถานะ</option>
          <option value="รออนุมัติ">รออนุมัติ</option>
          <option value="อนุมัติแล้ว">อนุมัติแล้ว</option>
          <option value="ปิดบัญชีแล้ว">ปิดบัญชีแล้ว</option>
          <option value="ยังเปิดอยู่">ยังเปิดอยู่</option>
        </select>
        <div className="search-box">
          <Search className="h-4 w-4" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาในทุกคอลัมน์" />
        </div>
      </div>

      <div className="table-scroll report-scroll">
        <table className="data-table report-table">
          <thead>
            <tr>
              <th>เลขที่ใบเบิก</th>
              <th>วันที่ขอเบิก</th>
              <th>รหัสพนักงาน</th>
              <th>ชื่อพนักงาน</th>
              <th>โครงการ</th>
              <th className="right">ยอดเบิก</th>
              <th>สถานะใบเบิก</th>
              <th>ผู้อนุมัติ</th>
              <th>วันที่อนุมัติ</th>
              <th>สถานะบัญชี</th>
              <th>เลขที่ใบเสร็จ</th>
              <th>วันที่ใบเสร็จ</th>
              <th>ผู้ขาย</th>
              <th>เลขผู้เสียภาษี</th>
              <th>รายละเอียดบิล</th>
              <th className="right">ยอดสุทธิใบเสร็จ</th>
              <th className="right">VAT</th>
              <th className="right">WHT %</th>
              <th>สถานะบิล</th>
              <th className="right">ใช้จริงรวม</th>
              <th className="right">ส่วนต่าง</th>
              <th>สรุปส่วนต่าง</th>
              <th>วันที่ปิดบัญชี</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row, index) => (
              <tr key={`${row.advId}-${row.receiptNo}-${index}`}>
                <td>{row.advId}</td>
                <td>{row.advDate}</td>
                <td>{row.employeeId}</td>
                <td>{row.employeeName}</td>
                <td>{row.project}</td>
                <td className="right">{money(row.advTotal)}</td>
                <td>{row.advStatus}</td>
                <td>{row.approvedBy}</td>
                <td>{row.approvedDate}</td>
                <td>{row.accountStatus}</td>
                <td>{row.receiptNo}</td>
                <td>{row.receiptDate}</td>
                <td>{row.vendorName}</td>
                <td>{row.taxId}</td>
                <td>{row.receiptDescription}</td>
                <td className="right">{money(row.receiptNet)}</td>
                <td className="right">{money(row.vat)}</td>
                <td className="right">{row.whtRate}</td>
                <td>{row.receiptStatus}</td>
                <td className="right">{money(row.totalSpent)}</td>
                <td className="right">{money(row.difference)}</td>
                <td>{row.settlement}</td>
                <td>{row.closedAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
