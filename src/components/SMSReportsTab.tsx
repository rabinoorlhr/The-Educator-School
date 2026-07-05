import React, { useState, useEffect } from 'react';
import { SMSReport } from '../types';
import { fetchAllSmsReports } from '../firebase';
import { exportSmsReports } from '../utils/reports';
import { Search, FileSpreadsheet, FileText, Calendar, Filter, RefreshCw } from 'lucide-react';

interface SMSReportsTabProps {
  onSuccess: (msg: string) => void;
}

export default function SMSReportsTab({ onSuccess }: SMSReportsTabProps) {
  const [reports, setReports] = useState<SMSReport[]>([]);
  const [filteredReports, setFilteredReports] = useState<SMSReport[]>([]);
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(false);

  // Load sent reports
  const loadReports = async () => {
    setLoading(true);
    try {
      const data = await fetchAllSmsReports();
      setReports(data as SMSReport[]);
      setFilteredReports(data as SMSReport[]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  // Filter list on search or date changes
  useEffect(() => {
    let result = reports;

    if (search.trim()) {
      const term = search.toUpperCase().trim();
      result = result.filter(r => 
        (r.student_name || '').toUpperCase().includes(term) ||
        (r.student_id || '').includes(term) ||
        (r.phone || '').includes(term)
      );
    }

    if (selectedDate) {
      // Parse dates to compare local format e.g. "7/5/2026" or matches ISO yyyy-mm-dd
      const filterDate = new Date(selectedDate).toLocaleDateString();
      result = result.filter(r => r.date === filterDate || r.date === selectedDate);
    }

    setFilteredReports(result);
  }, [search, selectedDate, reports]);

  const handleExport = (format: 'excel' | 'pdf') => {
    if (filteredReports.length === 0) {
      onSuccess('No SMS records available to export.');
      return;
    }
    exportSmsReports(format, filteredReports);
    onSuccess(`SMS ${format === 'excel' ? 'Excel Spreadsheet' : 'PDF Document'} downloaded successfully!`);
  };

  return (
    <div className="space-y-6 font-sans">
      
      {/* Search and export controls card */}
      <div className="bg-[#121B2E] p-5 rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/20 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-black uppercase text-white italic">SMS Sent Reports</h3>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wide mt-0.5">
              Generate history logs of messages pushed to parent handsets
            </p>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={() => handleExport('excel')}
              className="text-[9px] font-black text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-4 py-2.5 rounded-full uppercase border border-emerald-500/20 shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet size={13} />
              Export Excel
            </button>
            <button
              onClick={() => handleExport('pdf')}
              className="text-[9px] font-black text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 px-4 py-2.5 rounded-full uppercase border border-blue-500/20 shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <FileText size={13} />
              Export PDF
            </button>
            <button
              onClick={loadReports}
              disabled={loading}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-full transition-all disabled:opacity-50 cursor-pointer"
              title="Refresh logs"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-[#172237] border border-slate-800 rounded-2xl px-4 py-1.5 flex items-center gap-2">
            <Search size={14} className="text-slate-400" />
            <input
              type="text"
              placeholder="SEARCH BY NAME, ID OR PHONE..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-xs font-bold text-white w-full outline-none placeholder-slate-500 uppercase"
            />
          </div>

          <div className="bg-[#172237] border border-slate-800 rounded-2xl px-4 py-1.5 flex items-center gap-2">
            <Calendar size={14} className="text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-bold text-white w-full outline-none select-none"
              style={{ colorScheme: 'dark' }}
            />
          </div>

          <button
            onClick={() => { setSearch(''); setSelectedDate(''); }}
            className="text-[9px] font-black text-slate-300 bg-slate-800 hover:bg-slate-700 py-3 rounded-2xl uppercase tracking-wider transition-all cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Reports Table Card */}
      <div className="bg-[#121B2E] rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/20 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#101726]/80 border-b border-slate-800/80">
                <th className="p-3.5 pl-6 text-[9.5px] font-black text-slate-400 uppercase tracking-wider">Date/Time</th>
                <th className="p-3.5 text-[9.5px] font-black text-slate-400 uppercase tracking-wider">SR NO</th>
                <th className="p-3.5 text-[9.5px] font-black text-slate-400 uppercase tracking-wider">Recipient Name</th>
                <th className="p-3.5 text-[9.5px] font-black text-slate-400 uppercase tracking-wider">Class/Sec</th>
                <th className="p-3.5 text-[9.5px] font-black text-slate-400 uppercase tracking-wider">Phone No</th>
                <th className="p-3.5 text-[9.5px] font-black text-slate-400 uppercase tracking-wider">Message Content</th>
                <th className="p-3.5 pr-6 text-[9.5px] font-black text-slate-400 uppercase tracking-wider text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-slate-500 font-bold uppercase text-xs animate-pulse">
                    Loading SMS Log Reports...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-slate-500 font-bold uppercase text-xs">
                    No matching SMS logs registered.
                  </td>
                </tr>
              ) : (
                filteredReports.map((report, idx) => (
                  <tr key={idx} className="hover:bg-[#1a253c]/70 transition-colors">
                    <td className="p-3.5 pl-6 text-slate-400 text-[10.5px] font-extrabold whitespace-nowrap">
                      {report.date} • {report.time}
                    </td>
                    <td className="p-3.5 text-blue-400 text-xs font-black">
                      {report.student_id}
                    </td>
                    <td className="p-3.5 text-white text-xs font-bold uppercase">
                      {report.student_name}
                    </td>
                    <td className="p-3.5 text-slate-300 text-xs font-semibold uppercase whitespace-nowrap">
                      {report.class_sec}
                    </td>
                    <td className="p-3.5 text-slate-300 text-xs font-bold font-mono">
                      {report.phone}
                    </td>
                    <td className="p-3.5 text-slate-400 text-xs font-medium max-w-xs truncate" title={report.message}>
                      {report.message}
                    </td>
                    <td className="p-3.5 pr-6 text-right whitespace-nowrap">
                      <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[9px] font-black px-2.5 py-1 rounded-full uppercase">
                        {report.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
