import React from 'react';
import { Student } from '../types';
import { MessageSquare, Eye, UserPlus } from 'lucide-react';

interface StudentListTableProps {
  students: Student[];
  onSelectStudent: (student: Student) => void;
  selectedIds: string[];
  onToggleSelectAll: () => void;
  onToggleSelectRow: (student: Student) => void;
  onOpenSingleSms: (phone: string, name: string) => void;
  onOpenBulkSms: () => void;
  onOpenAllDatabaseSms: () => void;
}

export default function StudentListTable({
  students,
  onSelectStudent,
  selectedIds,
  onToggleSelectAll,
  onToggleSelectRow,
  onOpenSingleSms,
  onOpenBulkSms,
  onOpenAllDatabaseSms,
}: StudentListTableProps) {
  
  const allSelected = students.length > 0 && students.every(s => selectedIds.includes(s.id));

  return (
    <div className="bg-[#121B2E] rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/20 overflow-hidden font-sans">
      <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#162137]/40 flex items-center justify-between">
        <h4 className="text-[9px] font-black uppercase text-slate-400 tracking-wider">
          Student Profiles Directory
        </h4>
        <span className="text-[9px] font-black uppercase text-slate-300 bg-slate-800 px-2.5 py-0.5 rounded-md">
          {students.length} Records
        </span>
      </div>

      {/* Desktop Table View (Hidden on mobile) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#101726]/80 border-b border-slate-800/80">
              <th className="w-12 text-center p-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  className="w-4.5 h-4.5 text-emerald-500 bg-[#121b2d] border-slate-700 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-500"
                />
              </th>
              <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">SR NO</th>
              <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Student Name</th>
              <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Father Name</th>
              <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Class/Sec</th>
              <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Contact Number</th>
              <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Family Code</th>
              <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {students.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-slate-500 font-bold uppercase text-xs">
                  No students found matching current filters.
                </td>
              </tr>
            ) : (
              students.map((student) => {
                const isSelected = selectedIds.includes(student.id);
                const mob = student.MOBILE || student['Mobile No'] || student['CELL #'] || '';
                return (
                  <tr 
                    key={student.id} 
                    onClick={() => onSelectStudent(student)}
                    className="hover:bg-[#1a253c]/70 transition-colors cursor-pointer group"
                  >
                    <td className="text-center p-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelectRow(student)}
                        className="w-4.5 h-4.5 text-emerald-500 bg-[#121b2d] border-slate-700 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-500"
                      />
                    </td>
                    <td className="p-3 text-emerald-400 font-extrabold text-xs">
                      {student.id}
                    </td>
                    <td className="p-3 uppercase font-black text-white text-xs">
                      {student['STUDENT NAME'] || 'N/A'}
                    </td>
                    <td className="p-3 uppercase text-slate-300 text-xs font-medium">
                      {student['FATHER NAME'] || 'N/A'}
                    </td>
                    <td className="p-3 uppercase text-slate-200 text-xs font-bold">
                      {student.Class || 'N/A'} - {student.Section || ''}
                    </td>
                    <td className="p-3 text-slate-300 text-xs font-bold">
                      {mob || 'N/A'}
                    </td>
                    <td className="p-3 text-blue-400 text-xs font-bold">
                      {student.search_family || student['FMLY #'] || 'N/A'}
                    </td>
                    <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onSelectStudent(student)}
                          className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-2 rounded-xl transition-all cursor-pointer"
                          title="View Details"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => onOpenSingleSms(mob, student['STUDENT NAME'])}
                          className="bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-[10px] px-3 py-2 rounded-xl transition-all shadow-md shadow-blue-500/10 flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare size={12} />
                          Send SMS
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile-optimized Card List (Visible on mobile only) */}
      <div className="block md:hidden divide-y divide-slate-800/65 bg-[#121B2E]">
        {students.length === 0 ? (
          <div className="text-center py-10 text-slate-500 font-bold uppercase text-[10px]">
            No students found matching current filters.
          </div>
        ) : (
          students.map((student) => {
            const isSelected = selectedIds.includes(student.id);
            const mob = student.MOBILE || student['Mobile No'] || student['CELL #'] || '';
            return (
              <div
                key={student.id}
                onClick={() => onSelectStudent(student)}
                className={`p-3.5 hover:bg-[#1a253c]/50 transition-colors cursor-pointer flex flex-col gap-2 ${
                  isSelected ? 'bg-emerald-500/5' : ''
                }`}
              >
                {/* Top Row: Checkbox, SR No, Family Code */}
                <div className="flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelectRow(student)}
                      className="w-4 h-4 text-emerald-500 bg-[#121b2d] border-slate-750 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-500"
                    />
                    <span className="text-[9px] font-black uppercase text-slate-400">SR:</span>
                    <span className="text-emerald-400 font-black text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded">
                      {student.id}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="text-[9px] font-black uppercase text-slate-400">Family:</span>
                    <span className="text-blue-400 font-extrabold bg-blue-500/10 px-1.5 py-0.5 rounded">
                      {student.search_family || student['FMLY #'] || 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Middle Info Row: Student Name, Father Name, Class */}
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 bg-[#172237] p-2.5 rounded-xl border border-slate-800/60">
                  <div className="col-span-2">
                    <span className="text-[8px] font-bold uppercase text-slate-400 block tracking-wider leading-none">Student Name</span>
                    <span className="uppercase font-black text-white text-[11px] mt-0.5 block">
                      {student['STUDENT NAME'] || 'N/A'}
                    </span>
                  </div>
                  <div className="mt-1">
                    <span className="text-[8px] font-bold uppercase text-slate-400 block tracking-wider leading-none">Father Name</span>
                    <span className="uppercase text-slate-300 text-[10px] font-semibold block truncate max-w-[120px] mt-0.5">
                      {student['FATHER NAME'] || 'N/A'}
                    </span>
                  </div>
                  <div className="mt-1 text-right">
                    <span className="text-[8px] font-bold uppercase text-slate-400 block tracking-wider leading-none">Class / Sec</span>
                    <span className="uppercase text-slate-200 text-[10px] font-black block mt-0.5">
                      {student.Class || 'N/A'} - {student.Section || ''}
                    </span>
                  </div>
                </div>

                {/* Bottom Row: Contact & Actions */}
                <div className="flex items-center justify-between gap-2 pt-0.5" onClick={(e) => e.stopPropagation()}>
                  <div className="flex flex-col">
                    <span className="text-[8px] font-bold uppercase text-slate-400 leading-none">Contact</span>
                    <span className="text-slate-300 text-[10px] font-bold mt-0.5">{mob || 'N/A'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onSelectStudent(student)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-1.5 rounded-lg transition-all cursor-pointer"
                      title="View Details"
                    >
                      <Eye size={12} />
                    </button>
                    <button
                      onClick={() => onOpenSingleSms(mob, student['STUDENT NAME'])}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-[9px] px-2.5 py-1.5 rounded-lg transition-all shadow-md shadow-blue-500/10 flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare size={10} />
                      Send SMS
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
