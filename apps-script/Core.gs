// Xử lý thuần: không gọi dịch vụ nào của Google để kiểm thử được bằng Node.

const LOG_HEADERS = ['Lưu lúc', 'Phiên', 'Part', 'Chủ đề', 'Số phút', 'Band',
  'Mình đã nói', 'Câu đúng', 'Loại lỗi', 'Từ mới', 'Buổi sau cần cải thiện'];
const ADVICE_HEADERS = ['Loại', 'Ngày', 'Lời khuyên', 'Câu ví dụ'];
const LINK_HEADERS = ['Phiên', 'Link'];
const ERROR_TYPES = ['Thì', 'Số ít/số nhiều', 'Mạo từ', 'Chủ ngữ-động từ', 'Thiếu động từ',
  'Giới từ', 'Dùng từ', 'Trật tự từ', 'Diễn đạt', 'Khác'];
const TELEGRAM_LIMIT = 4096;
const NO_ADVICE = '💡 No advice yet: Claude hasn\'t written it.';
// Sheet giữ tên lỗi tiếng Việt, tin Telegram dùng tên tiếng Anh.
const TYPE_NAMES = { 'Thì': 'Verb tense', 'Số ít/số nhiều': 'Singular/plural', 'Mạo từ': 'Articles', 'Chủ ngữ-động từ': 'Subject–verb agreement',
  'Thiếu động từ': 'Missing verb', 'Giới từ': 'Prepositions', 'Dùng từ': 'Word choice', 'Trật tự từ': 'Word order', 'Diễn đạt': 'Phrasing', 'Khác': 'Other' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const TYPE_ICONS = { 'Thì': '⏳', 'Số ít/số nhiều': '🔢', 'Mạo từ': '🅰️', 'Chủ ngữ-động từ': '🤝', 'Thiếu động từ': '🧩',
  'Giới từ': '📍', 'Dùng từ': '💬', 'Trật tự từ': '🔀', 'Diễn đạt': '🎨', 'Khác': '🔹' };

function typeName(type) { return TYPE_NAMES[type] || type; }

function typeLabel(type) { return (TYPE_ICONS[type] || '🔹') + ' ' + typeName(type); }

function partName(part) { return plain(part) === 'tu do' ? 'Free talk' : part; }

function many(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

function clean(value) {
  return String(value === null || value === undefined ? '' : value).normalize('NFC').trim();
}

function pad2(n) { return ('0' + n).slice(-2); }

// Nhận yyyy-MM-dd hoặc dd/MM/yyyy, có hoặc không có giờ. Trả về null nếu ngày không có thật.
function parseMoment(value) {
  const s = clean(value);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::\d{2})?)?$/);
  let y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else {
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2})(?::\d{2})?)?$/);
    if (!m) return null;
    d = +m[1]; mo = +m[2]; y = +m[3];
  }
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  if (m[4] !== undefined && (+m[4] > 23 || +m[5] > 59)) return null;
  return {
    date: y + '-' + pad2(mo) + '-' + pad2(d),
    time: m[4] === undefined ? null : pad2(+m[4]) + ':' + m[5]
  };
}

function addDays(date, n) {
  const p = date.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
}

function isSunday(date) { return new Date(date + 'T00:00:00Z').getUTCDay() === 0; }

function shortDate(date) { return date.slice(8) + '/' + date.slice(5, 7); }

function parseNumber(value) {
  const s = clean(value).replace(',', '.');
  if (s === '' || s.toLowerCase() === 'không rõ') return { value: null };
  return /^\d+(\.\d+)?$/.test(s) ? { value: Number(s) } : { bad: true };
}

function parseRow(cells, rowNumber, today) {
  const c = LOG_HEADERS.map(function (_, i) { return clean(cells[i]); });
  const problems = [];
  const moment = parseMoment(c[0]);
  if (!moment || !moment.time) problems.push('"Lưu lúc" (saved at) is missing or invalid');
  else if (moment.date > addDays(today, 1)) problems.push('"Lưu lúc" (saved at) is in the future');
  if (!c[1]) problems.push('the session name is missing');
  const about = /^~\s*\d/.test(c[4]), minutes = parseNumber(c[4].replace(/^~\s*(?=\d)/, '')); // "~12" là số phút ước lượng
  if (minutes.bad || (minutes.value !== null && (minutes.value < 1 || minutes.value > 300))) {
    problems.push('minutes "' + c[4] + '" is not valid');
  }
  const band = parseNumber(c[5]);
  if (band.bad || (band.value !== null && band.value > 9)) {
    problems.push('band "' + c[5] + '" is not between 0 and 9');
  }
  let type = '';
  if (c[6] || c[7] || c[8]) {
    if (!c[6] || !c[7] || !c[8]) problems.push('a mistake needs what you said, the correct version and the type');
    type = ERROR_TYPES.filter(function (t) { return t.toLowerCase() === c[8].toLowerCase(); })[0] || '';
    if (c[8] && !type) problems.push('mistake type "' + c[8] + '" is not on the list');
  }
  return {
    row: rowNumber, moment: moment, session: c[1], part: c[2], topic: c[3],
    minutes: minutes.value, aboutMinutes: about, band: band.value, nextFocus: c[10],
    phrases: c[9].split(';').map(clean).filter(String),
    mistake: c[6] ? { said: c[6], correct: c[7], type: type } : null,
    problems: problems, raw: c
  };
}

// Gộp các dòng cùng "Lưu lúc" và "Phiên" thành một lần lưu.
function parseLog(rows, today) {
  const byKey = {};
  const batches = [];
  rows.forEach(function (cells, i) {
    if (!cells.some(function (v) { return clean(v) !== ''; })) return;
    const r = parseRow(cells, i + 2, today);
    const when = r.moment ? r.moment.date + ' ' + (r.moment.time || '') : r.raw[0];
    const key = when + '|' + r.session;
    let b = byKey['k' + key];
    if (!b) {
      b = byKey['k' + key] = {
        key: key, date: r.moment ? r.moment.date : null, time: r.moment ? r.moment.time : null,
        session: r.session, part: r.part, topic: r.topic, minutes: null, aboutMinutes: false, band: null,
        nextFocus: '', phrases: [], mistakes: [], problems: [], validRows: 0, raw: []
      };
      batches.push(b);
    }
    b.raw.push(r.raw);
    if (r.problems.length) { b.problems.push({ row: r.row, text: r.problems.join('; ') }); return; }
    b.validRows++;
    if (b.minutes === null) { b.minutes = r.minutes; b.aboutMinutes = r.aboutMinutes; }
    if (b.band === null) b.band = r.band;
    if (!b.nextFocus) b.nextFocus = r.nextFocus;
    r.phrases.forEach(function (p) { if (b.phrases.indexOf(p) < 0) b.phrases.push(p); });
    if (r.mistake) b.mistakes.push(r.mistake);
  });
  return batches;
}

