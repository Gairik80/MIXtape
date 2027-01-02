const cursor = document.querySelector('.cursor');

        document.addEventListener('mousemove', e => {
            cursor.setAttribute("style", "top: "+(e.pageY - 10)+"px; left: "+(e.pageX - 10)+"px;")
        })

        document.addEventListener('click', () => {
            cursor.classList.add("expand");

            setTimeout(() => {
                cursor.classList.remove("expand");
            }, 500)
        })

theme();

window.addEventListener('load', () => {
  const loadingScreen = document.getElementById('loadingScreen');
  setTimeout(() => {
    loadingScreen.classList.add('hidden');
  }, 300);
});

// --- Place time ---
function updateClock() {
  const clockEl = document.getElementById('clock');
  if (!clockEl) return;

  const now = new Date();
  const options = {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    // second: '2-digit',
    hour12: true
  };
  clockEl.textContent = now.toLocaleTimeString('en-US', options);
}

function theme() {
  const body = document.querySelector("body");
  const hour = new Date().toLocaleString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false
  });

  const h = parseInt(hour, 10);
  const isDaytime = h >= 6 && h < 18;

  body.classList.toggle('day-time', isDaytime);
  body.classList.toggle('night-time', !isDaytime);
}

updateClock();
setInterval(updateClock, 1000);

// --- Mouse parallax for background -----------------------------------------------
const body = document.body;
let targetX = 0, targetY = 0;
let currentX = 0, currentY = 0;

document.addEventListener('mousemove', (e) => {
  // normalize mouse position to -1 → 1 range
  const x = (e.clientX / window.innerWidth - 0.5) * 2;
  const y = (e.clientY / window.innerHeight - 0.5) * 2;

  targetX = x;
  targetY = y;
});

function animateBackground() {
  // smooth easing toward the target position
  currentX += (targetX - currentX) * 0.025;
  currentY += (targetY - currentY) * 0.025;

  const moveX = currentX * 7.5; // max shift in px — tweak strength here
  const moveY = currentY * 7.5;

  body.style.backgroundPosition = `calc(50% + ${moveX}px) calc(50% + ${moveY}px)`;

  requestAnimationFrame(animateBackground);
}

animateBackground();


// --- SOURCE MODE -----------------------------------------------------------------
let sourceMode = 'youtube'; // 'local' or 'youtube'
let ytPlayer = null;
let ytReady = false;
let isChangingSong = false;

const modeLocalBtn = document.getElementById('modeLocal');
const modeYouTubeBtn = document.getElementById('modeYouTube');

modeLocalBtn.addEventListener('click', () => setMode('local'));
modeYouTubeBtn.addEventListener('click', () => setMode('youtube'));

// --- YOUTUBE SETUP ---------------------------------------------------------------
const DEFAULT_YT_PLAYLIST_ID = 'PL1gfuz7ZYcaM2Z7sCGOWORCF0CGmonzOv';

let pendingPlaylistId = DEFAULT_YT_PLAYLIST_ID;
let autoPlayOnReady = false;
let errorSkips = 0;
let renderedYtList = '';
let shuffledYtList = '';

const ytLinkInput = document.getElementById('ytLinkInput');
const ytPlaylistUrlInput = document.getElementById('ytPlaylistUrl');
const loadYtPlaylistBtn = document.getElementById('loadYtPlaylistBtn');

// Set once, up front, so it can never be overwritten or missed
window.onYouTubeIframeAPIReady = createYTPlayer;

function loadYouTubeAPI() {
  if (ytPlayer || document.getElementById('yt-api')) return; // never load twice

  if (window.YT && YT.Player) {   // API already on the page
    createYTPlayer();
    return;
  }
  const tag = document.createElement('script');
  tag.id = 'yt-api';
  tag.src = 'https://www.youtube.com/iframe_api';
  document.body.appendChild(tag);
}

function createYTPlayer() {
  if (ytPlayer) return;
  ytPlayer = new YT.Player('youtube-player', {
    height: '200',
    width: '200',

    playerVars: {
      controls: 0,
      disablekb: 1,
      playsinline: 1,
      rel: 0
    },

    events: {
      onReady: () => {
        ytReady = true;
        ytPlayer.setVolume(volumeSlider.value);
        const options = { listType: 'playlist', list: pendingPlaylistId };
        if (autoPlayOnReady) ytPlayer.loadPlaylist(options);
        else ytPlayer.cuePlaylist(options);
        showPlaylistName(pendingPlaylistId);
      },
      onStateChange: onYTStateChange,
      onError: onYTError
    }
  });
}

