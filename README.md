<div align="center">

# 📼 mix-टेप

### Your songs. Your tape. Your महफ़िल.

A retro cassette music player for the browser, with spinning reels, a vinyl record and live chat rooms.


</div>

![mix-टेप screenshot](Images/screenshot.png)

---

## ✨ Side A: the player

- 🎞️ **Cassette deck** with spinning reels, chunky buttons and a click sound
- ▶️ **YouTube playlists:** paste a link and play
- 📁 **Local music:** pick a folder, and your files stay on your device
- 📜 **Playlist sidebar** for your local tracks
- 🌗 **Day and night themes** that follow the time in Kolkata
- 🕰️ **Live Kolkata clock** and a background that drifts with your mouse

## 💬 Side B: महफ़िल

Listen and talk. Sign in with Google, create a room, share the 6-letter code and chat in real time.

## ⌨️ Controls

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Previous / next |
| `↑` / `↓` | Volume up / down |

## 🛠️ Built with

Plain HTML, CSS and JavaScript, with no build step. The YouTube IFrame API handles playlists, and Firebase Authentication and Firestore power the chat.

## 🚀 Run it locally

```bash
git clone https://github.com/Gairik80/MIXtape.git
cd MIXtape
```

Then open the folder with **Live Server** in VS Code. Double-clicking `index.html` won't load the chat.

<details>
<summary><b>Using your own Firebase project for chat</b></summary>

1. Create a Firebase project and replace the config in `chat.js`.
2. Enable **Google** sign-in and create a **Firestore** database.
3. Add your domains under **Authentication → Settings → Authorized domains**.
4. Publish these Firestore rules:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /rooms/{code} {
      allow get, create: if request.auth != null;

      match /messages/{id} {
        allow read: if request.auth != null;
        allow create: if request.auth != null
          && request.resource.data.uid == request.auth.uid;
      }
    }
  }
}
```

Anyone signed in who has a room code can join it.

</details>

## 👤 Made by

**Gairik Chakraborty** · [@Gairik80](https://github.com/Gairik80)
**Debanjana Roy Chowdhury** . [@debanjana-rc](https://github.com/debanjana-rc)

<div align="center">

*Rewind. Play. Repeat.* 📼

</div>
