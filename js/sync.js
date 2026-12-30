import { getAuth } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

let syncTimer = null, unsubscribe = null, currentCode = null;

export async function startSync(code) {
  stopSync();
  currentCode = code;
  const ref = doc(getFirestore(), 'rooms', code);
  const snap = await getDoc(ref);
  if (currentCode !== code) return;   // left while loading

  if (snap.data()?.hostUid === getAuth().currentUser.uid) host(ref);
  else unsubscribe = onSnapshot(ref, (s) => follow(s.data()));
}

export function stopSync() {
  currentCode = null;
  clearInterval(syncTimer);
  unsubscribe?.();
  unsubscribe = null;
}

function host(ref) {
  let last = {};
  syncTimer = setInterval(() => {
    if (!ytReady) return;
    const now = {
      videoId: ytPlayer.getVideoData().video_id || '',
      playing: sourceMode === 'youtube' && ytPlayer.getPlayerState() === 1,
      time: ytPlayer.getCurrentTime() || 0,
      at: Date.now()
    };
    const expected = last.time + (last.playing ? (now.at - last.at) / 1000 : 0);
    const changed = now.videoId !== last.videoId || now.playing !== last.playing ||
      Math.abs(now.time - expected) > 2 || now.at - last.at > 10000;
    if (!now.videoId || !changed) return;
    last = now;
    setDoc(ref, { videoId: now.videoId, playing: now.playing,
      time: now.time, updatedAt: serverTimestamp() }, { merge: true });
  }, 1000);
}

function follow(data) {
  if (!data?.videoId || !ytReady) return;
  if (sourceMode !== 'youtube') setMode('youtube');

  const age = (Date.now() - (data.updatedAt?.toMillis() ?? Date.now())) / 1000;
  if (age > 30) return;
  const target = data.time + (data.playing ? Math.max(0, age) : 0);

  if (ytPlayer.getVideoData().video_id !== data.videoId) {
    ytPlayer.loadVideoById(data.videoId, target);
  } else if (Math.abs(ytPlayer.getCurrentTime() - target) > 2) {
    ytPlayer.seekTo(target, true);
  }
  data.playing ? ytPlayer.playVideo() : ytPlayer.pauseVideo();
}