function onYTError(event) {
  console.log('YouTube playback error code:', event.data);

  if (event.data === 2) {
    showToast("Couldn't load that playlist. Check that the link is correct and the playlist is Public or Unlisted.");
    return;
  }
  
  // 100 = removed/private, 101/150 = embedding blocked
  if ([100, 101, 150].includes(event.data)) {
    if (errorSkips < 5) {
      errorSkips++;
      isChangingSong = true;
      ytPlayer.nextVideo();
    } else {
      showToast("This playlist can't be played here. It may be private, a YouTube Mix, or its videos block embedding.");
    }
  }
}

function updateVinylLabel(videoId) {
  const label = document.getElementById('vinylLabel');
  if (!label) return;
  label.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

function onYTStateChange(event) {
  const reels = document.querySelectorAll('.reel');

  if (event.data === YT.PlayerState.PLAYING) {
    reels.forEach(r => r.style.animationPlayState = 'running');
    setActiveButton(playBtn);

    isChangingSong = false;
    errorSkips = 0;

    const videoData = ytPlayer.getVideoData();
    nowPlaying.textContent = videoData.title;
    updateVinylLabel(videoData.video_id);

    if (sourceMode === 'youtube') {
      renderYtPlaylist();
      highlightYtTrack();
    }

    if (shuffleMode && renderedYtList !== shuffledYtList) {
      shuffledYtList = renderedYtList;
      applyYtShuffle();
      setTimeout(() => (shuffledYtList = renderedYtList), 600);
    }

  }
  else if (event.data === YT.PlayerState.PAUSED && !isChangingSong) {
    reels.forEach(r => r.style.animationPlayState = 'paused');
    setActiveButton(pauseBtn);
  }
  else if (event.data === YT.PlayerState.CUED && sourceMode === 'youtube') {
    renderYtPlaylist(); // playlist loaded but not playing yet
  }
}

// --- YouTube tracks in the sidebar ---
const ytTitleCache = {};

async function ytTitle(id) {
  if (ytTitleCache[id]) return ytTitleCache[id];
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
    ytTitleCache[id] = (await r.json()).title;
  } catch {
    ytTitleCache[id] = 'Track';
  }
  return ytTitleCache[id];
}

function renderYtPlaylist() {
  const ids = ytReady && ytPlayer.getPlaylist();
  if (!ids || !ids.length) return;
  if (ids.join() === renderedYtList) return; // already drawn
  renderedYtList = ids.join();

  playlistEl.innerHTML = '';
  ids.forEach((id, i) => {
    const li = document.createElement('li');
    li.textContent = `Track ${i + 1}`;
    li.addEventListener('click', () => {
      isChangingSong = true;
      ytPlayer.playVideoAt(i);
      closeSidebarFn();
    });
    playlistEl.appendChild(li);
    ytTitle(id).then(t => (li.textContent = t));
  });
  highlightYtTrack();
}

function highlightYtTrack() {
  if (!ytReady) return;
  const idx = ytPlayer.getPlaylistIndex();
  [...playlistEl.children].forEach((li, i) => li.classList.toggle('active', i === idx));
}

// --- Mode switching ---
function setMode(mode) {
  sourceMode = mode;
  modeLocalBtn.classList.toggle('active', mode === 'local');
  modeYouTubeBtn.classList.toggle('active', mode === 'youtube');

  chooseFolderBtn.classList.toggle('hidden', mode === 'youtube');
  ytLinkInput.classList.toggle('hidden', mode === 'local');

  if (mode === 'youtube') {
    loadYouTubeAPI();
    renderedYtList = '';   // force a redraw of the sidebar
    renderYtPlaylist();
  }
  if (mode === 'local') {
    renderedYtList = '';
    renderPlaylist();
  }
}

// Extract a playlist ID from any pasted YouTube URL format
function extractPlaylistId(url) {
  const match = url.match(/[?&]list=([^&]+)/);
  return match ? match[1] : null;
}

function loadPlaylistFromInput() {
  const playlistId = extractPlaylistId(ytPlaylistUrlInput.value.trim());
  if (!playlistId) {
    alert('Could not find a playlist ID in that link. Make sure it includes "?list=..."');
    return;
  }

  player.pause();
  errorSkips = 0;
  renderedYtList = '';
  pendingPlaylistId = playlistId;
  autoPlayOnReady = true;

  if (ytReady) {
    ytReady = false;
    ytPlayer.destroy();
    ytPlayer = null;
    playlistEl.innerHTML = '';
    if (!document.getElementById('youtube-player')) {
      const div = document.createElement('div');
      div.id = 'youtube-player';
      document.body.appendChild(div);
    }
    createYTPlayer();
  } else {
    loadYouTubeAPI();
  }
}

