# Dutch Subtitle Tutor

A free Chrome extension for learning Dutch while you watch Netflix with **English audio** and **Dutch subtitles**. It turns each subtitle line into a short lesson in a panel beside the video.

## Features
- **One-to-one marking:** each Dutch word has its English meaning underneath, with a colored underline
- **Full-line translation** below the word pairs
- **Grammar hints** with "Learn more" links
- **Session summary** of the words and grammar you have seen
- **CSV download** with reference links
- **Movable panel** that stays visible in full screen
- **No API key and no translation fees**

## Requirements
- Desktop Chrome 138 or newer (not phones or TVs)
- A Netflix subscription and a title that offers Dutch subtitles

## Installation
1. Download this repository (**Code > Download ZIP**) and unzip it, or clone it.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Open or reload Netflix.

Keep the folder in place, because Chrome loads the extension from it.

## How to use
Most buttons are in the toolbar popup: click the yellow **NL** icon. **Fit below player** and **Start** are also on the panel. Grammar hints are 💡 buttons you can click.

1. Play a title with English audio and Dutch subtitles.
2. Click **Start** in the panel. The first time, Chrome downloads a language model.
3. Watch, and pause the video when you want to study a line.

| Control | What it does |
| --- | --- |
| Drag to move | Moves the panel |
| This line | Shows the current subtitle's words, translation and grammar |
| Summary | Lists words and grammar from this session |
| Pause / Resume | Stops or restarts reading subtitles (the video keeps playing) |
| Fit below player / Float | Docks the panel under the video, or frees it again |
| Save CSV | Downloads `dutch-summary.csv` |
| Discard | Clears the session's words and grammar, after asking |
| Close / NL | Hides the panel / opens it again |

The CSV has four columns: `kind` (word, grammar or reference), `item`, `meaning` and `reference`.

## Diagram
```mermaid
flowchart TD
    A[Netflix shows a Dutch subtitle] --> B[content.js notices the page change]
    B --> C{Started, not paused,<br>and a new line?}
    C -- No --> W[Wait]
    C -- Yes --> D{Line already cached?}
    D -- No --> E[Split into words]
    E --> F[Chrome Translator:<br>each word and the full line]
    E --> G[Match grammar rules]
    F --> H[Store result and session summary]
    G --> H
    D -- Yes --> I[Panel: word pairs, translation,<br>grammar and reference links]
    H --> I
    H --> J[Save CSV on click]
```

## Toolbar buttons
Click the extension icon (pin it from the puzzle menu) for large buttons that control the panel. **Start** stays in the panel.

## How it works
1. A `MutationObserver` notices when the page changes.
2. After a 150 ms pause, the script reads the text of Netflix's subtitle element (`.player-timedtext`).
3. A new line is split into words. Each word, then the whole line, is translated from Dutch to English with Chrome's built-in Translator API.
4. Each word is checked against a list of grammar patterns (`RULES`).
5. The panel shows the result. Translations are cached so repeated text is not translated twice.

### Grammar hints covered
de/het, een, niet/geen, modal verbs, subclause word order, "er", past participles, diminutives and informal/formal "you".

## Project structure
| File | Purpose |
| --- | --- |
| `manifest.json` | Extension settings (Manifest V3) |
| `content.js` | Subtitle reading, translation, grammar rules, panel and CSV export |
| `panel.css` | Panel appearance |
| `popup.html`, `popup.js` | Toolbar popup buttons |
| `icons/` | Extension icons |
| `PRIVACY.md` | Privacy policy |
| `LICENSE` | MIT license |

## Customizing
- **Add a grammar hint:** add `[pattern, title, explanation]` to `RULES` in `content.js`.
- **Add a reference link:** add an entry to `REFERENCES` using the same title.
- **Change colors or size:** edit `panel.css`.

After any change, click the reload icon on `chrome://extensions` and refresh Netflix.

## Privacy
- Runs only on `www.netflix.com` and requests no extra API permissions.
- No analytics, accounts or server of its own.
- Chrome translates on your device.
- Words are held in memory and cleared when the page reloads. Only the CSV you download is saved.
- Reference links open third-party websites when you click them.

## Limitations
- Words are translated one at a time, so idioms, split verbs and words with several meanings may be wrong. Compare with the full-line translation.
- The English comes from the Dutch subtitle, so it can differ from the spoken audio.
- Grammar hints are simple patterns and can misfire. Some verbs starting with "ge", for example, are not past participles.
- A change to Netflix's page layout can stop subtitle detection.

## Troubleshooting
| Problem | Try this |
| --- | --- |
| "Manifest file is missing" | Select the folder that directly contains `manifest.json` |
| No panel | Reload the extension, then refresh Netflix |
| Translator does not start | Update Chrome and check your connection for the first download |
| Panel stays empty | Click Start, check Dutch subtitles are on, and check Pause is not active |

## Disclaimer
An independent learning project, not affiliated with or endorsed by Netflix or Google. Follow the terms of the services you use.

## License
MIT. See `LICENSE`.
