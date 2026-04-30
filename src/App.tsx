/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, UserPlus, Search, Briefcase, 
  MapPin, Shield, Activity, Lock, Unlock, 
  ChevronRight, X, CheckCircle, 
  AlertCircle, BarChart2, LayoutGrid, List, FileText,
  UserCheck, CreditCard, Key, 
  Clock, CheckSquare, Edit3, Eye, EyeOff,
  CalendarDays, Check, Megaphone, Network, PlusCircle, MessageSquare, LogOut
} from 'lucide-react';
import { db, auth, app } from './lib/firebase';
import { collection, onSnapshot, addDoc, doc, updateDoc, setDoc } from 'firebase/firestore';
import { initializeApp, getApp, getApps, deleteApp } from 'firebase/app';
import { signInAnonymously, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, User, signInWithEmailAndPassword, createUserWithEmailAndPassword, getAuth } from 'firebase/auth';
import { Employee, LeaveRequest, Announcement, AttendanceRecord, Status } from './types';

// --- MOCK DATA ---
const initialEmployees: Employee[] = [];

const initialLeaveRequests: LeaveRequest[] = [
  { id: 1, empName: 'Мұрат Алиев', role: 'Монтажер', type: 'Кезекті демалыс', days: 14, startDate: '2023-10-15', endDate: '2023-10-29', status: 'Approved' },
  { id: 2, empName: 'Сауле Әкімова', role: 'Сапа менеджері', type: 'Сұрану (Ауруға байланысты)', days: 2, startDate: '2023-10-26', endDate: '2023-10-27', status: 'Pending' },
  { id: 3, empName: 'Ержан Болатов', role: 'Инвайтер', type: 'Сұрану (Жеке шаруа)', days: 1, startDate: '2023-10-28', endDate: '2023-10-28', status: 'Pending' }
];

const departmentRolesMapping: Record<string, string[]> = {
  'Өндіріс': ['Продюсер', 'Монтажер', 'Режиссер', 'Сценарист', 'Оператор'],
  'Коммерция': ['Инвайтер', 'Консультант', 'Сату бөлімінің басшысы'],
  'Сапа бөлімі': ['Сапа менеджері', 'Аудитор'],
  'HR': ['HR менеджер', 'Рекрутер'],
  'Бухгалтерия': ['Бас бухгалтер', 'Есепші', 'Қаржыгер'],
  'АДМ': ['Офис-менеджер', 'Әкімші (Админ)', 'Заңгер', 'Жүргізуші'],
  'Маркетинг': ['Маркетолог', 'SMM маман', 'Таргетолог', 'Копирайтер'],
  'IT': ['Бағдарламашы', 'Жүйелік әкімші', 'Тестілеуші (QA)', 'UX/UI Дизайнер']
};

const onboardingTemplates = [
  { id: 1, text: 'Еңбек шартына қол қою', completed: false, type: 'Әкімшілік' },
  { id: 2, text: 'Корпоративтік пошта ашу (@meyram.kz)', completed: false, type: 'IT' },
  { id: 3, text: 'CRM жүйесіне рұқсат беру', completed: false, type: 'IT' },
  { id: 4, text: 'Ішкі тәртіп ережелерімен таныстыру', completed: false, type: 'HR' },
  { id: 5, text: 'Командамен таныстыру (Welcome meeting)', completed: false, type: 'HR' },
  { id: 6, text: 'KPI жүйесін түсіндіру', completed: false, type: 'Басшылық' },
];

const initialAnnouncements: Announcement[] = [
  { id: 1, title: 'Жалпы жиналыс', content: 'Ертең сағат 10:00-де барлық қызметкерлер үшін Zoom арқылы жалпы жиналыс өтеді. Қатысу міндетті!', date: '2023-10-25', author: 'HR Бөлімі', type: 'Маңызды', color: 'bg-red-50 text-red-700 border-red-200', icon: AlertCircle },
  { id: 2, title: 'Жаңа жоба: "Meyram 2024"', content: 'Біз жаңа жылдық корпоративтерге арналған үлкен маусымды бастадық. Барлық продюсерлерге дайын болуды сұраймыз.', date: '2023-10-24', author: 'Бас Директор', type: 'Жаңалық', color: 'bg-blue-50 text-blue-700 border-blue-200', icon: Megaphone }
];

const initialAttendance: AttendanceRecord[] = [
  { id: 1, empId: 1, empName: 'Айбек Серіков', role: 'Продюсер', shift: '09:00 - 18:00', checkIn: '08:50', checkOut: '18:05', status: 'OnTime', penalty: 0 },
  { id: 2, empId: 2, empName: 'Сауле Әкімова', role: 'Сапа менеджері', shift: '09:00 - 18:00', checkIn: '09:25', checkOut: '-', status: 'Late', penalty: 5000, note: '25 минут кешікті' }
];

const STATUS_TRANSLATIONS: Record<string, string> = {
  'Active': 'Белсенді',
  'Vacation': 'Демалыста',
  'Fired': 'Жұмыстан кеткен',
  'Disabled': 'Бұғатталған',
  'Probation': 'Сынақ мерзімі',
  'On Hold': 'Күтуде'
};

const ACCESS_TRANSLATIONS: Record<string, string> = {
  'crm': 'CRM жүйесі',
  'finance': 'Қаржы модулі',
  'clients': 'Клиенттер базасы',
  'production': 'Өндіріс',
  'quality': 'Сапа бақылау'
};