loadYtPlaylistBtn.addEventListener('click', loadPlaylistFromInput);
ytPlaylistUrlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadPlaylistFromInput();
});

// Youtube Playlist Name --------------------------------------------------------------
async function showPlaylistName(id) {
  const title = document.getElementById('playlistName');
  const maker = document.getElementById('playlistMaker');
  try {
    const url = `https://www.youtube.com/playlist?list=${id}`;
    const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
    const data = await r.json();
    title.textContent = data.title;
    maker.textContent = data.author_name ? `by ${data.author_name}` : '';
  } catch {
    title.textContent = 'Your Favourite Songs!';
    maker.textContent = '';
  }
}

// Youtube Progress Bar JS ------------------------------------------------------------
const timeCurrent = document.getElementById('timeCurrent');
const timeTotal = document.getElementById('timeTotal');
let seeking = false;

function fmtTime(s) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
}

function getTimes() {
  if (sourceMode === 'local') {
    return { cur: player.currentTime, dur: player.duration };
  }
  if (ytReady && typeof ytPlayer.getDuration === 'function') {
    return { cur: ytPlayer.getCurrentTime(), dur: ytPlayer.getDuration() };
  }
  return { cur: 0, dur: 0 };
}

function setFill(pct) {
  seekBar.style.setProperty('--pct', pct + '%');
}

function updateProgress() {
  if (seeking) return;
  const { cur, dur } = getTimes();

  if (!dur || !isFinite(dur)) {
    seekBar.value = 0;
    setFill(0);
    timeCurrent.textContent = '0:00';
    timeTotal.textContent = '0:00';
    return;
  }

  const pct = (cur / dur) * 100;
  seekBar.value = pct * 10;      // slider range is 0–1000
  setFill(pct);
  timeCurrent.textContent = fmtTime(cur);
  timeTotal.textContent = fmtTime(dur);
}

// One timer for both modes. YouTube has no "time update" event, so we poll.
setInterval(updateProgress, 300);

// While dragging: show where you'd land, but don't seek yet
seekBar.addEventListener('input', () => {
  seeking = true;
  const { dur } = getTimes();
  const pct = seekBar.value / 10;
  setFill(pct);
  if (dur) timeCurrent.textContent = fmtTime((pct / 100) * dur);
});

// On release: actually seek
seekBar.addEventListener('change', () => {
  const { dur } = getTimes();
  if (dur && isFinite(dur)) {
    const target = (seekBar.value / 1000) * dur;
    if (sourceMode === 'local') player.currentTime = target;
    else if (ytReady) ytPlayer.seekTo(target, true);
  }
  seeking = false;
  seekBar.blur(); // so Space/arrow shortcuts keep working
});

// MUSIC FOLDER PLAYER JS -------------------------------------------------------------
const folderInput = document.getElementById('folderInput');
const chooseFolderBtn = document.getElementById('chooseFolderBtn');
const player = document.getElementById('player');
const nowPlaying = document.getElementById('nowPlaying');
const playlistEl = document.getElementById('sidebarplaylist');

let songs = [];
let currentIndex = 0;

chooseFolderBtn.addEventListener('click', () => folderInput.click());

folderInput.addEventListener('change', (e) => {
  const files = Array.from(e.target.files).filter(f => f.type.startsWith('audio/'));

  if (files.length === 0) {
    showToast('No audio files found in that folder.');
    return;
  }

  if (ytPlayer && ytReady) {
    ytPlayer.pauseVideo();
  }
  // Release the previous folder's blob URLs before creating new ones, otherwise picking a folder more than once leaks memory for the session
  songs.forEach(song => URL.revokeObjectURL(song.url));

  // Extract folder name from the first file's relative path
  const folderName = files[0].webkitRelativePath.split('/')[0];
  chooseFolderBtn.textContent = `📁 ${folderName}`;

  songs = files.map(file => ({
    name: cleanSongName(file.name),
    url: URL.createObjectURL(file)
  }));

  renderPlaylist();
  loadSong(0);
});

// cleanSongName("Song Name 320kbps.mp3")        // "Song Name"
// cleanSongName("Track - (320 KBPS).mp3")       // "Track -"
// cleanSongName("My Song [128kbps].mp3")        // "My Song"
// cleanSongName("Artist - Title 192.mp3")       // "Artist - Title"

