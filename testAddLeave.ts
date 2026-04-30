import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, addDoc } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const initialLeaveRequests = [
  { empName: 'Мұрат Алиев', role: 'Монтажер', type: 'Кезекті демалыс', days: 14, startDate: '2023-10-15', endDate: '2023-10-29', status: 'Approved' },
  { empName: 'Сауле Әкімова', role: 'Сапа менеджері', type: 'Сұрану (Ауруға байланысты)', days: 2, startDate: '2023-10-26', endDate: '2023-10-27', status: 'Pending' },
  { empName: 'Ержан Болатов', role: 'Инвайтер', type: 'Сұрану (Жеке шаруа)', days: 1, startDate: '2023-10-28', endDate: '2023-10-28', status: 'Pending' }
];

async function test() {
  try {
    const docs = await getDocs(collection(db, 'leaveRequests'));
    if (docs.docs.length === 0) {
      for (const req of initialLeaveRequests) {
        const docRef = await addDoc(collection(db, 'leaveRequests'), req);
        console.log("Added doc:", docRef.id);
      }
    }
    console.log("Done");
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}
test();
