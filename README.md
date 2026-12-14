<div align="center">

<img src="docs/banner.png" alt="NextSUSFS" width="100%">

[![Release](https://img.shields.io/github/v/release/ifoknr/NextSUSFS?color=34d399&label=release)](https://github.com/ifoknr/NextSUSFS/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/ifoknr/NextSUSFS/total?color=34d399)](https://github.com/ifoknr/NextSUSFS/releases)
[![License](https://img.shields.io/badge/license-AGPLv3-5b8cff)](LICENSE)

</div>

# NextSUSFS

Kernel-level root hiding with [SuSFS](https://gitlab.com/simonpunk/susfs4ksu) for KernelSU. NextSUSFS is the kernel layer of the NEXT stack: it hides paths, mounts, memory maps and properties from apps, and works alongside [NextWheel](https://github.com/ifoknr/NextWheel) (apps) and [NextZygisk](https://github.com/ifoknr/NexTZygisk) (Zygote).


## What it does

- **Hides the NEXT stack automatically.** NextWheel, NextZygisk and NextSUSFS folders and Zygisk libraries are hidden at every boot, along with AlwaysStrong, Play Integrity Fix and HMA-OSS.
- **Every option in one WebUI.** Over 50 switches across 7 pages: paths and files, custom ROM traces, kernel identity, system properties, KernelSU, developer options and display.
- **Your own lists.** Add paths to hide, re-hide, remove from memory maps, unmount for apps, or redirect to another file. The list editor checks every line before it saves.
- **Clear status.** The WebUI shows whether SuSFS is working, which kernel features your kernel has, and the state of the NEXT stack. A "reboot to apply" bar stays until you reboot, even if you close the WebUI.
- **Detection apps built in.** Open Native Detector, TrustAttestor or KKND Detector straight from the Tools page to check the result.
- **Logs, backup and reset.** Read what was hidden at boot, back up your settings, or go back to defaults.
- **Any device.** arm64, arm, x86 and x86_64, English and Arabic, phones and tablets.

## One look across the NEXT tools

NextSUSFS, [NextZygisk](https://github.com/ifoknr/NexTZygisk) and [NextWheel](https://github.com/ifoknr/NextWheel) share the same design:

- **13 calm colour themes**: eight taken from photo palettes and five soft ones, each in light, dark and black.
- **Thmanyah Sans** for Arabic and **Inter** for Latin, bundled offline.
- **A floating bottom bar** on phones and a compact side rail on tablets, with smooth, quiet motion (simple fades if you reduce motion).
- **Ghosty in sunglasses** on the home screen, over a faint sticker pattern and a light paper grain.
- **Opens fast**: every startup read runs at the same time, and the theme is set before the first frame, so there is no dark flash.
- **Arabic done right**: paths, versions and file names keep their order inside Arabic text.

<p align="center"><img src="docs/screenshots.png" alt="NextSUSFS WebUI" width="100%"></p>

## Requirements

- KernelSU or a KernelSU fork (KernelSU Next, ReSukiSU, SukiSU Ultra)
- A kernel patched with **SuSFS v2**. On a kernel without SuSFS the module still installs, and the WebUI tells you the kernel has no SuSFS.
- Only one SuSFS module may run. On install NextSUSFS disables the others it knows (susfs4ksu, SuSFS Manager, BRENE, ReSuSFS); uninstall them afterwards so they cannot be turned back on by mistake.

## Install

1. Download `NextSUSFS.zip` from [Releases](https://github.com/ifoknr/NextSUSFS/releases/latest).
2. Install it from your root manager → Modules → Install from storage.
3. Reboot, then open the module's WebUI.

## Good to know

- **Safe Mode (boot-loop protection).** Each boot counts an attempt, and a completed boot clears it. If 3 boots in a row never complete, the next boot skips all hiding so the device can start, and the WebUI shows a Safe Mode warning with a reboot button. The next normal boot clears it.
- **Defaults.** Path hiding, the kernel and SELinux options, and the system property, fingerprint, date and security patch spoofing are on after install. Custom ROM, developer and display options are off. Every option is listed in the WebUI, and Backup → Reset puts the defaults back and clears your lists.
- **Your data.** Settings and lists live in `/data/adb/nextsusfs` (`config.sh` and the `.txt` lists). Boot logs are `log.txt` and `logs.txt` in the same folder (turn on logs in Settings first), also shown on the WebUI's Logs page.
- **Uninstall.** Removing the module deletes `/data/adb/nextsusfs` (settings, lists, logs) and the `susfs` tool in `/data/adb/ksu/bin`. Export a backup first if you want to keep your settings; it is saved to `Download/NextSUSFS`.

## The NEXT stack

| Layer | Module | Role |
| --- | --- | --- |
| Apps | [NextWheel](https://github.com/ifoknr/NextWheel) | Hides the Zygisk and root environment inside apps |
| Zygote | [NextZygisk](https://github.com/ifoknr/NexTZygisk) | Standalone Zygisk that loads NextWheel |
| Kernel | **NextSUSFS** | Hides traces at the kernel level with SuSFS |

> [!WARNING]
> **Personal project, use at your own risk.** NextSUSFS changes how the kernel shows files and system values to apps. Keep a way to boot without modules (safe mode) before you install it.
## Credits

- Developed by [**IFOKNR**](https://github.com/ifoknr).
- [**susfs4ksu**](https://gitlab.com/simonpunk/susfs4ksu) by **simonpunk**: SuSFS itself and the `ksu_susfs` tool (built from source, GPLv3).
- [**BRENE**](https://github.com/rrr333nnn333/BRENE) by rrr333nnn333 and [**KOWX712**](https://github.com/KOWX712): parts of the boot scripts are based on their work.
- **Design**: [Thmanyah Sans](https://thmanyah.com) (Arabic), [Inter](https://rsms.me/inter/) (Latin, SIL OFL), [Keyline](https://github.com/ifoknr/library-UI) icons (MIT), and the Ghosty stickers by IFOKNR.

## License

GNU Affero General Public License v3.0. See [LICENSE](LICENSE).