function cleanSongName(filename) {
  return filename
    .replace(/\.[^/.]+$/, '')                          // remove extension
    .replace(/\[?\(?\b\d{2,4}\s?kbps\b\)?\]?/gi, '')     // remove "320kbps", "(320 kbps)", "[128kbps]" etc
    .replace(/\[?\(?\b(320|256|192|128|64)\b\)?\]?/gi, '') // remove bare bitrate numbers left over
    .replace(/\s{2,}/g, ' ')                             // collapse leftover double spaces
    .trim();                                              // trim leading/trailing spaces/dashes
}


// --- SOURCE DROPDOWN ---
const sourceDropdownToggle = document.getElementById('sourceDropdownToggle');
const sourceDropdownPanel = document.getElementById('sourceDropdownPanel');

sourceDropdownToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  sourceDropdownPanel.classList.toggle('open');
});

// close it when clicking anywhere outside
document.addEventListener('click', (e) => {
  if (!sourceDropdownPanel.contains(e.target) && e.target !== sourceDropdownToggle) {
    sourceDropdownPanel.classList.remove('open');
  }
});

window.addEventListener('load', () => setMode('youtube'));


// --- BUTTON CONTROLS --------------------------------------------------------------------------
const allButtons = document.querySelectorAll('.Buttons button');
const playBtn = document.getElementById('play');
const pauseBtn = document.getElementById('pause');
const nextBtn = document.getElementById('next');
const prevBtn = document.getElementById('previous');

// --- Click sound ---
const clickSound = new Audio('Audio/Button_press1.mp3');
clickSound.volume = 0.4;

function playClickSound() {
  clickSound.currentTime = 0;
  clickSound.play();
}

allButtons.forEach(btn => {
  btn.addEventListener('pointerdown', playClickSound);
});

// --- Button state helpers ---
function setActiveButton(btn) {
  allButtons.forEach(b => {
    clearTimeout(b._pressTimeout);
    b.classList.remove('pressed');
  });
  btn.classList.add('pressed');
}

function flashPressed(btn) {
  if (!btn) return;
  btn.classList.add('pressed');
  clearTimeout(btn._pressTimeout);
  btn._pressTimeout = setTimeout(() => {
    btn.classList.remove('pressed');
  }, 200);
}

// --- Play ---
playBtn.addEventListener('click', () => {
  if (sourceMode === 'local') {
    player.play();
  } else if (ytReady) {
    ytPlayer.playVideo();
  }
});

// --- Pause ---
pauseBtn.addEventListener('click', () => {
  if (sourceMode === 'local') {
    player.pause();
  } else if (ytReady) {
    ytPlayer.pauseVideo();
  }
});

// --- Next ---
nextBtn.addEventListener('click', (e) => {
  if (sourceMode === 'local') {
    currentIndex = getNextIndex();
    loadSong(currentIndex);
  } else if (ytReady) {
    isChangingSong = true;
    ytPlayer.nextVideo();
  }
  flashPressed(e.currentTarget);
});

// --- Previous ---
prevBtn.addEventListener('click', (e) => {
  if (sourceMode === 'local') {
    currentIndex = getPrevIndex();
    loadSong(currentIndex);
  } else if (ytReady) {
    isChangingSong = true;
    ytPlayer.previousVideo();
  }
  flashPressed(e.currentTarget);
});

player.addEventListener('ended', () => {
  currentIndex = getNextIndex();
  loadSong(currentIndex);
});

// SHUFFLER -----------------------------------------------------------------------
const shuffleBtn = document.getElementById('shuffleBtn');
let shuffleMode = false;
let shuffledOrder = [];

function applyYtShuffle() {
  if (!ytReady || !ytPlayer.getPlaylist()?.length) return;
  ytPlayer.setShuffle(shuffleMode);
  setTimeout(renderYtPlaylist, 500);   // redraw the sidebar in the new order
}

shuffleBtn.addEventListener('click', () => {
  shuffleMode = !shuffleMode;
  shuffleBtn.classList.toggle('active', shuffleMode);

  if (shuffleMode) shuffledOrder = generateShuffledOrder();
  if (sourceMode === 'youtube') applyYtShuffle();
});

function generateShuffledOrder() {
  const indices = songs.map((_, i) => i).filter(i => i !== currentIndex);
  // Fisher-Yates shuffle
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return [currentIndex, ...indices]; // current song stays first, rest shuffled
}

function getNextIndex() {
  if (!shuffleMode) {
    return (currentIndex + 1) % songs.length;
  }

  const posInShuffle = shuffledOrder.indexOf(currentIndex);
  const nextPos = (posInShuffle + 1) % shuffledOrder.length;

  // reshuffle once we've looped through everything
  if (nextPos === 0) {
    shuffledOrder = generateShuffledOrder();
    return shuffledOrder[0];
  }

  return shuffledOrder[nextPos];
}

