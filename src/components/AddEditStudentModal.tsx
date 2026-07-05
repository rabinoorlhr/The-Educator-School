import React, { useState, useEffect } from 'react';
import { Student } from '../types';
import { saveStudentDoc, sanitizeSMSPhone } from '../firebase';
import { X, Check, AlertTriangle } from 'lucide-react';

interface AddEditStudentModalProps {
  onClose: () => void;
  studentToEdit: Student | null; // null if in Add Student Mode
  allStudents: Student[];
  onSuccess: (msg: string) => void;
}

export default function AddEditStudentModal({
  onClose,
  studentToEdit,
  allStudents,
  onSuccess,
}: AddEditStudentModalProps) {
  const [srNo, setSrNo] = useState('');
  const [name, setName] = useState('');
  const [father, setFather] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [section, setSection] = useState('');
  const [mobile, setMobile] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [familyCode, setFamilyCode] = useState('');

  const [saving, setSaving] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(false);

  const isEdit = !!studentToEdit;

  // Initialize fields
  useEffect(() => {
    if (studentToEdit) {
      setSrNo(String(studentToEdit.id || ''));
      setName(String(studentToEdit['STUDENT NAME'] || ''));
      setFather(String(studentToEdit['FATHER NAME'] || ''));
      setStudentClass(String(studentToEdit.Class || ''));
      setSection(String(studentToEdit.Section || ''));
      setMobile(String(studentToEdit.MOBILE || studentToEdit['Mobile No'] || studentToEdit['CELL #'] || ''));
      setWhatsapp(String(studentToEdit.WHATSAPP || ''));
      setFamilyCode(String(studentToEdit.search_family || studentToEdit['FMLY #'] || ''));
    } else {
      setSrNo('');
      setName('');
      setFather('');
      setStudentClass('');
      setSection('');
      setMobile('');
      setWhatsapp('');
      setFamilyCode('');
    }
  }, [studentToEdit]);

  // Check duplicate ID
  useEffect(() => {
    if (!isEdit && srNo.trim()) {
      const exists = allStudents.some(s => s.id === srNo.trim());
      setDuplicateWarning(exists);
    } else {
      setDuplicateWarning(false);
    }
  }, [srNo, isEdit, allStudents]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalId = srNo.trim();
    if (!finalId) {
      onSuccess('SR No is required!');
      return;
    }

    if (!isEdit && duplicateWarning) {
      onSuccess('SR No already exists in database!');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        'STUDENT NAME': name.trim().toUpperCase(),
        'FATHER NAME': father.trim().toUpperCase(),
        'Class': studentClass.trim().toUpperCase(),
        'Section': section.trim().toUpperCase(),
        'MOBILE': sanitizeSMSPhone(mobile),
        'WHATSAPP': whatsapp.trim() ? sanitizeSMSPhone(whatsapp) : sanitizeSMSPhone(mobile),
        'search_family': familyCode.trim(),
      };

      await saveStudentDoc(finalId, payload, isEdit);
      onSuccess(isEdit ? 'Student Profile Updated!' : 'New Student Registered!');
      onClose();
    } catch (err) {
      console.error(err);
      onSuccess('Failed to save student record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="bg-[#0B0F19] rounded-[2.5rem] w-full max-w-md p-6 sm:p-8 shadow-2xl relative overflow-y-auto max-h-[90vh] border border-slate-800/80">
        
        {/* Header Banner */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h3 className="text-lg font-black uppercase text-white italic">
              {isEdit ? 'Edit Student Profile' : 'Register New Student'}
            </h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mt-0.5">
              {isEdit ? 'Modify existing credentials' : 'Add new enrollment record'}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 bg-slate-800 rounded-full text-slate-400 hover:text-white hover:bg-slate-700 transition-all cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          
          {/* SR NO (only writable when creating a new record) */}
          <div>
            <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
              SR No (Unique ID)
            </label>
            <input
              type="text"
              required
              disabled={isEdit}
              value={srNo}
              onChange={(e) => setSrNo(e.target.value)}
              placeholder="E.G. 2354"
              className={`w-full p-3.5 border rounded-xl font-bold text-xs outline-none focus:ring-2 transition-all ${
                isEdit 
                  ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed' 
                  : duplicateWarning
                    ? 'bg-red-500/10 border-red-500/30 text-red-400 focus:ring-red-500/50'
                    : 'bg-[#121B2E] border-slate-800 text-white focus:ring-emerald-500/50 focus:border-emerald-500'
              }`}
            />
            {duplicateWarning && (
              <p className="text-[8.5px] text-red-400 font-extrabold mt-1 pl-1.5 uppercase flex items-center gap-0.5 animate-pulse">
                <AlertTriangle size={10} />
                This SR No already exists!
              </p>
            )}
          </div>

          {/* Student Name */}
          <div>
            <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
              Student Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="E.G. MUHAMMAD AHMAD"
              className="w-full p-3.5 bg-[#121B2E] border border-slate-800 rounded-xl font-bold uppercase text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all placeholder-slate-500"
            />
          </div>

          {/* Father Name */}
          <div>
            <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
              Father Name
            </label>
            <input
              type="text"
              required
              value={father}
              onChange={(e) => setFather(e.target.value)}
              placeholder="E.G. SHABBIR HUSSAIN"
              className="w-full p-3.5 bg-[#121B2E] border border-slate-800 rounded-xl font-bold uppercase text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all placeholder-slate-500"
            />
          </div>

          {/* Class / Section Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
                Class
              </label>
              <input
                type="text"
                required
                value={studentClass}
                onChange={(e) => setStudentClass(e.target.value)}
                placeholder="E.G. CLASS 4"
                className="w-full p-3.5 bg-[#121B2E] border border-slate-800 rounded-xl font-bold uppercase text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all placeholder-slate-500"
              />
            </div>
            <div>
              <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
                Section
              </label>
              <input
                type="text"
                required
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="E.G. ROSE"
                className="w-full p-3.5 bg-[#121B2E] border border-slate-800 rounded-xl font-bold uppercase text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all placeholder-slate-500"
              />
            </div>
          </div>

          {/* Contact Mobile / WhatsApp */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
                Mobile Number
              </label>
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="03001234567"
                className="w-full p-3.5 bg-[#121B2E] border border-slate-800 rounded-xl font-bold text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all placeholder-slate-500"
              />
            </div>
            <div>
              <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
                WhatsApp Number
              </label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="03001234567"
                className="w-full p-3.5 bg-[#121B2E] border border-slate-800 rounded-xl font-bold text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all placeholder-slate-500"
              />
            </div>
          </div>

          {/* Family Code */}
          <div>
            <label className="block text-[9.5px] font-black text-slate-400 uppercase mb-1.5 pl-1.5">
              Family Code (Optional)
            </label>
            <input
              type="text"
              value={familyCode}
              onChange={(e) => setFamilyCode(e.target.value)}
              placeholder="E.G. FM-1049"
              className="w-full p-3.5 bg-[#121B2E] border border-slate-800 rounded-xl font-bold uppercase text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all placeholder-slate-500"
            />
          </div>

          {/* Controls */}
          <div className="flex gap-2.5 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-slate-800 text-slate-300 p-4 rounded-xl font-black uppercase text-[10px] hover:bg-slate-700 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || duplicateWarning}
              className="flex-1 bg-[#00A86B] hover:bg-[#00C07A] disabled:bg-slate-800 disabled:text-slate-500 text-white p-4 rounded-xl font-black uppercase text-[10px] shadow-lg shadow-emerald-950/20 disabled:shadow-none transition-all cursor-pointer"
            >
              {saving ? 'Processing...' : 'Save Details'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
