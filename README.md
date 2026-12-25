<div align="center">

<img src="icons/icon128.png" width="128" alt="Retouch icon">

# Retouch

*Hide, edit and restyle anything on any website.*

[![Chrome extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://www.google.com/chrome/) [![Version](https://img.shields.io/github/manifest-json/v/TheTahsinShahriar/Retouch?style=for-the-badge&label=Version&color=e0283f)](manifest.json) [![License](https://img.shields.io/badge/License-GPLv3-1259c9?style=for-the-badge)](LICENSE)

[Install](#install) • [Tools](#tools) • [Privacy](#privacy) • [Full guide](README+.md)

<img src="docs/hide.png" width="800" alt="The Hide tool outlining a yellow offer box on a bookshop page, with the Retouch bar at the bottom">

<br>

</div>

Point at something on a page and click. Retouch hides it, or lets you change its text, picture, colour or size. The change is still there when you come back to the site.

## Install

1. Download this repository with **Code**, then **Download ZIP**, and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder.

Reload any tabs that were already open.

## Tools

Click the Retouch icon in the toolbar to open these. Hide, Edit and Style also have shortcuts and are in the right-click menu.

| | Tool | What it does |
| :---: | --- | --- |
| <img src="docs/icons/hide.svg" width="32" alt=""> | **Hide**<br>Alt+X | Removes what you click. It can also stop pictures, videos and frames from downloading. |
| <img src="docs/icons/edit.svg" width="32" alt=""> | **Edit**<br>Alt+M | Changes text, links, input hints, pictures and icons. |
| <img src="docs/icons/style.svg" width="32" alt=""> | **Style**<br>Alt+Y | Changes colour, zoom, text size, spacing, corners, borders and shadow. You can write CSS too. |
| <img src="docs/icons/fonts.svg" width="32" alt=""> | **Fonts** | Swaps a site's fonts for one from Google Fonts, Fontshare or your own files. |
| <img src="docs/icons/icons.svg" width="32" alt=""> | **Icons** | Copies or downloads the SVG icons on a page, one at a time or as a zip. |
| <img src="docs/icons/design.svg" width="32" alt=""> | **Design** | Shows what a site is built with, and changes its colours, corners and components. |
| <img src="docs/icons/tweaks.svg" width="32" alt=""> | **Tweaks** | Renames the tab, stops autoplay, allows copying and removes tracking from links. |
| <img src="docs/icons/black.svg" width="32" alt=""> | **Pure black** | Makes a site's own dark design true black for OLED screens. |

### Ready-made sets

A set restyles a page's buttons, fields, dropdowns, checkboxes, tables, tabs and lists after shadcn/ui, Material, iOS or Windows. Use it on one site or on every site. Open **Design**, then **Ready-made sets**.

<div align="center">
<img src="docs/sets.png" width="800" alt="The bookshop page with the iOS set applied and the Ready-made sets panel open">
</div>

The [full guide](README+.md) covers chat bubbles, keys, backups and the limits.

## Privacy

Your changes stay in Chrome's storage on your computer. Retouch has no server and no analytics.

Opening Fonts sends requests to Google Fonts and Fontshare. [The full guide](README+.md#network-requests) lists every request Retouch makes.

## License

By Tahsin Shahriar, under the [GNU General Public License v3.0](LICENSE).

The interface icons are Google's [Material Symbols](https://fonts.google.com/icons) (Apache 2.0). The interface font is Google Sans Flex (OFL, see [fonts/OFL.txt](fonts/OFL.txt)).
