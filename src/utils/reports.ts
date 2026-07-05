import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { Student, CallLog, SMSReport } from '../types';
import { getCollectionRef, db, sanitizeSMSPhone } from '../firebase';
import { collection, writeBatch, doc, getDoc } from 'firebase/firestore';

// Handle parsing of Excel sheet for student import
export async function parseAndImportStudents(
  file: File,
  onProgress: (msg: string, isError?: boolean) => void
): Promise<number> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          onProgress('Failed to read file data', true);
          return reject(new Error('No data'));
        }

        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]) as any[];

        if (!rows.length) {
          onProgress('Excel sheet is empty!', true);
          return resolve(0);
        }

        onProgress(`Found ${rows.length} rows. Starting database import...`);
        let importedCount = 0;
        const batchSize = 50;

        for (let i = 0; i < rows.length; i += batchSize) {
          const batch = writeBatch(db);
          const chunk = rows.slice(i, i + batchSize);

          for (const item of chunk) {
            // Unify dynamic columns
            const rawId = (
              item['ID No.'] || 
              item['SR. NO.'] || 
              item['SR NO'] ||
              item['Student ID'] || 
              item['ID NO'] || 
              item['ID'] || 
              ''
            ).toString().trim();

            const fCode = (
              item['Fmly Code'] || 
              item['FMLY #'] || 
              item['Family Code'] || 
              item['search_family'] ||
              ''
            ).toString().trim();

            if (rawId) {
              const docRef = doc(getCollectionRef('contacts'), rawId);
              
              const rawMob = item['MOBILE'] || item['Mobile No'] || item['CELL #'] || item['Contact Number'] || '';
              const mob = sanitizeSMSPhone(rawMob);

              const rawWA = item['WHATSAPP'] || item['WhatsApp Number'] || mob;
              const wa = sanitizeSMSPhone(rawWA);

              const payload = {
                'STUDENT NAME': (item['STUDENT NAME'] || item['Name'] || item['Student Name'] || '').toString().toUpperCase().trim(),
                'FATHER NAME': (item['FATHER NAME'] || item['Father Name'] || item['Father'] || '').toString().toUpperCase().trim(),
                'Class': (item['Class'] || item['CLASS'] || item['class'] || '').toString().toUpperCase().trim(),
                'Section': (item['Section'] || item['SECTION'] || item['section'] || '').toString().toUpperCase().trim(),
                'MOBILE': mob,
                'WHATSAPP': wa,
                'search_family': fCode
              };

              batch.set(docRef, payload);
              importedCount++;
            }
          }

          await batch.commit();
          onProgress(`Progress: ${Math.min(i + batchSize, rows.length)} of ${rows.length} imported...`);
        }

        onProgress(`Successfully imported ${importedCount} students!`, false);
        resolve(importedCount);
      } catch (err) {
        console.error('Import error:', err);
        onProgress('Import failed. Please verify spreadsheet column names.', true);
        reject(err);
      }
    };

    reader.onerror = () => {
      onProgress('File reading error occurred.', true);
      reject(new Error('File reading error'));
    };

    reader.readAsBinaryString(file);
  });
}

