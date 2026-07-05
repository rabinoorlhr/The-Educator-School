import React, { useState, useEffect } from 'react';
import { Student, CallLog, Reminder } from './types';
import { 
  fetchAllStudents, 
  fetchAllCallLogs, 
  fetchAllReminders, 
  updateReminderStatus, 
  validateConnection,
  getCollectionRef
} from './firebase';
import { 
  exportToExcelBackup, 
  exportCallLogsReport, 
  parseAndImportStudents 
} from './utils/reports';
import { onSnapshot, query, limit } from 'firebase/firestore';

// Sub-components
import LoginScreen from './components/LoginScreen';
import StudentListTable from './components/StudentListTable';
import StudentDetailCard from './components/StudentDetailCard';
import SMSModal from './components/SMSModal';
import SMSReportsTab from './components/SMSReportsTab';
import AddEditStudentModal from './components/AddEditStudentModal';

// Icons
import { 
  Phone, 
  MessageSquare, 
  Search, 
  Plus, 
  FileSpreadsheet, 
  FileDown, 
  LogOut, 
  RefreshCw, 
  Check, 
  Clock, 
  Smartphone, 
  LayoutDashboard, 
  FileText, 
  Wifi, 
  Battery, 
  Maximize2, 
  Minimize2,
  ChevronLeft,
  CalendarCheck,
  Award,
  Database
} from 'lucide-react';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return localStorage.getItem('educators_session') === 'active';
  });

  // App mode: standard full screen web vs simulated Android device preview
  const [isSimulatedMobile, setIsSimulatedMobile] = useState(false);

  // Core database lists
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);

  // Search/Filter states
  const [searchWord, setSearchWord] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');

  // Multi-select state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // UI Navigation Tabs
  // 'search' = main students list; 'reminders' = follow-ups; 'sms_reports' = sms delivery report logs
  const [currentTab, setCurrentTab] = useState<'search' | 'reminders' | 'sms_reports'>('search');

  // Overlay states
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isSmsModalOpen, setIsSmsModalOpen] = useState(false);
  const [smsSelectedStudents, setSmsSelectedStudents] = useState<Student[]>([]);
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);

  // File import state
  const [importingMsg, setImportingMsg] = useState('');
  const [isImportingError, setIsImportingError] = useState(false);

  // Stats Counters
  const [countToday, setCountToday] = useState(0);
  const [countYesterday, setCountYesterday] = useState(0);

  // Toast
  const [toastMsg, setToastMsg] = useState('');
  const [toastBg, setToastBg] = useState('bg-slate-800');

  // Database status/errors
  const [dbError, setDbError] = useState<string | null>(null);

  // Real-time local clock
  const [localTime, setLocalTime] = useState('');

  // Validate connection and listen on startup
  useEffect(() => {
    validateConnection();

    // Clock update
    const updateTime = () => {
      const now = new Date();
      setLocalTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);

    return () => clearInterval(timer);
  }, []);

  // Set up snapshot listeners for real-time student and logs synchronization
  useEffect(() => {
    if (!isLoggedIn) return;

    // Listen to contacts
    const unsubContacts = onSnapshot(query(getCollectionRef('contacts'), limit(1000)), (snap) => {
      const list: Student[] = [];
      snap.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() } as Student);
      });
      setStudents(list);
      setDbError(null);
    }, (error) => {
      console.error("Contacts onSnapshot error:", error);
      setDbError(`Contacts sync issue: ${error.message || 'Permission denied'}. Running in local/offline fallback mode.`);
    });

    // Listen to logs
    const unsubLogs = onSnapshot(getCollectionRef('logs'), (snap) => {
      const list: CallLog[] = [];
      snap.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() } as CallLog);
      });
      const sorted = list.sort((a, b) => {
        const tA = a.timestamp && typeof a.timestamp === 'number' ? a.timestamp : (a.timestamp && (a.timestamp as any).seconds ? (a.timestamp as any).seconds * 1000 : 0);
        const tB = b.timestamp && typeof b.timestamp === 'number' ? b.timestamp : (b.timestamp && (b.timestamp as any).seconds ? (b.timestamp as any).seconds * 1000 : 0);
        return tB - tA;
      });
      setCallLogs(sorted);
      calculateStats(sorted);
    }, (error) => {
      console.error("Logs onSnapshot error:", error);
    });

    // Listen to reminders
    const unsubReminders = onSnapshot(getCollectionRef('reminders'), (snap) => {
      const list: Reminder[] = [];
      snap.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() } as Reminder);
      });
      setReminders(list);
    }, (error) => {
      console.error("Reminders onSnapshot error:", error);
    });

    return () => {
      unsubContacts();
      unsubLogs();
      unsubReminders();
    };
  }, [isLoggedIn]);

  // Calculate today vs yesterday phone call statistics
  const calculateStats = (logsList: CallLog[]) => {
    const todayStr = new Date().toLocaleDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toLocaleDateString();

    let today = 0;
    let yest = 0;
    logsList.forEach(l => {
      if (l.date === todayStr) today++;
      if (l.date === yesterdayStr) yest++;
    });
    setCountToday(today);
    setCountYesterday(yest);
  };

  // Dynamically run local client search & class filtering
  useEffect(() => {
    let list = students;

    // Filter by class if selected
    if (selectedClass !== 'ALL') {
      list = list.filter(s => String(s.Class || '').toUpperCase() === selectedClass.toUpperCase());
    }

    // Filter by search keyword (SR NO, Name, Father)
    if (searchWord.trim()) {
      const word = searchWord.toUpperCase().trim();
      list = list.filter(s => 
        String(s.id || '').toUpperCase().includes(word) ||
        String(s['STUDENT NAME'] || '').toUpperCase().includes(word) ||
        String(s['FATHER NAME'] || '').toUpperCase().includes(word) ||
        String(s.search_family || '').toUpperCase().includes(word)
      );
    }

    setFilteredStudents(list);
  }, [searchWord, selectedClass, students]);

  // Generate unique list of classes dynamically from student profiles
  const availableClasses = React.useMemo(() => {
    const classes = new Set<string>();
    students.forEach(s => {
      if (s.Class !== undefined && s.Class !== null) {
        classes.add(String(s.Class).toUpperCase());
      }
    });
    return Array.from(classes).sort();
  }, [students]);

  // Handle Login
  const handleLogin = () => {
    setIsLoggedIn(true);
    localStorage.setItem('educators_session', 'active');
    triggerToast('Logged in successfully!', 'bg-emerald-600');
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem('educators_session');
  };

  // Trigger popup toasts
  const triggerToast = (msg: string, bgClass = 'bg-slate-800') => {
    setToastMsg(msg);
    setToastBg(bgClass);
    setTimeout(() => setToastMsg(''), 3500);
  };

  // Toggle rows selection for checkboxes in table
  const handleToggleSelectAll = () => {
    const visibleIds = filteredStudents.map(s => s.id);
    const allSelected = visibleIds.every(id => selectedIds.includes(id));

    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleToggleSelectRow = (student: Student) => {
    setSelectedIds(prev => 
      prev.includes(student.id) 
        ? prev.filter(id => id !== student.id) 
        : [...prev, student.id]
    );
  };

  // File import logic
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportingMsg('Reading spreadsheet...');
    setIsImportingError(false);

    try {
      const count = await parseAndImportStudents(file, (msg, isErr) => {
        setImportingMsg(msg);
        if (isErr) setIsImportingError(true);
      });
      if (count > 0) {
        triggerToast(`Successfully imported ${count} students!`, 'bg-emerald-600');
        setTimeout(() => setImportingMsg(''), 3000);
      }
    } catch (err) {
      console.error(err);
      setIsImportingError(true);
    }
  };

  // Active call callback remind lists
  const activeReminders = reminders.filter(r => {
    const todayStr = new Date().toLocaleDateString();
    return r.scheduled_date === todayStr && r.status !== 'done';
  });

  // Action Triggers for SMS Modals
  const openSingleSMS = (phone: string, name: string) => {
    const tempStudent: Student = {
      id: 'single',
      'STUDENT NAME': name,
      'FATHER NAME': '',
      Class: '',
      Section: '',
      MOBILE: phone
    };
    setSmsSelectedStudents([tempStudent]);
    setIsSmsModalOpen(true);
  };

  const openBulkSMS = () => {
    const targetStudents = students.filter(s => selectedIds.includes(s.id));
    if (targetStudents.length === 0) {
      triggerToast('Please select at least one student first!', 'bg-amber-600');
      return;
    }
    setSmsSelectedStudents(targetStudents);
    setIsSmsModalOpen(true);
  };

  const openAllDatabaseSMS = () => {
    const targetStudents = students.filter(s => s.MOBILE);
    if (targetStudents.length === 0) {
      triggerToast('No database student contacts found with valid numbers!', 'bg-amber-600');
      return;
    }
    setSmsSelectedStudents(targetStudents);
    setIsSmsModalOpen(true);
  };

  // Mark reminder cleared
  const handleMarkReminderDone = async (id: string) => {
    try {
      await updateReminderStatus(id, 'done');
      triggerToast('Reminder cleared!', 'bg-emerald-600');
    } catch (err) {
      console.error(err);
    }
  };

  // Trigger editing existing profile
  const handleTriggerEdit = (student: Student) => {
    setStudentToEdit(student);
    setIsAddEditModalOpen(true);
  };

  const handleTriggerAdd = () => {
    setStudentToEdit(null);
    setIsAddEditModalOpen(true);
  };

  // Main UI Render
  if (!isLoggedIn) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // Dashboard content renderer based on active tab
  const renderTabContent = () => {
    switch (currentTab) {
      case 'reminders':
        return (
          <div className="space-y-4">
            <div className="bg-amber-500/5 border border-amber-500/20 p-6 rounded-3xl space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-black text-amber-400 uppercase tracking-wider flex items-center gap-2">
                    <span>📅 Today's Scheduled Call-Back Reminders</span>
                    <span className="bg-amber-500 text-white text-[10px] px-2.5 py-0.5 rounded-full font-black">
                      {activeReminders.length}
                    </span>
                  </h3>
                  <p className="text-[10px] font-bold text-amber-500/80 uppercase mt-0.5">
                    Actionable parents follow-ups logged yesterday
                  </p>
                </div>
              </div>

              {activeReminders.length === 0 ? (
                <div className="bg-[#121B2E] p-6 rounded-2xl text-center border border-slate-800 text-slate-400 font-bold uppercase text-xs">
                  No reminders scheduled for today!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
                  {activeReminders.map(r => (
                    <div 
                      key={r.id} 
                      className="bg-[#121B2E] p-4 rounded-2xl border border-amber-500/10 shadow-sm flex justify-between items-center gap-4 hover:border-amber-500/25 transition-all"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-[8px] font-black text-amber-400 uppercase">
                          ID: {r.student_id} | {r.class_sec}
                        </p>
                        <p className="text-sm font-black uppercase text-white truncate mt-0.5">
                          {r.student_name}
                        </p>
                        <p className="text-[10.5px] font-bold text-slate-400 mt-0.5">
                          Phone: {r.phone}
                        </p>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <a 
                          href={`tel:${r.phone}`} 
                          onClick={() => handleMarkReminderDone(r.id)} 
                          className="bg-[#00A86B] hover:bg-[#00C07A] text-white px-3.5 py-2 rounded-xl text-[9.5px] font-black uppercase shadow-sm flex items-center gap-1 cursor-pointer"
                        >
                          <Phone size={11} />
                          Call
                        </a>
                        <button 
                          onClick={() => handleMarkReminderDone(r.id)} 
                          className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2 rounded-xl text-[9.5px] font-black uppercase transition-all cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );

      case 'sms_reports':
        return <SMSReportsTab onSuccess={(msg) => triggerToast(msg, 'bg-blue-600')} />;

      case 'search':
      default:
        return (
          <div className="space-y-6">
            {/* Today's reminders ribbon shortcut */}
            {activeReminders.length > 0 && (
              <div 
                onClick={() => setCurrentTab('reminders')}
                className="bg-amber-500/5 hover:bg-amber-500/10 border border-amber-500/20 p-4 rounded-3xl flex items-center justify-between cursor-pointer transition-all animate-pulse"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">📅</span>
                  <div>
                    <p className="text-xs font-black text-amber-400 uppercase leading-none">
                      Today's Scheduled Call Reminders are Ready!
                    </p>
                    <p className="text-[9px] font-bold text-amber-500/80 uppercase mt-0.5">
                      You have {activeReminders.length} pending parents call list to follow up
                    </p>
                  </div>
                </div>
                <span className="text-amber-300 font-black text-[10px] uppercase bg-amber-500/20 px-3.5 py-1.5 rounded-full">
                  Open
                </span>
              </div>
            )}

            {/* Unified Sticky Search & Class Filter & SMS Actions Control Panel */}
            <div className="sticky top-0 z-20 -mx-1 px-1 bg-[#0B0F19]/95 backdrop-blur-md pb-3 pt-0.5 space-y-3">
              <div className="bg-[#121B2E] rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/30 p-4 sm:p-4.5 space-y-3.5">
                {/* Row 1: Search & Class Filter */}
                <div className="flex flex-col sm:flex-row gap-3">
                  {/* Text search */}
                  <div className="flex-1 bg-[#172237] border border-slate-800/60 rounded-2xl px-4 py-2.5 flex items-center gap-3 transition-all focus-within:border-emerald-500/60 focus-within:bg-[#1c2942] focus-within:ring-2 focus-within:ring-emerald-500/10">
                    <Search size={15} className="text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search by SR No, Name, or Father Name..."
                      value={searchWord}
                      onChange={(e) => setSearchWord(e.target.value)}
                      className="bg-transparent text-[11px] sm:text-xs font-bold text-white w-full outline-none placeholder-slate-550 uppercase"
                    />
                    {searchWord && (
                      <button 
                        onClick={() => setSearchWord('')} 
                        className="text-[9px] font-black uppercase text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-full transition-all cursor-pointer"
                      >
                        clear
                      </button>
                    )}
                  </div>

                  {/* Class selector */}
                  <div className="w-full sm:w-52 bg-[#172237] border border-slate-800/60 rounded-2xl px-4 py-2.5 flex items-center gap-2.5 transition-all focus-within:border-emerald-500/60 focus-within:bg-[#1c2942] focus-within:ring-2 focus-within:ring-emerald-500/10 relative">
                    <span className="text-slate-400 text-[10px] font-black uppercase whitespace-nowrap">Class:</span>
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="bg-transparent text-[10px] font-black text-slate-200 w-full outline-none cursor-pointer uppercase appearance-none pr-4"
                    >
                      <option value="ALL" className="bg-[#121B2E] text-slate-200">All Classes</option>
                      {availableClasses.map(c => (
                        <option key={c} value={c} className="bg-[#121B2E] text-slate-200">{c}</option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-400">
                      <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                    </div>
                  </div>
                </div>

                {/* Row 2: SMS Actions, Count, and Select All checkbox */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {/* Select All Checkbox */}
                    <label className="flex items-center gap-2.5 cursor-pointer bg-[#172237] hover:bg-[#1e2c47] border border-slate-800/60 px-3.5 py-1.5 rounded-xl select-none transition-all">
                      <input
                        type="checkbox"
                        checked={filteredStudents.length > 0 && filteredStudents.every(s => selectedIds.includes(s.id))}
                        onChange={handleToggleSelectAll}
                        className="w-4 h-4 text-emerald-500 bg-[#121b2d] border-slate-750 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-500"
                      />
                      <span className="text-[9.5px] font-black uppercase text-slate-300">
                        Select All ({filteredStudents.length})
                      </span>
                    </label>

                    {/* Selected Indicator badge */}
                    {selectedIds.length > 0 && (
                      <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider shadow-sm">
                        Selected: {selectedIds.length}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={openBulkSMS}
                      disabled={selectedIds.length === 0}
                      className={`flex-1 sm:flex-initial text-[9.5px] font-black uppercase px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 ${
                        selectedIds.length > 0
                          ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer hover:shadow-lg hover:shadow-blue-500/20'
                          : 'bg-[#172237] text-slate-500 cursor-not-allowed border border-slate-800/60'
                      }`}
                    >
                      <MessageSquare size={11} />
                      Bulk SMS ({selectedIds.length})
                    </button>

                    <button
                      onClick={openAllDatabaseSMS}
                      className="flex-1 sm:flex-initial bg-[#00A86B] hover:bg-[#00C07A] text-white text-[9.5px] font-black uppercase px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-500/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Database size={11} />
                      All SMS (DB)
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Sibling card overlay OR full list */}
            {selectedStudent ? (
              <div className="space-y-4">
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2.5 rounded-2xl text-[9px] font-black uppercase transition-all flex items-center gap-1.5 shadow-md shadow-[#0a0f1b]/40 cursor-pointer"
                >
                  <ChevronLeft size={12} />
                  Back to All Students list
                </button>
                <StudentDetailCard
                  student={selectedStudent}
                  allStudents={students}
                  onEditStudent={handleTriggerEdit}
                  onSelectStudent={(id) => {
                    const found = students.find(s => s.id === id);
                    if (found) setSelectedStudent(found);
                  }}
                  onOpenSms={openSingleSMS}
                  onSuccess={(msg) => triggerToast(msg, 'bg-emerald-600')}
                />
              </div>
            ) : (
              <StudentListTable
                students={filteredStudents}
                onSelectStudent={(s) => setSelectedStudent(s)}
                selectedIds={selectedIds}
                onToggleSelectAll={handleToggleSelectAll}
                onToggleSelectRow={handleToggleSelectRow}
                onOpenSingleSms={openSingleSMS}
                onOpenBulkSms={openBulkSMS}
                onOpenAllDatabaseSms={openAllDatabaseSMS}
              />
            )}
          </div>
        );
    }
  };

  return (
    <div className={`min-h-screen bg-slate-950 flex items-center justify-center font-sans ${isSimulatedMobile ? 'p-6 sm:p-12' : ''}`}>
      
      {/* Dynamic Toast Notifier */}
      {toastMsg && (
        <div className={`fixed bottom-6 right-6 px-5 py-3.5 rounded-2xl text-xs font-black text-white ${toastBg} shadow-2xl z-[200] border border-white/10 animate-bounce flex items-center gap-2 uppercase tracking-wide`}>
          <Check size={14} />
          {toastMsg}
        </div>
      )}

      {/* Simulated Android container OR normal Fullscreen View */}
      <div className={`bg-slate-950 shadow-2xl text-slate-100 transition-all duration-300 relative ${
        isSimulatedMobile 
          ? 'w-[410px] h-[850px] rounded-[3.2rem] border-[12px] border-slate-900 overflow-hidden flex flex-col justify-between shadow-slate-950/90 ring-1 ring-emerald-500/20' 
          : 'w-full h-screen max-h-screen overflow-hidden flex flex-col justify-between bg-[#0B0F19]'
      }`}>
        
        {/* Simulated mobile phone assets */}
        {isSimulatedMobile && (
          <>
            {/* Speaker hole */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-28 h-5 bg-slate-950 rounded-full z-50 flex items-center justify-center">
              <div className="w-12 h-1 bg-slate-800 rounded-full"></div>
            </div>
            
            {/* Android Screen StatusBar */}
            <div className="bg-[#11192A] h-10 px-6 flex justify-between items-center text-white text-[10px] font-black uppercase tracking-wider select-none shrink-0 pt-3">
              <div className="flex items-center gap-1.5">
                <span className="text-emerald-400 font-extrabold italic">E</span>
                <span className="text-slate-200">The Educators</span>
              </div>
              <div className="flex items-center gap-2">
                <span>{localTime}</span>
                <Wifi size={11} className="text-emerald-400" />
                <Battery size={11} className="text-emerald-400" />
              </div>
            </div>
          </>
        )}

        {/* Real App Dashboard Container */}
        <div className={`flex-1 flex flex-col bg-[#0B0F19] overflow-hidden ${isSimulatedMobile ? 'max-h-[740px]' : 'h-full'}`}>
          
          {/* Main Dashboard Header */}
          <header className="bg-[#121B2E] px-4 sm:px-6 py-3.5 flex justify-between items-center border-b border-slate-800/80 sticky top-0 z-40 shadow-lg shadow-slate-950/20">
            <div className="flex items-center gap-2.5">
              <div className="bg-[#00A86B] p-2 sm:p-2.5 rounded-2xl text-white font-black italic shadow-lg shadow-emerald-500/20">
                E
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-black leading-none uppercase text-white tracking-tight">The Educators</h2>
                <span className="text-[8px] sm:text-[9px] font-black text-[#00A86B] uppercase tracking-widest mt-1 block">
                  Management Client
                </span>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap justify-end">
              <button 
                onClick={handleTriggerAdd}
                className="text-[8px] sm:text-[9px] font-black text-white bg-[#00A86B] hover:bg-[#00C07A] px-4 py-2.5 rounded-full uppercase tracking-wider shadow-lg shadow-emerald-500/10 transition-all cursor-pointer"
              >
                + Register
              </button>
              <button 
                onClick={() => exportToExcelBackup(students, callLogs)}
                className="text-[8px] sm:text-[9px] font-black text-[#EE9A09] bg-[#EE9A09]/5 border border-[#EE9A09]/30 px-4 py-2.5 rounded-full uppercase tracking-wider hover:bg-[#EE9A09]/15 transition-all cursor-pointer"
              >
                Backup
              </button>
              <button 
                onClick={() => exportCallLogsReport('excel', callLogs, students)}
                className="text-[8px] sm:text-[9px] font-black text-[#10B981] bg-[#10B981]/5 border border-[#10B981]/30 px-4 py-2.5 rounded-full uppercase tracking-wider hover:bg-[#10B981]/15 transition-all cursor-pointer"
              >
                Logs Excel
              </button>
              <button 
                onClick={() => exportCallLogsReport('pdf', callLogs, students)}
                className="text-[8px] sm:text-[9px] font-black text-[#3B82F6] bg-[#3B82F6]/5 border border-[#3B82F6]/30 px-4 py-2.5 rounded-full uppercase tracking-wider hover:bg-[#3B82F6]/15 transition-all cursor-pointer"
              >
                Logs PDF
              </button>
              
              {/* Layout Switcher (Fullscreen vs simulated mobile device wrapper) */}
              <button
                onClick={() => setIsSimulatedMobile(!isSimulatedMobile)}
                className="hidden lg:flex p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-full transition-all cursor-pointer"
                title={isSimulatedMobile ? 'Switch to fullscreen Web' : 'Switch to Android mobile layout'}
              >
                {isSimulatedMobile ? <Maximize2 size={11} /> : <Minimize2 size={11} />}
              </button>

              <button 
                onClick={handleLogout}
                className="text-[8px] sm:text-[9px] font-black text-[#EF4444] bg-[#EF4444]/5 border border-[#EF4444]/30 px-4 py-2.5 rounded-full uppercase tracking-wider hover:bg-[#EF4444]/15 transition-all flex items-center gap-1 cursor-pointer"
              >
                <LogOut size={10} />
                Logout
              </button>
            </div>
          </header>

          {/* Database connection/permission status banner */}
          {dbError && (
            <div className="bg-amber-950/40 border-b border-amber-500/20 px-6 py-2.5 flex items-center justify-between text-amber-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider gap-4">
              <span className="flex items-center gap-2">
                <span className="animate-pulse">⚠️</span>
                <span>{dbError}</span>
              </span>
              <button 
                onClick={() => setDbError(null)} 
                className="text-amber-500 hover:text-amber-400 font-black text-[10px] shrink-0 cursor-pointer"
              >
                DISMISS
              </button>
            </div>
          )}

          {/* Premium Sticky Top Navigation Bar */}
          <div className="bg-[#121B2E] border-b border-slate-800/80 sticky top-[53px] sm:top-[61px] z-30 shadow-md backdrop-blur-md bg-[#121B2E]/95">
            <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 sm:gap-3 w-full sm:w-auto overflow-x-auto no-scrollbar py-0.5">
                <button
                  onClick={() => { setCurrentTab('search'); setSelectedStudent(null); }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-200 whitespace-nowrap cursor-pointer ${
                    currentTab === 'search'
                      ? 'bg-[#00A86B] text-white shadow-lg shadow-emerald-500/25'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
                  }`}
                >
                  <LayoutDashboard size={13} />
                  <span>Directory</span>
                </button>

                <button
                  onClick={() => setCurrentTab('reminders')}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-200 whitespace-nowrap relative cursor-pointer ${
                    currentTab === 'reminders'
                      ? 'bg-[#00A86B] text-white shadow-lg shadow-emerald-500/25'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
                  }`}
                >
                  <CalendarCheck size={13} />
                  <span>Reminders</span>
                  {activeReminders.length > 0 && (
                    <span className="bg-amber-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full leading-none">
                      {activeReminders.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setCurrentTab('sms_reports')}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-200 whitespace-nowrap cursor-pointer ${
                    currentTab === 'sms_reports'
                      ? 'bg-[#00A86B] text-white shadow-lg shadow-emerald-500/25'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
                  }`}
                >
                  <FileText size={13} />
                  <span>SMS Logs</span>
                </button>
              </div>
            </div>
          </div>

          {/* Main Scrollable Area for Students List and logs */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 w-full min-h-0">
            <div className="max-w-5xl mx-auto w-full space-y-6">
              
              {/* Stats Summary & Excel Importer */}
              {currentTab === 'search' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Numbers Panel */}
                <div className="bg-[#121B2E] p-4.5 rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/20 grid grid-cols-3 gap-2">
                  <div className="text-center border-r border-slate-800/80">
                    <p className="text-[8.5px] font-black text-slate-400 uppercase tracking-wider">Students</p>
                    <p className="text-base sm:text-lg font-black text-blue-400 mt-1">{students.length}</p>
                  </div>
                  <div className="text-center border-r border-slate-800/80">
                    <p className="text-[8.5px] font-black text-slate-400 uppercase tracking-wider">Today Calls</p>
                    <p className="text-base sm:text-lg font-black text-emerald-400 mt-1">{countToday}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[8.5px] font-black text-slate-400 uppercase tracking-wider">Yesterday</p>
                    <p className="text-base sm:text-lg font-black text-amber-400 mt-1">{countYesterday}</p>
                  </div>
                </div>

                {/* Import Sheet Panel */}
                <div className="bg-[#121B2E] p-4.5 rounded-3xl border border-slate-800/80 shadow-lg shadow-slate-950/20 flex flex-col justify-between">
                  <div>
                    <p className="text-[8.5px] font-black text-slate-400 uppercase tracking-wider">Import Students Spreadsheet</p>
                    <input 
                      type="file" 
                      accept=".xlsx, .xls" 
                      onChange={handleFileUpload}
                      className="text-[10px] font-extrabold text-slate-400 w-full mt-2 file:mr-3 file:py-1.5 file:px-4 file:rounded-xl file:border file:border-emerald-500/30 file:text-[9px] file:font-black file:uppercase file:bg-emerald-500/10 file:text-emerald-400 hover:file:bg-emerald-500/20 file:cursor-pointer cursor-pointer transition-all duration-200"
                    />
                  </div>
                  {importingMsg && (
                    <p className={`text-[9px] font-bold mt-2 uppercase ${isImportingError ? 'text-red-400 animate-pulse' : 'text-emerald-400'}`}>
                      {importingMsg}
                    </p>
                  )}
                </div>
              </div>
            )}

              {/* Dynamic tabs render content */}
              {renderTabContent()}

            </div>
          </div>
        </div>



        {/* Android simulated home bar indicator */}
        {isSimulatedMobile && (
          <div className="bg-[#121B2E] h-4 flex items-center justify-center pb-2 shrink-0 select-none">
            <div className="w-24 h-1 bg-slate-800 rounded-full"></div>
          </div>
        )}

      </div>

      {/* Overlaid SMS Bulk Modal */}
      {isSmsModalOpen && (
        <SMSModal
          selectedStudents={smsSelectedStudents}
          onClose={() => {
            setIsSmsModalOpen(false);
            setSmsSelectedStudents([]);
          }}
          onSuccess={(msg) => triggerToast(msg, 'bg-blue-600')}
        />
      )}

      {/* Add / Edit Student modal */}
      {isAddEditModalOpen && (
        <AddEditStudentModal
          studentToEdit={studentToEdit}
          allStudents={students}
          onClose={() => {
            setIsAddEditModalOpen(false);
            setStudentToEdit(null);
          }}
          onSuccess={(msg) => {
            triggerToast(msg, 'bg-emerald-600');
            setSelectedIds([]);
          }}
        />
      )}

    </div>
  );
}
