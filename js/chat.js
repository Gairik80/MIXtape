import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, setDoc, addDoc, query, orderBy, limitToLast, onSnapshot, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

// For the Real-time Song Sync
import { startSync, stopSync } from './sync.js';

const app = initializeApp({
  apiKey: "AIzaSyAyTsf5foETQMhMIWqhhTRzZY3ygChdZQk",
  authDomain: "fir-mixtape-1a7a0.firebaseapp.com",
  projectId: "fir-mixtape-1a7a0",
  appId: "1:977753151844:web:4b706f9901dc707aa14271"
});
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById('chat-' + id);

let room = null;
let stop = null; // stops listening to the current room

function show() {
  const user = auth.currentUser;
  $('login').hidden = !!user;
  $('lobby').hidden = !user || !!room;
  $('messages').hidden = $('send').hidden = $('leave').hidden = !room;
  $('signout').hidden = !user;
  $('room').hidden = !room;
  $('room').textContent = room ? `Room ${room}` : 'महफ़िल';
  $('error').textContent = '';
}

function leave() {

  stopSync();

  stop?.();
  stop = room = null;
  $('messages').replaceChildren();
  show();
}

function enter(code) {
  room = code;

  startSync(code);

  show();
  let firstLoad = true;   // resets each time you join a room
  const q = query(collection(db, 'rooms', code, 'messages'), orderBy('createdAt'), limitToLast(25));

  stop = onSnapshot(q, (snap) => {
    $('messages').replaceChildren(...snap.docs.map((d) => {
      const msg = d.data();
      const row = document.createElement('div');
      row.className = msg.uid === auth.currentUser?.uid ? 'row sent' : 'row';

      const pfp = document.createElement('img');
      pfp.src = msg.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(msg.name || 'User');
      pfp.alt = '';
      pfp.referrerPolicy = 'no-referrer';

      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      const name = document.createElement('small');
      name.textContent = msg.name || 'Someone';
      bubble.append(name, msg.text);

      row.append(pfp, bubble);
      return row;
    }));
    $('messages').scrollTop = $('messages').scrollHeight;

    const chatOpen = document.getElementById('chat-window').classList.contains('open');
    if (!firstLoad && !chatOpen) {
      snap.docChanges().forEach((change) => {
        const msg = change.doc.data();
        if (change.type === 'added' && msg.uid !== auth.currentUser?.uid) {
          showToast(`${msg.name || 'Someone'}: ${msg.text}`);
        }
      });
    }
    firstLoad = false;
  }, () => showToast('Could not load messages.', 'error'));
}

const fail = () => { $('error').textContent = 'Something went wrong. Try again.'; };

onAuthStateChanged(auth, (user) => (user ? show() : leave()));

$('open').onclick = () => $('window').classList.add('open');
$('close').onclick = () => $('window').classList.remove('open');
$('leave').onclick = leave;
$('signin').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(fail);
$('signout').onclick = () => signOut(auth);

$('create').onclick = async () => {
  const code = Math.random().toString(36).slice(2, 8).toUpperCase();
  try {
    await setDoc(doc(db, 'rooms', code), {
      hostUid: auth.currentUser.uid,   // the creator is the host
      createdAt: serverTimestamp()
    });
    enter(code);
  } catch { fail(); }
};

$('join').onsubmit = async (e) => {
  e.preventDefault();
  const code = $('code').value.trim().toUpperCase();
  if (!code) return;
  try {
    if ((await getDoc(doc(db, 'rooms', code))).exists()) enter(code);
    else $('error').textContent = 'No room with that code.';
  } catch { fail(); }
};

$('send').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('text').value.trim();
  if (!text) return;
  $('text').value = '';
  const { uid, displayName, photoURL } = auth.currentUser;
  addDoc(collection(db, 'rooms', room, 'messages'),
    { text, uid, name: displayName, photoURL, createdAt: serverTimestamp() }).catch(fail);
};