export interface Student {
  id: string; // SR No
  'STUDENT NAME': string;
  'FATHER NAME': string;
  Class: string;
  Section: string;
  MOBILE: string;
  WHATSAPP?: string;
  search_family?: string; // Family Code
  // Backwards compatibility with alternative uploaded column names
  'Mobile No'?: string;
  'CELL #'?: string;
  'FMLY #'?: string;
}

export interface CallLog {
  id?: string;
  student_id: string;
  remark: string;
  date: string;
  time: string;
  timestamp: number;
}

export interface Reminder {
  id: string;
  student_id: string;
  student_name: string;
  phone: string;
  class_sec: string;
  scheduled_date: string;
  status: 'pending' | 'done';
  timestamp: number;
}

export interface SMSTemplate {
  id: string;
  name: string;
  body: string;
  timestamp: number;
}

export interface SMSReport {
  id?: string;
  student_id: string;
  student_name: string;
  phone: string;
  class_sec: string;
  message: string;
  status: string;
  date: string;
  time: string;
  timestamp: number;
}