function getPrevIndex() {
  if (!shuffleMode) {
    return (currentIndex - 1 + songs.length) % songs.length;
  }

  const posInShuffle = shuffledOrder.indexOf(currentIndex);
  const prevPos = (posInShuffle - 1 + shuffledOrder.length) % shuffledOrder.length;
  return shuffledOrder[prevPos];
}


// SIDEBAR JS------------------------------------------------------------------------
const playlistSidebar = document.getElementById('playlistSidebar');
const playlistToggle = document.getElementById('playlistToggle');
const closeSidebar = document.getElementById('closeSidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');

playlistToggle.addEventListener('click', () => {
  playlistSidebar.classList.add('open');
  sidebarOverlay.classList.add('visible');
});

function closeSidebarFn() {
  playlistSidebar.classList.remove('open');
  sidebarOverlay.classList.remove('visible');
}

closeSidebar.addEventListener('click', closeSidebarFn);
sidebarOverlay.addEventListener('click', closeSidebarFn);

// renderPlaylist — adds "active" highlight + instant play on click
function renderPlaylist() {
  playlistEl.innerHTML = '';
  songs.forEach((song, index) => {
    const li = document.createElement('li');
    li.textContent = song.name;
    if (index === currentIndex) li.classList.add('active');

    li.addEventListener('click', () => {
      loadSong(index);
      closeSidebarFn(); // optional — closes sidebar after picking a song
    });

    playlistEl.appendChild(li);
  });
}

// loadSong — re-renders playlist so the active highlight follows the current song
function loadSong(index) {
  currentIndex = index;
  const song = songs[currentIndex];
  player.src = song.url;
  player.play();
  nowPlaying.textContent = `${song.name}`;
  renderPlaylist(); // refresh so .active class updates to the new song
}


const volumeSlider = document.getElementById('volumeSlider');
const volumeIcon = document.getElementById('volumeIcon');

// Setting initial volume to match the slider's starting value
player.volume = volumeSlider.value / 100;

volumeSlider.addEventListener('input', () => {
  const vol = volumeSlider.value / 100;

  if (sourceMode === 'local') {
    player.volume = vol;
  } else if (ytReady) {
    ytPlayer.setVolume(volumeSlider.value); // YouTube API uses 0–100, not 0–1
  }

  updateVolumeIcon(vol);
});

function updateVolumeIcon(vol) {
  if (vol === 0) {
    volumeIcon.textContent = '';
  } else if (vol < 0.5) {
    volumeIcon.textContent = '';
  } else {
    volumeIcon.textContent = '';
  }
}

// Optional: click the icon to mute/unmute, remembering last volume
let lastVolume = player.volume;

volumeIcon.addEventListener('click', () => {
  if (player.volume > 0) {
    lastVolume = player.volume;
    player.volume = 0;
    volumeSlider.value = 0;
  } else {
    player.volume = lastVolume;
    volumeSlider.value = lastVolume * 100;
  }
  updateVolumeIcon(player.volume);
});

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
  // No hijack typing in the playlist URL field (or any input/textarea)
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  // preventing page scroll on space/arrows
  if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
    e.preventDefault();
  }

  switch (e.key) {
    case ' ': {
      let nowPlaying_;
      if (sourceMode === 'local') {
        nowPlaying_ = player.paused; // about to start playing
        player.paused ? player.play() : player.pause();
      } else if (ytReady) {
        nowPlaying_ = ytPlayer.getPlayerState() === 1; // currently playing → about to pause
        ytPlayer.getPlayerState() === 1 ? ytPlayer.pauseVideo() : ytPlayer.playVideo();
      }
      setActiveButton(nowPlaying_ ? playBtn : pauseBtn);
      clickSound.play();
      break;
    }
    case 'ArrowRight':
      nextBtn.click(); // click handler already flashes the button
      clickSound.play();
      break;
    case 'ArrowLeft':
      prevBtn.click(); // click handler already flashes the button
      clickSound.play();
      break;
    case 'ArrowUp':
      volumeSlider.value = Math.min(100, Number(volumeSlider.value) + 5);
      volumeSlider.dispatchEvent(new Event('input')); // triggers your existing volume handler
      break;
    case 'ArrowDown':
      volumeSlider.value = Math.max(0, Number(volumeSlider.value) - 5);
      volumeSlider.dispatchEvent(new Event('input'));
      break;
  }
});

// Poor Man's TOAST
function showToast(message, type = 'info') {
  let box = document.getElementById('toast-box');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toast-box';
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;   // safe for user-typed text
  box.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}
