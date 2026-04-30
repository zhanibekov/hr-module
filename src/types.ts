export type Status = 'Active' | 'Vacation' | 'Fired' | 'Disabled' | 'Probation' | 'On Hold';

export interface Employee {
  id: number;
  name: string;
  role: string;
  department: string;
  city: string;
  phone: string;
  email: string;
  kpi: number;
  status: Status;
  salaryType: string;
  joinDate: string;
  lastLogin: string;
  ip: string;
  device: string;
  access: {
    crm: boolean;
    finance: boolean;
    clients: boolean;
    production: boolean;
    quality: boolean;
  };
  onboardingTasks?: any[];
  password?: string;
}

export interface LeaveRequest {
  id: number | string;
  empName: string;
  role: string;
  type: string;
  days: number;
  startDate: string;
  endDate: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface Announcement {
  id: number | string;
  title: string;
  content: string;
  date: string;
  author: string;
  type: 'Маңызды' | 'Жаңалық' | 'Мереке';
  color: string;
  icon?: any;
}

export interface AttendanceRecord {
  id: number;
  empId: number;
  empName: string;
  role: string;
  shift: string;
  checkIn: string;
  checkOut: string;
  status: 'OnTime' | 'Late' | 'Absent' | 'Vacation';
  penalty: number;
  note?: string;
}
