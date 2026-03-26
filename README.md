# 🕐 Liquid Clock Panel

<p align="center">
  <img src="https://img.shields.io/badge/GNOME_Shell-45%20%7C%2046%20%7C%2047-blue?style=flat-square&logo=gnome&logoColor=white" />
  <img src="https://img.shields.io/badge/ZorinOS-compatible-brightgreen?style=flat-square" />
  <img src="https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square" />
  <img src="https://img.shields.io/badge/version-1.0-orange?style=flat-square" />
</p>

<p align="center">
  A macOS-inspired <strong>liquid glass</strong> clock panel extension for GNOME Shell.<br/>
  Replaces the default date/time indicator with a minimal, frosted-glass popup featuring a live clock, calendar, media player controls, and a Do Not Disturb toggle.
</p>

---

## ✨ Features

- **Liquid glass popup** — frosted, semi-transparent panel with subtle white borders and soft shadows
- **Live clock & date** — displayed in Turkish locale on the panel (`26 Mar Per   14:29`)
- **Mini calendar** — navigate between months and years with `‹` / `›` arrows; today's date highlighted in blue
- **Media player** — automatically detects any MPRIS-compatible player (Spotify, VLC, Firefox, Rhythmbox…) and shows track title, artist, and playback controls (⏮ ▶/⏸ ⏭)
- **Do Not Disturb toggle** — pill-style switch that reads and writes `org.gnome.desktop.notifications show-banners` in real time
- **Replaces the default clock** — hides GNOME's built-in `dateMenu` so there's no duplicate
- **Rightmost position** — forces itself to the far right of the panel, past system indicators (Wi-Fi, Bluetooth, sound, battery)

---

## 📸 Preview

> _The popup uses a frosted white glass effect that adapts to any wallpaper._

| Panel label | Popup open |
|-------------|------------|
| `26 Mar Per   14:29` | Clock · Calendar · Media · DND toggle |

---

## 📦 Installation

### Requirements

- GNOME Shell **45, 46, or 47** (ZorinOS 17+ ships with 46)
- `git` installed

### Install from GitHub

```bash
# Clone into your local extensions folder
git clone https://github.com/YOUR_USERNAME/liquid-clock-gnome.git \
  ~/.local/share/gnome-shell/extensions/liquid-clock@onee

# Restart GNOME Shell (X11 only)
killall -3 gnome-shell

# Enable the extension
gnome-extensions enable liquid-clock@onee
```

### Install via ZIP

1. Download the latest `liquid-clock.zip` from [Releases](../../releases)
2. Extract it:
```bash
unzip liquid-clock.zip -d ~/.local/share/gnome-shell/extensions/
```
3. Restart and enable:
```bash
killall -3 gnome-shell
gnome-extensions enable liquid-clock@onee
```

---

## 🗂 File Structure

```
liquid-clock@onee/
├── extension.js      # Main extension logic
├── metadata.json     # GNOME Shell metadata (uuid, supported versions)
└── stylesheet.css    # Custom popup menu styles
```

---

## 🔧 How It Works

### Panel button
Registers a `PanelMenu.Button` in the `right` box and moves it to `index 999` (rightmost slot) so it always appears after all system indicators.

### Popup
Built entirely with `St.BoxLayout` widgets — no external dependencies. The glass effect is achieved with:
```css
background-color: rgba(255, 255, 255, 0.18);
border: 1px solid rgba(255, 255, 255, 0.45);
border-radius: 18px;
box-shadow: 0 4px 32px rgba(0, 0, 0, 0.22);
```

### Media player (MPRIS)
On popup open, queries the D-Bus session for any name matching `org.mpris.MediaPlayer2.*`. Subscribes to `g-properties-changed` to update title/artist/status in real time. Playback commands are sent via direct `Gio.DBus.session.call()`.

### Do Not Disturb
Reads and writes `org.gnome.desktop.notifications` → `show-banners`. When `show-banners = false`, DND is **on**. The toggle animates the knob left/right via `margin-left`.

---

## 🌐 Compatibility

| Environment | Status |
|---|---|
| ZorinOS 17 (GNOME 46, X11) | ✅ Tested |
| Ubuntu 24.04 (GNOME 46) | ✅ Should work |
| Fedora 40 (GNOME 46) | ✅ Should work |
| Wayland | ⚠️ `killall -3 gnome-shell` won't reload — log out and back in |
| GNOME 44 or below | ❌ Not supported (ESM imports required) |

---

## 🛠 Troubleshooting

**Extension not showing after install**
```bash
journalctl -f -o cat /usr/bin/gnome-shell
```
Check for JS errors, then verify the UUID matches the folder name exactly: `liquid-clock@onee`.

**Extension listed but won't enable**
Make sure you're on GNOME 45–47:
```bash
gnome-shell --version
```

**Media player not detected**
The player must support MPRIS2. Test with:
```bash
dbus-send --session --print-reply --dest=org.freedesktop.DBus \
  /org/freedesktop/DBus org.freedesktop.DBus.ListNames \
  | grep mpris
```

**DND toggle doesn't work**
Verify the schema exists:
```bash
gsettings get org.gnome.desktop.notifications show-banners
```

---

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first.

1. Fork the repo
2. Create your branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'Add my feature'`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

---

## 📄 License

MIT © 2025 — feel free to use, modify, and distribute.

---

<p align="center">Made with ☕ and way too many <code>killall -3 gnome-shell</code> commands.</p>