// Download Excel backup of the entire system
export function exportToExcelBackup(students: Student[], logs: CallLog[]) {
  const wb = XLSX.utils.book_new();

  // Map to clean tabular data
  const studentRows = students.map(s => ({
    'SR NO': s.id,
    'STUDENT NAME': s['STUDENT NAME'],
    'FATHER NAME': s['FATHER NAME'],
    'CLASS': s.Class,
    'SECTION': s.Section,
    'MOBILE': s.MOBILE,
    'WHATSAPP': s.WHATSAPP || s.MOBILE,
    'FAMILY CODE': s.search_family || ''
  }));

  const logRows = logs.map(l => ({
    'DATE': l.date,
    'TIME': l.time,
    'SR NO': l.student_id,
    'REMARK': l.remark
  }));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentRows), "Students");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(logRows), "Call Logs");
  XLSX.writeFile(wb, `Educators_Backup_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// Generate Call Logs Report (Excel & PDF)
export function exportCallLogsReport(
  format: 'excel' | 'pdf',
  logs: CallLog[],
  students: Student[]
) {
  const studentMap = new Map<string, Student>();
  const familyGroups = new Map<string, string[]>();

  students.forEach(s => {
    studentMap.set(s.id, s);
    if (s.search_family) {
      if (!familyGroups.has(s.search_family)) {
        familyGroups.set(s.search_family, []);
      }
      familyGroups.get(s.search_family)!.push(s['STUDENT NAME']);
    }
  });

  const rows = logs.map(l => {
    const s = studentMap.get(l.student_id);
    const familyNames = s?.search_family && familyGroups.has(s.search_family) 
      ? familyGroups.get(s.search_family)!.join(', ') 
      : 'N/A';
    
    return {
      'Date': l.date || 'N/A',
      'Time': l.time || 'N/A',
      'SR NO': l.student_id || 'N/A',
      'Student': s ? s['STUDENT NAME'] : 'N/A',
      'Mobile': s ? s.MOBILE : 'N/A',
      'Family Info': familyNames,
      'Remarks': l.remark || 'N/A'
    };
  });

  if (format === 'excel') {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Call Logs");
    XLSX.writeFile(wb, `Call_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  } else {
    const doc = new jsPDF('l', 'pt', 'a4');
    doc.setFontSize(18);
    doc.text("The Educators - Call Logs Report (Latest First)", 40, 40);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 40, 60);

    const tableData = rows.map(r => [
      r.Date,
      r.Time,
      r['SR NO'],
      r.Student,
      r.Mobile,
      r['Family Info'],
      r.Remarks
    ]);

    (doc as any).autoTable({
      head: [["Date", "Time", "SR NO", "Student", "Mobile", "Family Info", "Remarks"]],
      body: tableData,
      startY: 80,
      styles: { fontSize: 8, cellPadding: 5 },
      headStyles: { fillColor: [16, 185, 129] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: {
        5: { cellWidth: 150 },
        6: { cellWidth: 200 }
      }
    });

    doc.save(`Call_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  }
}

// Generate SMS Sent Reports (Excel & PDF)
export function exportSmsReports(
  format: 'excel' | 'pdf',
  reports: SMSReport[]
) {
  const rows = reports.map(r => ({
    'Date': r.date || 'N/A',
    'Time': r.time || 'N/A',
    'SR NO': r.student_id || 'N/A',
    'Student': r.student_name || 'N/A',
    'Mobile': r.phone || 'N/A',
    'Class/Sec': r.class_sec || 'N/A',
    'Message': r.message || 'N/A',
    'Status': r.status || 'N/A'
  }));

  if (format === 'excel') {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SMS Sent Reports");
    XLSX.writeFile(wb, `SMS_Sent_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  } else {
    const doc = new jsPDF('l', 'pt', 'a4');
    doc.setFontSize(18);
    doc.text("The Educators - SMS Sent Reports", 40, 40);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 40, 60);

    const tableData = rows.map(r => [
      r.Date,
      r.Time,
      r['SR NO'],
      r.Student,
      r.Mobile,
      r['Class/Sec'],
      r.Message,
      r.Status
    ]);

    (doc as any).autoTable({
      head: [["Date", "Time", "SR NO", "Student", "Mobile", "Class/Sec", "Message Body", "Status"]],
      body: tableData,
      startY: 80,
      styles: { fontSize: 8, cellPadding: 5 },
      headStyles: { fillColor: [59, 130, 246] }, // Blue themed header
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: {
        6: { cellWidth: 220 },
        7: { cellWidth: 80 }
      }
    });

    doc.save(`SMS_Sent_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  }
}
