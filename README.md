# Rift 2.0

Rift is a colorful, privacy-first desktop browser for gamers and creators. It has zero telemetry, a toggleable Techy Mode, a local AI sidebar that talks only to your own freeellm server, an offline ambient soundscape mixer, real Chromium extension loading, and a built-in Extension Publisher Studio.

![Rift](build/icon.png)

## Stack

- **Electron 37 (Chromium engine)** for real Chrome page rendering, native Manifest V3 extension loading, Web Audio, and a standalone `Rift.exe`.
- **React 19 + TypeScript + Vite 7** for the browser shell and every `rift://` page.
- **Node built-ins + Electron APIs only** in the main process. No analytics, no crash reporting, no network calls to Rift Labs or any third party.
- **electron-builder** for Windows `.exe` (NSIS, x64 + x86), `.msi` (x64), and Linux builds.

## What is inside

- **Tabs and windows:** multi-tab Chromium engine, reopen closed tab, pin, drag reorder, audio indicator, memory per tab, split-screen view (`Ctrl+Shift+\`), color-coded tab islands with hover preview cards (`Ctrl+Alt+G`).
- **Smart omnibox:** `rift://` routes, real URLs, localhost, IPs, domains, or search queries through your chosen engine.
- **8 vibrant themes + Custom Theme Studio:** 4 dark palettes (Rift Prism, Solar Flare, Cyber Mint, Sakura Drift), 4 light palettes (Rift Daylight, Coastal Breeze, Citrus Pop, Lavender Mist), instant light/dark switch (`Ctrl+Shift+L`), system auto mode, custom colors, glass blur, font size, and density.
- **Standard vs. Techy Mode (`Ctrl+Shift+D`):** progressive disclosure. Everyday browsing stays plain English; Techy Mode unlocks deep panels, diagnostics, and engine controls.
- **privacy tools:** built-in ad/tracker/analytics blocker, HTTPS-Only upgrade, tracking parameter stripping (`utm_*`, `fbclid`, `gclid`, `ref`), WebRTC leak protection (`disable_non_proxied_udp`), and Canvas/WebGL fingerprint noise.
- **Techy controls:** DNS-over-HTTPS resolver presets or custom URL, HTTP/SOCKS5 proxy, custom request headers, User-Agent / platform / hardwareConcurrency / timezone / locale / referrer overrides, per-domain CSS + sandboxed JavaScript injections, Chromium launch switches and feature flags, raw `config.json` export/import, live Network monitor (status, headers, duration, TLS details when Chromium exposes them), and a Task Manager with per-tab PID, CPU, memory, JS heap, and End Process.
- **Local AI sidebar:** connects only to `http://127.0.0.1:31415/v1` (freeellm). It calls `GET /models` only when you open the sidebar or press Refresh models, never at startup. Streaming multi-turn chat, Summarize Page (`Ctrl+Shift+S`), page context preview, local URL/phishing/tracker scanner, and Techy-only raw JSON payload/response inspector, token counter, and temperature/top_p/max_tokens sliders.
- **Ambient Soundscape Mixer:** 100% offline Web Audio synthesis (Coastal Beach Waves, High-Altitude Wind, Cosmic Rift Resonance, layered Rift Shore Mix), UI click sounds, auto-duck when a tab plays audio, Panic Cloak instant mute, and a live FFT visualizer in Techy Mode.
- **Extensions:** real unpacked Manifest V3 extensions through `session.loadExtension`, toolbar popup windows, options pages, enable/disable/reload/remove. The **Publisher Studio (`rift://extensions/publish`)** creates starter projects, validates `manifest.json` with plain-English permission warnings, and packages `.zip` and `.crx` with no store gatekeeper.
- **Gaming and privacy shortcuts:** Game Mode RAM Freeze (`Ctrl+Shift+G`), Panic Cloak (`Alt+X` / `F9`), and 23 fully customizable shortcuts in `rift://settings/shortcuts`.
- **24 native `rift://` pages:** newtab, settings (14 sections), extensions, extensions/publish, flags, network, processes, history, bookmarks, downloads, about.

## Run from source

```bash
npm install
npm run dev        # Vite dev server + Electron
npm run build      # renderer + electron compile
npm run start      # build, then launch Electron
```

This repo also runs without npm scripts:

```bash
node node_modules/typescript/bin/tsc -p tsconfig.electron.json
node node_modules/vite/bin/vite.js build
node node_modules/electron/dist/electron.exe .
```

## Local AI (freeellm)

Rift AI expects an OpenAI-compatible server at `http://127.0.0.1:31415/v1` with `GET /models` and `POST /chat/completions` (streaming SSE supported). The URL is fixed in code; there is no cloud fallback.

A small demo server is included for testing the full flow:

```bash
node scripts/mock-freeellm.mjs
```

It serves `/v1/models` and streaming `/v1/chat/completions` on `127.0.0.1:31415`.

## Build installers

```bash
npm run dist                                        # NSIS .exe (x64) and more
node node_modules/electron-builder/out/cli/cli.js --win nsis --x64 --ia32 --publish never
node node_modules/electron-builder/out/cli/cli.js --win msi --x64 --publish never
node node_modules/electron-builder/out/cli/cli.js --linux AppImage deb tar.gz --x64 --publish never
```

Output goes to `release/`.

## Platform notes

- **Windows:** `Rift-Setup-2.0.0-x64.exe` and `Rift-Setup-2.0.0-ia32.exe` (NSIS, per-user install, desktop + Start menu shortcuts), `Rift-Setup-2.0.0-x64.msi` (Windows Installer), and `Rift-Setup-2.0.0.exe` (combined x64 + x86 installer). Unpacked builds are in `release/win-unpacked/Rift.exe` and `release/win-ia32-unpacked/Rift.exe`. Builds are unsigned, so Windows SmartScreen warns on first run.
- **Linux (x64):** `rift-browser-2.0.0.zip` and `rift-browser-2.0.0.tar.gz` archive the ready-to-run `linux-unpacked` folder. AppImage and `.deb` cannot be built reliably on Windows (AppImage needs symlink permission, `.deb` needs Linux tooling). Build them on a Linux host with the `--linux AppImage deb` command above.
- **Android `.apk`:** not possible with this stack. Electron is a desktop runtime, and the Rift shell, extensions, and engine controls depend on desktop Chromium APIs. A native Android app would be a separate rewrite.

## Privacy contract (enforced in code)

- `ai.baseUrl` is always forced to `http://127.0.0.1:31415/v1` at startup, on update, and on import.
- `ui.aiOpen` and `techy.cloaked` are never persisted as `true`; every launch resets them.
- Model lists load only on explicit user action (sidebar open transition or Refresh models click).
- Settings, bookmarks, history, and downloads live only in the local app data folder (`%APPDATA%/Rift` on Windows).
- No analytics SDK, no update pings, no remote fonts, no audio downloads.

## Project layout

```
src/shared/      typed contract, themes, shortcuts, navigation helpers
src/main/        main process: tabs, routing, security, extensions, publisher, AI service
src/preload/     contextBridge preload (window.rift) and isolated tab preload
src/renderer/    React shell, 24 pages, AI sidebar, audio mixer, styles
scripts/         icon generator, mock freeellm server
docs/            architecture contract
build/           app icons
```

## Known limits

- Extensions load only from unpacked folders. Chrome Web Store `.crx` installs and some `chrome.action` badge APIs are not supported by Electron.
- Sidebar quick-launch sites (Discord, Twitch, YouTube) open as cards in a new tab, not embedded iframes, because the production CSP forbids frames.
- TLS protocol and cipher appear in the Network monitor and HUD only when Chromium exposes security details; otherwise they stay blank.
- Proxy, DoH, WebRTC, hardware acceleration, and custom launch switches apply at the next launch.
- A Panic Cloak triggered while an external page is focused also listens for Esc inside the page; the global shortcuts (`Alt+X`, `F9`) always work.

## License

MIT
