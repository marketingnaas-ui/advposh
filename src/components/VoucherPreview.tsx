import React from 'react';
import { FileText, Printer } from 'lucide-react';
import { AdvRequest, Receipt } from '../types';

interface VoucherPreviewProps {
  activeClrAdv: AdvRequest | undefined;
  clrFormReceipts: Receipt[];
  printActiveId: 'adv' | 'clr' | null;
  handlePrintDocument: (tab: 'adv' | 'clr') => void;
  accountingPreviewTab: 'adv_doc' | 'clr_doc';
  setAccountingPreviewTab: React.Dispatch<React.SetStateAction<'adv_doc' | 'clr_doc'>>;
}

function money(value: number) {
  return value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function VoucherPreview({
  activeClrAdv,
  clrFormReceipts,
  printActiveId,
  handlePrintDocument,
  accountingPreviewTab,
  setAccountingPreviewTab
}: VoucherPreviewProps) {
  if (!activeClrAdv) {
    return <div className="voucher-empty">เลือกใบเบิกเพื่อดูตัวอย่างใบเบิก/ใบเคลียร์</div>;
  }

  const totalSpent = clrFormReceipts.reduce((sum, receipt) => sum + Number(receipt.amount || 0), 0);
  const totalVat = clrFormReceipts.reduce((sum, receipt) => sum + Number(receipt.vat || 0), 0);
  const difference = activeClrAdv.totalAmount - totalSpent;
  const isAdv = accountingPreviewTab === 'adv_doc';

  return (
    <div className="voucher-shell">
      <div className="voucher-toolbar print-hide">
        <div className="segmented">
          <button className={!isAdv ? 'active' : ''} onClick={() => setAccountingPreviewTab('clr_doc')}>
            <FileText className="h-4 w-4" /> ใบเคลียร์
          </button>
          <button className={isAdv ? 'active' : ''} onClick={() => setAccountingPreviewTab('adv_doc')}>
            <FileText className="h-4 w-4" /> ใบเบิก
          </button>
        </div>
        <button className="print-button" onClick={() => handlePrintDocument(isAdv ? 'adv' : 'clr')}>
          <Printer className="h-4 w-4" /> พิมพ์ / บันทึกเป็น PDF
        </button>
      </div>

      <div className={`voucher-paper ${printActiveId ? 'print-target' : ''}`}>
        {isAdv ? (
          <>
            <header className="voucher-title">
              <h2>ใบขอเบิกเงินทดรองจ่าย</h2>
              <p>Cash Advance Request Voucher</p>
            </header>
            <section className="voucher-meta">
              <div>
                <p><b>เลขที่เอกสาร:</b> {activeClrAdv.id}</p>
                <p><b>วันที่ขอเบิก:</b> {activeClrAdv.requestDate}</p>
                <p><b>ผู้ขอเบิก:</b> {activeClrAdv.employeeName} ({activeClrAdv.employeeId})</p>
              </div>
              <div>
                <p><b>โครงการ:</b> {activeClrAdv.project}</p>
                <p><b>สถานะ:</b> {activeClrAdv.status === 'approved' ? 'อนุมัติแล้ว' : activeClrAdv.status === 'rejected' ? 'ปฏิเสธ' : 'รออนุมัติ'}</p>
                <p><b>ผู้อนุมัติ:</b> {activeClrAdv.approvedBy || '-'}</p>
              </div>
            </section>
            <table className="voucher-table">
              <thead>
                <tr><th>ลำดับ</th><th>หมวด</th><th>รายละเอียด</th><th className="right">จำนวนเงิน</th></tr>
              </thead>
              <tbody>
                {activeClrAdv.items.map((item, index) => (
                  <tr key={item.id || index}>
                    <td className="center">{index + 1}</td>
                    <td>{item.category || '-'}</td>
                    <td>{item.description}</td>
                    <td className="right">{money(item.amount)}</td>
                  </tr>
                ))}
                <tr className="total-row"><td colSpan={3}>รวมยอดขอเบิก</td><td className="right">{money(activeClrAdv.totalAmount)}</td></tr>
              </tbody>
            </table>
            <section className="voucher-box">
              <b>บัญชีรับเงิน:</b> {activeClrAdv.bankAccount.bankName} · {activeClrAdv.bankAccount.accountName} · {activeClrAdv.bankAccount.accountNumber}
            </section>
            <SignatureGrid labels={['ผู้ขอเบิก', 'ผู้อนุมัติ', 'ฝ่ายบัญชีผู้โอนเงิน']} values={[activeClrAdv.employeeName, activeClrAdv.approvedBy || '', activeClrAdv.transferSlip ? 'ฝ่ายบัญชีการเงิน' : '']} />
          </>
        ) : (
          <>
            <header className="voucher-title">
              <h2>ใบเคลียร์เงินทดรองจ่าย</h2>
              <p>Advance Clearance Voucher</p>
            </header>
            <section className="voucher-meta">
              <div>
                <p><b>อ้างอิงใบเบิก:</b> {activeClrAdv.id}</p>
                <p><b>เลขที่ใบเคลียร์:</b> CLR-{activeClrAdv.id.replace('ADV-', '')}</p>
                <p><b>ผู้เคลียร์:</b> {activeClrAdv.employeeName}</p>
              </div>
              <div>
                <p><b>วงเงิน ADV:</b> {money(activeClrAdv.totalAmount)} บาท</p>
                <p><b>ยอดใช้จริง:</b> {money(totalSpent)} บาท</p>
                <p><b>ส่วนต่าง:</b> {money(difference)} บาท</p>
              </div>
            </section>
            <table className="voucher-table">
              <thead>
                <tr><th>ลำดับ</th><th>เลขที่ใบเสร็จ</th><th>ผู้ขาย/รายละเอียด</th><th className="right">VAT</th><th className="right">ยอดสุทธิ</th></tr>
              </thead>
              <tbody>
                {clrFormReceipts.map((receipt, index) => (
                  <tr key={receipt.id || index}>
                    <td className="center">{index + 1}</td>
                    <td>{receipt.receiptNumber || receipt.docId}</td>
                    <td>
                      <b>{receipt.vendorName || '-'}</b><br />
                      <span>{receipt.description}</span>
                    </td>
                    <td className="right">{money(receipt.vat || 0)}</td>
                    <td className="right">{money(receipt.amount || 0)}</td>
                  </tr>
                ))}
                {clrFormReceipts.length === 0 && <tr><td colSpan={5} className="center muted">ยังไม่มีบิลในใบเคลียร์นี้</td></tr>}
                <tr className="total-row"><td colSpan={3}>รวม</td><td className="right">{money(totalVat)}</td><td className="right">{money(totalSpent)}</td></tr>
              </tbody>
            </table>
            <section className="voucher-box">
              <b>ผลต่างการเคลียร์:</b>{' '}
              {difference > 0 ? `พนักงานคืนบริษัท ${money(difference)} บาท` : difference < 0 ? `บริษัทคืนพนักงาน ${money(Math.abs(difference))} บาท` : 'ยอดพอดี ไม่ต้องคืนเงิน'}
            </section>
            <SignatureGrid labels={['ผู้ส่งเคลียร์', 'ฝ่ายบัญชีตรวจสอบ', 'ผู้อนุมัติปิดบัญชี']} values={[activeClrAdv.employeeName, activeClrAdv.accountStatus === 'closed' ? 'ฝ่ายบัญชีการเงิน' : '', activeClrAdv.approvedBy || '']} />
          </>
        )}
      </div>
    </div>
  );
}

function SignatureGrid({ labels, values }: { labels: string[]; values: string[] }) {
  return (
    <section className="signature-grid">
      {labels.map((label, index) => (
        <div key={label}>
          <p>{values[index] || '........................................'}</p>
          <b>{label}</b>
          <span>วันที่ ........../............/..........</span>
        </div>
      ))}
    </section>
  );
}
