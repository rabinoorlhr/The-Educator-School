import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  limit, 
  getDocFromServer,
  DocumentData,
  QuerySnapshot
} from 'firebase/firestore';

// Hardcoded real firebase configuration provided by the user system
const firebaseConfig = {
  apiKey: "AIzaSyBwkBy_EzDFx6Xd_U7pE6Ud-jC9uL3tKiE",
  authDomain: "theeducator-37df7.firebaseapp.com",
  projectId: "theeducator-37df7",
  storageBucket: "theeducator-37df7.firebasestorage.app",
  messagingSenderId: "650246048269",
  appId: "1:650246048269:web:1f94bf4faaf142849aa344"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Error tracking schema
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: 'admin_portal'
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validation check on init
export async function validateConnection() {
  try {
    await getDocFromServer(doc(db, 'artifacts', 'theeducator-37df7'));
    console.log('Firebase connected successfully!');
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

// Helper reference paths
const appId = "theeducator-37df7";
export function getCollectionRef(colName: string) {
  return collection(db, 'artifacts', appId, 'public', 'data', colName);
}

// Fetch all students (max limit to optimize)
export async function fetchAllStudents() {
  const path = 'contacts';
  try {
    const q = query(getCollectionRef(path), limit(1000));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

// Search student by ID/SR No
export async function fetchStudentById(id: string) {
  const path = `contacts/${id}`;
  try {
    const docRef = doc(getCollectionRef('contacts'), id);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() };
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

// Save or Update student
export async function saveStudentDoc(id: string, payload: any, isEditMode: boolean) {
  const path = `contacts/${id}`;
  try {
    const docRef = doc(getCollectionRef('contacts'), id);
    if (isEditMode) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, payload);
    }
  } catch (err) {
    handleFirestoreError(err, isEditMode ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// Save Call Logs
export async function saveCallLog(payload: { student_id: string; remark: string; date: string; time: string; timestamp: number }) {
  const path = 'logs';
  try {
    const colRef = getCollectionRef(path);
    await addDoc(colRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Fetch Logs for specific Student
export async function fetchStudentCallLogs(studentId: string) {
  const path = 'logs';
  try {
    const q = query(getCollectionRef(path), where('student_id', '==', studentId));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

// Fetch all Call Logs
export async function fetchAllCallLogs() {
  const path = 'logs';
  try {
    const q = query(getCollectionRef(path), orderBy('timestamp', 'desc'), limit(1500));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

// Reminders
export async function saveReminderDoc(payload: { student_id: string; student_name: string; phone: string; class_sec: string; scheduled_date: string; status: string; timestamp: number }) {
  const path = 'reminders';
  try {
    await addDoc(getCollectionRef(path), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchAllReminders() {
  const path = 'reminders';
  try {
    const snap = await getDocs(getCollectionRef(path));
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function updateReminderStatus(id: string, status: 'done' | 'pending') {
  const path = `reminders/${id}`;
  try {
    const docRef = doc(getCollectionRef('reminders'), id);
    await updateDoc(docRef, { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// SMS Custom Templates
export async function fetchSmsTemplates() {
  const path = 'sms_templates';
  try {
    const snap = await getDocs(getCollectionRef(path));
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveSmsTemplate(payload: { name: string; body: string; timestamp: number }) {
  const path = 'sms_templates';
  try {
    await addDoc(getCollectionRef(path), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSmsTemplateDoc(id: string) {
  const path = `sms_templates/${id}`;
  try {
    const docRef = doc(getCollectionRef('sms_templates'), id);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// SMS Reports
export async function saveSmsReport(payload: { student_id: string; student_name: string; phone: string; class_sec: string; message: string; status: string; date: string; time: string; timestamp: number }) {
  const path = 'sms_reports';
  try {
    await addDoc(getCollectionRef(path), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchAllSmsReports() {
  const path = 'sms_reports';
  try {
    const q = query(getCollectionRef(path), orderBy('timestamp', 'desc'), limit(1500));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

// Clean and format Pakistani mobile numbers
export function sanitizeSMSPhone(phoneStr: string | number | undefined | null): string {
  if (!phoneStr) return '';
  let cleaned = phoneStr.toString().replace(/\D/g, '');
  
  if (cleaned.startsWith('92')) {
    cleaned = '0' + cleaned.substring(2);
  }
  
  if (cleaned.length === 10 && cleaned.startsWith('3')) {
    cleaned = '0' + cleaned;
  }
  
  return cleaned;
}