const KPIBadge = ({ score }: { score: number }) => {
  let colorClass = '';
  if (score >= 80) colorClass = 'bg-green-100 text-green-800 border-green-200';
  else if (score >= 50) colorClass = 'bg-yellow-100 text-yellow-800 border-yellow-200';
  else colorClass = 'bg-red-100 text-red-800 border-red-200';

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-bold border ${colorClass}`}>
      {score}%
    </span>
  );
};

const AddEmployeeForm: React.FC<{
  newEmployee: any,
  setNewEmployee: any,
  showPassword: boolean,
  setShowPassword: (show: boolean) => void,
  isCustomRole: boolean,
  setIsCustomRole: (custom: boolean) => void,
  setActiveTab: (tab: string) => void,
  handleAddEmployee: () => void,
  departmentRolesMapping: any,
  emailError: string | null,
  setEmailError: (error: string | null) => void
}> = ({
  newEmployee,
  setNewEmployee,
  showPassword,
  setShowPassword,
  isCustomRole,
  setIsCustomRole,
  setActiveTab,
  handleAddEmployee,
  departmentRolesMapping,
  emailError,
  setEmailError
}) => {
  const availableRoles = departmentRolesMapping[newEmployee.department] || [];

  return (
    <div className="max-w-3xl mx-auto bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden animate-slide-up mb-10">
      <div className="px-8 py-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
        <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-blue-600" />
          Жаңа қызметкер тіркеу
        </h2>
        <button onClick={() => setActiveTab('list')} className="text-gray-400 hover:text-gray-600">
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Аты-жөні (Толық) *</label>
            <input 
              type="text" 
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
              placeholder="Мысалы: Арман Омаров"
              value={newEmployee.name}
              onChange={(e) => setNewEmployee({...newEmployee, name: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Телефон</label>
            <input 
              type="text" 
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
              placeholder="+7 7.." 
              value={newEmployee.phone}
              onChange={(e) => setNewEmployee({...newEmployee, phone: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Email (Логин болады) *</label>
            <input 
              type="email" 
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${emailError ? 'border-red-500' : ''}`}
              placeholder="name@meyram.kz" 
              value={newEmployee.email}
              onChange={(e) => {
                setNewEmployee({...newEmployee, email: e.target.value});
                if (emailError) setEmailError(null);
              }}
            />
            {emailError && <p className="text-sm text-red-500 mt-1">{emailError}</p>}
          </div>
           <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Құпия сөз (Уақытша) *</label>
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                placeholder="Мысалы: 123456" 
                value={newEmployee.password}
                onChange={(e) => setNewEmployee({...newEmployee, password: e.target.value})}
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
           <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium text-gray-700">Бөлім</label>
            <select 
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              value={newEmployee.department}
              onChange={(e) => setNewEmployee({...newEmployee, department: e.target.value})}
            >
              {Object.keys(departmentRolesMapping).map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>
           <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium text-gray-700">Қала</label>
            <select 
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              value={newEmployee.city}
              onChange={(e) => setNewEmployee({...newEmployee, city: e.target.value})}
            >
              <option>Алматы</option>
              <option>Астана</option>
              <option>Шымкент</option>
            </select>
          </div>
        </div>

        <div className="border-t border-gray-100 pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Мамандық (Рөл) *</label>
            
            {!isCustomRole ? (
                <select 
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                  value={newEmployee.role}
                  onChange={(e) => {
                      if (e.target.value === 'custom_role_entry') {
                          setIsCustomRole(true);
                          setNewEmployee({...newEmployee, role: ''});
                      } else {
                          setNewEmployee({...newEmployee, role: e.target.value});
                      }
                  }}
                >
                  <option value="" disabled>Таңдаңыз...</option>
                  {availableRoles.map(r => (
                      <option key={r} value={r}>{r}</option>
                  ))}
                  <option value="custom_role_entry" className="font-bold text-blue-600 bg-blue-50">
                      + Басқа (Қолмен жазу)
                  </option>
                </select>
            ) : (
                <div className="flex gap-2">
                    <input 
                        type="text" 
                        className="flex-1 px-4 py-2 border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                        placeholder="Мамандықты теріңіз..."
                        value={newEmployee.role}
                        onChange={(e) => setNewEmployee({...newEmployee, role: e.target.value})}
                        autoFocus
                    />
                    <button 
                        type="button"
                        onClick={() => {
                            setIsCustomRole(false);
                            setNewEmployee({...newEmployee, role: availableRoles[0] || ''});
                        }} 
                        className="px-3 py-2 bg-gray-100 text-gray-500 hover:bg-gray-200 rounded-lg"
                        title="Тізімге қайту"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            )}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Жалақы түрі</label>
            <select 
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              value={newEmployee.salaryType}
              onChange={(e) => setNewEmployee({...newEmployee, salaryType: e.target.value})}
            >
              <option>Оклад</option>
              <option>% Процент</option>
              <option>Оклад + Бонус</option>
              <option>KPI бойынша</option>
            </select>
          </div>
        </div>

        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
           <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-bold text-blue-800">Қолжетімділік деңгейі (Access Level)</h3>
              <select 
                className="text-xs border-blue-200 rounded px-2 py-1 bg-white text-blue-600 font-medium"
                value={newEmployee.accessLevel}
                onChange={(e) => setNewEmployee({...newEmployee, accessLevel: e.target.value})}
              >
                <option value="Limited">Шектеулі (Limited)</option>
                <option value="Department Only">Тек өз бөлімі</option>
                <option value="Full Access">Толық рұқсат (Full)</option>
              </select>
           </div>
           <div className="flex gap-4 text-xs text-blue-700">
              <div className="flex items-center gap-1"><CheckCircle className="w-3 h-3"/> CRM көру</div>
              <div className="flex items-center gap-1"><CheckCircle className="w-3 h-3"/> Тапсырмалар</div>
              <div className="flex items-center gap-1 opacity-50"><X className="w-3 h-3"/> Қаржы модулі</div>
           </div>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <button onClick={() => setActiveTab('list')} className="px-6 py-2 rounded-lg text-gray-600 hover:bg-gray-100 font-medium">
            Болдырмау
          </button>
          <button onClick={handleAddEmployee} className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-medium shadow-md transition-transform active:scale-95">
            Сақтау
          </button>
        </div>
      </div>
    </div>
  );
};

const StatusBadge = ({ status, className = '' }: { status: Status; className?: string }) => {
  const styles: Record<string, string> = {
    Active: 'bg-green-50 text-green-700 border-green-200',
    Vacation: 'bg-blue-50 text-blue-700 border-blue-200',
    'Fired': 'bg-gray-100 text-gray-500 border-gray-200 line-through',
    'Disabled': 'bg-red-50 text-red-700 border-red-200',
    Probation: 'bg-orange-50 text-orange-700 border-orange-200',
    'On Hold': 'bg-gray-100 text-gray-700 border-gray-200',
  };

  return (
    <span className={`px-2 py-1 rounded text-xs font-medium border ${styles[status] || styles['Active']} ${className}`}>
      {STATUS_TRANSLATIONS[status] || status}
    </span>
  );
};

