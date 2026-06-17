import React, { useState, useEffect } from 'react';
import { Plus, Trash, Upload, Check, AlertCircle } from 'lucide-react';
import { Employee, AdvItem, AdvRequest, SystemConfig } from '../types';
import { PROJECTS_LIST } from '../data';

interface AdvFormProps {
  systemConfigs: SystemConfig;
  advRequests: AdvRequest[];
  onSave: (newRequest: AdvRequest) => void;
  onCancel: () => void;
  currentEmployee: Employee;
}

export default function AdvForm({ systemConfigs, advRequests, onSave, onCancel, currentEmployee }: AdvFormProps) {
  const [employeeId, setEmployeeId] = useState(currentEmployee.id !== 'EXEC' && currentEmployee.id !== 'EMP04' ? currentEmployee.id : systemConfigs.employees[0].id);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [items, setItems] = useState<Omit<AdvItem, 'id'>[]>([
    { description: '', amount: 0, category: 'อื่นๆ' }
  ]);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');

  const [attachments, setAttachments] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  // Dynamically resolve bank account when selected employee changes
  useEffect(() => {
    const matchedEmployee = systemConfigs.employees.find(emp => emp.id === employeeId);
    if (matchedEmployee) {
      const bankAccounts = systemConfigs.employeeBankAccounts.filter(acc => acc.employeeId === employeeId);
      const defaultAccount = bankAccounts.find(acc => acc.isDefault) || bankAccounts[0];
      if (defaultAccount) {
        setBankName(defaultAccount.bankName);
        setAccountNumber(defaultAccount.accountNumber);
        setAccountName(defaultAccount.accountName);
      } else {
        setBankName('');
        setAccountNumber('');
        setAccountName(matchedEmployee.name);
      }
    }
  }, [employeeId, systemConfigs]);

  const handleAddRow = () => {
    setItems(prev => [...prev, { description: '', amount: 0, category: 'อื่นๆ' }]);
  };

  const handleRemoveRow = (index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: 'description' | 'amount' | 'category', value: any) => {
    setItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleProjectToggle = (project: string) => {
    setSelectedProjects(prev =>
      prev.includes(project) ? prev.filter(p => p !== project) : [...prev, project]
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      Array.from(files).forEach((file: any) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (reader.result) {
            setAttachments(prev => [...prev, reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const handleRemoveAttachment = (idx: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = () => {
    if (selectedProjects.length === 0) {
      alert('กรุณาเลือกโครงการที่เกี่ยวข้องอย่างน้อย 1 โครงการ');
      return;
    }

    const filteredItems = items.filter(it => it.description.trim() !== '' && it.amount > 0);
    if (filteredItems.length === 0) {
      alert('กรุณากรอกรายการใช้จ่ายย่อยและจํานวนเงินที่ถูกต้องอย่างน้อย 1 รายการ');
      return;
    }

    const totalAmount = filteredItems.reduce((acc, current) => acc + current.amount, 0);
    const chosenEmp = systemConfigs.employees.find(emp => emp.id === employeeId);

    const newRequest: AdvRequest = {
      id: `ADV-2026-${String(advRequests.length + 1).padStart(4, '0')}`,
      employeeId,
      employeeName: chosenEmp?.name || 'ไม่ทราบชื่อ',
      project: selectedProjects.join(', '),
      projectIds: selectedProjects,
      requestDate: new Date().toISOString().split('T')[0],
      totalAmount,
      items: filteredItems.map((it, idx) => ({
        id: `item-${Date.now()}-${idx}`,
        description: it.description,
        amount: it.amount,
        category: it.category
      })),
      bankAccount: {
        bankName,
        accountNumber,
        accountName
      },
      status: 'pending_approval',
      approvedBy: null,
      approvedDate: null,
      accountStatus: 'open',
      actualSpend: 0,
      receipts: [],
      attachments,
      notes
    };

    onSave(newRequest);
  };

  return (
    <div id="adv-form-component" className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">เขียนขออนุมัติเบิกเงินทดรองจ่าย (Cash Advance Request Form - ADV)</h2>
        <p className="text-xs text-slate-500 mt-1">
          กรอกข้อมูลโครงการเพื่อเชื่อมโยงงบประมาณ และแนบภาพหลักฐานอ้างอิง ระบบจะกำหนดกลุ่มผู้อนุมัติฝ่ายบริหารให้อัตโนมัติ
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Requester Select */}
        <div className="col-span-1">
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
            พนักงานผู้เบิกเงิน <span className="text-red-500">*</span>
          </label>
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-semibold focus:ring-2 focus:ring-indigo-500"
          >
            {systemConfigs.employees
              .filter(emp => emp.name !== 'บัญชี')
              .map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.department})
                </option>
              ))}
          </select>
        </div>

        {/* Auto Generated Emp ID display */}
        <div className="col-span-1">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            รหัสพนักงาน (Auto-filled)
          </label>
          <input
            type="text"
            readOnly
            value={employeeId}
            className="w-full bg-slate-100 border border-slate-200 text-slate-500 rounded-xl px-3 py-2 text-xs font-mono font-bold"
          />
        </div>

        {/* Projects Checklist Selection */}
        <div className="col-span-2">
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
            เลือกผูกโครงการ / งานภารกิจที่ใช้จ่ายเงินสะสม <span className="text-red-500">* (เลือกได้หลายรายการ)</span>
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 border border-slate-200 rounded-xl p-3 bg-slate-50/50">
            {PROJECTS_LIST.map((proj, idx) => {
              const checked = selectedProjects.includes(proj);
              return (
                <label key={idx} className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-150 hover:border-slate-350 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleProjectToggle(proj)}
                    className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-550 h-3.5 w-3.5"
                  />
                  <span className="text-xs text-slate-705 leading-relaxed font-semibold">{proj}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Entry Items list with Category */}
        <div className="col-span-2 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              รายการหักจ่ายงบคาดการณ์ (ADV Draft Items)
            </span>
            <button
              type="button"
              onClick={handleAddRow}
              className="text-xs text-indigo-600 hover:text-indigo-805 font-bold flex items-center gap-1"
            >
              <Plus className="h-4 w-4" /> เพิ่มรายการย่อย
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-3">
            {items.map((it, idx) => (
              <div key={idx} className="flex flex-col md:flex-row gap-2 items-stretch md:items-center bg-white p-2.5 rounded-lg border border-slate-150">
                <select
                  value={it.category}
                  onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                  className="w-full md:w-36 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                >
                  <option value="ค่าเดินทาง">ค่าเดินทาง</option>
                  <option value="ค่าที่พัก">ค่าที่พัก</option>
                  <option value="ค่าอาหาร">ค่าอาหาร</option>
                  <option value="ค่าแรง">ค่าแรง</option>
                  <option value="อื่นๆ">อื่นๆ</option>
                </select>

                <input
                  type="text"
                  placeholder="รายละเอียดรายการย่อย..."
                  value={it.description}
                  onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                  className="flex-grow bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs text-slate-800"
                />

                <div className="flex items-center gap-1 w-full md:w-32">
                  <input
                    type="number"
                    placeholder="ยอดเงิน (บาท)"
                    value={it.amount || ''}
                    onChange={(e) => handleItemChange(idx, 'amount', Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs text-slate-800 text-right font-mono font-bold"
                  />
                  <span className="text-slate-400 text-xs">฿</span>
                </div>

                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(idx)}
                    className="text-rose-600 hover:text-rose-800 p-1 self-end md:self-auto"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-lg text-right text-xs font-bold text-slate-700">
            รวมเงินประมาณการที่ขออนุมัติเบิกสะสมถ้วน:{' '}
            <span className="text-sm font-extrabold font-mono text-indigo-900">
              {items.reduce((s, x) => s + (x.amount || 0), 0).toLocaleString()} ฿
            </span>
          </div>
        </div>

        {/* Bank info Mapping (Readonly) */}
        <div className="col-span-2 bg-indigo-50/20 border border-indigo-100 rounded-xl p-4 space-y-2">
          <span className="text-xs font-bold text-indigo-950 uppercase tracking-widest block">
            🏦 ธนาคารและบัญชีรับเงินของพนักงาน (ดึงคีย์ข้อมูลอัตโนมัติ)
          </span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-slate-500 font-medium block">ธนาคารปลายทาง</span>
              <input
                type="text"
                readOnly
                value={bankName || 'ยังไม่กำหนดธนาคารหลัก'}
                className="w-full mt-1 bg-white border border-slate-250 text-slate-700 font-bold rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <span className="text-slate-500 font-medium block">เลขที่บัญชี</span>
              <input
                type="text"
                readOnly
                value={accountNumber || '-'}
                className="w-full mt-1 bg-white border border-slate-250 text-slate-700 font-mono font-bold rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <span className="text-slate-500 font-medium block">ชื่อในบัญชีเงินโอน</span>
              <input
                type="text"
                readOnly
                value={accountName || '-'}
                className="w-full mt-1 bg-white border border-slate-250 text-slate-700 font-bold rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
        </div>

        {/* Notes (Module 1 Field) */}
        <div className="col-span-2">
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
            หมายเหตุหรือคำอธิบายประกอบการพิจารณาสิทธิ์เพิ่มเติม
          </label>
          <textarea
            placeholder="ป้อนรายละเอียดงาน การประชุม หรือเหตุผลความเร่งด่วนประกอบ..."
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Multi Attachments Field */}
        <div className="col-span-2 space-y-2">
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
            เอกสารแนบประกอบรายการขอเบิกเงิน (Attachments)
          </label>
          <div className="flex flex-col gap-3 p-4 border border-dashed border-slate-300 rounded-xl bg-slate-50/50 justify-center items-center">
            <label className="flex flex-col items-center gap-1 cursor-pointer">
              <Upload className="h-6 w-6 text-indigo-600 mb-1" />
              <span className="text-xs font-bold text-indigo-700">คลิกเลือกภาพ หรือลากรูปภาพมาวาง</span>
              <span className="text-[10px] text-slate-400">รองรับไฟล์ใบเสนอราคา สลิป หรือภาพอื่นๆ</span>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 w-full mt-1">
                {attachments.map((img, idx) => (
                  <div key={idx} className="relative">
                    <img
                      src={img}
                      alt="attachment"
                      className="h-14 w-14 object-cover rounded border border-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(idx)}
                      className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white rounded-full p-0.5 text-[8px]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 text-sm font-semibold pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="border border-slate-300 text-slate-600 px-4 py-2 rounded-xl hover:bg-slate-50 transition"
        >
          ยกเลิก
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-xl shadow-md transition"
        >
          ส่งใบคำขอเบิกเงินสะสม (ADV Submit)
        </button>
      </div>
    </div>
  );
}