function fingerprint(batch) {
  const s = JSON.stringify(batch.raw);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return s.length + ':' + h;
}

function between(batches, from, to) {
  return batches.filter(function (b) {
    return b.validRows > 0 && b.date !== null && b.date >= from && b.date <= to;
  });
}

function summarize(batches) {
  const sessions = {};
  const types = {};
  const phrases = [];
  const bands = [];
  let minutes = 0, unknownMinutes = 0, about = false;
  batches.forEach(function (b) {
    sessions[b.date + '|' + b.session] = true;
    if (b.minutes === null) unknownMinutes++; else { minutes += b.minutes; about = about || !!b.aboutMinutes; }
    if (b.band !== null) bands.push(b.band);
    b.phrases.forEach(function (p) { if (phrases.indexOf(p) < 0) phrases.push(p); });
    b.mistakes.forEach(function (m) {
      const t = types[m.type] = types[m.type] || { type: m.type, count: 0, sessions: [], examples: [] };
      t.count++;
      if (t.sessions.indexOf(b.session) < 0) t.sessions.push(b.session);
      t.examples.push(m);
    });
  });
  return {
    sessions: Object.keys(sessions).length, minutes: minutes, aboutMinutes: about, unknownMinutes: unknownMinutes,
    band: bands.length ? bands.reduce(function (a, x) { return a + x; }, 0) / bands.length : null,
    phrases: phrases,
    types: Object.keys(types).map(function (k) { return types[k]; })
      .sort(function (a, b) { return b.count - a.count; })
  };
}

// Nhận xét nhiều dòng thì có tiêu đề riêng; bản cũ chỉ là một câu ngắn.
function reviewText(s) { return s.indexOf('\n') < 0 ? '💡 Next time: ' + s : '🎓 Feedback\n' + s; }

// Lời khuyên Claude đã ghi sẵn lúc lưu ("Buổi sau cần cải thiện"), lấy lần lưu mới nhất trong khoảng ngày.
function savedFocus(batches, from, to) {
  const b = between(batches, from, to).filter(function (x) { return x.nextFocus; })
    .sort(function (x, y) { return x.key < y.key ? 1 : -1; })[0];
  return b ? reviewText(b.nextFocus) : NO_ADVICE;
}

function findAdvice(rows, kind, date, batches) {
  let found = null;
  rows.forEach(function (r) {
    const when = parseMoment(r[1]);
    if (clean(r[0]).toLowerCase() === kind && when && when.date === date && clean(r[2])) {
      found = { text: clean(r[2]), example: clean(r[3]) };
    }
  });
  if (!found) return savedFocus(batches, kind === 'tuần' ? addDays(date, -6) : date, date);
  // Chỉ hiện câu ví dụ khi người học thật sự đã nói câu đó.
  const real = found.example && batches.some(function (b) {
    return b.mistakes.some(function (m) {
      return m.said.toLowerCase().indexOf(found.example.toLowerCase()) >= 0;
    });
  });
  return (found.text.indexOf('\n') < 0 ? '💡 ' : '🎓 Feedback\n') + found.text + (real ? '\nYou said: "' + found.example + '"' : '');
}

