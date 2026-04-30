import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, addDoc } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function test() {
  try {
    const docRef = await addDoc(collection(db, 'announcements'), {
      title: 'Test',
      content: 'Test content',
      date: new Date().toISOString(),
      author: 'Test Author',
      type: 'Жаңалық',
      color: 'bg-blue-50 text-blue-700 border-blue-200'
    });
    console.log("Added doc:", docRef.id);
    
    const docs = await getDocs(collection(db, 'announcements'));
    console.log("Docs count:", docs.docs.length);
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}
test();
