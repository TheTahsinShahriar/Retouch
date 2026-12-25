<div align="center">

<img src="icons/icon128.png" width="96" alt="Retouch icon">

# Retouch: full guide

[← Back to the README](README.md)

[Picking](#picking-things-on-the-page) • [Restyling a site](#restyling-a-whole-site) • [Fonts](#fonts) • [Icons](#icons) • [Saved changes](#saved-changes) • [Limits](#limits) • [Code](#code)

</div>

## Picking things on the page

Start Hide, Edit or Style, move over the page and click. While a tool is open, these keys work:

| Key | Action |
| --- | --- |
| W or ↑ | Select the parent |
| S or ↓ | Select the child |
| Space, Enter or click | Use the tool |
| F | Match everything similar, such as every card in a feed |
| Z or Ctrl+Z | Undo |
| Hold Alt | Use the page normally, for example to open a menu first |
| 1, 2, 3 | Switch tool |
| Esc | Close |

Retouch gets these keys before the site does. Every other key goes to the site. You can change them in Settings, except the arrows, Enter and 1, 2 and 3.

The menu in the bar can also match everything of the same size.

**Don't load it at all.** Hide can stop pictures, videos and frames from downloading. Switch it on in the Hide bar or in Settings, and it stays on.

**Unlock scrolling.** Some sites freeze the page behind a popup. If you hide the popup and the page stays frozen, Retouch offers to unfreeze it.

**Saved looks.** In Style, **Save look** keeps a set of styles to use again on any site.

## Restyling a whole site

### Colours and corners

**Design** shows the colours, corners and text sizes a site uses, and lets you change them. Pick a palette or change one colour at a time.

### Ready-made sets

There are four sets: shadcn/ui, Material, iOS and Windows. They restyle these parts:

- Buttons, text fields, dropdowns, checkboxes, radio buttons, switches and sliders
- Tables, tabs, lists, accordions, menu items and dialogs
- Progress bars, badges, tooltips, code, keys, quotes, dividers and scrollbars

**Keep the site's colour** takes the shapes from the set and the main colour from the site.

To use a set everywhere, choose **On every site** in the panel, or pick one in Settings under **Every website**. A site's own choice wins, and choosing **Original** on a site turns the set off there.

### Components

Components changes one kind of thing across a site, such as all cards or only the grey buttons. Each kind has ready-made looks, plus controls for colour, corners, borders and shadow.

For **Chat bubbles**, click one message. Retouch finds the others and keeps sent and received messages apart.

### Dropdowns

**Dropdowns that match the site**, in Settings, gives plain browser dropdowns the site's colours, font and corners, including the open list. They are still the site's own dropdowns, so forms and the keyboard work as before. You can change this for one site in **Tweaks**.

### Pure black

Pure black turns the site's own dark design black and keeps cards, menus and colours apart. If the dark design is switched off, Retouch switches it on first. A site with no dark design stays as it is.

## Fonts

Swap one font or all text, on this site or on every site. A site's own swap wins over one for every site.

Before you save, Retouch tells you whether the font covers the page's alphabets and weights.

You can add TTF, OTF, WOFF and WOFF2 files of up to 20 MB. Delete them in Settings under **Your fonts**.

## Icons

Icons lists the page's SVG icons and names the icon pack when it recognises it. Copy or download one, or get them all as a zip.

To gather icons from several pages, press **Start collecting**, browse the site, then press **Stop**. Check the icon pack's license before you use them.

## Tweaks

- Give the tab your own name and icon
- Stop autoplay
- Let sticky headers scroll away
- Allow copying and right-clicking
- Remove tracking from links
- Stop animations
- Open links in a new tab

## Saved changes

A change applies to the whole site or only to the page you're on. Hide can also last only until you reload. In the dashboard you can write a pattern such as `/watch*`.

To see the original page, hold the button in the popup. Hover over one change in the list to see the page without it.

You can export one site or everything as a file, and import it under Settings. Backups hold your changes to sites. They don't include your settings or your own font files.

## Network requests

Retouch makes a request in these cases:

- **Fonts:** it gets the font lists and files from Google Fonts and Fontshare, and keeps a copy. Your own font files stay on your computer.
- **Design and Pure black:** it may download the site's own stylesheets again to read their colours.
- **Pictures by address:** the page loads an image address you paste from that address.

## Limits

- Chrome doesn't allow extensions on its own pages or in the Chrome Web Store.
- Things inside a web component's shadow DOM can only be picked as a whole.
- Embedded frames can be hidden, but not edited inside.
- Icons drawn with an icon font are named, but can't be exported.
- Styled dropdowns need Chrome 135 or newer. Older versions keep the original ones.
- Sets leave a control alone when a site builds it in a way Retouch doesn't recognise.
- Some sites only send their light colours. Twitch does this when you're signed out. Turn on the site's own dark theme first, then Pure black.
- Colours inside pictures and videos don't change.
- "Built with" in Design is a best guess.
- A site with a strict security policy may refuse images from other addresses.

## Code

Retouch is plain JavaScript with no build step and no dependencies.

| File | Job |
| --- | --- |
| `src/engine.js` | Runs on every page and applies saved changes |
| `src/recolor.js` | Site colours, corners, text size and Pure black |
| `src/sets.js` | Ready-made sets |
| `src/dropdowns.js` | Dropdowns that match the site |
| `src/tweaks.js` | Tab name and icon, autoplay, links and the other tweaks |
| `src/picker.js` | The on-page tools, loaded when you start one |
| `src/parts.js` | Finds components and chat bubbles |
| `src/selectors.js` | Writes selectors that skip auto-generated names |
| `src/fonts-scan.js`, `src/fonts-api.js` | Finds the page's fonts, and gets new ones |
| `src/icons.js` | Finds, names and zips icons |
| `src/info.js`, `src/tech.js` | Reads a site's design and detects frameworks |
| `src/background.js` | Storage, undo history, shortcuts, menu and network blocking |
| `src/popup.*`, `src/dashboard.*` | The popup and the dashboard |
| `src/ui.js`, `src/theme.css` | Interface icons, themes and shared controls |
| `src/shared.js` | Shared helpers and backup import |

### Tests

The tests drive a real browser. They need Node 22 or newer and Chrome for Testing. Set `CHROME` to its path if it isn't found.

```
node tests/all.mjs
```

`SLOW=3` stretches the waits on a busy computer. `LIVE=1` also checks the real Google Fonts and Fontshare. `node tests/icons.mjs` redraws the PNG icons from the two SVGs in `icons/`.
