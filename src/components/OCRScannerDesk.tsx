import React, { useState, useEffect } from 'react';
import { Upload, RefreshCw, Plus, Trash, Check, HelpCircle, Save, Lock, AlertCircle, FileText, ChevronDown } from 'lucide-react';
import { AdvRequest, Receipt, Employee } from '../types';
import { PROJECTS_LIST } from '../data';

interface OCRScannerDeskProps {
  activeClearanceObj: AdvRequest | undefined;
  activeRole: 'employee' | 'accountant' | 'approver';
  clrFormReceipts: Receipt[];
  setClrFormReceipts: React.Dispatch<React.SetStateAction<Receipt[]>>;
  onEmployeeSubmitClearance: () => void;
  onAccountantSaveDraft: () => void;
  onAccountantVerifyAndCloseRequest: () => void;
  addLog: (type: 'LINE' | 'Sheets' | 'System', msg: string, details?: string) => void;
}

interface ReceiptLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  isVat: boolean;
  whtRate: number;
  discount: number;
  otherAmount: number;
  otherDescription: string;
  projectId?: string;
}

export default function OCRScannerDesk({
  activeClearanceObj,
  activeRole,
  clrFormReceipts,
  setClrFormReceipts,
  onEmployeeSubmitClearance,
  onAccountantSaveDraft,
  onAccountantVerifyAndCloseRequest,
  addLog
}: OCRScannerDeskProps) {
  // --- Selected Project Allocation Mode ---
  // Mode: 'single' | 'individual'
  const [projectAllocationMode, setProjectAllocationMode] = useState<'single' | 'individual'>('single');
  const [selectedSingleProjectId, setSelectedSingleProjectId] = useState<string>('');

  // --- Image uploads and AI OCR states ---
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrImage, setOcrImage] = useState<string | null>(null);

  // --- Active drafting Receipt details ---
  const [vendorName, setVendorName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [branch, setBranch] = useState('00000');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorBankAccount, setVendorBankAccount] = useState('');
  const [docType, setDocType] = useState('ใบเสร็จรับเงิน / ใบกำกับภาษี');
  const [docId, setDocId] = useState('');
  const [docDate, setDocDate] = useState('');
  const [driveUrl, setDriveUrl] = useState('');

  // Receipt line items
  const [lineItems, setLineItems] = useState<ReceiptLineItem[]>([
    { name: '', quantity: 1, unitPrice: 0, isVat: true, whtRate: 0, discount: 0, otherAmount: 0, otherDescription: '' }
  ]);

  // Set default project when active clearance changes
  useEffect(() => {
    if (activeClearanceObj && activeClearanceObj.projectIds && activeClearanceObj.projectIds.length > 0) {
      setSelectedSingleProjectId(activeClearanceObj.projectIds[0]);
    } else if (activeClearanceObj && activeClearanceObj.project) {
      setSelectedSingleProjectId(activeClearanceObj.project.split(', ')[0]);
    }
  }, [activeClearanceObj]);

  // BBF (Balance Brought Forward) calculation
  // BBF = ADV Initial Total - Sum of all currently approved/closed receipts
  const getBBF = () => {
    if (!activeClearanceObj) return 0;
    // Calculate sum of already closed receipts if any (in database)
    const previouslyClearedSum = activeClearanceObj.receipts
      ?.filter(r => r.status === 'approved')
      ?.reduce((sum, r) => sum + r.amount, 0) || 0;
    return activeClearanceObj.totalAmount - previouslyClearedSum;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (reader.result) {
          setOcrImage(reader.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Modern GenAI OCR call to our Express Backend Proxy
  const handleAIOCRScan = async () => {
    if (!ocrImage) {
      alert('กรุณาเลือกหรืออัปโหลดภาพถ่ายใบเสร็จของท่านก่อนสแกน');
      return;
    }
    setOcrLoading(true);
    addLog('System', `ส่งข้อมูลภาพใบเสร็จสแกนผ่าน Gemini AI OCR Engine...`, `รอยืนยันคำขอสรุปภาษี`);

    try {
      const response = await fetch('/api/ocr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          imageBase64: ocrImage,
          mimeType: 'image/jpeg'
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'สแกนล้มเหลว');
      }

      const ocrResult = await response.json();
      addLog('System', `สแกนใบเสร็จสำเร็จโดย Gemini AI`, `ผู้ค้า: ${ocrResult.vendorName || '-'} | จำนวนสินค้าย่อย: ${ocrResult.items?.length || 0} รายการ`);

      // Populate form state values
      setVendorName(ocrResult.vendorName || '');
      setTaxId(ocrResult.taxId || '');
      setBranch(ocrResult.branch || '00000');
      setVendorPhone(ocrResult.vendorPhone || '');
      setVendorBankAccount(ocrResult.vendorBankAccount || '');
      setDocType(ocrResult.docType || 'ใบเสร็จรับเงิน / ใบกำกับภาษี');
      setDocId(ocrResult.docId || '');
      setDocDate(ocrResult.docDate || new Date().toISOString().split('T')[0]);

      if (ocrResult.items && ocrResult.items.length > 0) {
        setLineItems(
          ocrResult.items.map((it: any) => ({
            name: it.name || 'สินค้าบริการไม่ระบุ',
            quantity: Number(it.quantity) || 1,
            unitPrice: Number(it.unitPrice) || 0,
            isVat: true,
            whtRate: 0,
            discount: 0,
            otherAmount: 0,
            otherDescription: ''
          }))
        );
      } else {
        setLineItems([
          { name: 'สรุปยอดใช้จ่ายตามสแกน', quantity: 1, unitPrice: 0, isVat: true, whtRate: 0, discount: 0, otherAmount: 0, otherDescription: '' }
        ]);
      }

      alert('สแกนเสร็จสิ้น! ข้อมูลใบเสร็จย่อยได้รับการเติมฟิลด์อัติโนมัติแล้ว โปรดตรวจสอบและยืนยันทางขวา');

    } catch (err: any) {
      console.error(err);
      addLog('System', `สแกนใบเสร็จผิดพลาด`, err.message);
      alert(`การสแกน OCR ล้มเหลว: ${err.message}`);
    } finally {
      setOcrLoading(false);
    }
  };

  // Add Row
  const handleAddLineRow = () => {
    setLineItems(prev => [
      ...prev,
      { name: '', quantity: 1, unitPrice: 0, isVat: true, whtRate: 0, discount: 0, otherAmount: 0, otherDescription: '' }
    ]);
  };

  const handleRemoveLineRow = (index: number) => {
    setLineItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleLineItemChange = (idx: number, field: keyof ReceiptLineItem, value: any) => {
    setLineItems(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });
  };

  // Math helper calculations for line item
  const calculateLineRow = (row: ReceiptLineItem) => {
    const subtotal = row.quantity * row.unitPrice;
    const baseForTax = subtotal - row.discount;
    const vatAmount = row.isVat ? Number((baseForTax * 0.07).toFixed(2)) : 0;
    const whtAmount = Number((baseForTax * (row.whtRate / 100)).toFixed(2));
    const netTotal = baseForTax + vatAmount - whtAmount + row.otherAmount;

    return {
      subtotal,
      vatAmount,
      whtAmount,
      netTotal
    };
  };

  // Aggregate receipt totals
  const getDraftReceiptTotals = () => {
    let subtotalSum = 0;
    let vatSum = 0;
    let whtSum = 0;
    let netSum = 0;

    lineItems.forEach(row => {
      const calcs = calculateLineRow(row);
      subtotalSum += calcs.subtotal;
      vatSum += calcs.vatAmount;
      whtSum += calcs.whtAmount;
      netSum += calcs.netTotal;
    });

    return {
      subtotalSum,
      vatSum,
      whtSum,
      netSum
    };
  };

  const totals = getDraftReceiptTotals();

  // Save drafting receipt to the main bill draft
  const handleSaveReceiptToClearance = () => {
    if (!docId.trim()) {
      alert('กรุณากรอกเลขที่อ้างอิงบิล / เลขใบเสร็จ');
      return;
    }
    if (!vendorName.trim()) {
      alert('กรุณาระบุชื่อผู้ขาย / ร้านค้า');
      return;
    }

    const filtered = lineItems.filter(li => li.name.trim() !== '' && li.unitPrice >= 0);
    if (filtered.length === 0) {
      alert('กรุณาระบุรายการรายละเอียดประวัติใช้เงินย่อยอย่างน้อย 1 รายการ');
      return;
    }

    // Map projects to line items inside Receipt based on mode
    const finalItems = filtered.map(item => {
      const calcs = calculateLineRow(item);
      return {
        ...item,
        subtotal: calcs.subtotal,
        vatAmount: calcs.vatAmount,
        whtAmount: calcs.whtAmount,
        netTotal: calcs.netTotal,
        projectId: projectAllocationMode === 'single' ? selectedSingleProjectId : (item.projectId || selectedSingleProjectId)
      };
    });

    // Save final receipt object
    const newReceipt: Receipt = {
      id: `rec-${Date.now()}`,
      receiptNumber: docId,
      description: `${vendorName} - ${finalItems.map(item => item.name).join(', ')}`,
      amount: totals.netSum, // net total
      vat: totals.vatSum,
      image: ocrImage || 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=300&q=80',
      status: 'pending',

      // SRS fields mapping
      name: `${vendorName} - ${finalItems[0].name}`,
      quantity: finalItems.length,
      unitPrice: finalItems[0].unitPrice,
      isVat: finalItems[0].isVat,
      whtRate: finalItems[0].whtRate,
      discount: finalItems[0].discount,
      otherAmount: finalItems[0].otherAmount,
      otherDescription: finalItems[0].otherDescription,
      netTotal: totals.netSum,
      projectId: projectAllocationMode === 'single' ? selectedSingleProjectId : finalItems[0].projectId,
      imageUrl: ocrImage,
      driveUrl: driveUrl || null,
      docStatus: 'waiting',
      vendorName,
      taxId,
      branch,
      vendorPhone,
      vendorBankAccount,
      docType,
      docId,
      docDate
    };

    setClrFormReceipts(prev => [...prev, newReceipt]);

    // Clear active form
    setOcrImage(null);
    setVendorName('');
    setTaxId('');
    setBranch('00000');
    setVendorPhone('');
    setVendorBankAccount('');
    setDocId('');
    setDocDate('');
    setDriveUrl('');
    setLineItems([
      { name: '', quantity: 1, unitPrice: 0, isVat: true, whtRate: 0, discount: 0, otherAmount: 0, otherDescription: '' }
    ]);

    addLog('System', `เพิ่มบิลย่อยสำเร็จ: เลขบิล ${newReceipt.receiptNumber}`, `ผู้ค้า: ${newReceipt.vendorName}, ยอดใช้จ่ายสุทธิ: ${newReceipt.amount.toLocaleString()} บาท`);
  };

  const handleRemoveReceiptDraft = (idx: number) => {
    const backup = clrFormReceipts[idx];
    setClrFormReceipts(prev => prev.filter((_, i) => i !== idx));
    addLog('System', `นำบิลสลิปเลขที่ ${backup.receiptNumber} ออกจากรายการ`, `มูลค่า: ${backup.amount.toLocaleString()} บาท`);
  };

  // Edit added receipts by Accountant (Module 5 inline changes)
  const handleAccountantUpdateReceiptField = (idx: number, field: keyof Receipt, val: any) => {
    setClrFormReceipts(prev => {
      const updated = [...prev];
      updated[idx] = {
        ...updated[idx],
        [field]: val
      };
      return updated;
    });
  };

  return (
    <div id="ocr-scanner-desk" className="space-y-6">
      {/* 1. Clearance Summary Stats Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-lg border border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="space-y-1">
          <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider block">เอกสารขอเบิกในขั้นตอน</span>
          <h3 className="font-mono text-base font-extrabold text-white">{activeClearanceObj?.id}</h3>
          <p className="text-xs text-slate-400 max-w-xs truncate leading-normal">โครงการ: {activeClearanceObj?.project}</p>
        </div>

        <div className="md:border-l md:border-dashed md:border-slate-800 md:pl-6 space-y-1">
          <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider block">วงเงินดุลเปิดบัญชีล่วงหน้า (ADV Total)</span>
          <p className="font-mono text-lg font-bold text-slate-205">{activeClearanceObj?.totalAmount.toLocaleString()} ฿</p>
          <p className="text-[10px] text-slate-400">โอนเข้าแล้วผ่านสิทธิ์ธนาคารพนักงานปลายทาง</p>
        </div>

        <div className="md:border-l md:border-dashed md:border-slate-800 md:pl-6 space-y-1 bg-white/5 p-3 rounded-xl">
          <span className="text-[10px] text-amber-300 font-bold uppercase tracking-wider block">ยอดดุลยกยอดเงินสะสมคงเหลือ (BBF Rate)</span>
          <p className="font-mono text-lg font-bold text-amber-400">{getBBF().toLocaleString()} ฿</p>
          <span className="text-[9px] text-slate-400 block border-t border-slate-800/60 pt-0.5 mt-0.5">หักเคลียร์สะสม: {clrFormReceipts.reduce((s, r) => s + r.amount, 0).toLocaleString()} ฿</span>
        </div>
      </div>

      {/* 2. Project Allocation Switch Mode */}
      {activeClearanceObj?.accountStatus !== 'closed' && (
        <div className="bg-white border border-slate-240 rounded-2xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xs">
          <div className="space-y-0.5">
            <span className="text-xs font-extrabold text-slate-800 block">📌 รูปแบบการจัดสรรบันทึกโครงการ (Project Allocation Mode)</span>
            <p className="text-[10px] text-slate-400">เลือกลงงบโครงการเดียวกันทั้งหมด หรือกำหนดรายชิ้นรายการย่อยในตารางบิล</p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="bg-slate-100 p-0.5 rounded-xl border border-slate-200 flex w-full md:w-max">
              <button
                type="button"
                onClick={() => setProjectAllocationMode('single')}
                className={`flex-grow md:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  projectAllocationMode === 'single'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                โครงการเดียว (Single Mode)
              </button>
              <button
                type="button"
                onClick={() => setProjectAllocationMode('individual')}
                className={`flex-grow md:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  projectAllocationMode === 'individual'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                จัดแยกบิลย่อย (Individual)
              </button>
            </div>

            {projectAllocationMode === 'single' && (
              <select
                value={selectedSingleProjectId}
                onChange={(e) => setSelectedSingleProjectId(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-3 text-xs font-semibold text-slate-700"
              >
                {activeClearanceObj.projectIds?.map((proj, idx) => (
                  <option key={idx} value={proj}>{proj}</option>
                )) || PROJECTS_LIST.map((proj, idx) => (
                  <option key={idx} value={proj}>{proj}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* 3. Main Receipts upload and Scanning Desk (Write Panel) */}
      {activeClearanceObj?.accountStatus !== 'closed' ? (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-3">
            <span className="text-sm font-extrabold text-indigo-950 uppercase tracking-wide block">
              🏷️ สแกนใบเสร็จด้วย AI (Gemini OCR Scanner Hub)
            </span>
            <div className="flex items-center gap-2">
              <label className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition select-none">
                📸 แนบไฟล์ใบเสร็จ
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>

              {ocrImage && (
                <button
                  type="button"
                  onClick={handleAIOCRScan}
                  disabled={ocrLoading}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  {ocrLoading ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>กำลังวิเคราะห์บิล...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>สแกน OCR ด้วย AI</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Quick display of attached slip before filling */}
          {ocrImage && (
            <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 flex gap-4 items-center max-w-md">
              <img
                src={ocrImage}
                alt="slip-original"
                className="h-16 w-12 object-cover rounded border border-slate-200 shadow-xs"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-slate-705 block">พบสลิปใบเสร็จพร้อมประเมินภาษีล่วงหน้า</span>
                <span className="text-[10px] text-slate-400 block font-semibold">คลิกสแกน OCR ด้านบนเพื่อให้ AI สกัดตัวเลข ภาษี และส่วนลดให้อัติโนมัติ</span>
              </div>
            </div>
          )}

          {/* Structured billing / Vendor inputs Form */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/50 p-4 rounded-xl border border-slate-200">
            <span className="col-span-1 md:col-span-3 text-xs font-bold text-slate-500 uppercase tracking-widest block border-b border-slate-200 pb-1">
              ข้อมูลร้านค้าและใบเสร็จ (Vendor & Document Info)
            </span>

            <div>
              <span className="text-[10px] font-bold text-slate-500 block">ชื่อร้านค้า / ผู้ขาย <span className="text-red-500">*</span></span>
              <input
                type="text"
                placeholder="เช่น บจก. ซีพี ออลล์ หรือ โฮมโปร"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">เลขประจำตัวผู้เสียภาษี (Tax ID)</span>
              <input
                type="text"
                placeholder="13 หลัก เช่น 010555609xxx"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-mono"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">สาขา / Branch</span>
              <input
                type="text"
                placeholder="00000 หรือ สำนักงานใหญ่"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800"
              />
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 block">ประเภทเอกสารบิล</span>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-850"
              >
                <option value="ใบกำกับภาษี">ใบกำกับภาษี (Tax Invoice)</option>
                <option value="ใบเสร็จรับเงิน">ใบเสร็จรับเงิน (Receipt)</option>
                <option value="บิลเงินสด">บิลเงินสด</option>
                <option value="สลิปโอนเงิน">สลิปโอนเงิน</option>
              </select>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">เลขที่อ้างอิงใบเสร็จ (Doc ID) <span className="text-red-500">*</span></span>
              <input
                type="text"
                placeholder="เช่น INV-2026-9040"
                value={docId}
                onChange={(e) => setDocId(e.target.value)}
                className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-semibold"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">วันที่ระบุบนใบเสร็จ (Doc Date)</span>
              <input
                type="date"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-850"
              />
            </div>

            <div className="col-span-1 md:col-span-3">
              <span className="text-[10px] font-bold text-slate-500 block">ลิงก์ภาพประกอบเพิ่มเติมอื่นๆ (Drive URL / Docs)</span>
              <input
                type="text"
                placeholder="เช่น https://drive.google.com/drive/folders/xxxx..."
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-mono"
              />
            </div>
          </div>

          {/* Structured Receipt Itemized Table with Calculations */}
          <div className="space-y-3.5">
            <div className="flex justify-between items-center border-t border-slate-100 pt-3">
              <span className="text-xs font-bold text-slate-650 uppercase tracking-widest">
                ตารางบันทึกบรรทัดรายการสินค้า / บริการในใบเสร็จ
              </span>
              <button
                type="button"
                onClick={handleAddLineRow}
                className="text-xs text-indigo-600 hover:text-indigo-850 font-bold flex items-center gap-1"
              >
                <Plus className="h-4 w-4" /> เพิ่มบรรทัดรายการ
              </button>
            </div>

            {/* Line items inputs grids */}
            <div className="space-y-2 bg-slate-50 border border-slate-200 rounded-xl p-3 max-h-80 overflow-y-auto">
              {lineItems.map((row, idx) => {
                const calcs = calculateLineRow(row);
                return (
                  <div key={idx} className="bg-white rounded-lg border border-slate-150 p-3 space-y-3 relative hover:border-slate-350 shadow-xs">
                    {/* Top line names and details */}
                    <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
                      <input
                        type="text"
                        placeholder="รายการสินค้า/บริการ..."
                        value={row.name}
                        onChange={(e) => handleLineItemChange(idx, 'name', e.target.value)}
                        className="flex-grow bg-slate-50 border border-slate-160 rounded px-2 py-1 text-xs text-slate-800 font-semibold"
                      />

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs w-full md:w-auto">
                        <div className="w-full md:w-16">
                          <span className="text-[9px] text-slate-400 block ml-0.5">จำนวนชิ้น</span>
                          <input
                            type="number"
                            value={row.quantity}
                            onChange={(e) => handleLineItemChange(idx, 'quantity', Number(e.target.value))}
                            className="w-full mt-0.5 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center"
                          />
                        </div>
                        <div className="w-full md:w-24">
                          <span className="text-[9px] text-slate-400 block ml-0.5">ราคา/หน่วย</span>
                          <input
                            type="number"
                            value={row.unitPrice || ''}
                            onChange={(e) => handleLineItemChange(idx, 'unitPrice', Number(e.target.value))}
                            className="w-full mt-0.5 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-right font-mono"
                          />
                        </div>

                        {/* If individual, select specific project here */}
                        {projectAllocationMode === 'individual' && (
                          <div className="col-span-2 md:w-44 text-[10px]">
                            <span className="text-[9px] text-slate-400 block ml-0.5">ผูกโครงการสะสม</span>
                            <select
                              value={row.projectId || selectedSingleProjectId}
                              onChange={(e) => handleLineItemChange(idx, 'projectId', e.target.value)}
                              className="w-full mt-0.5 bg-slate-50 border border-slate-200 rounded px-1 text-slate-850"
                            >
                              {activeClearanceObj.projectIds?.map((proj, pIdx) => (
                                <option key={pIdx} value={proj}>{proj}</option>
                              )) || PROJECTS_LIST.map((proj, pIdx) => (
                                <option key={pIdx} value={proj}>{proj}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      {lineItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLineRow(idx)}
                          className="text-rose-500 hover:text-rose-700 p-1 bg-slate-50 rounded border border-slate-100 hover:border-slate-300 shadow-sm"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Tax & Discount Custom Panel for Thai Accounting */}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2.5 border-t border-dashed border-slate-200 text-xs text-slate-700">
                      {/* 1. VAT 7% checkbox */}
                      <label className="flex items-center gap-2.5 select-none cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.isVat}
                          onChange={(e) => handleLineItemChange(idx, 'isVat', e.target.checked)}
                          className="rounded text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                        />
                        <div>
                          <span className="font-bold text-[11px] block">คำนวณ VAT 7%</span>
                          <span className="text-[9px] text-slate-400 font-mono mt-0.1">+{calcs.vatAmount.toLocaleString()} ฿</span>
                        </div>
                      </label>

                      {/* 2. WHT Dropdown */}
                      <div>
                        <span className="text-[9px] font-bold text-slate-405 block">หักภาษี ณ ที่จ่าย (WHT)</span>
                        <select
                          value={row.whtRate}
                          onChange={(e) => handleLineItemChange(idx, 'whtRate', Number(e.target.value))}
                          className="w-full mt-0.5 bg-slate-50 border border-slate-200 rounded py-0.5 px-2 text-[10px] font-bold"
                        >
                          <option value={0}>0% (ทั่วไป)</option>
                          <option value={1}>1% (ค่าขนส่ง)</option>
                          <option value={3}>3% (บริการ/จ้างทำของ)</option>
                          <option value={5}>5% (ค่าเช่า/โฆษณา)</option>
                        </select>
                        <span className="text-[9px] text-rose-500 font-mono mt-0.1">-{calcs.whtAmount.toLocaleString()} ฿</span>
                      </div>

                      {/* 3. Discount field */}
                      <div>
                        <span className="text-[9px] font-bold text-slate-405 block">ส่วนลดในแถว (Discount)</span>
                        <input
                          type="number"
                          placeholder="0.00"
                          value={row.discount || ''}
                          onChange={(e) => handleLineItemChange(idx, 'discount', Number(e.target.value))}
                          className="w-full mt-0.5 bg-slate-50 border border-slate-200 rounded py-0.5 px-2 text-[10px] text-right font-mono font-bold text-slate-800"
                        />
                      </div>

                      {/* 4. Other Amount field */}
                      <div>
                        <span className="text-[9px] font-bold text-slate-405 block">ปรับปรุงอื่นๆ +/- (Ref)</span>
                        <input
                          type="number"
                          placeholder="0.00"
                          value={row.otherAmount || ''}
                          onChange={(e) => handleLineItemChange(idx, 'otherAmount', Number(e.target.value))}
                          className="w-full mt-0.5 bg-slate-50 border border-slate-200 rounded py-0.5 px-2 text-[10px] text-right font-mono font-bold"
                        />
                      </div>

                      {/* 5. Live calculations display for that item */}
                      <div className="bg-slate-50 rounded border border-slate-200 p-1.5 text-right flex flex-col justify-center">
                        <span className="text-[8px] font-semibold text-slate-400 uppercase">สุทธิรวมแถว</span>
                        <span className="text-xs font-mono font-bold text-indigo-950 block">
                          {calcs.netTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })} ฿
                        </span>
                      </div>

                      {/* Other Amount description */}
                      {Math.abs(row.otherAmount) > 0 && (
                        <div className="col-span-2 md:col-span-5 bg-amber-50 rounded border border-amber-100 p-1.5 flex gap-2 items-center text-[10px]">
                          <span className="font-bold text-amber-800">คำชี้แจงยอดปรับปรุง:</span>
                          <input
                            type="text"
                            placeholder="ระบุเหตุผล เช่น ค่าธรรมเนียมเพิ่มเติม, เงินปัดเศษ..."
                            value={row.otherDescription}
                            onChange={(e) => handleLineItemChange(idx, 'otherDescription', e.target.value)}
                            className="flex-grow bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sub-bill totals calculations desk */}
            <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 flex-grow text-center">
                <div className="bg-white p-2 rounded border border-slate-200 shadow-3xs">
                  <span className="text-[9px] text-slate-400 block font-bold">รวมดิบสินค้า (Subtotal)</span>
                  <span className="font-semibold font-mono text-slate-900 block mt-0.5">{totals.subtotalSum.toLocaleString()} ฿</span>
                </div>
                <div className="bg-white p-2 rounded border border-slate-200 shadow-3xs">
                  <span className="text-[9px] text-slate-400 block font-bold">สรุปสะสม VAT 7%</span>
                  <span className="font-semibold font-mono text-emerald-700 block mt-0.5">+{totals.vatSum.toLocaleString()} ฿</span>
                </div>
                <div className="bg-white p-2 rounded border border-slate-200 shadow-3xs">
                  <span className="text-[9px] text-slate-400 block font-bold">สรุปสะสม WHT หัก ณ ที่จ่าย</span>
                  <span className="font-semibold font-mono text-rose-600 block mt-0.5">-{totals.whtSum.toLocaleString()} ฿</span>
                </div>
                <div className="bg-indigo-900 text-white p-2.5 rounded shadow-sm">
                  <span className="text-[9px] text-indigo-200 block font-bold uppercase tracking-wider">เงินสุทธิตัวบิล (Net Total)</span>
                  <span className="font-bold font-mono text-sm block mt-0.5">{totals.netSum.toLocaleString()} ฿</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveReceiptToClearance}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-6 py-3 rounded-xl flex items-center justify-center gap-1.5 shadow select-none"
              >
                💾 แนบลงรายการสลิปเคลียร์ยอด ({clrFormReceipts.length} บิลรอส่ง)
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-center text-amber-800 text-xs font-bold leading-normal">
          🔒 เอกสารฉบับนี้เข้าปิดยอดบัญบีสุทธิครบถ้วนเป็นที่เรียบร้อย ตาราง OCR ปิดล็อกสิทธิ์ถาวรเพื่อพิทักษ์ข้อมูลประวัติ
        </div>
      )}

      {/* 4. Receipts Drafted List with accountant modifications (Module 5) */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-4">
        <span className="text-sm font-extrabold text-slate-900 block">
          📋 รายการสลิปบิลย่อยที่จัดส่งตรวจปิดยอดสะสม (Submitted/Drafted Receipts)
        </span>

        <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-1">
          {clrFormReceipts.map((rec, idx) => {
            return (
              <div
                key={rec.id}
                className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs flex flex-col md:flex-row gap-4 relative hover:border-slate-350 transition shadow-3xs"
              >
                {/* Thumb */}
                <div className="h-16 w-16 bg-slate-200 rounded-lg overflow-hidden border border-slate-250 flex-shrink-0 flex items-center justify-center">
                  {rec.image ? (
                    <img
                      src={rec.image}
                      alt="receipt-thumb"
                      className="h-full w-full object-cover transition hover:scale-105"
                    />
                  ) : (
                    <span className="text-[9px] text-slate-400 font-bold">ไม่มีภาพ</span>
                  )}
                </div>

                {/* Info desk - Accountant editable inline! */}
                <div className="flex-grow grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
                  <div className="col-span-2 space-y-1.5">
                    {activeRole === 'accountant' && activeClearanceObj?.accountStatus !== 'closed' ? (
                      <div>
                        {/* Modified field descripton */}
                        <span className="text-[9px] text-slate-400 font-semibold block">พนักงานเคลียร์บิล / แหล่งสินค้า</span>
                        <input
                          type="text"
                          value={rec.description}
                          onChange={(e) => handleAccountantUpdateReceiptField(idx, 'description', e.target.value)}
                          className="font-bold text-slate-800 bg-white border border-slate-200 px-2 py-1 rounded w-full mt-0.5"
                        />
                      </div>
                    ) : (
                      <div>
                        <span className="font-extrabold text-slate-900">{rec.description}</span>
                        <p className="text-[10px] text-slate-500 mt-1 font-mono">บิลเลขที่: {rec.receiptNumber} | วันที่: {rec.docDate || '-'}</p>
                        {rec.vendorName && <p className="text-[10px] text-indigo-700 font-semibold mt-0.5">ผู้ขาย: {rec.vendorName} | Tax ID: {rec.taxId || '-'}</p>}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-right">
                    <div>
                      <span className="text-[9px] text-slate-400 block font-semibold">ยอด VAT 7%</span>
                      {activeRole === 'accountant' && activeClearanceObj?.accountStatus !== 'closed' ? (
                        <input
                          type="number"
                          value={rec.vat}
                          onChange={(e) => handleAccountantUpdateReceiptField(idx, 'vat', Number(e.target.value))}
                          className="font-mono text-slate-900 bg-white border border-slate-200 px-1.5 py-0.5 rounded w-full text-right"
                        />
                      ) : (
                        <span className="font-mono font-bold text-slate-850 mt-1 block">{rec.vat.toLocaleString()} ฿</span>
                      )}
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block font-semibold">ยอดสุทธิจ่ายจริง</span>
                      {activeRole === 'accountant' && activeClearanceObj?.accountStatus !== 'closed' ? (
                        <input
                          type="number"
                          value={rec.amount}
                          onChange={(e) => handleAccountantUpdateReceiptField(idx, 'amount', Number(e.target.value))}
                          className="font-mono text-slate-950 font-bold bg-white border border-slate-200 px-1.5 py-0.5 rounded w-full text-right"
                        />
                      ) : (
                        <span className="font-mono font-extrabold text-indigo-950 mt-1 block">{rec.amount.toLocaleString()} ฿</span>
                      )}
                    </div>
                  </div>

                  <div className="text-center font-bold">
                    <span className="text-[10px] block text-slate-400 font-semibold">ผูกงบโครงการ</span>
                    <span className="text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded inline-block mt-1 truncate max-w-[130px]" title={rec.projectId}>
                      {rec.projectId || 'ไม่ได้ระบุ'}
                    </span>
                  </div>
                </div>

                {/* Trash button */}
                {activeClearanceObj?.accountStatus !== 'closed' && (
                  <button
                    type="button"
                    onClick={() => handleRemoveReceiptDraft(idx)}
                    className="absolute top-2 right-2 text-rose-500 hover:text-rose-700 bg-white border border-slate-150 p-1 rounded-full shadow-sm"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          {clrFormReceipts.length === 0 && (
            <div className="py-16 text-center text-slate-400 font-medium bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
              ไม่มีข้อมูลบิลใบเสร็จที่จัดแนบในแฟ้มนี้
            </div>
          )}
        </div>

        {/* 5. Submissions actions */}
        <div className="pt-4 border-t border-slate-200 flex flex-wrap justify-between items-center gap-4">
          <div className="text-xs text-slate-500">
            ยอดจ่ายชี้แจงจริงรวมของตารางสะสม: <span className="text-sm font-extrabold font-mono text-slate-900">{clrFormReceipts.reduce((s, r) => s + r.amount, 0).toLocaleString()} ฿</span>
          </div>

          <div className="flex gap-2">
            {activeClearanceObj?.accountStatus !== 'closed' ? (
              activeRole === 'accountant' ? (
                <>
                  <button
                    onClick={onAccountantSaveDraft}
                    className="bg-slate-700 hover:bg-slate-850 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1 shadow-sm"
                  >
                    <Save className="h-3.5 w-3.5" /> บันทึกร่างตรวจฝ่ายบัญชี (Save Draft)
                  </button>

                  <button
                    onClick={onAccountantVerifyAndCloseRequest}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-black py-2.5 px-5 rounded-xl text-xs flex items-center justify-center gap-1 shadow-md shadow-indigo-100"
                  >
                    <Lock className="h-3.5 w-3.5" /> ตรวจสอบ & ปิดยอดบัญชี (Account closure)
                  </button>
                </>
              ) : (
                <button
                  onClick={onEmployeeSubmitClearance}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-2.5 px-6 rounded-xl text-xs flex items-center justify-center gap-1 shadow-md"
                >
                  <Save className="h-3.5 w-3.5" /> นำส่งตรวจจัดงบและใบเคลียร์ (Submit)
                </button>
              )
            ) : (
              <div className="flex gap-2 p-2 px-4 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100 text-xs font-bold items-center">
                <Check className="h-4 w-4" />
                <span>บัญชีปิดดุลยอดเงินสำเร็จประวัติล็อกการเปลี่ยนแปลงถาวร</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
