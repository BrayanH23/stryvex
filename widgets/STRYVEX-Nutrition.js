// Variables used by Scriptable.
// icon-color: green; icon-glyph: bolt;
const fm = FileManager.local();
const path = fm.joinPath(fm.documentsDirectory(), 'stryvex-nutrition-widget-v1.json');
const now = new Date();
const pad = n => String(n).padStart(2, '0');
const day = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const validNumbers = x => Array.isArray(x) && x.length === 4 && x.every(n => Number.isSafeInteger(n) && n >= 0);
function read(raw) {
  if (typeof raw !== 'string' || raw.length > 512) return null;
  try {
    const a = JSON.parse(raw);
    if (!Array.isArray(a) || a.length !== 5 || a[0] !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(a[1]) ||
        !Number.isSafeInteger(a[2]) || a[2] < 0 || a[2] > now.getTime()+60000 ||
        !validNumbers(a[3]) ||
        (a[4] !== null && (!validNumbers(a[4]) || a[4][0] < 1))) return null;
    return a;
  } catch { return null; }
}
let old = null;
try { if (fm.fileExists(path)) old = read(fm.readString(path)); } catch {}
const prefix = 'STRYVEX-NUTRITION:';
const fromShare = value => {
  if (Array.isArray(value) && value.length === 1) value = value[0];
  return typeof value === 'string' && value.startsWith(prefix) ? value.slice(prefix.length) : null;
};
const shortcut = !config.runsInWidget && (args.shortcutParameter != null || config.runsWithSiri);
const inApp = config.runsInApp && !config.runsInWidget && !shortcut;
let raw = shortcut ? fromShare(args.shortcutParameter) : args.queryParameters?.sv;
let attempted = typeof raw === 'string';
if (inApp && !attempted) {
  const menu = new Alert();
  menu.title = 'STRYVEX Nutrition';
  menu.message = 'Copy widget totals in STRYVEX first, then paste them here.';
  menu.addAction('Paste today’s totals');
  menu.addAction('View last update');
  menu.addCancelAction('Cancel');
  const choice = await menu.presentAlert();
  if (choice === -1) { Script.complete(); return; }
  if (choice === 0) {
    attempted = true;
    try { raw = fromShare(Pasteboard.pasteString()); } catch {}
  }
}
const incoming = read(raw);
let didUpdate = false;
if (incoming && incoming[1] === day(now) && (!old || incoming[2] >= old[2])) {
  fm.writeString(path, JSON.stringify(incoming));
  old = incoming;
  didUpdate = true;
}
if (shortcut) {
  Script.setShortcutOutput(didUpdate ? 'Nutrition totals saved. iOS will refresh the widget.' : 'No update saved. Run this from Share to widget on today’s STRYVEX Nutrition tab.');
  Script.complete();
  return;
}
const snapshot = old && old[1] === day(now) ? old : null;

const widget = new ListWidget();
widget.backgroundColor = new Color('#111315');
widget.setPadding(13, 14, 13, 14);
const lime='#D6FF3E', muted='#B3B9AD', white='#F5F7F2';
const fmt = n => n.toLocaleString();
function text(parent, value, size, color=white, bold=false) {
  const t = parent.addText(value);
  t.font = bold ? Font.boldSystemFont(size) : Font.mediumSystemFont(size);
  t.textColor = new Color(color);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.65;
  return t;
}
text(widget, 'STRYVEX  /  FUEL', 10, lime, true);
widget.addSpacer();
if (!snapshot) {
  text(widget, 'Ready to sync', 20, white, true);
  widget.addSpacer(4);
  text(widget, 'Nutrition → Copy widget totals', 10, muted);
} else {
  const [, , stamp, [kcal,protein,fat,carbs], target] = snapshot;
  text(widget, fmt(kcal)+' kcal', 25, white, true);
  widget.addSpacer(2);
  text(widget, target ? 'of '+fmt(target[0])+' kcal' : 'Calories logged today', 10, muted);
  widget.addSpacer(7);
  text(widget, fmt(protein)+(target&&target[1]>0?' / '+fmt(target[1]):'')+' g protein', 13, lime, true);
  widget.addSpacer(3);
  text(widget, fmt(carbs)+' g carbs   ·   '+fmt(fat)+' g fat', 10, muted);
  widget.addSpacer();
  const update = new Date(stamp);
  const on = update.toLocaleDateString([], {month:'short', day:'numeric'});
  const at = update.toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
  text(widget, on+' · '+at, 9, muted);
}
// iOS decides when the widget can redraw. Also ask for a refresh near midnight.
const midnight = new Date(now);
midnight.setHours(24,0,0,0);
widget.refreshAfterDate = new Date(Math.min(midnight.getTime(), now.getTime()+15*60000));
Script.setWidget(widget);
if (inApp) {
  if (attempted && !didUpdate) {
    const alert = new Alert();
    alert.title = 'Could not update';
    alert.message = 'Copy today’s totals again in STRYVEX, then allow Paste if iOS asks.';
    alert.addAction('OK');
    await alert.presentAlert();
  } else {
    await widget.presentSmall();
  }
}
Script.complete();
