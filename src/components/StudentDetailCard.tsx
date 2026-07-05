import React, { useState, useEffect } from 'react';
import { Student, CallLog } from '../types';
import { getCollectionRef, saveCallLog, saveReminderDoc, fetchStudentCallLogs, sanitizeSMSPhone } from '../firebase';
import { Phone, MessageSquare, Edit3, Clock, AlertCircle, FileText, ChevronRight, User } from 'lucide-react';
import { query, where, getDocs } from 'firebase/firestore';

interface StudentDetailCardProps {
  student: Student;
  allStudents: Student[];
  onEditStudent: (student: Student) => void;
  onSelectStudent: (id: string) => void;
  onOpenSms: (phone: string, name: string) => void;
  onSuccess: (msg: string) => void;
}

export default function StudentDetailCard({
  student,
  allStudents,
  onEditStudent,
  onSelectStudent,
  onOpenSms,
  onSuccess,
}: StudentDetailCardProps) {
  const [remark, setRemark] = useState('');
  const [scheduleTomorrow, setScheduleTomorrow] = useState(false);
  const [logs, setLogs] = useState<CallLog[]>([]);
  const [savingLog, setSavingLog] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Retrieve clean formatted phone details
  const mob = sanitizeSMSPhone(student.MOBILE || student['Mobile No'] || student['CELL #'] || '');
  const wa = sanitizeSMSPhone(student.WHATSAPP || mob);

  // Retrieve family siblings sharing the same family code (except current student)
  const familyCode = (student.search_family || student['FMLY #'] || '').toString().trim();
  const siblings = familyCode
    ? allStudents.filter(s => s.search_family === familyCode && s.id !== student.id)
    : [];

  // Fetch call logs for this student
  useEffect(() => {
    async function loadLogs() {
      setLoadingLogs(true);
      try {
        const studentLogs = await fetchStudentCallLogs(student.id);
        const sorted = (studentLogs as CallLog[]).sort((a, b) => {
          const tA = a.timestamp && typeof a.timestamp === 'number' ? a.timestamp : (a.timestamp && (a.timestamp as any).seconds ? (a.timestamp as any).seconds * 1000 : 0);
          const tB = b.timestamp && typeof b.timestamp === 'number' ? b.timestamp : (b.timestamp && (b.timestamp as any).seconds ? (b.timestamp as any).seconds * 1000 : 0);
          return tB - tA;
        });
        setLogs(sorted);
      } catch (err) {
        console.error('Failed to load logs:', err);
      } finally {
        setLoadingLogs(false);
      }
    }
    loadLogs();
  }, [student.id]);

  // Save call remarks and schedule tomorrow reminders
  const handleSaveRemark = async () => {
    if (!remark.trim()) return;
    setSavingLog(true);
    const now = new Date();
    try {
      const newLog = {
        student_id: student.id,
        remark: remark.trim(),
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString(),
        timestamp: now.getTime(),
      };

      await saveCallLog(newLog);

      if (scheduleTomorrow) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        await saveReminderDoc({
          student_id: student.id,
          student_name: student['STUDENT NAME'],
          phone: mob,
          class_sec: `${student.Class} - ${student.Section}`,
          scheduled_date: tomorrow.toLocaleDateString(),
          status: 'pending',
          timestamp: now.getTime(),
        });
        onSuccess('Remarks logged and reminder set for tomorrow!');
      } else {
        onSuccess('Remarks saved successfully!');
      }

      setRemark('');
      setScheduleTomorrow(false);
      
      // Reload logs list
      const updatedLogs = await fetchStudentCallLogs(student.id);
      setLogs((updatedLogs as CallLog[]).sort((a, b) => {
        const tA = a.timestamp && typeof a.timestamp === 'number' ? a.timestamp : (a.timestamp && (a.timestamp as any).seconds ? (a.timestamp as any).seconds * 1000 : 0);
        const tB = b.timestamp && typeof b.timestamp === 'number' ? b.timestamp : (b.timestamp && (b.timestamp as any).seconds ? (b.timestamp as any).seconds * 1000 : 0);
        return tB - tA;
      }));
    } catch (err) {
      console.error(err);
    } finally {
      setSavingLog(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="bg-[#121B2E] rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/20 overflow-hidden">
        {/* Header Banner - Emerald Theme */}
        <div className="bg-[#0E1524] p-6 flex flex-col sm:flex-row sm:items-center justify-between text-white gap-4 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-emerald-500/10 rounded-full blur-2xl"></div>
          <div>
            <p className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Student Profile</p>
            <h2 className="text-xl font-black uppercase tracking-tight mt-1 text-white">{student['STUDENT NAME']}</h2>
            <p className="text-xs font-bold text-slate-300 mt-1 uppercase italic">Father: {student['FATHER NAME']}</p>
          </div>
          <div className="flex sm:flex-col items-start sm:items-end gap-2.5 z-10">
            <span className="bg-emerald-600/25 border border-emerald-500/30 text-emerald-400 text-xs font-black px-4 py-2 rounded-xl">
              ID: {student.id}
            </span>
            <button
              onClick={() => onEditStudent(student)}
              className="text-[9px] font-black uppercase text-slate-300 hover:text-white border border-slate-700/80 hover:border-slate-600 px-3 py-1.5 rounded-lg hover:bg-slate-800 transition-all flex items-center gap-1 cursor-pointer"
            >
              <Edit3 size={11} />
              Edit Profile
            </button>
          </div>
        </div>

        {/* Action Grid & Call Remarks Form */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[#172237] p-4 rounded-2xl border border-slate-800/60">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-wide">Class</p>
                <p className="text-sm font-extrabold text-white mt-1 uppercase">{student.Class || 'N/A'}</p>
              </div>
              <div className="bg-[#172237] p-4 rounded-2xl border border-slate-800/60">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-wide">Section</p>
                <p className="text-sm font-extrabold text-white mt-1 uppercase">{student.Section || 'N/A'}</p>
              </div>
              <div className="bg-[#172237] p-4 rounded-2xl border border-slate-800/60">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-wide">Mobile Number</p>
                <p className="text-xs font-bold text-slate-200 mt-1">{mob || 'N/A'}</p>
              </div>
              <div className="bg-[#172237] p-4 rounded-2xl border border-slate-800/60">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-wide">WhatsApp Number</p>
                <p className="text-xs font-bold text-slate-200 mt-1">{wa || 'N/A'}</p>
              </div>
            </div>

            {/* Calling & App Triggers */}
            <div className="grid grid-cols-3 gap-2.5 pt-2">
              <a
                href={mob ? `tel:${mob}` : '#'}
                className={`text-center py-4 rounded-2xl font-black text-[10px] uppercase shadow-md transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                  mob 
                    ? 'bg-[#00A86B] hover:bg-[#00C07A] text-white shadow-emerald-950/20' 
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Phone size={14} />
                Call Now
              </a>
              <a
                href={wa ? `https://wa.me/${wa.replace(/\D/g, '').replace(/^0/, '92')}` : '#'}
                target="_blank"
                rel="noreferrer"
                className={`text-center py-4 rounded-2xl font-black text-[10px] uppercase transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                  wa 
                    ? 'bg-slate-800 hover:bg-slate-700 text-white' 
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <MessageSquare size={14} className="text-emerald-400" />
                WhatsApp
              </a>
              <button
                onClick={() => mob && onOpenSms(mob, student['STUDENT NAME'])}
                disabled={!mob}
                className="bg-blue-600 hover:bg-blue-500 text-white text-center py-4 rounded-2xl font-black text-[10px] uppercase flex flex-col items-center justify-center gap-1.5 shadow-md shadow-blue-950/20 transition-all disabled:bg-[#172237] disabled:text-slate-500 disabled:shadow-none cursor-pointer"
              >
                <MessageSquare size={14} />
                Send SMS
              </button>
            </div>
          </div>

          {/* Remarks Logger Form */}
          <div className="bg-[#172237] p-5 rounded-[2rem] border border-slate-800/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 mb-3 pl-1">
                <FileText size={14} className="text-slate-400" />
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Call Remarks Log</p>
              </div>
              <textarea
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="Enter parent meeting response, follow-up remarks, or student feedback..."
                className="w-full bg-[#121B2E] border border-slate-800 rounded-2xl p-4 text-xs font-semibold h-28 text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/85 transition-all resize-none"
              />
              <div className="flex items-center gap-2 mt-3.5 mb-1 pl-1">
                <input
                  type="checkbox"
                  id="rem-tomorrow-check"
                  checked={scheduleTomorrow}
                  onChange={(e) => setScheduleTomorrow(e.target.checked)}
                  className="w-4.5 h-4.5 text-emerald-500 bg-[#121b2d] border-slate-700 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-500"
                />
                <label
                  htmlFor="rem-tomorrow-check"
                  className="text-[10px] font-extrabold text-slate-400 uppercase cursor-pointer select-none"
                >
                  Schedule Call-Back Reminder for Tomorrow
                </label>
              </div>
            </div>
            <button
              onClick={handleSaveRemark}
              disabled={savingLog || !remark.trim()}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white py-4 mt-4 rounded-2xl font-black uppercase text-[10px] shadow-lg shadow-blue-500/15 disabled:shadow-none transition-all flex items-center justify-center cursor-pointer"
            >
              {savingLog ? 'Saving Log...' : 'Submit Call Record'}
            </button>
          </div>
        </div>

        {/* Call Logs History Timeline */}
        <div className="px-6 pb-6 border-t border-slate-800/80 pt-5">
          <p className="text-[9px] font-black text-slate-400 uppercase mb-3 tracking-wider flex items-center gap-1">
            <Clock size={11} />
            Recent Remarks Logs
          </p>
          {loadingLogs ? (
            <div className="text-center py-4 text-slate-400 text-xs font-bold uppercase animate-pulse">
              Loading call logs...
            </div>
          ) : logs.length === 0 ? (
            <p className="text-[10px] text-slate-400 uppercase font-bold pl-1">No call logs registered for this student yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {logs.slice(0, 3).map((l, index) => (
                <div key={index} className="bg-[#172237] p-4 rounded-2xl border-l-4 border-[#00A86B] border border-slate-800/60 shadow-sm flex flex-col justify-between">
                  <p className="text-[9px] font-bold text-slate-200">
                    "{l.remark}"
                  </p>
                  <p className="text-[7.5px] font-black text-[#00A86B] uppercase tracking-widest mt-2">
                    {l.date} • {l.time}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sibling Panel */}
      <div className="bg-[#121B2E] rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/20 overflow-hidden">
        <div className="bg-[#162137]/40 px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <h3 className="text-xs font-black uppercase text-slate-300 tracking-wider flex items-center gap-1.5">
            <User size={14} />
            Siblings / Family Members
          </h3>
          <span className="bg-blue-600/25 border border-blue-500/30 text-blue-400 text-[9px] font-black px-2.5 py-1 rounded-full uppercase">
            Family Code: {familyCode || 'NONE'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#101726]/80 border-b border-slate-800/80">
                <th className="p-3 pl-6 text-[9px] font-black text-slate-400 uppercase tracking-wider">SR NO</th>
                <th className="p-3 text-[9px] font-black text-slate-400 uppercase tracking-wider">Student Name</th>
                <th className="p-3 text-[9px] font-black text-slate-400 uppercase tracking-wider">Father Name</th>
                <th className="p-3 text-[9px] font-black text-slate-400 uppercase tracking-wider">Class/Sec</th>
                <th className="p-3 pr-6 text-[9px] font-black text-slate-400 uppercase tracking-wider text-right font-bold">Contact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {siblings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-slate-500 font-bold uppercase text-[10px]">
                    No registered siblings found sharing this Family Code.
                  </td>
                </tr>
              ) : (
                siblings.map((sib) => {
                  const sPhone = sanitizeSMSPhone(sib.MOBILE || sib['Mobile No'] || '');
                  return (
                    <tr
                      key={sib.id}
                      onClick={() => onSelectStudent(sib.id)}
                      className="hover:bg-[#1a253c]/70 transition-colors cursor-pointer group"
                    >
                      <td className="p-3 pl-6 text-blue-400 font-extrabold text-xs">
                        {sib.id}
                      </td>
                      <td className="p-3 uppercase font-black text-white text-xs group-hover:text-blue-400 transition-colors flex items-center gap-1">
                        {sib['STUDENT NAME']}
                        <ChevronRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-blue-400" />
                      </td>
                      <td className="p-3 uppercase text-slate-300 text-xs font-medium">
                        {sib['FATHER NAME']}
                      </td>
                      <td className="p-3 uppercase text-slate-200 text-xs font-black">
                        {sib.Class} - {sib.Section}
                      </td>
                      <td className="p-3 pr-6 text-right text-slate-300 font-black text-xs">
                        {sPhone}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
