import React, { useState } from 'react';
import { Lock, CheckSquare, Square, ThumbsUp, ThumbsDown, CheckCircle, ShieldAlert } from 'lucide-react';
import { AdvRequest, SystemConfig } from '../types';

interface BatchApprovalsProps {
  systemConfigs: SystemConfig;
  advRequests: AdvRequest[];
  onBatchAction: (action: 'approve' | 'reject', selectedIds: string[], approverName: string) => void;
  onIndividualAction: (id: string, action: 'approve' | 'reject', approverName: string) => void;
  addLog: (type: 'LINE' | 'Sheets' | 'System', msg: string, details?: string) => void;
}

export default function BatchApprovals({
  systemConfigs,
  advRequests,
  onBatchAction,
  onIndividualAction,
  addLog
}: BatchApprovalsProps) {
  const [pinCode, setPinCode] = useState('');
  const [unlockedApprover, setUnlockedApprover] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const pendingRequests = advRequests.filter(req => req.status === 'pending_approval');

  const handleUnlock = () => {
    if (pinCode.length !== 6) {
      alert('กรุณากรอกรหัส PIN 6 หลัก');
      return;
    }

    const matchedApprover = systemConfigs.approvers.find(appr => appr.pin === pinCode);
    if (matchedApprover) {
      setUnlockedApprover(matchedApprover.name);
      addLog('System', `ผู้อนุมัติยืนยันตัวตนสำเร็จ: ${matchedApprover.name}`, `ผ่าน PIN ตรวจสอบความปลอดภัยคีย์ตรง`);
      setPinCode('');
    } else if (pinCode === systemConfigs.execPin) {
      setUnlockedApprover('ผู้บริหารสูงสุด (Master)');
      addLog('System', `ผู้อนุมัติยืนยันตัวตนระดับ Master สำเร็จ`, `รหัสผ่านตรงคลังตรวจสอบ`);
      setPinCode('');
    } else {
      alert('รหัส PIN ผู้อนุมัติไม่ถูกต้อง');
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === pendingRequests.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingRequests.map(r => r.id));
    }
  };

  const handleBatchApprove = () => {
    if (!unlockedApprover) return;
    if (selectedIds.length === 0) {
      alert('กรุณาเลือกรายการใบคำขอที่ต้องการอนุมัติร่วมกัน');
      return;
    }
    onBatchAction('approve', selectedIds, unlockedApprover);
    setSelectedIds([]);
  };

  const handleBatchReject = () => {
    if (!unlockedApprover) return;
    if (selectedIds.length === 0) {
      alert('กรุณาเลือกรายการใบคำขอที่ต้องการปฏิเสธร่วมกัน');
      return;
    }
    if (confirm(`คุณต้องการปฏิเสธคำขอที่เลือก ${selectedIds.length} รายการ ใช่หรือไม่?`)) {
      onBatchAction('reject', selectedIds, unlockedApprover);
      setSelectedIds([]);
    }
  };

  return (
    <div id="batch-approvals-component" className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-slate-900">พิจารณาเห็นชอบแบบกลุ่ม (Executive Batch approval Terminal)</h2>
        <p className="text-xs text-slate-500 mt-1">
          ระบบอนุมัติสำหรับผู้บริหารระดับสูง ยืนยันตัวตนครั้งเดียวผ่าน PIN ปิดสลิปกลุ่ม (Batch Process) ได้ในคลิกเดียว
        </p>
      </div>

      {/* Security PIN Gate */}
      {!unlockedApprover ? (
        <div className="bg-slate-50 border border-slate-150 p-6 rounded-2xl text-center space-y-4 max-w-sm mx-auto">
          <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-full w-max mx-auto">
            <Lock className="h-6 w-6 text-indigo-700" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">กรุณาคีย์ PIN ยืนยันตัวตนผู้บริหารเพื่อเข้าสู่ Dashboard</h3>
            <p className="text-[10px] text-slate-400 mt-1">ป้อนรหัส 6 หลักของคุณโดยตรงเพื่อเช็คชื่อผู้อนุมัติอัตโนมัติ</p>
          </div>

          <div className="space-y-2">
            <input
              type="password"
              maxLength={6}
              placeholder="••••••"
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
              className="w-full text-center text-xl font-bold tracking-[0.4em] bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-950 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <button
              onClick={handleUnlock}
              className="w-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-2.5 shadow-sm transition"
            >
              ปลดล็อก Dashboard สิทธิ์
            </button>
          </div>

          <div className="text-[10px] bg-amber-50 rounded p-2 text-amber-800 leading-relaxed font-semibold">
            ทดสอบ Sandbox: คีย์ 111111 (คุณสมชาย) หรือ 222222 (คุณปิยะพันธ์)
          </div>
        </div>
      ) : (
        /* Executive Dashboard is unlocked */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-emerald-50/50 border border-emerald-100 rounded-xl p-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-emerald-600" />
              <div>
                <span className="text-xs text-slate-500 block">ยินดีต้อนรับผู้บริหารระดับสูงฝ่ายอนุมัติสิทธิ์</span>
                <span className="text-sm font-bold text-slate-900">คุณ {unlockedApprover}</span>
              </div>
            </div>
            <button
              onClick={() => {
                setUnlockedApprover(null);
                setSelectedIds([]);
              }}
              className="text-xs text-slate-600 hover:text-rose-600 border border-slate-200 bg-white rounded-lg px-2.5 py-1.5 font-bold transition"
            >
              ล็อกสิทธิ์รักษาความปลอดภัยอีกครั้ง
            </button>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="py-20 text-center text-slate-400 font-medium">
              🎉 ไม่มีคำขอเบิกเงินทดรองจ่าย (ADV) ที่รอคุณอนุมัติในเวลานี้
            </div>
          ) : (
            <div className="space-y-4">
              {/* Batch Tools Toolbar */}
              <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-150 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleToggleSelectAll}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-600 transition"
                  >
                    {selectedIds.length === pendingRequests.length ? (
                      <CheckSquare className="h-4 w-4 text-indigo-600" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400" />
                    )}
                    <span>เลือกบิลทั้งหมด ({selectedIds.length} / {pendingRequests.length} ใบงาน)</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    onClick={handleBatchReject}
                    disabled={selectedIds.length === 0}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold shadow-sm flex items-center gap-1.5 transition disabled:opacity-40 select-none"
                  >
                    <ThumbsDown className="h-4 w-4" /> ปฏิเสธกลุ่มสะสมที่เลือก
                  </button>
                  <button
                    onClick={handleBatchApprove}
                    disabled={selectedIds.length === 0}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md flex items-center gap-1.5 transition disabled:opacity-40 select-none"
                  >
                    <ThumbsUp className="h-4 w-4" /> อนุมัติกลุ่มบิลย่อยที่เลือก
                  </button>
                </div>
              </div>

              {/* Table of pending requests */}
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-650 font-bold uppercase text-xs border-b border-slate-200">
                      <th className="py-3 px-4 w-10 text-center">เลือก</th>
                      <th className="py-3 px-4">เลขที่เอกสาร</th>
                      <th className="py-3 px-4">วันที่ทำคำขอ</th>
                      <th className="py-3 px-4">ผู้เบิกเงิน / แผนก</th>
                      <th className="py-3 px-4">โครงการที่เกี่ยวข้อง</th>
                      <th className="py-3 px-4 text-right">ยอดเงินเบิกสะสม</th>
                      <th className="py-3 px-4 text-center">เห็นชอบคนเดียว</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {pendingRequests.map(req => {
                      const isSelected = selectedIds.includes(req.id);
                      return (
                        <tr key={req.id} className="hover:bg-slate-50/50">
                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleSelect(req.id)}
                              className="text-slate-600 hover:text-indigo-600 transition"
                            >
                              {isSelected ? (
                                <CheckSquare className="h-4 w-4 text-indigo-600" />
                              ) : (
                                <Square className="h-4 w-4 text-slate-400" />
                              )}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{req.id}</td>
                          <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">{req.requestDate}</td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-800 block">{req.employeeName}</span>
                            <span className="text-[10px] text-slate-400 mt-0.2">ฝ่ายงานวิศวกรรม</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-slate-700 block max-w-xs truncate">{req.project}</span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-slate-905 font-mono">
                            {req.totalAmount.toLocaleString()} ฿
                          </td>
                          <td className="py-3.5 px-4 text-center space-x-1.5 whitespace-nowrap">
                            <button
                              onClick={() => {
                                if (confirm(`คุณต้องการปฏิเสธบิลเดี่ยว ${req.id} หรือไม่?`)) {
                                  onIndividualAction(req.id, 'reject', unlockedApprover);
                                }
                              }}
                              className="px-2 py-1 bg-rose-50 text-rose-700 font-bold border border-rose-100 rounded hover:bg-rose-100 transition"
                            >
                              ปฏิเสธ
                            </button>
                            <button
                              onClick={() => onIndividualAction(req.id, 'approve', unlockedApprover)}
                              className="px-2 py-1 bg-emerald-50 text-emerald-800 font-bold border border-emerald-100 rounded hover:bg-emerald-100 transition"
                            >
                              อนุมัติ
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
