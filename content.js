/**
 * Dutch Subtitle Tutor
 *
 * Reads the Dutch subtitle shown on the page, translates it with Chrome's
 * built-in Translator API, and shows word pairs and grammar hints in a panel.
 * Nothing is saved unless the user downloads the CSV.
 */

// Grammar hints: [pattern for one lowercase word, title, explanation].
const RULES = [
  [/^(de|het)$/, "de / het", "Both mean 'the'. Learn each noun together with its article."],
  [/^een$/, "een", "Means 'a' or 'an'; written één it means 'one'."],
  [/^(niet|geen)$/, "niet / geen", "'geen' negates a noun (no, not a); 'niet' negates other things."],
  [/^(kan|kun|kunt|kunnen|moet|moeten|wil|wilt|willen|mag|mogen|zal|zult|zullen)$/, "Modal verbs", "The second verb stays in the infinitive, usually at the end of the clause."],
  [/^(omdat|dat|als|toen|terwijl|hoewel)$/, "Word order", "When this word starts a subclause, the verb moves to the end. These words can have other uses too."],
  [/^er$/, "er", "Often means 'there', or refers back to something."],
  [/^ge.{2,}(d|t|en)$/, "Past participle (likely)", "ge- forms are used with hebben or zijn: ik heb gewerkt (I have worked)."],
  [/.{3,}(je|tje|pje)$/, "Diminutive (likely)", "-je makes something small or friendly, and the noun takes 'het'."],
  [/^(je|jij|u)$/, "You", "je/jij is informal, u is formal."],
];

// Further reading for each hint title.
const WIKI = "https://en.wikipedia.org/wiki/";
const GENERAL = WIKI + "Dutch_grammar";
const REFERENCES = {
  "Modal verbs": "https://www.futurelearn.com/info/courses/dutch/0/steps/2059",
  "Past participle (likely)": WIKI + "Dutch_conjugation",
  "Diminutive (likely)": "https://blogs.transparent.com/dutch/?p=45",
};
const EXERCISES = "https://resources.clie.ucl.ac.uk/learning-resources/online-dutch/lagelands-grammar/exerc_index.php";

// ---------- Session state ----------
const lineCache = new Map();   // subtitle line -> analysis
const wordCache = new Map();   // text -> translation
const words = new Map();       // Dutch word -> English
const grammar = new Map();     // title -> explanation
let translator = null;
let current = null;            // analysis of the line on screen
let lastLine = "";
let paused = false;
let view = "line";             // "line" or "summary"

// ---------- Panel ----------
function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

const panel = element("aside");
panel.id = "nl-tutor";
const toolbar = element("div", "nl-bar");
const content = element("div");
const handle = element("div", "nl-handle", "⠿ Drag to move");
panel.append(handle, toolbar, content);
document.documentElement.append(panel);

const actions = {}; // label -> handler, also used by the toolbar popup

function addButton(label, onClick) {
  actions[label] = onClick;
  const button = element("button", "", label);
  button.onclick = onClick;
  toolbar.append(button);
  return button;
}

addButton("This line", () => showView("line"));
addButton("Summary", () => showView("summary"));
const pauseButton = addButton("Pause", () => {
  paused = !paused;
  pauseButton.textContent = paused ? "Resume" : "Pause";
});
addButton("Save CSV", saveCsv);
const startButton = addButton("Start", startTranslator);
addButton("Discard", discardSession);
const dockButton = addButton("Dock below", () => {
  const docked = panel.classList.toggle("nl-docked");
  dockButton.textContent = docked ? "⤢ Float" : "Fit below player";
  updateDock();
});
addButton("Close", () => setClosed(true));

// Shrink the player only while the docked panel is open.
function updateDock() {
  const active = panel.classList.contains("nl-docked") && !panel.classList.contains("nl-closed");
  document.documentElement.classList.toggle("nl-shrink", active);
  window.dispatchEvent(new Event("resize")); // let the player re-measure
}

const openButton = element("button", "nl-open", "NL");
openButton.title = "Open Dutch Subtitle Tutor";
openButton.onclick = () => setClosed(false);
panel.append(openButton);

// While closed, only the NL button shows and subtitles are not read.
function setClosed(closed) {
  panel.classList.toggle("nl-closed", closed);
  updateDock();
  if (!closed) readSubtitle();
}

// Forget the words and grammar collected so far.
function discardSession() {
  if (!confirm("Discard all words and grammar from this session?")) return;
  lineCache.clear();
  words.clear();
  grammar.clear();
  current = null;
  render();
}

// Drag the panel by its handle, keeping the handle on screen.
let grab = null;
handle.onpointerdown = (event) => {
  const box = panel.getBoundingClientRect();
  grab = { x: event.clientX - box.left, y: event.clientY - box.top };
  handle.setPointerCapture(event.pointerId);
  event.preventDefault();
};
handle.onpointermove = (event) => {
  if (!grab) return;
  const clamp = (value, max) => Math.min(Math.max(value, 0), Math.max(max, 0));
  panel.style.left = `${clamp(event.clientX - grab.x, window.innerWidth - panel.offsetWidth)}px`;
  panel.style.top = `${clamp(event.clientY - grab.y, window.innerHeight - 60)}px`;
  panel.style.right = "auto";
};
handle.onpointerup = handle.onpointercancel = () => { grab = null; };

