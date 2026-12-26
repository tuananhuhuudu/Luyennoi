// Xử lý thuần: không gọi dịch vụ nào của Google để kiểm thử được bằng Node.

const LOG_HEADERS = ['Lưu lúc', 'Phiên', 'Part', 'Chủ đề', 'Số phút', 'Band',
  'Mình đã nói', 'Câu đúng', 'Loại lỗi', 'Từ mới', 'Buổi sau cần cải thiện'];
const ADVICE_HEADERS = ['Loại', 'Ngày', 'Lời khuyên', 'Câu ví dụ'];
const ERROR_TYPES = ['Thì', 'Số ít/số nhiều', 'Mạo từ', 'Chủ ngữ-động từ', 'Thiếu động từ',
  'Giới từ', 'Dùng từ', 'Trật tự từ', 'Diễn đạt', 'Khác'];
const TELEGRAM_LIMIT = 4096;
const NO_ADVICE = '💡 Chưa có lời khuyên: Claude chưa viết kịp.';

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
  if (!moment || !moment.time) problems.push('"Lưu lúc" thiếu hoặc sai');
  else if (moment.date > addDays(today, 1)) problems.push('"Lưu lúc" ở tương lai');
  if (!c[1]) problems.push('thiếu tên phiên');
  const minutes = parseNumber(c[4]);
  if (minutes.bad || (minutes.value !== null && (minutes.value < 1 || minutes.value > 300))) {
    problems.push('số phút "' + c[4] + '" không hợp lệ');
  }
  const band = parseNumber(c[5]);
  if (band.bad || (band.value !== null && band.value > 9)) {
    problems.push('band "' + c[5] + '" không nằm trong 0–9');
  }
  let type = '';
  if (c[6] || c[7] || c[8]) {
    if (!c[6] || !c[7] || !c[8]) problems.push('lỗi thiếu câu đã nói, câu đúng hoặc loại lỗi');
    type = ERROR_TYPES.filter(function (t) { return t.toLowerCase() === c[8].toLowerCase(); })[0] || '';
    if (c[8] && !type) problems.push('loại lỗi "' + c[8] + '" không có trong danh sách');
  }
  return {
    row: rowNumber, moment: moment, session: c[1], part: c[2], topic: c[3],
    minutes: minutes.value, band: band.value, nextFocus: c[10],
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
        session: r.session, part: r.part, topic: r.topic, minutes: null, band: null,
        nextFocus: '', phrases: [], mistakes: [], problems: [], validRows: 0, raw: []
      };
      batches.push(b);
    }
    b.raw.push(r.raw);
    if (r.problems.length) { b.problems.push({ row: r.row, text: r.problems.join('; ') }); return; }
    b.validRows++;
    if (b.minutes === null) b.minutes = r.minutes;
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
  let minutes = 0, unknownMinutes = 0;
  batches.forEach(function (b) {
    sessions[b.date + '|' + b.session] = true;
    if (b.minutes === null) unknownMinutes++; else minutes += b.minutes;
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
    sessions: Object.keys(sessions).length, minutes: minutes, unknownMinutes: unknownMinutes,
    band: bands.length ? bands.reduce(function (a, x) { return a + x; }, 0) / bands.length : null,
    phrases: phrases,
    types: Object.keys(types).map(function (k) { return types[k]; })
      .sort(function (a, b) { return b.count - a.count; })
  };
}

// Nhận xét nhiều dòng thì có tiêu đề riêng; bản cũ chỉ là một câu ngắn.
function reviewText(s) { return s.indexOf('\n') < 0 ? '💡 Buổi sau: ' + s : '🎓 Nhận xét\n' + s; }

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
  return (found.text.indexOf('\n') < 0 ? '💡 ' : '🎓 Nhận xét\n') + found.text + (real ? '\nVí dụ bạn đã nói: "' + found.example + '"' : '');
}