function clip(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

function wrongRight(m) { return '❌ ' + clip(m.said, 140) + '\n✅ ' + clip(m.correct, 140); }

function mistakeText(m) { return typeLabel(m.type) + '\n' + wrongRight(m) + '\n'; }

function minutesText(s) {
  const known = (s.aboutMinutes ? '~' : '') + many(s.minutes, 'minute');
  if (!s.unknownMinutes) return known;
  return (s.minutes ? known + ', ' : '') + many(s.unknownMinutes, 'save') + ' with no time given';
}

function bandText(band) { return band === null ? 'n/a' : band.toFixed(1); }

function finish(lines) {
  const text = lines.filter(function (l) { return l !== null; }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const note = '\n… (message too long, cut short)';
  return text.length <= TELEGRAM_LIMIT ? text : text.slice(0, TELEGRAM_LIMIT - note.length) + note;
}

function batchMessage(b) {
  const lines = [];
  if (b.validRows) {
    lines.push('✅ Saved: ' + b.session + (b.part ? ', ' + partName(b.part) : ''));
    lines.push('🛠 ' + many(b.mistakes.length, 'mistake') + '  ⏱ ' +
      (b.minutes === null ? 'no time given' : (b.aboutMinutes ? '~' : '') + many(b.minutes, 'minute')) +
      (b.band === null ? '' : '  🎯 band ' + b.band.toFixed(1)));
    const kinds = [];
    const top = b.mistakes.filter(function (m) {
      if (kinds.indexOf(m.type) >= 0) return false;
      kinds.push(m.type);
      return true;
    }).slice(0, 3);
    if (top.length) lines.push('', '👇 Fix these first');
    top.forEach(function (m) { lines.push(mistakeText(m)); });
    if (b.nextFocus) lines.push(top.length ? null : '', reviewText(b.nextFocus));
  }
  if (b.problems.length) {
    lines.push('⚠️ Some rows in the Sheet need fixing and were not counted:');
    b.problems.slice(0, 10).forEach(function (p) { lines.push('• Row ' + p.row + ': ' + p.text); });
  }
  return finish(lines);
}

function daysBetween(from, to) { return Math.round((Date.parse(to) - Date.parse(from)) / 86400000); }

// Chuỗi ngày có lưu ít nhất một buổi. Hôm nay chưa lưu thì chuỗi tính đến hôm qua vẫn còn.
function streaks(batches, today) {
  const has = {};
  between(batches, '0000-00-00', today).forEach(function (b) { has[b.date] = true; });
  let now = 0, best = 0, run = 0, before = null;
  for (let d = has[today] ? today : addDays(today, -1); has[d]; d = addDays(d, -1)) now++;
  Object.keys(has).sort().forEach(function (d) {
    run = before && addDays(before, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    before = d;
  });
  return { now: now, best: best, savedToday: !!has[today] };
}

// Lần luyện gần nhất của từng phiên trong 60 ngày qua, lâu chưa luyện nhất đứng trước.
function lastPractice(batches, today) {
  return bySession(between(batches, addDays(today, -60), today)).map(function (g) {
    return { session: g[0].session, days: daysBetween(g[g.length - 1].date, today) };
  }).sort(function (a, b) { return b.days - a.days; });
}

function streakMessage(batches, today) {
  const s = streaks(batches, today), list = lastPractice(batches, today);
  if (!s.best) return 'Nothing saved yet. Save a session today to start your streak 🔥';
  const lines = [s.now ? '🔥 ' + s.now + '-day streak' + (s.savedToday ? ', and today is done!' : '. Nothing saved today yet, so don\'t break it!')
    : '🧊 Your streak is at 0. Save a session today to start again 🔥', '🏆 Longest: ' + many(s.best, 'day')];
  if (list.length) lines.push('', '🗓 Last practised');
  list.forEach(function (x) { lines.push('• ' + x.session + ': ' + (x.days ? many(x.days, 'day') + ' ago' + (x.days >= 5 ? ' ⚠️' : '') : 'today')); });
  return finish(lines);
}

function monthStart(date) { return date.slice(0, 8) + '01'; }

function bandBar(band) { const n = Math.round(band); return '█'.repeat(n) + '░'.repeat(9 - n) + ' ' + bandText(band); }

function arrow(now, before) {
  if (now === null || before === null) return '';
  const d = Math.round((now - before) * 10) / 10;
  return d > 0 ? ' ⬆️ +' + d.toFixed(1) : d < 0 ? ' ⬇️ ' + d.toFixed(1) : ' ➡️';
}

// Báo cáo band và lỗi của tháng chứa "date", tính đến "date", so với cả tháng trước.
function bandMessage(date, batches) {
  const first = monthStart(date), prevEnd = addDays(first, -1);
  const month = between(batches, first, date), prev = between(batches, monthStart(prevEnd), prevEnd);
  const title = MONTHS[Number(date.slice(5, 7)) - 1] + ' ' + date.slice(0, 4);
  if (!month.length) return '📈 Nothing saved in ' + title + '.';
  const s = summarize(month), p = summarize(prev);
  const lines = ['📈 Band report: ' + title, '🎯 Average: ' + bandText(s.band) + arrow(s.band, p.band) + ', ' + many(month.length, 'save'), ''];
  let bars = 0;
  for (let from = first; from <= date;) {
    let to = from;
    while (!isSunday(to) && addDays(to, 1) <= date) to = addDays(to, 1);
    const w = summarize(between(batches, from, to));
    if (w.band !== null) { bars++; lines.push(bandBar(w.band) + '  (' + shortDate(from) + '–' + shortDate(to) + ')'); }
    from = addDays(to, 1);
  }
  if (!bars) lines.push('No band yet. Claude needs at least 5 answers in a session to estimate one.');
  lines.push('', '🗂 By session');
  bySession(month).forEach(function (g) {
    const before = summarize(prev.filter(function (b) { return b.session === g[0].session; }));
    const one = summarize(g);
    lines.push('• ' + g[0].session + ': ' + bandText(one.band) + arrow(one.band, before.band));
  });
  // Tính theo mỗi lần lưu, vì luyện nhiều hơn thì tổng số lỗi cũng nhiều hơn.
  const rate = function (sum, count, type) {
    const t = sum.types.filter(function (x) { return x.type === type; })[0];
    return (t ? t.count : 0) / count;
  };
  const names = s.types.concat(p.types).map(function (t) { return t.type; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
  if (names.length) lines.push('', '🛠 Mistakes per save' + (prev.length ? ' (last month → this month)' : ''));
  names.map(function (n) { return { name: n, now: rate(s, month.length, n), before: prev.length ? rate(p, prev.length, n) : null }; })
    .sort(function (a, b) { return Math.max(b.now, b.before || 0) - Math.max(a.now, a.before || 0); }).slice(0, 5)
    .forEach(function (x) {
      const mark = x.before === null ? '' : x.now < x.before ? ' ✅ down' : x.now > x.before ? ' ⚠️ up' : ' ➡️';
      lines.push(typeLabel(x.name) + ': ' + (x.before === null ? '' : x.before.toFixed(1) + ' → ') + x.now.toFixed(1) + mark);
    });
  if (month.length < 4) lines.push('', 'ℹ️ Only ' + many(month.length, 'save') + ' so far, so treat this as a rough guide.');
  return finish(lines);
}

// Giờ tổng kết mà cả ngày chưa lưu gì: vẫn nhắn, để im lặng không bị hiểu là bot hỏng.
function emptyDayMessage(batches, now) {
  const streak = streaks(batches, now.date).now, left = 24 * 60 - minuteOf(now.time);
  const time = left >= 60 ? 'About ' + many(Math.round(left / 60), 'hour') : many(left, 'minute');
  return finish(['📭 No session saved today.',
    streak ? '🔥 ' + time + ' left to save your ' + streak + '-day streak!' : '🌱 ' + time + ' left today. One short session starts a new streak.',
    '', '💾 Already practised? Say "Save my session" in that chat.', '🎙 Not yet? Tap a session and answer 3 questions.']);
}

function nudgeMessage(batches, today, all) {
  const streak = streaks(batches, today).now, stale = lastPractice(batches, today)[0];
  const past = batches.filter(function (b) { return b.date && b.mistakes.length; })
    .sort(function (a, b) { return a.key < b.key ? 1 : -1; });
  return finish([streak ? '🔥 ' + streak + '-day streak. Don\'t break it today! Got 10 minutes to practise?' : '⏰ Nothing saved today yet. Got 10 minutes to practise?',
    '💪 ' + pickLine(NUDGE_LINES, today, 0, all),
    stale && stale.days >= 3 ? '😴 You haven\'t practised "' + stale.session + '" for ' + many(stale.days, 'day') + '.' : null,
    past.length ? '\n🔁 Quick review\n' + wrongRight(past[0].mistakes[0]) + '\n' : null,
    '💾 Already practised? Say "Save my session" in that chat.']);
}

// Chủ nhật dùng giờ tổng kết tuần, ngày khác dùng giờ tổng kết ngày.
function digestAt(date, config) { return isSunday(date) ? config.weekTime : config.digestTime; }

function bySession(batches) {
  const groups = {};
  batches.slice().sort(function (a, b) { return a.key < b.key ? -1 : 1; })
    .forEach(function (b) { (groups['s' + b.session] = groups['s' + b.session] || []).push(b); });
  return Object.keys(groups).map(function (k) { return groups[k]; });
}

function lateText(date, batches, config) {
  const late = between(batches, addDays(date, -1), addDays(date, -1))
    .filter(function (b) { return b.time >= digestAt(b.date, config); });
  return late.length ? '🌙 Saved late last night: ' + late.map(function (b) { return b.session; }).join('; ') : '';
}

// Ngày có nhiều phiên: mỗi phiên một phần với lỗi và nhận xét riêng, rồi mới tới phần chung.
function dayBySession(date, groups, batches, advice, config) {
  const s = summarize(between(batches, date, date));
  const lines = ['📅 ' + shortDate(date) + ': ' + many(s.sessions, 'session') + ', ' + minutesText(s)];
  groups.forEach(function (g, i) {
    const one = summarize(g), last = g[g.length - 1];
    lines.push('', '━━ ' + (i + 1) + '. ' + last.session, [partName(last.part), last.topic, minutesText(one), one.band === null ? '' : 'band ' + bandText(one.band)]
      .filter(String).join(', '));
    const mistakes = one.types.map(function (t) { return t.examples[0]; }).slice(0, 3);
    lines.push(mistakes.length ? '👇 Main mistakes' : '🎉 No mistakes recorded.');
    mistakes.forEach(function (m) { lines.push(mistakeText(m)); });
    const focus = g.filter(function (b) { return b.nextFocus; }).pop();
    if (focus) lines.push(reviewText(focus.nextFocus));
  });
  const shared = s.types.filter(function (t) { return t.sessions.length > 1; });
  const written = advice.some(function (r) {
    const when = parseMoment(r[1]);
    return clean(r[0]).toLowerCase() === 'ngày' && when && when.date === date && clean(r[2]);
  });
  const late = lateText(date, batches, config);
  if (shared.length || s.phrases.length || written || late) lines.push('', '━━ 🌐 Across all sessions');
  if (shared.length) {
    lines.push('🔁 In more than one session: ' + shared.map(function (t) { return typeLabel(t.type) + ' (' + t.sessions.length + ' sessions)'; }).join(', '));
  }
  if (s.phrases.length) lines.push('✨ Useful phrases: ' + s.phrases.slice(0, 8).join('; '));
  if (late) lines.push(late);
  if (written) lines.push(findAdvice(advice, 'ngày', date, between(batches, date, date)));
  else if (!groups.some(function (g) { return g.some(function (b) { return b.nextFocus; }); })) lines.push('', NO_ADVICE);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Telegram chỉ nhận 4096 kí tự một tin: cắt ở chỗ hết đoạn, không được thì hết dòng.
function splitMessage(text) {
  const parts = [];
  let rest = text;
  while (rest.length > TELEGRAM_LIMIT) {
    const head = rest.slice(0, TELEGRAM_LIMIT);
    let at = head.lastIndexOf('\n\n');
    if (at < 1) at = head.lastIndexOf('\n');
    if (at < 1) at = TELEGRAM_LIMIT;
    parts.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^\n+/, '');
  }
  return rest ? parts.concat(rest) : parts;
}

function dayMessage(date, batches, advice, config) {
  const today = between(batches, date, date);
  const groups = bySession(today);
  if (groups.length > 1) return dayBySession(date, groups, batches, advice, config);
  const s = summarize(today);
  const lines = ['📅 ' + shortDate(date) + ': ' + many(s.sessions, 'session') + ', ' + minutesText(s),
    '🎯 Average estimated band: ' + bandText(s.band),
    '🎙 Practised: ' + today.map(function (b) { return b.session; })
      .filter(function (x, i, a) { return a.indexOf(x) === i; }).join('; ')];
  if (s.types.length) {
    lines.push('', '👇 Main mistakes');
    const picked = [];
    for (let round = 0; picked.length < 5 && round < 5; round++) {
      s.types.forEach(function (t) { if (t.examples[round] && picked.length < 5) picked.push(t.examples[round]); });
    }
    picked.forEach(function (m) { lines.push(mistakeText(m)); });
    const shared = s.types.filter(function (t) { return t.sessions.length > 1; });
    if (shared.length) {
      lines.push('🔁 In more than one session: ' + shared.map(function (t) {
        return typeLabel(t.type) + ' (' + t.sessions.length + ' sessions)';
      }).join(', '));
    }
  } else lines.push('', '🎉 No mistakes recorded.');
  if (s.phrases.length) lines.push('', '✨ Useful phrases: ' + s.phrases.slice(0, 8).join('; '));
  const late = lateText(date, batches, config);
  if (late) lines.push('', late);
  lines.push('', findAdvice(advice, 'ngày', date, batches));
  return finish(lines);
}

function weekMessage(sunday, batches, advice) {
  const monday = addDays(sunday, -6);
  const s = summarize(between(batches, monday, sunday));
  if (!s.sessions) {
    return finish(['📭 Nothing saved this week.', '💪 Start next week with a 10-minute session.']);
  }
  const p = summarize(between(batches, addDays(monday, -7), addDays(monday, -1)));
  const lines = ['📊 Week ' + shortDate(monday) + '–' + shortDate(sunday) + ': ' + many(s.sessions, 'session') + ', ' + minutesText(s),
    '🎯 Average estimated band: ' + bandText(s.band),
    p.sessions ? '⏮ Last week: ' + many(p.sessions, 'session') + ', ' + minutesText(p) + ', band ' + bandText(p.band)
      : '⏮ No data from last week to compare with.'];
  if (s.types.length) {
    lines.push('', '🔁 Most frequent mistakes');
    s.types.slice(0, 3).forEach(function (t) {
      const before = p.types.filter(function (x) { return x.type === t.type; })[0];
      lines.push(typeLabel(t.type) + ': ' + many(t.count, 'time') +
        (p.sessions ? ' (last week: ' + (before ? before.count : 0) + ')' : ''));
      lines.push(wrongRight(t.examples[0]) + '\n');
    });
  }
  const groups = bySession(between(batches, monday, sunday));
  if (groups.length > 1) {
    lines.push('', '🗂 By session');
    groups.forEach(function (g) {
      const one = summarize(g);
      lines.push('• ' + g[0].session + ': ' + many(g.length, 'save') + (one.band === null ? '' : ', band ' + bandText(one.band)) +
        (one.types.length ? ', most common mistake: ' + typeName(one.types[0].type).toLowerCase() : ''));
    });
  }
  if (s.phrases.length) lines.push('', '✨ New phrases: ' + s.phrases.slice(0, 12).join('; '));
  lines.push('', findAdvice(advice, 'tuần', sunday, batches));
  return finish(lines);
}

// Trả lời lệnh người học nhắn cho bot.
const ADVICE_TIME = '21:30'; // giờ tác vụ của Claude viết lời khuyên
const TIME_KINDS = { ngay: ['DIGEST_TIME', 'digestTime'], tuan: ['WEEK_TIME', 'weekTime'], nhac: ['NUDGE_TIME', 'nudgeTime', 'NUDGE_ON', 'nudgeOn'], on: ['QUIZ_TIME', 'quizTime', 'QUIZ_ON', 'quizOn'],
  sang: ['WAKE_TIME', 'wakeTime', 'WAKE_ON', 'wakeOn'] };
const WAKE_EVERY = 5, WAKE_TIMES = 12; // gọi dậy 5 phút một lần, tối đa 12 lần

function plain(s) {
  return clean(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

// "21:00", "21h", "21h30" → "21:00", "21:30"; sai thì null.
function parseTime(s) {
  const m = s.match(/^(\d{1,2})(?::(\d{2})|h(\d{2})?)$/);
  if (!m) return null;
  const t = ('0' + m[1]).slice(-2) + ':' + (m[2] || m[3] || '00');
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : null;
}

function timesText(c) {
  return '☀️ Wake-up call: ' + (c.wakeOn ? c.wakeTime : 'off') + '\n🔥 Practice reminder: ' + (c.nudgeOn ? c.nudgeTime : 'off') + '\n🌙 Daily summary (Mon–Sat): ' + c.digestTime +
    '\n📊 Weekly summary (Sun): ' + c.weekTime + '\n🔁 Mistake review: ' + (c.quizOn ? c.quizTime : 'off');
}

// Lệnh /gio: trả về thuộc tính cần lưu và câu trả lời, hoặc null nếu là lệnh khác. Có chỗ sai thì không đổi gì.
function timeCommand(text, config, now, all) {
  const words = plain(text).split(/\s+/);
  if (words[0].split('@')[0] !== '/gio') return null;
  const help = '✏️ To change them:\n/gio sang 06:00 (wake-up call)\n/gio nhac 19:30 (practice reminder)\n/gio ngay 21:00 (daily summary)\n/gio tuan 20:30 (weekly summary)\n/gio on 12:30 (mistake review)\n\n🔕 To turn one off:\n/gio sang tat\n/gio nhac tat\n/gio on tat';
  const fail = function (why) { return { props: {}, text: '⚠️ ' + why + ' Nothing was changed.\n\n' + help }; };
  if (words.length === 1) return { props: {}, text: '⏰ Current times\n' + timesText(config) + '\n\n' + help };
  if (words.length % 2 === 0) return fail('The type or the time is missing.');
  const next = Object.assign({}, config), props = {};
  for (let i = 1; i < words.length; i += 2) {
    const kind = Object.prototype.hasOwnProperty.call(TIME_KINDS, words[i]) ? TIME_KINDS[words[i]] : null, value = words[i + 1];
    if (!kind) return fail('I don\'t know "' + words[i] + '". Use sang, nhac, ngay, tuan or on.');
    if (kind[2] && (value === 'tat' || value === 'bat')) {
      next[kind[3]] = value === 'bat';
      props[kind[2]] = String(next[kind[3]]);
      continue;
    }
    const time = parseTime(value);
    if (!time) return fail('"' + value + '" is not a valid time. Write it like 21:00.');
    if (!kind[2] && time < '12:00') return fail('A summary covers that same day, so it has to be 12:00 or later.');
    next[kind[1]] = props[kind[0]] = time;
    if (kind[2]) { next[kind[3]] = true; props[kind[2]] = 'true'; }
  }
  if (next.nudgeOn && next.nudgeTime >= next.digestTime) {
    return fail('The practice reminder (' + next.nudgeTime + ') has to be before the daily summary (' + next.digestTime + ').');
  }
  const lines = ['✅ Times updated', timesText(next)];
  if (next.nudgeOn && next.nudgeTime >= next.weekTime) lines.push('', 'No reminder on Sundays, because the weekly summary comes first.');
  if ([props.DIGEST_TIME, props.WEEK_TIME].some(function (t) { return t && t <= ADVICE_TIME; })) {
    lines.push('', 'Claude writes its advice at ' + ADVICE_TIME + ', so new advice will arrive separately after that.');
  }
  // Mỗi tin chỉ gửi một lần một ngày. Đặt giờ mới còn ở phía trước thì cho gửi lại trong hôm nay;
  // giờ nhắc hoặc giờ ôn đã qua thì bắt đầu từ mai.
  const today = [['NUDGE_TIME', 'nudge:', 'Practice reminder'], ['QUIZ_TIME', 'quizday:', 'Mistake review'],
    isSunday(now.date) ? ['WEEK_TIME', 'week:', 'Weekly summary'] : ['DIGEST_TIME', 'day:', 'Daily summary']];
  today.forEach(function (x) {
    const time = props[x[0]], key = x[1] + now.date;
    if (!time) return;
    if (time > now.time) {
      props[key] = null;
      if (x[0] === 'QUIZ_TIME' && all.QUIZ) props.QUIZ = JSON.stringify(Object.assign(readJson(all.QUIZ), { asked: '' }));
      lines.push('', '⏰ ' + x[2] + ': today at ' + time + (x[0] === 'NUDGE_TIME' ? ', unless you save a session first.' : '.'));
    } else if (x[0] === 'NUDGE_TIME' || x[0] === 'QUIZ_TIME') {
      props[key] = '1';
      lines.push('', x[2] + ': ' + time + ' has already passed today, so it starts tomorrow.');
    }
  });
  if (props.WAKE_TIME) {
    const ahead = props.WAKE_TIME > now.time;
    props['wakedone:' + now.date] = ahead ? null : '1';
    if (ahead) for (let i = 0; i < WAKE_TIMES; i++) if (all[wakeKey(now.date, i)]) props[wakeKey(now.date, i)] = null;
    lines.push('', '☀️ Wake-up call: ' + (ahead ? 'today at ' : 'from tomorrow at ') + props.WAKE_TIME + ', every ' + WAKE_EVERY +
      ' minutes, up to ' + WAKE_TIMES + ' times, until you reply /day.');
  }
  return { props: props, text: lines.join('\n') };
}

// Câu động lực: gọi dậy càng nhiều lần càng gắt; mỗi ngày một câu khác nhau.
const WAKE_SOFT = ["Rise and shine! Your {band} won't earn itself.",
  "Ten minutes this morning beats an hour you never start.",
  "Fix one mistake today, and you'll make one fewer on test day.",
  "Your future self is counting on you.",
  "You don't have to sound perfect. You just have to start talking.",
  "Small steps every day add up to big results.",
  "Let's get the hardest part out of the way: getting up."];
const WAKE_HARD = ["Your bed is not going to give you a {band}.",
  "The examiner doesn't give marks for sleeping in.",
  "Stop hitting the snooze button and start hitting your target.",
  "The test fee wasn't cheap. Get up and make it count.",
  "Say it out loud: \"I'm getting up right now!\"",
  "Your blanket is warm, but your band score is frozen.",
  "I'm a bot. I never get tired. Do you really want to test me?"];
const NUDGE_LINES = ["Five minutes is still better than nothing.",
  "Consistency beats intensity. Show up today.",
  "Make your mistakes now, not on test day.",
  "Progress is made on the days you don't feel like it.",
  "You've come too far to give up now.",
  "Get it over with now, and you can relax all evening.",
  "If you want a {band}, today counts too."];

// {band} là mục tiêu đặt bằng /thi, chưa đặt thì 7.0.
function pickLine(lines, date, extra, all) {
  return lines[(daysBetween('2026-01-01', date) + (extra || 0)) % lines.length].replace('{band}', (readJson((all || {}).EXAM).target || 7).toFixed(1));
}

function minuteOf(t) { return Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); }

function wakeKey(date, slot) { return 'wake:' + date + ':' + slot; }

// Lượt gọi dậy đang tới (0, 1, 2…), hoặc -1 nếu tắt, đã dậy hay ngoài giờ.
function wakeSlot(config, sent, now) {
  const passed = minuteOf(now.time) - minuteOf(config.wakeTime), slot = Math.floor(passed / WAKE_EVERY);
  return config.wakeOn && passed >= 0 && slot < WAKE_TIMES && !sent['wakedone:' + now.date] ? slot : -1;
}

function isAwake(text) {
  return clean(text).toLowerCase().split(/[\s@]/)[0] === '/day' || ['day', 'day roi', 'roi', 'ok', 'oke', 'xac nhan'].indexOf(plain(text)) >= 0;
}

function awakeMessage(batches, today) {
  const s = streaks(batches, today), stale = lastPractice(batches, today)[0];
  return finish(['☀️ Good morning! Well done for getting up.', s.now && !s.savedToday ? '🔥 ' + s.now + '-day streak. Practise early and it\'s safe.' : null,
    stale && stale.days ? '🎙 Try "' + stale.session + '" today. You last practised it ' + many(stale.days, 'day') + ' ago.' : null, '🧠 To wake your brain up, send /on and fix one sentence.']);
}

// "/homnay youtube": chỉ lấy phiên có chữ đó trong tên, không có thì tìm trong chủ đề và Part.
// Cách gọi quen miệng → chữ có trong tên phiên.
const SESSION_ALIASES = { part1: 'withclaude|speakingpractice', youtube: 'video', yotube: 'video', claude: 'withclaude', mieuta: 'mota', dovat: 'mota' };

function pickSessions(batches, words) {
  const key = function (s) { return plain(s).replace(/\s+/g, ''); }, typed = key(words);
  const alias = Object.prototype.hasOwnProperty.call(SESSION_ALIASES, typed) ? SESSION_ALIASES[typed] : typed;
  const named = function (want) {
    return batches.filter(function (b) { return want.split('|').some(function (w) { return key(b.session).indexOf(w) >= 0; }); });
  };
  const byAlias = named(alias), byName = byAlias.length ? byAlias : named(typed);
  return byName.length ? byName : batches.filter(function (b) { return key(b.topic + '|' + b.part).indexOf(typed) >= 0; });
}

// Link mở thẳng từng phiên trên Claude, nằm ở trang "Links". Chỉ nhận link của claude.ai.
function claudeLink(s) {
  const m = clean(s).match(/^https:\/\/claude\.ai\/(chat|project)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:[?#\/].*)?$/i);
  return m ? 'https://claude.ai/' + m[1].toLowerCase() + '/' + m[2].toLowerCase() : null;
}

function parseLinks(rows) {
  return rows.map(function (r) { return { session: clean(r[0]), url: claudeLink(r[1]), topic: '', part: '' }; })
    .filter(function (l) { return l.session && l.url; });
}

function linkButtons(links) { return links.map(function (l) { return [{ text: '🎙 ' + l.session, url: l.url }]; }); }

// Ngày thi: thuộc tính EXAM = {date, month (true: mới biết tháng, tính tới ngày 1), target}.
function examLine(all, batches, today) {
  const e = readJson(all.EXAM);
  if (!e.date) return null;
  const left = daysBetween(today, e.date), month = MONTHS[Number(e.date.slice(5, 7)) - 1];
  if (left < 0 || (e.month && left === 0)) return null;
  const band = summarize(between(batches, addDays(today, -29), today)).band;
  return (left === 0 ? '🍀 Exam day! Good luck!' : '🗓 ' + many(left, 'day') + ' to ' + (e.month ? month : 'your exam on ' + shortDate(e.date)) + '.') +
    (e.target ? ' 🎯 Target ' + e.target.toFixed(1) + (band === null ? '.' : ', now about ' + bandText(band) + '.') : '');
}

// /thi 15/04, /thi 04/2027 (mới biết tháng), /thi 7.0 (mục tiêu), /thi tat. Trả về null nếu là lệnh khác.
function examCommand(text, now, all, batches) {
  const words = plain(text).replace(/thang\s+(\d{1,2})(?!\d)/, 'thang$1').split(/\s+/);
  if (words[0].split('@')[0] !== '/thi') return null;
  const help = '✏️ To set it:\n/thi 15/04 (exam date)\n/thi thang 4 (only the month)\n/thi 7.0 (target band)\n/thi tat (turn it off)';
  const old = readJson(all.EXAM), next = Object.assign({}, old);
  if (words.length === 1) return { props: {}, text: finish(['🎓 Your exam', examLine(all, batches, now.date) || (old.date ? 'That date has passed.' : 'No date yet.'), '', help]) };
  if (words.length === 2 && words[1] === 'tat') return { props: { EXAM: null }, text: '🔕 Exam countdown is off.' };
  const fail = function (w) { return { props: {}, text: '⚠️ I don\'t understand "' + clip(w, 40) + '". Nothing was changed.\n\n' + help }; };
  for (let i = 1; i < words.length; i++) {
    const w = words[i], day = w.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/), month = w.match(/^thang(\d{1,2})$/) || w.match(/^(\d{1,2})\/(\d{4})$/);
    if (/^[4-9][.,][05]$/.test(w)) { next.target = Number(w.replace(',', '.')); continue; }
    if (!day && !month) return fail(w);
    const year = Number(now.date.slice(0, 4)), fixed = day ? day[3] : month[2];
    const make = function (y) { return y + '-' + pad2(day ? day[2] : month[1]) + '-' + (day ? pad2(day[1]) : '01'); };
    const date = fixed ? make(fixed) : make(year) >= now.date ? make(year) : make(year + 1), real = parseMoment(date);
    if (!real || date < now.date || date > addDays(now.date, 1100)) return fail(w);
    next.date = date;
    next.month = !day;
  }
  if (next.target > 9) return fail(String(next.target));
  const saved = JSON.stringify(next);
  return { props: { EXAM: saved }, text: finish(['✅ Saved', examLine({ EXAM: saved }, batches, now.date) || '🎯 Target ' + next.target.toFixed(1) + '. Add your exam date to start the countdown.',
    next.date && next.month ? 'I count to the 1st because there is no exact date yet. Send /thi 15/04 when you have one.' : null,
    next.date ? '☀️ You will see this in every wake-up call.' : null]) };
}

// /luyen: nút mở phiên. /link <tên phiên> <link>: đổi link. Trả về null nếu là lệnh khác.
function practiceCommand(text, links) {
  const words = clean(text).split(/\s+/), command = words[0].toLowerCase().split('@')[0];
  const names = links.map(function (l) { return '• ' + l.session; });
  if (command === '/luyen') {
    const want = words.slice(1).join(' '), picked = want ? pickSessions(links, want) : links;
    if (!links.length) return { props: {}, text: '🔗 No session links yet. Add them in the "Links" tab of your Sheet.' };
    if (!picked.length) return { props: {}, text: finish(['🔍 No session matches "' + clip(want, 60) + '". Here are all of them.']), links: links };
    return { props: {}, text: '🎙 Ready to practise? Tap a session to open it in Claude.\n\nWhen you finish, say "Save my session".', links: picked };
  }
  if (command !== '/link') return null;
  const help = '✏️ To change a link:\n/link part2 https://claude.ai/chat/...\n\nTo get it, open the chat on claude.ai and copy the address.';
  const fail = function (why) { return { props: {}, text: finish(['⚠️ ' + why + ' Nothing was changed.', '', help, names.length ? '\nYour sessions:' : null].concat(names)) }; };
  if (words.length === 1) return { props: {}, text: finish(['🔗 Sessions with a link', names.length ? null : 'None yet.'].concat(names, ['', help])) };
  const url = claudeLink(words[words.length - 1]), want = words.slice(1, -1).join(' ');
  if (!url) return fail('That is not a link to a Claude chat.');
  if (!want) return fail('The session name is missing.');
  const found = pickSessions(links, want);
  if (found.length !== 1) return fail(found.length ? '"' + clip(want, 60) + '" matches more than one session.' : 'No session matches "' + clip(want, 60) + '".');
  const next = Object.assign({}, found[0], { url: url });
  return { props: {}, text: '✅ Link updated for "' + next.session + '". Tap to check it.', links: [next], link: next };
}

function replyTo(text, batches, advice, now, config) {
  const command = clean(text).toLowerCase().split(/[\s@]/)[0];
  const words = clean(text).split(/\s+/).slice(1).join(' ');
  if (words && (command === '/homnay' || command === '/tuannay')) {
    const saved = between(batches, '0000-00-00', now.date), picked = pickSessions(saved, words);
    if (!picked.length) {
      const names = bySession(saved).map(function (g) { return '• ' + g[0].session; });
      return finish(['🔍 No saved session matches "' + clip(words, 60) + '".', names.length ? 'Your saved sessions:' : null].concat(names));
    }
    return replyTo(command, picked, [], now, config); // lời khuyên trong Advice là của mọi phiên nên không kèm
  }
  if (command === '/homnay') {
    if (between(batches, now.date, now.date).length) return dayMessage(now.date, batches, advice, config);
    const last = between(batches, '0000-00-00', now.date).sort(function (a, b) { return a.key < b.key ? 1 : -1; })[0];
    return last ? '📭 Nothing saved today. Your last session, ' + shortDate(last.date) + ':\n\n' + batchMessage(last)
      : '📭 Nothing saved yet.';
  }
  if (command === '/tuannay') {
    let sunday = now.date;
    while (!isSunday(sunday)) sunday = addDays(sunday, 1);
    return weekMessage(sunday, batches, advice);
  }
  if (command === '/chuoi') return streakMessage(batches, now.date);
  if (command === '/band') return bandMessage(now.date, batches);
  return '🤖 What I can do\n🎙 /luyen open a session in Claude\n📅 /homnay today\'s mistakes and advice\n📊 /tuannay this week\'s summary\n🔁 /on review an old mistake\n🔥 /chuoi your streak\n📈 /band this month\'s band\n🎓 /thi exam date and target\n🔗 /link change a session\'s link\n⏰ /gio see or change message times\n\n💡 Add a session name to see just that one, for example /homnay youtube.';
}

// Quyết định tin nào cần gửi. text = null nghĩa là đã xử lý, không cần gửi.
// input: { log, advice, now: {date, time}, sent: {key: true}, seen: {key: fingerprint}, config }
function hourBefore(t) { return ('0' + Math.max(0, Number(t.slice(0, 2)) - 1)).slice(-2) + t.slice(2); }

function planTick(input) {
  const now = input.now, config = input.config, sent = input.sent;
  const batches = parseLog(input.log, now.date);
  const messages = [];
  const seen = {};

  batches.forEach(function (b) {
    const key = 'batch:' + b.key;
    if (sent[key] || (b.date !== null && b.date < addDays(now.date, -2))) return;
    const print = fingerprint(b);
    seen[key] = print;
    if (input.seen[key] === print) {
      const s = streaks(batches, now.date);
      messages.push({ key: key, text: batchMessage(b) + (b.validRows && b.date === now.date && s.now > 1 ? '\n\n🔥 ' + s.now + '-day streak!' : '') });
    }
  });

  // Nhận xét tuần viết theo yêu cầu (/tuan) thì gửi luôn; bản viết sát giờ tổng kết Chủ nhật thì đi cùng tổng kết.
  input.advice.forEach(function (r) {
    const when = parseMoment(r[1]);
    if (clean(r[0]).toLowerCase() !== 'tuần' || !clean(r[2]) || !when || !isSunday(when.date) || when.date < now.date ||
        addDays(when.date, -6) > now.date) return;
    const key = 'review:' + when.date + ':' + fingerprint({ raw: r });
    if (sent[key]) return;
    const withDigest = when.date === now.date && now.time >= hourBefore(config.weekTime) && !sent['week:' + when.date];
    messages.push({ key: key, text: withDigest ? null : weekMessage(when.date, batches, input.advice) });
  });

  // Tổng kết ngày đặt sớm hơn giờ Claude viết: lời khuyên đến sau thì gửi riêng.
  input.advice.forEach(function (r) {
    const when = parseMoment(r[1]);
    if (clean(r[0]).toLowerCase() !== 'ngày' || !clean(r[2]) || !when || when.date !== now.date || isSunday(now.date) ||
        now.time < config.digestTime) return;
    const key = 'review:' + when.date + ':' + fingerprint({ raw: r });
    if (sent[key]) return;
    messages.push({ key: key, text: sent['day:' + when.date] ?
      finish(['📅 Advice for ' + shortDate(when.date), '', findAdvice([r], 'ngày', when.date, between(batches, when.date, when.date))]) : null });
  });

  const slot = wakeSlot(config, sent, now), exam = examLine(sent, batches, now.date);
  if (slot >= 0 && !sent[wakeKey(now.date, slot)]) {
    messages.push({ key: wakeKey(now.date, slot), text: (slot < 2 ? '⏰' : '🚨😤🚨') + ' WAKE UP! TIME TO STUDY! (' + (slot + 1) + '/' + WAKE_TIMES + ')\n' + (slot < 2 ? '🌅 ' : '🛏❌ ') + pickLine(slot < 2 ? WAKE_SOFT : WAKE_HARD, now.date, slot, sent) +
      (exam ? '\n' + exam : '') + '\n\n👉 Reply /day to stop me.' });
  }

  const nudgeKey = 'nudge:' + now.date;
  if (config.nudgeOn && !sent[nudgeKey] && now.time >= config.nudgeTime && now.time < digestAt(now.date, config) &&
      !batches.some(function (b) { return b.date === now.date; })) {
    messages.push({ key: nudgeKey, text: nudgeMessage(batches, now.date, sent) });
  }

  // Gồm cả hôm qua để gửi bù khi Telegram lỗi đến quá nửa đêm.
  [addDays(now.date, -1), now.date].forEach(function (date) {
    if (date < config.startDate || (date === now.date && now.time < digestAt(date, config))) return;
    if (isSunday(date)) {
      if (!sent['week:' + date]) messages.push({ key: 'week:' + date, text: weekMessage(date, batches, input.advice) });
    } else if (!sent['day:' + date]) {
      messages.push({
        key: 'day:' + date,
        text: between(batches, date, date).length ? dayMessage(date, batches, input.advice, config) : date === now.date ? emptyDayMessage(batches, now) : null,
        buttons: date === now.date && !between(batches, date, date).length
      });
    }
  });
  const monthKey = 'month:' + now.date;
  if (now.date.slice(8) === '01' && now.time >= '09:00' && !sent[monthKey]) {
    const last = addDays(now.date, -1);
    messages.push({ key: monthKey, text: between(batches, monthStart(last), last).length ? bandMessage(last, batches) : null });
  }

  const quizKey = 'quizday:' + now.date;
  if (config.quizOn && !sent[quizKey] && now.time >= config.quizTime) {
    const last = readJson(sent.QUIZ);
    const quiz = last.asked === now.date ? null : askQuiz(batches, sent, now);
    messages.push({ key: quizKey, text: quiz && quiz.props.QUIZ ? quiz.text : null, props: quiz ? quiz.props : {} });
  }
  return { messages: messages, seen: seen };
}

// Ôn lỗi cũ. Mỗi câu là một thuộc tính "card:<mã>" = "bậc|ngày hỏi lại"; câu đang hỏi nằm trong QUIZ.
const QUIZ_GAPS = [1, 3, 7, 14, 30]; // số ngày đến lần hỏi sau, theo số lần đúng liên tiếp
const QUIZ_DROPPED = 99;

function readJson(s) { try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; } }

// Bỏ khác biệt hoa thường, dấu câu và dạng viết tắt.
function sameWords(a, b) {
  const norm = function (s) {
    return clean(s).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\bcan't\b/g, 'can not').replace(/\bcannot\b/g, 'can not')
      .replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/'ve\b/g, ' have').replace(/'re\b/g, ' are')
      .replace(/'ll\b/g, ' will').replace(/\bi'm\b/g, 'i am').replace(/'/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  };
  return norm(a) === norm(b);
}

function quizCards(batches, all) {
  const cards = {};
  between(batches, '0000-00-00', '9999-99-99').forEach(function (b) {
    b.mistakes.forEach(function (m) {
      if (sameWords(m.said, m.correct)) return;
      const id = fingerprint({ raw: [m.said, m.correct] });
      const saved = (all['card:' + id] || '').split('|');
      cards[id] = { id: id, said: m.said, correct: m.correct, type: m.type, from: b.key, step: Number(saved[0] || 0), due: saved[1] || '' };
    });
  });
  return Object.keys(cards).map(function (id) { return cards[id]; });
}

// Câu đang hỏi dở trước, rồi câu đến hạn, rồi câu mới của buổi gần nhất (câu ngắn trước).
function askQuiz(batches, all, now) {
  const cards = quizCards(batches, all), state = readJson(all.QUIZ);
  const open = state.open && cards.filter(function (c) { return c.id === state.id; })[0];
  const due = cards.filter(function (c) { return c.due && c.due <= now.date && c.step !== QUIZ_DROPPED; })
    .sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
  const fresh = cards.filter(function (c) { return !c.due; })
    .sort(function (a, b) { return a.from !== b.from ? (a.from < b.from ? 1 : -1) : a.said.length - b.said.length; });
  const card = open || due[0] || fresh[0];
  if (!card) {
    return { props: {}, text: cards.length ? '👏 Nothing left to review today.' : '📭 No mistakes to review yet. Save a practice session first.' };
  }
  return {
    props: { QUIZ: JSON.stringify({ id: card.id, step: card.step, open: true, asked: now.date }) },
    text: '🔁 Mistake review\n' + typeLabel(card.type) + '\n\n❌ "' + card.said + '"\n\n✍️ Send me the right version.\n🆘 Stuck? /dapan shows the answer.\n🗑 /bo drops this one for good.'
  };
}

// Trả lời phần ôn tập, hoặc null nếu tin không liên quan.
function quizCommand(text, batches, all, now) {
  const command = clean(text).toLowerCase().split(/[\s@]/)[0];
  if (command === '/on') return askQuiz(batches, all, now);
  const isAnswer = command.charAt(0) !== '/';
  if (!isAnswer && ['/dapan', '/dung', '/bo'].indexOf(command) < 0) return null;
  const state = readJson(all.QUIZ);
  if (isAnswer && !state.open) return null;
  const card = quizCards(batches, all).filter(function (c) { return c.id === state.id; })[0];
  if (!card) return { props: {}, text: '📭 You have no sentence open. Send /on to get one.' };
  const save = function (step, days, extra) {
    const props = { QUIZ: JSON.stringify({ id: card.id, step: state.step, open: false, asked: state.asked, wrong: !!extra }) };
    props['card:' + card.id] = step + '|' + addDays(now.date, days);
    return props;
  };
  const right = function (head) {
    const days = QUIZ_GAPS[Math.min(state.step + 1, QUIZ_GAPS.length - 1)];
    return { props: save(state.step + 1, days), text: head + '\n🗓 I\'ll ask you again in ' + many(days, 'day') + '.\n\n👉 Send /on for another one.' };
  };
  if (command === '/bo') return { props: save(QUIZ_DROPPED, 0), text: '🗑 Dropped. Send /on for another one.' };
  if (command === '/dung') {
    if (state.open) return { props: {}, text: '✍️ Send me your correction first, or /dapan to see the answer.' };
    return state.wrong ? right('👍 Counted as correct.') : { props: {}, text: '✔️ This one is already done. Send /on for another one.' };
  }
  if (command === '/dapan') {
    return { props: state.open ? save(0, QUIZ_GAPS[0], true) : {}, text: '✅ Answer:\n' + card.correct + '\n\n🗣 Say it out loud 3 times.\n👉 Send /on for another one.' };
  }
  if (sameWords(text, card.correct)) return right('🎉 Correct!');
  const same = sameWords(text, card.said);
  return {
    props: save(0, QUIZ_GAPS[0], true),
    text: (same ? '❌ That\'s the same sentence.' : '🔎 Not quite the same as the answer. Compare them yourself.') + '\n\n✍️ You wrote: ' + clean(text).slice(0, 500) + '\n✅ Answer: ' + card.correct +
      '\n\n🗓 I\'ll ask you again tomorrow.' + (same ? '' : '\n👍 If your version is also right, send /dung.')
  };
}