// Keep the panel visible in full screen.
document.addEventListener("fullscreenchange", () => {
  (document.fullscreenElement || document.documentElement).append(panel);
});

// ---------- Rendering ----------
function showView(name) {
  view = name;
  render();
}

function addList(title, entries) {
  content.append(element("h3", "", title));
  for (const [term, meaning] of entries) {
    const item = element("div");
    item.append(element("b", "", term), ` ${meaning}`);
    if (title.startsWith("Grammar")) {
      const link = element("a", "", " Learn more");
      link.href = REFERENCES[term] || GENERAL;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      item.append(link);
    }
    content.append(item);
  }
}

function wordPairs(pairs) {
  const paragraph = element("p");
  pairs.forEach(([dutch, english], index) => {
    const pair = element("span", `c${index % 6}`);
    pair.append(element("b", "", dutch), element("small", "", english));
    paragraph.append(pair, " ");
  });
  return paragraph;
}

// One small button per hint; click it to show or hide the explanation.
function grammarHints(hints) {
  const box = element("div", "nl-hints");
  const detail = element("div", "nl-detail");
  let openTitle = "";
  for (const [title, note] of hints) {
    const chip = element("button", "nl-chip", `💡 ${title}`);
    chip.onclick = () => {
      openTitle = openTitle === title ? "" : title;
      detail.replaceChildren();
      if (!openTitle) return;
      const link = element("a", "", " Learn more");
      link.href = REFERENCES[title] || GENERAL;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      detail.append(note, link);
    };
    box.append(chip);
  }
  box.append(detail);
  return box;
}

function render() {
  content.replaceChildren();
  if (view === "summary") {
    addList(`Words (${words.size})`, words);
    addList(`Grammar (${grammar.size})`, grammar);
  } else if (current) {
    content.append(wordPairs(current.pairs), element("p", "", current.full));
    if (current.grammar.length) content.append(grammarHints(current.grammar));
  } else {
    content.textContent = translator
      ? "Turn on Dutch subtitles and press play."
      : "Click Start to switch on the free translator.";
  }
}

// ---------- Translation ----------
async function startTranslator() {
  if (!("Translator" in self)) {
    content.textContent = "This needs desktop Chrome 138 or newer.";
    return;
  }
  startButton.textContent = "Loading…";
  try {
    translator = await Translator.create({ sourceLanguage: "nl", targetLanguage: "en" });
    startButton.remove();
    lastLine = "";
    render();
  } catch (error) {
    startButton.textContent = "Start";
    content.textContent = `Translator could not start: ${error.message}`;
  }
}

async function translate(text) {
  if (!wordCache.has(text)) wordCache.set(text, await translator.translate(text));
  return wordCache.get(text);
}

async function analyse(line) {
  const tokens = line.match(/[\p{L}\p{M}\p{N}'’-]+/gu) || [];
  const pairs = [];
  for (const token of tokens) {
    pairs.push([token, await translate(token.toLowerCase())]);
  }
  const hints = RULES
    .filter(([pattern]) => tokens.some((token) => pattern.test(token.toLowerCase())))
    .map(([, title, note]) => [title, note]);
  return { pairs, full: await translate(line), grammar: hints };
}

async function handleLine(line) {
  let result = lineCache.get(line);
  if (!result) {
    result = await analyse(line);
    lineCache.set(line, result);
    result.pairs.forEach(([dutch, english]) => words.set(dutch.toLowerCase(), english));
    result.grammar.forEach(([title, note]) => grammar.set(title, note));
  }
  if (line !== lastLine) return; // a newer subtitle has appeared
  current = result;
  if (view === "line") render();
}

// ---------- Export ----------
function csvCell(value) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`; // stop spreadsheets running it as a formula
  return `"${text.replace(/"/g, '""')}"`;
}

function saveCsv() {
  const rows = [
    ["kind", "item", "meaning", "reference"],
    ...[...words].map((entry) => ["word", ...entry, ""]),
    ...[...grammar].map(([title, note]) => ["grammar", title, note, REFERENCES[title] || GENERAL]),
    ["reference", "Practice exercises", "UCL Dutch grammar exercises", EXERCISES],
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const link = element("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv" }));
  link.download = "dutch-summary.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

// ---------- Subtitle watcher ----------
let debounce;

function readSubtitle() {
  const box = document.querySelector(".player-timedtext");
  const line = box?.innerText.replace(/\s+/g, " ").trim();
  if (!translator || paused || panel.classList.contains("nl-closed") || !line || line === lastLine) return;
  lastLine = line;
  handleLine(line).catch((error) => {
    content.textContent = `Could not translate: ${error.message}. Reload the page.`;
  });
}

new MutationObserver((records) => {
  if (records.every((record) => panel.contains(record.target))) return; // our own updates
  clearTimeout(debounce);
  debounce = setTimeout(readSubtitle, 150);
}).observe(document.documentElement, { subtree: true, childList: true, characterData: true });

render();

// Commands from the toolbar popup.
startButton.className = "nl-start";
dockButton.className = "nl-dock";
dockButton.textContent = "Fit below player";
actions["Show / Hide"] = () => setClosed(!panel.classList.contains("nl-closed"));
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  reply({ ok: true });
  setTimeout(() => actions[message.action]?.());
});
