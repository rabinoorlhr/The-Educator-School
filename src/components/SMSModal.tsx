import React, { useState, useEffect, useRef } from 'react';
import { Student, SMSTemplate } from '../types';
import { 
  fetchSmsTemplates, 
  saveSmsTemplate, 
  deleteSmsTemplateDoc, 
  saveSmsReport,
  sanitizeSMSPhone 
} from '../firebase';
import { 
  MessageSquare, 
  X, 
  Clock, 
  Copy, 
  Trash2, 
  CheckCircle, 
  Sparkles, 
  ToggleLeft, 
  AlertTriangle 
} from 'lucide-react';

interface SMSModalProps {
  onClose: () => void;
  selectedStudents: Student[];
  onSuccess: (msg: string) => void;
}

export default function SMSModal({
  onClose,
  selectedStudents,
  onSuccess,
}: SMSModalProps) {
  const [message, setMessage] = useState('');
  const [customTemplates, setCustomTemplates] = useState<SMSTemplate[]>([]);
  const [showTplSave, setShowTplSave] = useState(false);
  const [tplName, setTplName] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  // Queue bulk states
  const [bulkIndex, setBulkIndex] = useState(0);
  const [isAutoSend, setIsAutoSend] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [isCounting, setIsCounting] = useState(false);

  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const autoSendTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isBulk = selectedStudents.length > 1;

  // Sanitize and filter phone list
  const recipients = selectedStudents.map(s => {
    const rawMob = s.MOBILE || s['Mobile No'] || s['CELL #'] || '';
    return {
      id: s.id,
      name: s['STUDENT NAME'] || 'N/A',
      phone: sanitizeSMSPhone(rawMob),
      class_sec: `${s.Class || ''} - ${s.Section || ''}`
    };
  }).filter(r => r.phone !== '');

  // Load custom templates
  const loadTemplates = async () => {
    try {
      const docs = await fetchSmsTemplates();
      setCustomTemplates((docs as SMSTemplate[]).sort((a,b) => a.timestamp - b.timestamp));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, []);

  const clearAllTimers = () => {
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    if (autoSendTimeoutRef.current) clearTimeout(autoSendTimeoutRef.current);
    isCounting && setIsCounting(false);
  };

  // Preset SMS templates
  const applyTemplate = (type: 'absent' | 'fee' | 'general') => {
    if (type === 'absent') {
      setMessage("Dear Parent, your child was absent from school today. Please contact the school office. - The Educators");
    } else if (type === 'fee') {
      setMessage("Dear Parent, this is a friendly reminder that school fees are outstanding. Please clear dues at your earliest. - The Educators");
    } else if (type === 'general') {
      setMessage("Dear Parent, a parent-teacher meeting is scheduled for this week. Your presence is highly requested. - The Educators");
    }
  };

  // Save new custom template
  const handleSaveTemplate = async () => {
    if (!tplName.trim()) {
      onSuccess('Template Name cannot be empty!');
      return;
    }
    if (!message.trim()) {
      onSuccess('Message body is empty!');
      return;
    }

    setSavingTpl(true);
    try {
      await saveSmsTemplate({
        name: tplName.toUpperCase().trim(),
        body: message.trim(),
        timestamp: Date.now()
      });
      setTplName('');
      setShowTplSave(false);
      onSuccess('Custom Template Saved!');
      loadTemplates();
    } catch (err) {
      console.error(err);
    } finally {
      setSavingTpl(false);
    }
  };

  // Delete template
  const handleDeleteTemplate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this template?')) return;
    try {
      await deleteSmsTemplateDoc(id);
      onSuccess('Template Deleted');
      loadTemplates();
    } catch (err) {
      console.error(err);
    }
  };

  // Execute actual sending routine (triggers SMS intent and logs report to database)
  const triggerSend = async () => {
    if (!message.trim()) {
      onSuccess('Message body cannot be empty!');
      clearAllTimers();
      return;
    }

    const total = recipients.length;

    // Single trigger mode
    if (!isBulk || total === 1) {
      const active = recipients[0];
      const smsUrl = `sms:${active.phone}?body=${encodeURIComponent(message)}`;
      
      // Log sent report
      const now = new Date();
      await saveSmsReport({
        student_id: active.id,
        student_name: active.name,
        phone: active.phone,
        class_sec: active.class_sec,
        message: message,
        status: 'Sent via App',
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString(),
        timestamp: now.getTime()
      });

      window.open(smsUrl, '_blank');
      onSuccess(`Opening SMS for ${active.name}`);
      onClose();
      return;
    }

    // Bulk Mode
    if (bulkIndex < total) {
      const active = recipients[bulkIndex];
      const smsUrl = `sms:${active.phone}?body=${encodeURIComponent(message)}`;

      // Log sent report to collection
      const now = new Date();
      await saveSmsReport({
        student_id: active.id,
        student_name: active.name,
        phone: active.phone,
        class_sec: active.class_sec,
        message: message,
        status: 'Sent via App (Bulk)',
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString(),
        timestamp: now.getTime()
      });

      window.open(smsUrl, '_blank');
      onSuccess(`SMS opened for ${active.name}`);

      // Progress queue
      const nextIdx = bulkIndex + 1;
      setBulkIndex(nextIdx);

      // Schedule automated timer if toggle is on and more items remain
      if (isAutoSend && nextIdx < total) {
        startCountdownTimer(nextIdx);
      }
    } else {
      onSuccess('All bulk SMS launched successfully!');
      onClose();
    }
  };

  // Start countdown sequence
  const startCountdownTimer = (targetIdx: number) => {
    clearAllTimers();
    setCountdown(3);
    setIsCounting(true);

    let currentSeconds = 3;
    countdownIntervalRef.current = setInterval(() => {
      currentSeconds--;
      setCountdown(currentSeconds);
      if (currentSeconds <= 0) {
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      }
    }, 1000);

    autoSendTimeoutRef.current = setTimeout(() => {
      setIsCounting(false);
      triggerSend();
    }, 3000);
  };

  // Handle auto-send change
  const handleAutoSendToggle = (checked: boolean) => {
    setIsAutoSend(checked);
    if (!checked) {
      clearAllTimers();
    } else {
      if (bulkIndex > 0 && bulkIndex < recipients.length) {
        startCountdownTimer(bulkIndex);
      }
    }
  };

  // recipients comma separated list
  const commaSeparatedNumbers = recipients.map(r => r.phone).join(', ');

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="bg-[#0B0F19] rounded-[2rem] w-full max-w-md p-6 sm:p-8 shadow-2xl relative overflow-y-auto max-h-[90vh] border border-slate-800/80 flex flex-col justify-between">
        
        {/* Header */}
        <div className="flex justify-between items-start mb-5">
          <div>
            <h3 className="text-lg font-black uppercase text-white italic flex items-center gap-1.5">
              <MessageSquare size={18} className="text-blue-400" />
              Send SMS Portal
            </h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5 tracking-wider">
              Recipients Chosen: {recipients.length}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 bg-slate-800 rounded-full text-slate-400 hover:text-white hover:bg-slate-700 transition-all cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4 flex-1">
          {/* Recipients List Display */}
          <div>
            <label className="text-[9px] font-black text-slate-400 uppercase ml-1.5">Selected Contacts</label>
            <div className="w-full mt-1 p-3.5 bg-[#121B2E] border border-slate-800/80 rounded-2xl text-[10.5px] font-bold max-h-24 overflow-y-auto break-words text-slate-300 leading-relaxed">
              {recipients.map(r => `${r.name} (${r.phone})`).join(', ') || 'No contacts with valid mobile numbers selected.'}
            </div>
          </div>

          {/* Bulk Sending Progression Tracker */}
          {isBulk && (
            <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl space-y-3">
              <div className="flex justify-between items-center mb-0.5">
                <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Progress Tracker</span>
                <span className="text-[10.5px] font-black text-emerald-400">{bulkIndex} of {recipients.length} Sent</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5">
                <div 
                  className="bg-[#00A86B] h-1.5 rounded-full transition-all duration-300" 
                  style={{ width: `${(bulkIndex / recipients.length) * 100}%` }}
                ></div>
              </div>

              {/* Auto send Option checkbox */}
              <div className="bg-[#121B2E] p-3 rounded-xl border border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="auto-send-opt"
                    checked={isAutoSend}
                    onChange={(e) => handleAutoSendToggle(e.target.checked)}
                    className="w-4.5 h-4.5 text-emerald-500 bg-[#121b2d] border-slate-750 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-500"
                  />
                  <label htmlFor="auto-send-opt" className="text-[9px] font-black text-slate-300 uppercase cursor-pointer select-none">
                    Auto Send (3 Sec Delay)
                  </label>
                </div>
                {isCounting && (
                  <span className="bg-red-500/10 text-red-400 border border-red-500/25 text-[9px] font-black px-2.5 py-1 rounded-full animate-pulse flex items-center gap-0.5">
                    <Clock size={9} />
                    {countdown}s
                  </span>
                )}
              </div>

              <p className="text-[9px] font-extrabold text-slate-400 uppercase">
                {bulkIndex < recipients.length 
                  ? `Next student: ${recipients[bulkIndex].name} (${recipients[bulkIndex].phone})` 
                  : 'All recipients processed successfully!'
                }
              </p>
            </div>
          )}

          {/* Message Input Box */}
          <div>
            <div className="flex justify-between items-center ml-1 mb-1">
              <label className="text-[9px] font-black text-slate-400 uppercase">Message Body</label>
              <button 
                onClick={() => setShowTplSave(!showTplSave)} 
                className="text-[8.5px] font-black text-blue-400 uppercase hover:underline cursor-pointer"
              >
                + Save as Custom Template
              </button>
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write custom SMS announcement, results warning, or attendance notifications here..."
              className="w-full bg-[#121B2E] border border-slate-800 rounded-2xl p-4 text-xs font-semibold h-28 text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-blue-500/50 transition-all resize-none"
            />

            {/* Save Template Form */}
            {showTplSave && (
              <div className="mt-2.5 p-3.5 bg-blue-500/5 border border-blue-500/20 rounded-2xl space-y-2">
                <p className="text-[8px] font-black text-blue-400 uppercase pl-1">Template Name / Tag</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="E.G. TERM EXAMS ALERT"
                    className="flex-1 p-2 bg-[#121B2E] border border-slate-800 rounded-lg text-[10px] font-bold uppercase text-white outline-none focus:ring-1 focus:ring-blue-500 placeholder-slate-500"
                  />
                  <button
                    onClick={handleSaveTemplate}
                    disabled={savingTpl}
                    className="bg-blue-600 text-white px-3.5 py-1.5 rounded-lg text-[8.5px] font-black uppercase hover:bg-blue-500 transition-all cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => { setShowTplSave(false); setTplName(''); }}
                    className="bg-slate-800 text-slate-300 px-3 py-1.5 rounded-lg text-[8.5px] font-black uppercase hover:bg-slate-700 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick & Custom Templates selection box */}
          <div>
            <label className="text-[9px] font-black text-slate-400 uppercase ml-1.5">Quick Select Templates</label>
            <div className="flex flex-wrap gap-1.5 mt-1.5 max-h-24 overflow-y-auto pr-1">
              <button 
                onClick={() => applyTemplate('absent')}
                className="text-[8.5px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1.5 rounded-lg font-extrabold uppercase transition-all cursor-pointer"
              >
                Absent Alert
              </button>
              <button 
                onClick={() => applyTemplate('fee')}
                className="text-[8.5px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1.5 rounded-lg font-extrabold uppercase transition-all cursor-pointer"
              >
                Fee Reminder
              </button>
              <button 
                onClick={() => applyTemplate('general')}
                className="text-[8.5px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1.5 rounded-lg font-extrabold uppercase transition-all cursor-pointer"
              >
                PTM Invite
              </button>

              {/* Load custom database templates */}
              {customTemplates.map(t => (
                <div key={t.id} className="inline-flex items-center bg-blue-500/10 text-blue-400 rounded-lg overflow-hidden border border-blue-500/20">
                  <button 
                    onClick={() => setMessage(t.body)}
                    className="text-[8.5px] hover:bg-blue-500/20 px-2.5 py-1.5 font-extrabold uppercase transition-all cursor-pointer"
                  >
                    {t.name}
                  </button>
                  <button 
                    onClick={(e) => handleDeleteTemplate(t.id, e)}
                    className="text-[8.5px] px-1.5 py-1.5 hover:bg-red-500/20 text-red-400 font-bold border-l border-blue-500/20 cursor-pointer"
                    title="Delete template"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="mt-6 space-y-3.5">
          <div className="flex gap-2.5">
            <button
              onClick={onClose}
              className="flex-1 bg-slate-800 text-slate-300 p-4 rounded-xl font-black uppercase text-[10px] hover:bg-slate-700 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={triggerSend}
              disabled={recipients.length === 0 || !message.trim()}
              className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white p-4 rounded-xl font-black uppercase text-[10px] shadow-lg shadow-blue-950/20 disabled:shadow-none transition-all flex items-center justify-center gap-1 cursor-pointer"
            >
              {isBulk 
                ? bulkIndex === 0 
                  ? 'Start Sending (1 by 1)' 
                  : `Send Student ${bulkIndex + 1} of ${recipients.length}`
                : 'Send SMS Now'
              }
            </button>
          </div>

          {/* Copy-Paste Help Area for external senders */}
          {isBulk && (
            <div className="p-3.5 bg-blue-500/5 border border-blue-500/20 rounded-2xl text-[9px] text-blue-400 font-extrabold">
              <div className="flex items-center justify-between mb-1">
                <span className="uppercase">External Sending Helper</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(commaSeparatedNumbers);
                    onSuccess('All numbers copied to clipboard!');
                  }}
                  className="text-blue-400 hover:underline flex items-center gap-0.5 uppercase text-[8px] cursor-pointer"
                >
                  <Copy size={9} />
                  Copy Numbers
                </button>
              </div>
              <p className="font-medium text-slate-400 mt-1">
                If sending manually via secondary devices, copy all phone numbers below:
              </p>
              <textarea
                readOnly
                value={commaSeparatedNumbers}
                onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                className="w-full mt-2 p-2 bg-[#121B2E] border border-slate-800 rounded-lg text-xs font-mono select-all outline-none font-semibold text-slate-300 h-14 resize-none leading-normal"
              />
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
