import React, { useState } from 'react';
import { CreditCard, Copy, Check, Upload, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { AdvRequest } from '../types';

interface TransferManagerProps {
  advRequests: AdvRequest[];
  onUploadTransferSlip: (advId: string, imageBase64: string) => void;
  addLog: (type: 'LINE' | 'Sheets' | 'System', msg: string, details?: string) => void;
}

export default function TransferManager({
  advRequests,
  onUploadTransferSlip,
  addLog
}: TransferManagerProps) {
  const [selectedAdvId, setSelectedAdvId] = useState<string>('');
  const [transferImage, setTransferImage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filter approved ADV requests that DO NOT have a transfer slip yet
  // Once has a transfer slip, it is 'Approved/Clearing' (อนุมัติแล้วและรับเงินแล้ว รอจัดการหักบิลเคลียร์ยอด)
  const pendingTransfers = advRequests.filter(
    req => req.status === 'approved' && !req.transferSlip
  );

  const activeAdv = advRequests.find(r => r.id === selectedAdvId);

  const handleCopyBankDetails = (accountNo: string, name: string, bank: string) => {
    const textToCopy = `${bank}\nชื่อบัญชี: ${name}\nเลขที่บัญชี: ${accountNo}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(accountNo);
    setTimeout(() => setCopiedId(null), 1500);
    addLog('System', `คัดลอกบัญชีธนาคารปลายทางของพนักงาน`, `ผู้รับ: ${name} (${bank})`);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (reader.result) {
          setTransferImage(reader.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleConfirmTransfer = () => {
    if (!selectedAdvId) {
      alert('กรุณาเลือกใบขอเบิกที่สำเร็จการโอนเงินเงินทดรอง');
      return;
    }
    if (!transferImage) {
      alert('กรุณาแนบรูปภาพสลิปใบโอนเงินประกอบหลักฐานการทำระบบ');
      return;
    }

    onUploadTransferSlip(selectedAdvId, transferImage);
    setSelectedAdvId('');
    setTransferImage(null);
  };

  return (
    <div id="transfer-manager-component" className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">แผงบริการโอนเงินจ่ายเงินโอนล่วงหน้า (Accountant Transfer slips)</h2>
        <p className="text-xs text-slate-500 mt-1">
          ฝ่ายบัญชีจัดการตรวจสอบใบเบิกที่ได้รับการเซ็นจากผู้บริหาร คัดลอกพอร์ตเลขโอน และอัปโหลดสลิปธนาคารเพื่อส่งเข้าสู่ระบบพนักงานเคลียร์ยอด
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: list of pending transfers (width 5) */}
        <div className="lg:col-span-5 space-y-4">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
            เอกสารที่ต้องโอนจ่ายเงินทดรอง ({pendingTransfers.length} รายการสำหรับรอสลิป)
          </span>

          <div className="space-y-2.5 max-h-[400px] overflow-y-auto bg-slate-50 p-3 rounded-2xl border border-slate-150">
            {pendingTransfers.map(req => {
              const isSelected = selectedAdvId === req.id;
              return (
                <div
                  key={req.id}
                  onClick={() => {
                    setSelectedAdvId(req.id);
                    setTransferImage(null);
                  }}
                  className={`p-3.5 rounded-xl border cursor-pointer transition select-none flex justify-between items-start ${
                    isSelected
                      ? 'bg-indigo-600 border-indigo-400 text-white shadow-md'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-slate-350 shadow-xs'
                  }`}
                >
                  <div className="space-y-1">
                    <span className={`font-mono text-xs font-extrabold ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                      {req.id}
                    </span>
                    <p className={`text-[11px] font-bold ${isSelected ? 'text-slate-150' : 'text-slate-600'}`}>
                      {req.employeeName}
                    </p>
                    <p className={`text-[10px] ${isSelected ? 'text-slate-200' : 'text-slate-400'} max-w-xs truncate`}>
                      {req.project}
                    </p>
                  </div>

                  <div className="text-right space-y-1">
                    <span className="font-mono text-xs font-bold block">
                      {req.totalAmount.toLocaleString()} ฿
                    </span>
                    <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${isSelected ? 'bg-white/10 text-white' : 'bg-amber-50 border border-amber-100 text-amber-700'}`}>
                      อนุมัติแล้ว รอโอน
                    </span>
                  </div>
                </div>
              );
            })}

            {pendingTransfers.length === 0 && (
              <div className="py-20 text-center text-slate-400 font-medium">
                ไม่มีเอกสาร ADV รอโอนเงินในขณะนี้
              </div>
            )}
          </div>
        </div>

        {/* Right column: active transfers editing/processing (width 7) */}
        <div className="lg:col-span-7 bg-slate-50/50 rounded-2xl border border-slate-200 p-5 space-y-5">
          {activeAdv ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-150 pb-2.5">
                <span className="text-xs font-extrabold text-indigo-900 font-mono">
                  กำลังจัดการโอนเงินสลิปสำหรับ: {activeAdv.id}
                </span>
                <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-150 px-2 py-0.5 rounded font-bold uppercase">
                  ACTIVE TRANSACTING
                </span>
              </div>

              {/* Bank Account mappings show & copy button */}
              <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-slate-650 uppercase tracking-wider block">
                  รายละเอียดบัญชีเงินโอนปลายทางของสมุดเงินพนักงาน
                </span>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-405 font-medium">ชื่อเจ้าของบัญชี</span>
                    <p className="font-bold text-slate-900 mt-0.5">{activeAdv.bankAccount.accountName}</p>
                  </div>
                  <div>
                    <span className="text-slate-405 font-medium">สัญชาติธนาคาร</span>
                    <p className="font-bold text-indigo-805 mt-0.5">{activeAdv.bankAccount.bankName}</p>
                  </div>
                  <div className="col-span-2 bg-indigo-50/30 border border-indigo-100/40 p-2.5 rounded-lg flex justify-between items-center">
                    <div>
                      <span className="text-slate-405 text-[10px] block font-semibold uppercase tracking-wider">เลขที่บัญชีรับเงินโอน</span>
                      <p className="text-sm font-bold font-mono text-slate-900 tracking-wide mt-0.5">{activeAdv.bankAccount.accountNumber}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyBankDetails(
                        activeAdv.bankAccount.accountNumber,
                        activeAdv.bankAccount.accountName,
                        activeAdv.bankAccount.bankName
                      )}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-705 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition select-none"
                    >
                      {copiedId === activeAdv.bankAccount.accountNumber ? (
                        <>
                          <Check className="h-3 w-3" /> คัดลอกสำเร็จ
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> คัดลอกบัญชีธนาคาร
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Upload Transfer Slip Section */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-650 uppercase tracking-wider block">
                  แนบใบเสร็จโอนเงินหลักฐานสำเร็จ (Upload Transfer slip - ธนาคารบนมือถือ)
                </span>

                <div className="flex items-center gap-3 bg-white p-4 border border-dashed border-slate-300 rounded-xl justify-center">
                  <label className="flex items-center gap-2 cursor-pointer bg-slate-100 hover:bg-slate-205 border border-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 transition">
                    <Upload className="h-4 w-4" />
                    <span>เลือกไฟล์รูปสลิป</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>

                  {transferImage && (
                    <div className="relative">
                      <img
                        src={transferImage}
                        alt="slip-transfer"
                        className="h-14 w-11 object-cover rounded border border-slate-300"
                      />
                      <button
                        onClick={() => setTransferImage(null)}
                        className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white rounded-full p-0.5 text-[8px]"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Action submission */}
              <button
                onClick={handleConfirmTransfer}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl text-xs font-black shadow-md shadow-indigo-100 flex items-center justify-center gap-1.5 uppercase transition"
              >
                <ShieldCheck className="h-4 w-4" /> ยืนยันการแนบสลิปโอนมอบเงินทดรองจ่ายสำเร็จ
              </button>
            </div>
          ) : (
            <div className="py-24 text-center text-slate-400 font-medium flex flex-col items-center justify-center space-y-2">
              <AlertCircle className="h-8 w-8 text-slate-300" />
              <p className="text-xs">โปรดคลิกเลือกใบงานขอเบิกลงนามด้านซ้าย เพื่อตรวจสอบและแนบสลิปใบโอนธนาคารปลายทาง</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
