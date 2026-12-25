<img src="icons/icon128.png" width="96" alt="">

# Retouch

A Chrome extension to hide, edit and restyle anything on any website. Change a site's colours and fonts, turn its dark mode pure black, rename its tab, and take its icons with you. Your changes are still there every time you come back.

## Install

1. Download this repository (**Code**, then **Download ZIP**) and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder.

Tabs that were already open work once you start a tool in them or reload them.

## Use

Click the toolbar icon and choose a tool, use a shortcut, or right-click something on the page.

| Tool | Shortcut | What it does |
| --- | --- | --- |
| **Hide** | Alt+X | Click something and it's gone. Keep clicking to clear more. |
| **Edit** | Alt+M | Change text, links, input hints, images, background images and icons. |
| **Style** | Alt+Y | Change colours, zoom, text size, weight, spacing and corners, or write CSS. |

The popup also has:

| Button | What it does |
| --- | --- |
| **Fonts** | Swaps one font, or all text, for any Google Font, on this site or on every site. A site's own swap wins. It tells you whether the font covers the page's alphabets and weights. |
| **Icons** | Shows the page's SVG icons and names the icon pack when it knows it. Copy or download one, or get them all as a zip. |
| **Design** | Shows what the site is built with and the colours, corners and text sizes it uses, and lets you change them. Pick a palette or change one colour at a time. |
| **Tweaks** | Gives the tab your own name and icon, stops autoplay, lets sticky headers scroll away, allows copying and right-clicking, removes tracking from links, stops animations, and opens links in a new tab. |
| **Pure black** | Turns the site's dark design true black for OLED screens. Cards, menus and colours stay apart. If the site has a dark design that's switched off, Retouch switches it on first. |

To gather icons from more than one page, open **Icons**, press **Start collecting** and browse the site. Press **Stop** when you have enough. Check the icon pack's license before you use them.

In Style, **Save look** keeps a set of styles to use again on any site.

While a tool is open:

| Key | Action |
| --- | --- |
| W / S, or ↑ / ↓ | Select the parent / the child |
| Space, Enter or click | Use the tool |
| F | Match everything similar, such as every card in a feed. The menu in the bar can also match everything of the same size. |
| Z or Ctrl+Z | Undo |
| Hold Alt | Use the page normally, for example to open a menu first |
| 1 / 2 / 3 | Switch tool |
| Esc | Close |

Retouch gets these keys before the site does. Any other key goes to the site as usual. You can change them in Settings, except the arrows, Enter and 1 / 2 / 3.

Settings also has the theme (light, dark or pure black), the accent colour, and where the bar opens.

### Good to know

- **Where a change applies:** the whole site, only this page, or (for Hide) until you reload. In the dashboard you can also write a pattern such as `/watch*`.
- **Don't load it at all:** Hide can also stop pictures, videos and frames from downloading. Switch it on in the Hide bar or in Settings, and it stays on.
- **Unlock scrolling:** some sites freeze the page behind a popup. Retouch notices and offers to unfreeze it.
- **See the original:** hold the button in the popup, or hover over one change to see just that one undone.
- **Backups:** export one site or everything as a file, and import it again under Settings.

## Privacy

Everything stays in Chrome's local storage. Retouch has no server, no analytics and no remote code. When you use Fonts, it gets the font list and files from Google Fonts and keeps a copy, so Google sees those requests. When you change a site's design, Retouch may download the site's own stylesheets again to read their colours. An image address you paste is loaded from that address by the page.

## Limits

- Chrome doesn't allow extensions on its own pages or the Chrome Web Store.
- Things inside a web component's shadow DOM can't be picked one by one, only as a whole.
- Embedded frames can be hidden, but not edited inside.
- Icons finds SVG icons. Icons drawn with an icon font are named, but can't be exported.
- Pure black needs a dark design to work with. It leaves light sites alone, so use a dark mode extension for those.
- Colours inside images, videos and canvases don't change.
- "Built with" in Design is a best guess.
- A site with a strict security policy may refuse images from other addresses.

## Code

Plain JavaScript with no build step and no dependencies.

| File | Job |
| --- | --- |
| `src/engine.js` | Runs on every page and applies saved changes |
| `src/recolor.js` | Changes a site's colours, corners and text size, and makes it pure black |
| `src/tweaks.js` | Tab name and icon, autoplay, links and the other tweaks |
| `src/picker.js` | The on-page tools, loaded only when you start one |
| `src/fonts-scan.js`, `src/fonts-api.js` | Finds the page's fonts, gets Google Fonts |
| `src/icons.js` | Finds, names and zips icons |
| `src/info.js`, `src/tech.js` | Reads the design, detects frameworks |
| `src/selectors.js` | Writes selectors that skip auto-generated names |
| `src/background.js` | Storage, undo history, shortcuts, menu, network blocking |
| `src/popup.*`, `src/dashboard.*` | The popup and the full manager |
| `src/ui.js` | Interface icons, the logo, themes and shared controls |
| `src/shared.js`, `src/theme.css` | Shared helpers, backup import and colours |

Tests drive a real browser and need Node 22+ and Chrome for Testing (set `CHROME` to its path if it isn't found):

```
node tests/all.mjs
```

On a busy computer, set `SLOW=3` to stretch the waits. `LIVE=1` also checks the real Google Fonts. `node tests/icons.mjs` redraws the PNG icons from the two SVGs in `icons/`.

## Credits and license

By Tahsin Shahriar. GPL-3.0, see [LICENSE](LICENSE).

Interface icons are Google's [Material Symbols](https://fonts.google.com/icons) (Apache 2.0). The interface font is Google Sans Flex (OFL, see [fonts/OFL.txt](fonts/OFL.txt)).