function clip(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

function fix(m) { return clip(m.said, 140) + ' → ' + clip(m.correct, 140); }

function minutesText(s) {
  if (!s.unknownMinutes) return s.minutes + ' phút';
  return (s.minutes ? s.minutes + ' phút, ' : '') + s.unknownMinutes + ' lần lưu chưa rõ thời lượng';
}

function bandText(band) { return band === null ? 'chưa có' : band.toFixed(1); }

function finish(lines) {
  const text = lines.filter(function (l) { return l !== null; }).join('\n');
  const note = '\n… (tin quá dài, đã cắt)';
  return text.length <= TELEGRAM_LIMIT ? text : text.slice(0, TELEGRAM_LIMIT - note.length) + note;
}

function batchMessage(b) {
  const lines = [];
  if (b.validRows) {
    lines.push('✅ Đã ghi: ' + b.session + (b.part ? ', ' + b.part : ''));
    lines.push(b.mistakes.length + ' lỗi, ' +
      (b.minutes === null ? 'chưa rõ thời lượng' : b.minutes + ' phút') +
      (b.band === null ? '' : ', band ' + b.band.toFixed(1)));
    const kinds = [];
    const top = b.mistakes.filter(function (m) {
      if (kinds.indexOf(m.type) >= 0) return false;
      kinds.push(m.type);
      return true;
    }).slice(0, 3);
    if (top.length) lines.push('', 'Sửa trước');
    top.forEach(function (m) { lines.push('• ' + fix(m) + ' (' + m.type + ')'); });
    if (b.nextFocus) lines.push('', reviewText(b.nextFocus));
  }
  if (b.problems.length) {
    lines.push('⚠️ Có dòng cần sửa trong Sheet, chưa được tính:');
    b.problems.slice(0, 10).forEach(function (p) { lines.push('• Dòng ' + p.row + ': ' + p.text); });
  }
  return finish(lines);
}

function nudgeMessage(batches) {
  const past = batches.filter(function (b) { return b.date && b.mistakes.length; })
    .sort(function (a, b) { return a.key < b.key ? 1 : -1; });
  return finish(['⏰ Hôm nay chưa có phiên nào được lưu. Luyện 10 phút nhé?',
    past.length ? 'Ôn nhanh lỗi cũ: ' + fix(past[0].mistakes[0]) : null,
    'Nếu đã luyện, hãy nói "Save my session" trong đoạn chat đó.']);
}

function dayMessage(date, batches, advice, digestTime) {
  const today = between(batches, date, date);
  const s = summarize(today);
  const lines = ['📅 Ngày ' + shortDate(date) + ': ' + s.sessions + ' phiên, ' + minutesText(s),
    'Band ước lượng trung bình: ' + bandText(s.band),
    'Đã luyện: ' + today.map(function (b) { return b.session; })
      .filter(function (x, i, a) { return a.indexOf(x) === i; }).join('; ')];
  if (s.types.length) {
    lines.push('', 'Lỗi chính');
    const picked = [];
    for (let round = 0; picked.length < 5 && round < 5; round++) {
      s.types.forEach(function (t) { if (t.examples[round] && picked.length < 5) picked.push(t.examples[round]); });
    }
    picked.forEach(function (m) { lines.push('• ' + fix(m) + ' (' + m.type + ')'); });
    const shared = s.types.filter(function (t) { return t.sessions.length > 1; });
    if (shared.length) {
      lines.push('Gặp ở nhiều phiên: ' + shared.map(function (t) {
        return t.type + ' (' + t.sessions.length + ' phiên)';
      }).join(', '));
    }
  } else lines.push('', 'Không có lỗi nào được ghi.');
  if (s.phrases.length) lines.push('', 'Từ hay: ' + s.phrases.slice(0, 8).join('; '));
  const late = between(batches, addDays(date, -1), addDays(date, -1))
    .filter(function (b) { return b.time >= digestTime; });
  if (late.length) lines.push('', 'Lưu muộn tối qua: ' + late.map(function (b) { return b.session; }).join('; '));
  lines.push('', findAdvice(advice, 'ngày', date, batches));
  return finish(lines);
}

function weekMessage(sunday, batches, advice) {
  const monday = addDays(sunday, -6);
  const s = summarize(between(batches, monday, sunday));
  if (!s.sessions) {
    return finish(['📊 Tuần này chưa có phiên nào được lưu.', 'Tuần tới bắt đầu lại bằng một phiên 10 phút nhé.']);
  }
  const p = summarize(between(batches, addDays(monday, -7), addDays(monday, -1)));
  const lines = ['📊 Tuần ' + shortDate(monday) + '–' + shortDate(sunday) + ': ' + s.sessions + ' phiên, ' + minutesText(s),
    'Band ước lượng trung bình: ' + bandText(s.band),
    p.sessions ? 'Tuần trước: ' + p.sessions + ' phiên, ' + minutesText(p) + ', band ' + bandText(p.band)
      : 'Chưa có dữ liệu tuần trước để so sánh.'];
  if (s.types.length) {
    lines.push('', 'Lỗi lặp nhiều nhất');
    s.types.slice(0, 3).forEach(function (t) {
      const before = p.types.filter(function (x) { return x.type === t.type; })[0];
      lines.push('• ' + t.type + ': ' + t.count + ' lần' +
        (p.sessions ? ' (tuần trước ' + (before ? before.count : 0) + ')' : ''));
      lines.push('  ' + fix(t.examples[0]));
    });
  }
  if (s.phrases.length) lines.push('', 'Từ mới: ' + s.phrases.slice(0, 12).join('; '));
  lines.push('', findAdvice(advice, 'tuần', sunday, batches));
  return finish(lines);
}

// Trả lời lệnh người học nhắn cho bot.
function replyTo(text, batches, advice, now, digestTime) {
  const command = clean(text).toLowerCase().split(/[\s@]/)[0];
  if (command === '/homnay') {
    if (between(batches, now.date, now.date).length) return dayMessage(now.date, batches, advice, digestTime);
    const last = between(batches, '0000-00-00', now.date).sort(function (a, b) { return a.key < b.key ? 1 : -1; })[0];
    return last ? 'Hôm nay chưa lưu buổi nào. Buổi gần nhất, ' + shortDate(last.date) + ':\n\n' + batchMessage(last)
      : 'Chưa có buổi nào được lưu.';
  }
  if (command === '/tuannay') {
    let sunday = now.date;
    while (!isSunday(sunday)) sunday = addDays(sunday, 1);
    return weekMessage(sunday, batches, advice);
  }
  return 'Nhắn /homnay để xem lỗi và lời khuyên của hôm nay, /tuannay để xem cả tuần.';
}

// Quyết định tin nào cần gửi. text = null nghĩa là đã xử lý, không cần gửi.
// input: { log, advice, now: {date, time}, sent: {key: true}, seen: {key: fingerprint}, config }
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
    if (input.seen[key] === print) messages.push({ key: key, text: batchMessage(b) });
  });

  // Nhận xét tuần viết theo yêu cầu (/tuan) thì gửi luôn; bản viết sát giờ tổng kết Chủ nhật thì đi cùng tổng kết.
  input.advice.forEach(function (r) {
    const when = parseMoment(r[1]);
    if (clean(r[0]).toLowerCase() !== 'tuần' || !clean(r[2]) || !when || !isSunday(when.date) || when.date < now.date ||
        addDays(when.date, -6) > now.date) return;
    const key = 'review:' + when.date + ':' + fingerprint({ raw: r });
    if (sent[key]) return;
    const withDigest = when.date === now.date && now.time >= '21:00' && !sent['week:' + when.date];
    messages.push({ key: key, text: withDigest ? null : weekMessage(when.date, batches, input.advice) });
  });

  const nudgeKey = 'nudge:' + now.date;
  if (config.nudgeOn && !sent[nudgeKey] && now.time >= config.nudgeTime && now.time < config.digestTime &&
      !batches.some(function (b) { return b.date === now.date; })) {
    messages.push({ key: nudgeKey, text: nudgeMessage(batches) });
  }

  // Gồm cả hôm qua để gửi bù khi Telegram lỗi đến quá nửa đêm.
  [addDays(now.date, -1), now.date].forEach(function (date) {
    if (date < config.startDate || (date === now.date && now.time < config.digestTime)) return;
    if (isSunday(date)) {
      if (!sent['week:' + date]) messages.push({ key: 'week:' + date, text: weekMessage(date, batches, input.advice) });
    } else if (!sent['day:' + date]) {
      messages.push({
        key: 'day:' + date,
        text: between(batches, date, date).length ? dayMessage(date, batches, input.advice, config.digestTime) : null
      });
    }
  });
  return { messages: messages, seen: seen };
}