const ProfileView = ({ 
  emp, 
  onStatusChange, 
  onToggleAccess, 
  onStartOnboarding,
  onResetPassword
}: { 
  emp: Employee,
  onStatusChange: (status: Status, emp: Employee) => void,
  onToggleAccess: (accessKey: keyof Employee['access'], emp: Employee) => void,
  onStartOnboarding: (emp: Employee) => void,
  onResetPassword: (emp: Employee) => void
}) => (
  <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-3 gap-6 pb-10">
    <div className="lg:col-span-1 space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-blue-500 to-indigo-600"></div>
        <div className="px-6 pb-6 relative">
          <div className="w-20 h-20 rounded-full bg-white p-1 absolute -top-10 left-6">
             <div className="w-full h-full rounded-full bg-indigo-100 flex items-center justify-center text-xl font-bold text-indigo-700 border-2 border-white shadow-sm">
               {emp.name.charAt(0)}
             </div>
          </div>
          <div className="mt-12 flex justify-between items-start">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{emp.name}</h2>
              <p className="text-sm text-gray-500">{emp.role}</p>
            </div>
            <div className="flex flex-col items-end">
                <span className="text-xs text-gray-400 mb-1">Статус:</span>
                <select 
                   className="text-xs font-medium px-2 py-1 rounded border bg-white cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none"
                   value={emp.status}
                   onChange={(e) => onStatusChange(e.target.value as Status, emp)}
                   style={{
                       borderColor: emp.status === 'Active' ? '#bbf7d0' : '#e5e7eb',
                       backgroundColor: emp.status === 'Active' ? '#f0fdf4' : '#fff',
                       color: emp.status === 'Active' ? '#15803d' : '#374151'
                   }}
                >
                    <option value="Active">Белсенді</option>
                    <option value="Vacation">Демалыста</option>
                    <option value="Probation">Сынақ мерзімі</option>
                    <option value="On Hold">Күтуде</option>
                    <option value="Fired">Жұмыстан кеткен</option>
                    <option value="Disabled">Бұғатталған</option>
                </select>
            </div>
          </div>
          
          <div className="mt-6 space-y-3">
            <div className="flex items-center text-sm text-gray-600 gap-3">
              <Briefcase className="w-4 h-4 text-gray-400" /> {emp.department}
            </div>
            <div className="flex items-center text-sm text-gray-600 gap-3">
              <MapPin className="w-4 h-4 text-gray-400" /> {emp.city}
            </div>
            <div className="flex items-center text-sm text-gray-600 gap-3">
              <CreditCard className="w-4 h-4 text-gray-400" /> {emp.salaryType}
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-100">
             <button 
                onClick={() => onStartOnboarding(emp)}
                className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center justify-center gap-2 mb-3 shadow-sm"
             >
                <FileText className="w-4 h-4" />
                Бейімдеуді (Onboarding) бастау
             </button>
             <button 
                onClick={() => onResetPassword(emp)}
                className="w-full py-2 bg-gray-50 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-100 flex items-center justify-center gap-2"
             >
                <Key className="w-4 h-4" />
                Құпия сөзді өзгерту
             </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Shield className="w-4 h-4 text-gray-500" /> Қауіпсіздік
        </h3>
        <div className="space-y-4 text-xs">
          <div className="flex justify-between border-b border-gray-50 pb-2">
            <span className="text-gray-500">Соңғы кіру:</span>
            <span className="font-medium text-gray-800">{emp.lastLogin}</span>
          </div>
          <div className="flex justify-between border-b border-gray-50 pb-2">
            <span className="text-gray-500">IP Мекенжай:</span>
            <span className="font-mono text-gray-600">{emp.ip}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Құрылғы:</span>
            <span className="font-medium text-gray-800">{emp.device}</span>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-gray-100 flex gap-2">
          <button className="flex-1 py-1.5 text-xs bg-red-50 text-red-600 rounded hover:bg-red-100 font-medium">
            Бұғаттау
          </button>
          <button className="flex-1 py-1.5 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 font-medium">
            Логтар
          </button>
        </div>
      </div>
    </div>

    <div className="lg:col-span-2 space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex justify-between items-center mb-6">
           <h3 className="text-lg font-bold text-gray-800">Өнімділік & KPI</h3>
           <KPIBadge score={emp.kpi} />
        </div>
        
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="text-xs text-gray-500 mb-1">Сатылым/Жоба (осы айда)</div>
            <div className="text-2xl font-bold text-gray-800">14</div>
          </div>
           <div className="p-4 bg-gray-50 rounded-lg">
            <div className="text-xs text-gray-500 mb-1">Дедлайн сақтау</div>
            <div className="text-2xl font-bold text-green-600">98%</div>
          </div>
        </div>

        <div className="space-y-4">
           <div>
             <div className="flex justify-between text-sm mb-1">
               <span className="text-gray-600">Жоспардың орындалуы</span>
               <span className="font-bold text-gray-800">92%</span>
             </div>
             <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
               <div className="h-full bg-blue-600 w-[92%]"></div>
             </div>
           </div>
           <div>
             <div className="flex justify-between text-sm mb-1">
               <span className="text-gray-600">Клиент бағасы (NPS)</span>
               <span className="font-bold text-gray-800">4.8/5</span>
             </div>
             <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
               <div className="h-full bg-green-500 w-[96%]"></div>
             </div>
           </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Lock className="w-5 h-5 text-gray-400" />
          Қолжетімділік (Access Control)
        </h3>
        <p className="text-sm text-gray-500 mb-6">Бұл қызметкер қандай модульдерді көре алатынын басқарыңыз. Рұқсатты өзгерту үшін қатарды басыңыз.</p>
        
        <div className="space-y-4">
          {Object.entries(emp.access).map(([key, hasAccess]) => (
            <div 
                key={key} 
                className="flex items-center justify-between p-3 border border-gray-100 rounded-lg hover:bg-gray-50 cursor-pointer group"
                onClick={() => onToggleAccess(key as any, emp)}
            >
               <div className="flex items-center gap-3">
                 <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${hasAccess ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                    {hasAccess ? <Unlock className="w-4 h-4"/> : <Lock className="w-4 h-4"/>}
                 </div>
                 <div>
                   <p className="text-sm font-medium text-gray-800 capitalize">
                       {ACCESS_TRANSLATIONS[key] || key}
                   </p>
                   <p className="text-xs text-gray-500">{hasAccess ? 'Толық рұқсат' : 'Бұғатталған'}</p>
                 </div>
               </div>
               <div className={`w-10 h-6 rounded-full p-1 cursor-pointer transition-colors ${hasAccess ? 'bg-blue-600' : 'bg-gray-300'}`}>
                 <div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform ${hasAccess ? 'translate-x-4' : ''}`}></div>
               </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);


const OnboardingView = ({ 
  emp, 
  onboardingTasks, 
  toggleTask,
  setActiveTab
}: { 
  emp: Employee, 
  onboardingTasks: any[], 
  toggleTask: (id: number) => void,
  setActiveTab: (tab: string) => void
}) => {
  const completedCount = onboardingTasks.filter(t => t.completed).length;
  const totalCount = onboardingTasks.length;
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="animate-fade-in max-w-4xl mx-auto pb-10">
      <div className="mb-6 flex items-center justify-between">
           <div className="flex items-center gap-4">
               <button onClick={() => setActiveTab('profile')} className="p-2 bg-white hover:bg-gray-100 rounded-lg border border-gray-200 text-gray-500">
                  <ChevronRight className="w-5 h-5 rotate-180" />
               </button>
               <div>
                  <h2 className="text-2xl font-bold text-gray-800">Бейімдеу (Onboarding): {emp.name}</h2>
                  <p className="text-sm text-gray-500">Жаңа қызметкердің бейімделу чек-листі</p>
               </div>
           </div>
           <div className="bg-white px-4 py-2 rounded-lg border border-gray-200 shadow-sm flex items-center gap-2">
               <span className="text-sm font-medium text-gray-600">Статус:</span>
               <span className={`text-sm font-bold ${progress === 100 ? 'text-green-600' : 'text-blue-600'}`}>
                  {progress === 100 ? 'Аяқталды' : 'Процессте'}
               </span>
           </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-6">
              <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm text-center">
                  <div className="relative w-32 h-32 mx-auto mb-4">
                      <svg className="w-full h-full transform -rotate-90">
                          <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-gray-100" />
                          <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="transparent" 
                              className={`${progress === 100 ? 'text-green-500' : 'text-blue-600'} transition-all duration-1000 ease-out`}
                              strokeDasharray={351}
                              strokeDashoffset={351 - (351 * progress) / 100}
                              strokeLinecap="round"
                          />
                      </svg>
                      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-2xl font-bold text-gray-800">
                          {progress}%
                      </div>
                  </div>
                  <p className="text-sm text-gray-500">
                      {completedCount} / {totalCount} тапсырма орындалды
                  </p>
                  <button className="mt-4 w-full py-2 bg-blue-50 text-blue-600 text-sm font-medium rounded-lg hover:bg-blue-100 transition-colors">
                      Есеп беру (PDF)
                  </button>
              </div>

              <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-500" /> Қажетті құжаттар
                  </h3>
                  <ul className="space-y-3 text-sm text-gray-600">
                      <li className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500"></div> Жеке куәлік
                      </li>
                      <li className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500"></div> Еңбек шарты (ТД)
                      </li>
                      <li className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-gray-300"></div> NDA (Құпиялылық)
                      </li>
                      <li className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-gray-300"></div> Түйіндеме (CV)
                      </li>
                  </ul>
                  <button className="mt-4 w-full py-2 border border-dashed border-gray-300 text-gray-500 text-xs rounded-lg hover:bg-gray-50">
                      + Құжат жүктеу
                  </button>
              </div>
          </div>

          <div className="md:col-span-2 space-y-4">
              {onboardingTasks.map((task) => (
                  <div 
                      key={task.id} 
                      className={`group p-4 rounded-xl border transition-all cursor-pointer flex items-center gap-4 ${task.completed ? 'bg-green-50 border-green-200' : 'bg-white border-gray-100 hover:border-blue-200 hover:shadow-sm'}`}
                      onClick={() => toggleTask(task.id)}
                  >
                      <div className={`w-6 h-6 rounded border flex items-center justify-center transition-colors ${task.completed ? 'bg-green-500 border-green-500 text-white' : 'bg-white border-gray-300 text-transparent group-hover:border-blue-400'}`}>
                          <CheckSquare className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                          <p className={`font-medium ${task.completed ? 'text-green-800 line-through opacity-70' : 'text-gray-800'}`}>
                              {task.text}
                          </p>
                          <div className="flex gap-2 mt-1">
                              <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-500 uppercase tracking-wide">{task.type}</span>
                          </div>
                      </div>
                      {task.completed && <div className="text-xs text-green-600 font-medium">Орындалды</div>}
                  </div>
              ))}

              {progress === 100 && (
                   <div className="mt-6 p-4 bg-blue-600 text-white rounded-xl shadow-lg flex items-center justify-between animate-slide-up">
                       <div className="flex items-center gap-3">
                          <div className="p-2 bg-white/20 rounded-lg">
                              <UserCheck className="w-6 h-6" />
                          </div>
                          <div>
                              <h4 className="font-bold">Құттықтаймыз!</h4>
                              <p className="text-sm opacity-90">Қызметкер толығымен бейімделді.</p>
                          </div>
                       </div>
                       <button onClick={() => setActiveTab('profile')} className="px-4 py-2 bg-white text-blue-600 rounded-lg font-bold text-sm hover:bg-blue-50">
                           Профильге оралу
                       </button>
                   </div>
              )}
          </div>
      </div>
    </div>
  );
};

const LoginScreen = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      console.error(err);
      let errMsg = err.message || 'Хаттама кезінде қате пайда болды';
      if (err.code === 'auth/invalid-credential') {
        errMsg = 'Логин немесе құпия сөз қате. Егер қате болса, алдымен "Тіркелу" батырмасымен жаңа аккаунт ашыңыз.';
      } else if (err.code === 'auth/email-already-in-use') {
        errMsg = 'Бұл пошта тіркелген. Кіру түймесін басыңыз.';
      } else if (err.code === 'auth/weak-password') {
        errMsg = 'Құпия сөз тым әлсіз (кемінде 6 белгі).';
      }
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
          {isLogin ? 'Жүйеге кіру' : 'Тіркелу'}
        </h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <form className="space-y-6" onSubmit={handleEmailAuth}>
            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <div className="mt-1">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Құпия сөз</label>
              <div className="mt-1">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="text-red-600 text-sm">{error}</div>
            )}

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
              >
                {loading ? 'Күте тұрыңыз...' : (isLogin ? 'Кіру' : 'Тіркелу')}
              </button>
            </div>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Немесе</span>
              </div>
            </div>

            <div className="mt-6">
              <button
                onClick={signInWithGoogle}
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Google арқылы кіру
              </button>
            </div>
          </div>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm font-medium text-blue-600 hover:text-blue-500"
            >
              {isLogin ? 'Аккаунтыңыз жоқ па? Тіркелу' : 'Аккаунтыңыз бар ма? Кіру'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(initialLeaveRequests);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    
    let unsubs: (() => void)[] = [];
        const qAttendance = collection(db, 'attendance');
        const unsubAttendance = onSnapshot(qAttendance, (snapshot) => {
          const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as AttendanceRecord }));
          setAttendanceRecords(data);
        });
        unsubs.push(unsubAttendance);
        
        const qAnnouncements = collection(db, 'announcements');
        const unsubAnnouncements = onSnapshot(qAnnouncements, (snapshot) => {
          const data = snapshot.docs.map(doc => {
            const annData = doc.data() as Announcement;
            return { 
              ...annData, 
              id: doc.id 
            };
          });
          
          setAnnouncements(prev => {
            const merged = [...initialAnnouncements];
            data.forEach(remoteDoc => {
              const idx = merged.findIndex(a => a.id.toString() === remoteDoc.id.toString());
              if (idx >= 0) {
                merged[idx] = { ...merged[idx], ...remoteDoc };
              } else {
                merged.push(remoteDoc);
              }
            });
            // Sort by date (newest first assuming dates are ISO)
            return merged.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          });
        });
        unsubs.push(unsubAnnouncements);
        
        const qEmployees = collection(db, 'employees');
        const unsubEmployees = onSnapshot(qEmployees, (snapshot) => {
          const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as Employee }));
          setEmployees(prev => {
            const merged = [...initialEmployees];
            data.forEach(remoteDoc => {
              const idx = merged.findIndex(e => e.id.toString() === remoteDoc.id.toString());
              if (idx >= 0) {
                merged[idx] = { ...merged[idx], ...remoteDoc };
              } else {
                merged.push(remoteDoc);
              }
            });
            // Sort employees by joinDate (newest first)
            return merged.sort((a, b) => new Date(b.joinDate || '2000-01-01').getTime() - new Date(a.joinDate || '2000-01-01').getTime());
          });
        }, (err) => {
          console.error("employees onSnapshot error:", err);
        });
        unsubs.push(unsubEmployees);
        
        const qLeaveRequests = collection(db, 'leaveRequests');
        const unsubLeaveRequests = onSnapshot(qLeaveRequests, (snapshot) => {
          const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as LeaveRequest }));
          setLeaveRequests(data);
        });
        unsubs.push(unsubLeaveRequests);
    
    return () => {
        unsubs.forEach(unsub => unsub());
    };
  }, [user]);

  const [announcements, setAnnouncements] = useState<Announcement[]>(initialAnnouncements);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [onboardingTasks, setOnboardingTasks] = useState(onboardingTemplates);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    department: 'Барлығы',
    role: 'Барлығы',
    city: 'Барлығы',
    status: 'Барлығы'
  });

  useEffect(() => {
    if (selectedEmployee) {
      const latest = employees.find(e => e.id === selectedEmployee.id);
      if (latest && JSON.stringify(latest) !== JSON.stringify(selectedEmployee)) {
        setSelectedEmployee(latest);
      }
    }
  }, [employees, selectedEmployee]);

  const [newEmployee, setNewEmployee] = useState({
      name: '',
      phone: '',
      email: '',
      password: '',
      department: 'Өндіріс',
      role: 'Продюсер',
      city: 'Алматы',
      salaryType: 'Оклад',
      accessLevel: 'Limited'
  });

  const [resetPasswordEmployee, setResetPasswordEmployee] = useState<Employee | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [isCustomRole, setIsCustomRole] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    if (!isCustomRole) {
      const availableRoles = departmentRolesMapping[newEmployee.department] || [];
      setNewEmployee(prev => ({
        ...prev,
        role: availableRoles.length > 0 ? availableRoles[0] : ''
      }));
    }
  }, [newEmployee.department, isCustomRole]);

  const filteredEmployees = employees.filter(emp => {
    const s = searchTerm.toLowerCase();
    const matchesSearch = (emp.name || '').toLowerCase().includes(s) || 
                          (emp.phone || '').includes(s) ||
                          (emp.email || '').toLowerCase().includes(s);
    const matchesDept = filters.department === 'Барлығы' || emp.department === filters.department;
    const matchesRole = filters.role === 'Барлығы' || emp.role === filters.role;
    const matchesCity = filters.city === 'Барлығы' || emp.city === filters.city;
    const matchesStatus = filters.status === 'Барлығы' || emp.status === filters.status;

    return matchesSearch && matchesDept && matchesRole && matchesCity && matchesStatus;
  });

  const handleOpenProfile = (employee: Employee) => {
    setSelectedEmployee(employee);
    setActiveTab('profile');
  };

  const handleStartOnboarding = async (employee: Employee) => {
    setSelectedEmployee(employee);
    if (!employee.onboardingTasks || employee.onboardingTasks.length === 0) {
      const initialTasks = onboardingTemplates.map(t => ({...t, completed: false}));
      setOnboardingTasks(initialTasks);
      try {
        const empRef = doc(db, 'employees', employee.id.toString());
        await setDoc(empRef, { ...employee, onboardingTasks: initialTasks }, { merge: true });
      } catch (e) {
        console.error("Error setting onboarding tasks: ", e);
      }
    } else {
      setOnboardingTasks(employee.onboardingTasks);
    }
    setActiveTab('onboarding');
  };

  const handleBack = () => {
    if (activeTab === 'onboarding') {
        setActiveTab('profile');
    } else {
        setSelectedEmployee(null);
        setActiveTab('list');
    }
  };
  
  const toggleTask = async (id: number) => {
      if (!selectedEmployee) return;
      const updatedTasks = onboardingTasks.map(t => t.id === id ? {...t, completed: !t.completed} : t);
      setOnboardingTasks(updatedTasks);
      try {
        const empRef = doc(db, 'employees', selectedEmployee.id.toString());
        await setDoc(empRef, { ...selectedEmployee, onboardingTasks: updatedTasks }, { merge: true });
      } catch (e) {
        console.error("Error updating onboarding task: ", e);
      }
  };

  const handleAddEmployee = async () => {
    if (!newEmployee.name || !newEmployee.email || !newEmployee.password || !newEmployee.role) {
        alert("Аты-жөні, Email, Пароль және Мамандық міндетті өрістер!");
        return;
    }
    
    try {
        // Create user in Firebase Auth using a secondary app to avoid logging out the admin
        let secondaryApp;
        const existingSecondary = getApps().find(a => a.name === "SecondaryApp");
        if (existingSecondary) {
            secondaryApp = existingSecondary;
        } else {
            secondaryApp = initializeApp(app.options, "SecondaryApp");
        }
        
        const secondaryAuth = getAuth(secondaryApp);
        await createUserWithEmailAndPassword(secondaryAuth, newEmployee.email, newEmployee.password);
        await secondaryAuth.signOut(); // Just in case, though it shouldn't affect main auth

        const employeeToAdd = {
            name: newEmployee.name,
            role: newEmployee.role,
            department: newEmployee.department,
            city: newEmployee.city,
            phone: newEmployee.phone || '',
            email: newEmployee.email,
            kpi: 0, 
            status: 'Probation',
            joinDate: new Date().toISOString().split('T')[0],
            salaryType: newEmployee.salaryType,
            access: {
                crm: true,
                finance: newEmployee.accessLevel === 'Full Access',
                clients: newEmployee.accessLevel !== 'Limited',
                production: true,
                quality: false
            }
        };

        await addDoc(collection(db, 'employees'), employeeToAdd);
        alert(`${newEmployee.name} сәтті қосылды!`);
        
        setNewEmployee({
            name: '',
            phone: '',
            email: '',
            password: '',
            department: 'Өндіріс',
            role: 'Продюсер',
            city: 'Алматы',
            salaryType: 'Оклад',
            accessLevel: 'Limited'
        });
        setIsCustomRole(false);
        setActiveTab('list');
    } catch (e: any) {
        console.error("Error adding employee: ", e);
        if (e.code === 'auth/email-already-in-use') {
            setEmailError("Данный email уже есть в системе (Бұл email жүйеде тіркелген).");
        } else {
            let errorMsg = "Қызметкерді қосу кезінде қате кетті.";
            if (e.code === 'auth/weak-password') {
                errorMsg = "Құпия сөз тым әлсіз. Кемінде 6 таңба керек.";
            } else {
                errorMsg += " " + (e.message || "");
            }
            alert(errorMsg);
        }
    }
  };

  const handleStatusChange = async (newStatus: Status, emp: Employee) => {
      try {
        const empRef = doc(db, 'employees', emp.id.toString());
        await setDoc(empRef, { ...emp, status: newStatus }, { merge: true });
      } catch (e) {
         console.error("Error updating status: ", e);
         alert("Статусты өзгерту кезінде қате кетті.");
      }
  };

  const handleToggleAccess = async (accessKey: keyof Employee['access'], emp: Employee) => {
      try {
        const newAccess = { ...emp.access, [accessKey]: !emp.access[accessKey] };
        const empRef = doc(db, 'employees', emp.id.toString());
        await setDoc(empRef, { ...emp, access: newAccess }, { merge: true });
      } catch (e) {
          console.error("Error updating access: ", e);
          alert("Қолжетімділікті өзгерту кезінде қате кетті.");
      }
  };

  const handleResetPassword = (emp: Employee) => {
      setResetPasswordEmployee(emp);
      setNewPassword('');
  };

  const submitPasswordChange = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!resetPasswordEmployee) return;
      
      if (newPassword.length < 6) {
          alert('Құпия сөз кемінде 6 таңбадан тұруы керек.');
          return;
      }

      setIsResetting(true);
      try {
          const empRef = doc(db, 'employees', resetPasswordEmployee.id.toString());
          await setDoc(empRef, { ...resetPasswordEmployee, password: newPassword }, { merge: true });
          alert('Құпия сөз сәтті өзгертілді!');
          setResetPasswordEmployee(null);
      } catch (e) {
          console.error("Error setting password: ", e);
          alert('Құпия сөзді өзгерту кезінде қате кетті.');
      } finally {
          setIsResetting(false);
      }
  };

  const handleLeaveAction = async (id: number | string, action: 'Approved' | 'Rejected') => {
      try {
          const reqRef = doc(db, 'leaveRequests', id.toString());
          await setDoc(reqRef, { status: action }, { merge: true });
      } catch (e) {
          console.error("Error updating leave request status: ", e);
      }
  };

  const handleAddAnnouncement = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const title = (form.elements.namedItem('title') as HTMLInputElement).value;
      const content = (form.elements.namedItem('content') as HTMLTextAreaElement).value;
      const type = (form.elements.namedItem('type') as HTMLSelectElement).value as Announcement['type'];
      
      if(!title || !content) return;

      const newAnn = {
          title,
          content,
          date: new Date().toISOString().split('T')[0],
          author: 'HR Админ',
          type,
          color: type === 'Маңызды' ? 'bg-red-50 text-red-700 border-red-200' : 
                 type === 'Мереке' ? 'bg-green-50 text-green-700 border-green-200' : 
                 'bg-blue-50 text-blue-700 border-blue-200'
      };

      try {
          await addDoc(collection(db, 'announcements'), newAnn);
          form.reset();
      } catch (e) {
          console.error("Error adding announcement: ", e);
      }
  };

  // --- VIEW RENDERERS ---


  const AttendanceView = () => {
    return (
      <div className="animate-fade-in space-y-6 pb-10">
        <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100">
           <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                 <CalendarDays className="w-6 h-6" />
              </div>
              <div>
                 <h2 className="text-lg font-bold text-gray-800">Бүгінгі табель</h2>
                 <p className="text-sm text-gray-500">Келіп-кету және кешігулерді бақылау</p>
              </div>
           </div>
           <div className="flex gap-2">
              <input type="date" className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 outline-none focus:border-blue-500" defaultValue={new Date().toISOString().split('T')[0]} />
              <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200">
                 Экспорт (Excel)
              </button>
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
            <div className="text-sm font-medium text-gray-500 mb-1">Барлық қызметкерлер</div>
            <div className="text-2xl font-bold text-gray-800">{attendanceRecords.length}</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-green-100 shadow-sm">
            <div className="text-sm font-medium text-green-600 mb-1">Уақытында келді</div>
            <div className="text-2xl font-bold text-green-700">
                {attendanceRecords.filter((record: any) => record.status === 'OnTime').length}
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-orange-100 shadow-sm">
            <div className="text-sm font-medium text-orange-600 mb-1">Кешікті</div>
            <div className="text-2xl font-bold text-orange-700">
                {attendanceRecords.filter((record: any) => record.status === 'Late').length}
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-red-100 shadow-sm">
            <div className="text-sm font-medium text-red-600 mb-1">Келмеді</div>
            <div className="text-2xl font-bold text-red-700">
                {attendanceRecords.filter((record: any) => record.status === 'Absent').length}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 font-semibold">Қызметкер</th>
                  <th className="p-4 font-semibold">Жұмыс кестесі</th>
                  <th className="p-4 font-semibold">Кіру / Шығу</th>
                  <th className="p-4 font-semibold">Статус</th>
                  <th className="p-4 font-semibold">Шегерім / Ескерту</th>
                  <th className="p-4 font-semibold text-right">Әрекет</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {attendanceRecords.map((record: any) => (
                  <tr key={record.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4">
                      <div className="font-medium text-gray-900">{record.empName}</div>
                      <div className="text-xs text-gray-500">{record.role}</div>
                    </td>
                    <td className="p-4 text-sm text-gray-600">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {record.shift}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-sm font-bold text-gray-800">{record.checkIn}</div>
                      <div className="text-xs text-gray-400">Шығу: {record.checkOut}</div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${
                          record.status === 'OnTime' ? 'bg-green-100 text-green-700' :
                          record.status === 'Late' ? 'bg-orange-100 text-orange-700' :
                          record.status === 'Absent' ? 'bg-red-100 text-red-700' :
                          'bg-blue-100 text-blue-700'
                      }`}>
                          {record.status === 'OnTime' ? 'Уақытында' :
                           record.status === 'Late' ? 'Кешікті' :
                           record.status === 'Absent' ? 'Келмеді' : 'Демалыста'}
                      </span>
                    </td>
                    <td className="p-4">
                      {record.penalty > 0 ? (
                          <div>
                              <div className="text-sm font-bold text-red-600">-{record.penalty} ₸</div>
                              <div className="text-xs text-gray-500">{record.note}</div>
                          </div>
                      ) : (
                          <div className="text-sm text-gray-400">{record.note || '-'}</div>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <button className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Өңдеу">
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const InternalCommsView = () => {
      const [commsTab, setCommsTab] = useState('announcements'); // announcements, orgchart

      return (
          <div className="animate-fade-in space-y-6 pb-10">
              {/* Comms Header Tabs */}
              <div className="flex border-b border-gray-200 bg-white rounded-t-xl px-4 pt-4">
                  <button 
                      onClick={() => setCommsTab('announcements')}
                      className={`px-6 py-3 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${commsTab === 'announcements' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                  >
                      <Megaphone className="w-4 h-4" /> Хабарландырулар
                  </button>
                  <button 
                      onClick={() => setCommsTab('orgchart')}
                      className={`px-6 py-3 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${commsTab === 'orgchart' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                  >
                      <Network className="w-4 h-4" /> Компания құрылымы (Org Chart)
                  </button>
              </div>

              {commsTab === 'announcements' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Left: Form */}
                      <div className="lg:col-span-1">
                          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                                  <PlusCircle className="w-5 h-5 text-blue-600" /> Жаңа хабарландыру
                              </h3>
                              <form onSubmit={handleAddAnnouncement} className="space-y-4">
                                  <div>
                                      <label className="block text-xs font-medium text-gray-700 mb-1">Тақырыбы</label>
                                      <input name="title" type="text" className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Мысалы: Жаңа ережелер..." required />
                                  </div>
                                  <div>
                                      <label className="block text-xs font-medium text-gray-700 mb-1">Түрі</label>
                                      <select name="type" className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white">
                                          <option>Жаңалық</option>
                                          <option>Маңызды</option>
                                          <option>Мереке</option>
                                      </select>
                                  </div>
                                  <div>
                                      <label className="block text-xs font-medium text-gray-700 mb-1">Мәтіні</label>
                                      <textarea name="content" rows={4} className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Хабарландыру мәтінін осында жазыңыз..." required></textarea>
                                  </div>
                                  <button type="submit" className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-colors shadow-sm">
                                      Жариялау
                                  </button>
                              </form>
                          </div>
                      </div>

                      {/* Right: Feed */}
                      <div className="lg:col-span-2 space-y-4">
                          {announcements.map((ann) => {
                              const Icon = ann.type === 'Маңызды' ? AlertCircle : ann.type === 'Мереке' ? UserCheck : Megaphone;
                              return (
                                  <div key={ann.id} className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex gap-4">
                                      <div className="flex-shrink-0">
                                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${ann.color.split(' ')[0]}`}>
                                              <Icon className={`w-6 h-6 ${ann.color.split(' ')[1]}`} />
                                          </div>
                                      </div>
                                      <div className="flex-1">
                                          <div className="flex justify-between items-start mb-2">
                                              <div>
                                                  <h4 className="text-lg font-bold text-gray-900">{ann.title}</h4>
                                                  <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                                      <span className="font-medium text-gray-700">{ann.author}</span> • 
                                                      <span>{ann.date}</span> • 
                                                      <span className={`px-2 py-0.5 rounded-full border ${ann.color} bg-opacity-20`}>{ann.type}</span>
                                                  </div>
                                              </div>
                                          </div>
                                          <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 p-4 rounded-lg border border-gray-100 mt-3">
                                              {ann.content}
                                          </p>
                                          <div className="mt-4 flex gap-4 text-sm text-gray-500">
                                              <button className="flex items-center gap-1 hover:text-blue-600 transition-colors">
                                                  <CheckCircle className="w-4 h-4" /> Оқыдым (24)
                                              </button>
                                              <button className="flex items-center gap-1 hover:text-blue-600 transition-colors">
                                                  <MessageSquare className="w-4 h-4" /> Пікір (5)
                                              </button>
                                          </div>
                                      </div>
                                  </div>
                              );
                          })}
                      </div>
                  </div>
              )}

              {commsTab === 'orgchart' && (
                  <div className="bg-white p-8 rounded-xl border border-gray-100 shadow-sm overflow-x-auto">
                      <div className="min-w-[1000px] flex flex-col items-center py-6">
                          {/* CEO Level */}
                          <div className="flex flex-col items-center">
                              <div className="bg-slate-900 text-white px-8 py-4 rounded-xl shadow-lg border-2 border-slate-700 text-center z-10 relative">
                                  <div className="font-bold text-lg">Бас Директор (CEO)</div>
                                  <div className="text-xs text-slate-400 mt-1">Барлық бөлімдерге басшылық етеді</div>
                              </div>
                              <div className="w-px h-10 bg-slate-300"></div>
                          </div>

                          {/* Departments Level */}
                          <div className="flex justify-center relative w-full px-10">
                              {/* Horizontal Connecting Line */}
                              <div className="absolute top-0 left-[10%] right-[10%] h-px bg-slate-300"></div>
                              
                              <div className="flex justify-between w-full gap-4">
                                  {/* Dept 1 */}
                                  <div className="flex flex-col items-center flex-1">
                                      <div className="w-px h-6 bg-slate-300 -mt-px"></div>
                                      <div className="bg-blue-50 border border-blue-200 px-4 py-3 rounded-lg text-center w-full shadow-sm">
                                          <div className="font-bold text-blue-800 text-sm mb-1">Өндіріс</div>
                                          <div className="text-xs text-blue-600 font-medium bg-white rounded border border-blue-100 py-1 px-2 mb-1">Продюсерлер</div>
                                          <div className="text-xs text-blue-600 font-medium bg-white rounded border border-blue-100 py-1 px-2">Монтажерлер</div>
                                      </div>
                                  </div>

                                  {/* Dept 2 */}
                                  <div className="flex flex-col items-center flex-1">
                                      <div className="w-px h-6 bg-slate-300 -mt-px"></div>
                                      <div className="bg-green-50 border border-green-200 px-4 py-3 rounded-lg text-center w-full shadow-sm">
                                          <div className="font-bold text-green-800 text-sm mb-1">Коммерция</div>
                                          <div className="text-xs text-green-600 font-medium bg-white rounded border border-green-100 py-1 px-2 mb-1">Сату бөлімі</div>
                                          <div className="text-xs text-green-600 font-medium bg-white rounded border border-green-100 py-1 px-2">Инвайтерлер</div>
                                      </div>
                                  </div>

                                  {/* Dept 3 */}
                                  <div className="flex flex-col items-center flex-1">
                                      <div className="w-px h-6 bg-slate-300 -mt-px"></div>
                                      <div className="bg-purple-50 border border-purple-200 px-4 py-3 rounded-lg text-center w-full shadow-sm">
                                          <div className="font-bold text-purple-800 text-sm mb-1">Сапа бөлімі</div>
                                          <div className="text-xs text-purple-600 font-medium bg-white rounded border border-purple-100 py-1 px-2 mb-1">Аудиторлар</div>
                                          <div className="text-xs text-purple-600 font-medium bg-white rounded border border-purple-100 py-1 px-2">Менеджерлер</div>
                                      </div>
                                  </div>

                                  {/* Dept 4 */}
                                  <div className="flex flex-col items-center flex-1">
                                      <div className="w-px h-6 bg-slate-300 -mt-px"></div>
                                      <div className="bg-orange-50 border border-orange-200 px-4 py-3 rounded-lg text-center w-full shadow-sm">
                                          <div className="font-bold text-orange-800 text-sm mb-1">HR & АДМ</div>
                                          <div className="text-xs text-orange-600 font-medium bg-white rounded border border-orange-100 py-1 px-2 mb-1">HR Менеджер</div>
                                          <div className="text-xs text-orange-600 font-medium bg-white rounded border border-orange-100 py-1 px-2">Офис-менеджер</div>
                                      </div>
                                  </div>

                                  {/* Dept 5 */}
                                  <div className="flex flex-col items-center flex-1">
                                      <div className="w-px h-6 bg-slate-300 -mt-px"></div>
                                      <div className="bg-indigo-50 border border-indigo-200 px-4 py-3 rounded-lg text-center w-full shadow-sm">
                                          <div className="font-bold text-indigo-800 text-sm mb-1">IT Бөлімі</div>
                                          <div className="text-xs text-indigo-600 font-medium bg-white rounded border border-indigo-100 py-1 px-2 mb-1">Бағдарламашылар</div>
                                          <div className="text-xs text-indigo-600 font-medium bg-white rounded border border-indigo-100 py-1 px-2">Жүйелік әкімші</div>
                                      </div>
                                  </div>
                              </div>
                          </div>
                      </div>
                  </div>
              )}
          </div>
      );
  };


  const DashboardView = () => (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pb-10">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-gray-500 text-sm font-medium">Барлық қызметкерлер</span>
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-3xl font-bold text-gray-800">{employees.length}</div>
          <div className="text-xs text-green-600 mt-1 flex items-center">
            <UserPlus className="w-3 h-3 mr-1" /> +3 жаңа осы айда
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-gray-500 text-sm font-medium">Белсенді (Active)</span>
            <Activity className="w-5 h-5 text-green-600" />
          </div>
          <div className="text-3xl font-bold text-gray-800">
            {employees.filter(e => e.status === 'Active').length}
          </div>
          <div className="text-xs text-gray-400 mt-1">Штаттың 92%</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-gray-500 text-sm font-medium">Демалыста</span>
            <Briefcase className="w-5 h-5 text-orange-500" />
          </div>
          <div className="text-3xl font-bold text-gray-800">
            {employees.filter(e => e.status === 'Vacation').length}
          </div>
          <div className="text-xs text-gray-400 mt-1">
             {leaveRequests.filter(r => r.status === 'Pending').length} жаңа сұраныс бар
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-gray-500 text-sm font-medium">Орташа KPI</span>
            <BarChart2 className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-3xl font-bold text-gray-800">82%</div>
          <div className="text-xs text-green-600 mt-1">Өткен айдан +4%</div>
        </div>
      </div>

      {/* Leave Requests & Vacations Module */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-orange-500" /> 
                Сұраныстар және Демалыстар
            </h3>
            <span className="text-xs font-medium bg-orange-100 text-orange-700 px-2 py-1 rounded">
                Күтуде: {leaveRequests.filter(r => r.status === 'Pending').length}
            </span>
        </div>
        <div className="p-0 overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="text-xs uppercase text-gray-500 bg-white border-b border-gray-100">
                        <th className="p-4 font-semibold">Қызметкер</th>
                        <th className="p-4 font-semibold">Түрі</th>
                        <th className="p-4 font-semibold">Уақыты (Күн)</th>
                        <th className="p-4 font-semibold">Мерзімі</th>
                        <th className="p-4 font-semibold">Статус / Әрекет</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {leaveRequests.map(req => (
                        <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                            <td className="p-4">
                                <div className="font-medium text-gray-900">{req.empName}</div>
                                <div className="text-xs text-gray-500">{req.role}</div>
                            </td>
                            <td className="p-4">
                                <span className={`text-sm font-medium ${req.type.includes('Демалыс') ? 'text-blue-600' : 'text-orange-600'}`}>
                                    {req.type}
                                </span>
                            </td>
                            <td className="p-4 text-sm font-bold text-gray-800">
                                {req.days} күн
                            </td>
                            <td className="p-4 text-sm text-gray-600">
                                {req.startDate} — {req.endDate}
                            </td>
                            <td className="p-4">
                                {req.status === 'Pending' ? (
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => handleLeaveAction(req.id, 'Approved')} className="p-1.5 bg-green-50 text-green-600 hover:bg-green-500 hover:text-white rounded transition-colors" title="Растау">
                                            <Check className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => handleLeaveAction(req.id, 'Rejected')} className="p-1.5 bg-red-50 text-red-600 hover:bg-red-500 hover:text-white rounded transition-colors" title="Қабылдамау">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                ) : (
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${req.status === 'Approved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {req.status === 'Approved' ? 'Расталды' : 'Қабылданбады'}
                                    </span>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
      </div>

      {/* Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Бөлімдер құрамы</h3>
          <div className="space-y-4">
            {[
              { name: 'Өндіріс', count: employees.filter(e => e.department === 'Өндіріс').length, color: 'bg-blue-500' },
              { name: 'Коммерция', count: employees.filter(e => e.department === 'Коммерция').length, color: 'bg-green-500' },
              { name: 'IT', count: employees.filter(e => e.department === 'IT').length, color: 'bg-indigo-500' },
              { name: 'Сапа бөлімі', count: employees.filter(e => e.department === 'Сапа бөлімі').length, color: 'bg-purple-500' },
              { name: 'АДМ', count: employees.filter(e => e.department === 'АДМ').length, color: 'bg-yellow-500' },
              { name: 'HR & Бухгалтерия', count: employees.filter(e => e.department === 'HR').length, color: 'bg-orange-500' },
            ].map((dept) => (
              <div key={dept.name} className="flex items-center">
                <div className="w-32 text-sm font-medium text-gray-600 truncate" title={dept.name}>{dept.name}</div>
                <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden mx-2">
                  <div 
                    className={`h-full ${dept.color}`} 
                    style={{ width: `${(dept.count / Math.max(employees.length, 1)) * 100}%` }}
                  ></div>
                </div>
                <div className="w-10 text-sm text-gray-800 font-bold text-right">{dept.count}</div>
              </div>
            ))}
          </div>
        </div>

         <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Үздік қызметкерлер (Топ-3)</h3>
          <div className="space-y-4">
             {employees.slice().sort((a,b) => b.kpi - a.kpi).slice(0,3).map((emp, idx) => (
               <div key={emp.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                 <div className="flex items-center gap-3">
                   <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xs">
                     {emp.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2)}
                   </div>
                   <div>
                     <p className="text-sm font-bold text-gray-800">{emp.name}</p>
                     <p className="text-xs text-gray-500">{emp.role}</p>
                   </div>
                 </div>
                 <div className="flex items-center gap-2">
                   <span className="text-xs text-gray-400">KPI</span>
                   <span className="text-green-600 font-bold">{emp.kpi}%</span>
                 </div>
               </div>
             ))}
          </div>
        </div>
      </div>
    </motion.div>
  );

  const ListView = () => (
    <div className="animate-fade-in space-y-4">
      <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-2.5 text-gray-400 w-5 h-5" />
          <input 
            type="text" 
            placeholder="Іздеу: Аты, телефон, email..." 
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <select 
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500"
            value={filters.department}
            onChange={(e) => setFilters({...filters, department: e.target.value})}
          >
            <option>Барлығы</option>
            {Object.keys(departmentRolesMapping).map(dept => (
                <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
          <select 
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500"
            value={filters.city}
            onChange={(e) => setFilters({...filters, city: e.target.value})}
          >
            <option>Барлығы</option>
            <option>Алматы</option>
            <option>Астана</option>
            <option>Шымкент</option>
          </select>
          <select 
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500"
            value={filters.status}
            onChange={(e) => setFilters({...filters, status: e.target.value})}
          >
            <option value="Барлығы">Барлығы</option>
            <option value="Active">Белсенді</option>
            <option value="Vacation">Демалыста</option>
            <option value="Probation">Сынақ мерзімі</option>
            <option value="Fired">Жұмыстан кеткен</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                <th className="p-4 font-semibold">Қызметкер</th>
                <th className="p-4 font-semibold">Бөлім & Рөл</th>
                <th className="p-4 font-semibold">Қала</th>
                <th className="p-4 font-semibold">KPI</th>
                <th className="p-4 font-semibold">Статус</th>
                <th className="p-4 font-semibold text-right">Әрекет</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredEmployees.map(emp => (
                <tr 
                  key={emp.id} 
                  className="hover:bg-blue-50/50 transition-colors cursor-pointer group"
                  onClick={() => handleOpenProfile(emp)}
                >
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm">
                        {emp.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">{emp.name}</div>
                        <div className="text-xs text-gray-500">{emp.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="text-sm text-gray-800">{emp.department}</div>
                    <div className="text-xs text-gray-500">{emp.role}</div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center text-sm text-gray-600 gap-1">
                      <MapPin className="w-3 h-3" /> {emp.city}
                    </div>
                  </td>
                  <td className="p-4">
                    <KPIBadge score={emp.kpi} />
                  </td>
                  <td className="p-4">
                    <StatusBadge status={emp.status} />
                  </td>
                  <td className="p-4 text-right">
                    <button className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-all shadow-sm" onClick={() => handleOpenProfile(emp)}>
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4 border-t border-gray-100 text-center text-xs text-gray-400">
          Барлығы: {filteredEmployees.length} қызметкер көрсетілді
        </div>
      </div>
    </div>
  );

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <div className="flex h-screen bg-gray-50 font-sans text-gray-900">
      <aside className="w-64 bg-slate-900 text-white flex flex-col hidden md:flex">
        <div className="p-6 border-b border-slate-800">
          <div className="text-xl font-bold tracking-tight text-blue-400">Meyram CRM</div>
          <div className="text-xs text-slate-500 mt-1">v2.0 Beta</div>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          <button className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${activeTab === 'dashboard' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`} onClick={() => setActiveTab('dashboard')}>
            <LayoutGrid className="w-5 h-5" /> Басты бет
          </button>
          <button className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${['list', 'profile', 'add', 'onboarding'].includes(activeTab) ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`} onClick={() => setActiveTab('list')}>
            <Users className="w-5 h-5" /> HR Модулі
          </button>
          <button className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${activeTab === 'comms' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`} onClick={() => setActiveTab('comms')}>
             <Megaphone className="w-5 h-5" /> Коммуникация
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors">
             <CreditCard className="w-5 h-5" /> Қаржы
          </button>
        </nav>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-10 flex-shrink-0">
          <div className="flex items-center gap-4">
            {(activeTab === 'profile' || activeTab === 'onboarding') && (
              <button onClick={handleBack} className="p-2 hover:bg-gray-100 rounded-lg text-gray-500">
                <ChevronRight className="w-5 h-5 rotate-180" />
              </button>
            )}
            <h1 className="text-xl font-bold text-gray-800">
              {activeTab === 'dashboard' && 'HR Басты беті'}
              {activeTab === 'list' && 'Қызметкерлер базасы'}
              {activeTab === 'profile' && selectedEmployee?.name}
              {activeTab === 'add' && 'Жаңа маман'}
              {activeTab === 'onboarding' && 'Бейімдеу (Onboarding)'}
              {activeTab === 'attendance' && 'Табель (Жұмыс уақыты)'}
              {activeTab === 'comms' && 'Ішкі коммуникация'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setActiveTab('comms')} 
              className={`p-2 rounded-lg transition-colors ${activeTab === 'comms' ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-100'}`}
              title="Ішкі коммуникация (Жаңалықтар, Құрылым)"
            >
              <Megaphone className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setActiveTab('attendance')} 
              className={`p-2 rounded-lg transition-colors ${activeTab === 'attendance' ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-100'}`}
              title="Жұмыс уақытын бақылау (Табель)"
            >
              <Clock className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setActiveTab('dashboard')} 
              className={`p-2 rounded-lg transition-colors ${activeTab === 'dashboard' ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-100'}`}
              title="Аналитика және Сұраныстар"
            >
              <BarChart2 className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setActiveTab('list')} 
              className={`p-2 rounded-lg transition-colors ${activeTab === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-100'}`}
              title="Барлық қызметкерлер тізімі"
            >
              <List className="w-5 h-5" />
            </button>
            <div className="h-6 w-px bg-gray-200 mx-1"></div>
            <button 
              onClick={() => setActiveTab('add')}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm active:scale-95"
            >
              <UserPlus className="w-4 h-4" />
              <span className="hidden sm:inline">Қызметкер қосу</span>
            </button>
            <button 
              onClick={() => signOut(auth)}
              className="p-2 ml-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Жүйеден шығу"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-gray-50 p-6">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && <DashboardView key="dashboard" />}
            {activeTab === 'list' && <ListView key="list" />}
            {activeTab === 'attendance' && <AttendanceView key="attendance" />}
            {activeTab === 'comms' && <InternalCommsView key="comms" />}
            {activeTab === 'add' && (
              <AddEmployeeForm 
                newEmployee={newEmployee} 
                setNewEmployee={setNewEmployee}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
                isCustomRole={isCustomRole}
                setIsCustomRole={setIsCustomRole}
                setActiveTab={setActiveTab}
                handleAddEmployee={handleAddEmployee}
                departmentRolesMapping={departmentRolesMapping}
                emailError={emailError}
                setEmailError={setEmailError}
              />
            )}
            {activeTab === 'profile' && selectedEmployee && (
              <ProfileView 
                emp={selectedEmployee} 
                onStatusChange={handleStatusChange}
                onToggleAccess={handleToggleAccess}
                onStartOnboarding={handleStartOnboarding}
                onResetPassword={handleResetPassword}
              />
            )}
            {activeTab === 'onboarding' && selectedEmployee && (
              <motion.div key="onboarding" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
                <OnboardingView 
                  emp={selectedEmployee}
                  onboardingTasks={onboardingTasks}
                  toggleTask={toggleTask}
                  setActiveTab={setActiveTab}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Password Reset Modal */}
      <AnimatePresence>
        {resetPasswordEmployee && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                <h3 className="font-bold text-gray-800 text-lg">Құпия сөзді өзгерту</h3>
                <button onClick={() => setResetPasswordEmployee(null)} className="text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6">
                <p className="text-sm text-gray-500 mb-4">
                  <span className="font-medium text-gray-800">{resetPasswordEmployee.name}</span> үшін жаңа құпия сөзді енгізіңіз.
                </p>
                <form onSubmit={submitPasswordChange} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Жаңа құпия сөз</label>
                    <input 
                      type="password" 
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="Кемінде 6 таңба"
                    />
                  </div>
                  <div className="flex gap-3 justify-end pt-4 mt-6 border-t border-gray-100">
                    <button type="button" onClick={() => setResetPasswordEmployee(null)} className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 text-sm font-medium">Болдырмау</button>
                    <button type="submit" disabled={isResetting} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50">
                      {isResetting ? 'Сақталуда...' : 'Сақтау'}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
