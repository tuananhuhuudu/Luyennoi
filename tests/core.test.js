const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = (f) => fs.readFileSync(path.join(__dirname, '../apps-script', f), 'utf8');
function load(globals = {}) {
  const ctx = vm.createContext({ console, ...globals });
  vm.runInContext(source('Core.gs') + '\n' + source('Main.gs') +
    '\nthis.LOG_HEADERS = LOG_HEADERS; this.ADVICE_HEADERS = ADVICE_HEADERS; this.STRUCTURES = STRUCTURES;', ctx);
  return ctx;
}
const core = load();
const config = { nudgeTime: '20:30', digestTime: '22:00', weekTime: '22:00', nudgeOn: true, quizTime: '12:00', quizOn: false, wakeTime: '06:00', wakeOn: false, startDate: '2026-12-01' };
// 2026-12-26 là thứ Bảy, 2026-12-27 là Chủ nhật.
const row = (at, session, o = {}) => [at, session, o.part ?? 'Part 3', o.topic ?? 'âm nhạc', o.min ?? '15',
  o.band ?? '6.0', o.said ?? '', o.correct ?? '', o.type ?? '', o.phrases ?? '', o.next ?? ''];
const err = (said, correct, type) => ({ said, correct, type });
const plural = err('fund music festival', 'fund music festivals', 'Số ít/số nhiều');
const tense = err('I wake up late', 'I woke up late', 'Thì');
const plan = (o) => core.planTick({ log: [], advice: [], sent: {}, seen: {}, config, ...o });
const find = (r, key) => r.messages.find((m) => m.key === key);

test('một lần lưu nhiều lỗi chỉ tính số phút và band một lần', () => {
  const b = core.parseLog([row('2026-12-26 21:00', 'A', plural), row('2026-12-26 21:00', 'A', tense)], '2026-12-26');
  assert.equal(b.length, 1);
  assert.equal(b[0].mistakes.length, 2);
  const s = core.summarize(b);
  assert.equal(s.minutes, 15);
  assert.equal(s.band, 6);
  assert.equal(s.sessions, 1);
});

test('đọc được ngày kiểu Việt Nam, số có dấu phẩy và chữ có dấu tổ hợp', () => {
  const [b] = core.parseLog([row('26/12/2026 9:05:00', 'A', { ...tense, band: '6,5', type: 'thì'.normalize('NFD') })], '2026-12-26');
  assert.equal(b.key, '2026-12-26 09:05|A');
  assert.equal(b.band, 6.5);
  assert.equal(b.mistakes[0].type, 'Thì');
});

test('dòng sai bị nêu rõ và không được tính', () => {
  const bad = [
    row('2026-12-26 21:00', 'A', { band: '65' }), row('', 'A'), row('2026-02-30 10:00', 'A'), row('2027-05-01 10:00', 'A'),
    row('2026-12-26 21:01', ''), row('2026-12-26 21:02', 'A', { min: '0' }), row('2026-12-26 21:03', 'A', { band: '6.0–6.5' }),
    row('2026-12-26 21:04', 'A', { said: 'x' }), row('2026-12-26 21:05', 'A', err('x', 'y', 'Lạ')), row('2026-12-26', 'A')];
  const b = core.parseLog(bad, '2026-12-26');
  assert.equal(b.flatMap((x) => x.problems).length, bad.length);
  assert.ok(b.every((x) => x.validRows === 0));
  assert.match(core.batchMessage(b[0]), /⚠️[\s\S]*Row 2: band "65"/);
  assert.doesNotMatch(core.batchMessage(b[0]), /✅/);
});

test('chỉ xác nhận khi nội dung ổn định qua hai lần kiểm tra, và không gửi lại', () => {
  const now = { date: '2026-12-26', time: '21:05' };
  const one = [row('2026-12-26 21:00', 'A', plural)], two = [...one, row('2026-12-26 21:00', 'A', tense)];
  const key = 'batch:2026-12-26 21:00|A';
  const count = (r) => r.messages.filter((m) => m.text !== null).length;
  const r1 = plan({ log: one, now });
  assert.equal(count(r1), 0);
  const r2 = plan({ log: two, now, seen: r1.seen });
  assert.equal(count(r2), 0);
  const r3 = plan({ log: two, now, seen: r2.seen });
  assert.match(find(r3, key).text, /✅ Saved: A[\s\S]*2 mistakes  ⏱ 15 minutes  🎯 band 6\.0/);
  assert.equal(count(plan({ log: two, now, seen: r3.seen, sent: { [key]: '1' } })), 0);
});

test('thiếu số phút thì ghi chưa rõ thời lượng', () => {
  const [b] = core.parseLog([row('2026-12-26 21:00', 'A', { min: '' })], '2026-12-26');
  assert.match(core.batchMessage(b), /0 mistakes  ⏱ no time given/);
});

test('nhắc luyện từ 20:30 khi chưa lưu, kèm lỗi cũ', () => {
  const old = [row('2026-12-20 21:00', 'A', plural)], k = 'nudge:2026-12-26';
  const at = (time, o = {}) => find(plan({ log: old, now: { date: '2026-12-26', time }, ...o }), k);
  assert.equal(at('20:25'), undefined);
  assert.match(at('20:30').text, /❌ fund music festival\n✅ fund music festivals\n/);
  assert.equal(at('20:35', { sent: { [k]: '1' } }), undefined);
  assert.equal(at('20:30', { config: { ...config, nudgeOn: false } }), undefined);
  assert.equal(at('20:30', { log: [...old, row('2026-12-26 08:00', 'B')] }), undefined);
  assert.doesNotMatch(at('20:30', { log: [] }).text, /Quick review/);
});

test('tổng kết ngày gộp 4 phiên, 65 phút, lỗi nhiều phiên và lời khuyên', () => {
  const log = [row('2026-12-26 08:00', 'A', { ...plural, min: '20' }), row('2026-12-26 08:00', 'A', { ...tense, min: '20' }),
    row('2026-12-26 09:00', 'B', { ...plural, phrases: 'swamped; made my day' }), row('2026-12-26 10:00', 'C', { phrases: 'swamped' }),
    row('2026-12-26 11:00', 'D'), row('2026-12-25 22:30', 'E')];
  const now = { date: '2026-12-26', time: '22:00' };
  const advice = [['Ngày', '2026-12-26', 'cũ', ''], ['ngày', '2026-12-26', 'Kiểm tra danh từ số nhiều.', 'music festival']];
  const { text } = find(plan({ log, now, advice }), 'day:2026-12-26');
  assert.match(text, /4 sessions, 65 minutes/);
  assert.match(text, /In more than one session: 🔢 Singular\/plural \(2 sessions\)/);
  assert.match(text, /Useful phrases: swamped; made my day/);
  assert.match(text, /Saved late last night: E/);
  assert.match(text, /💡 Kiểm tra danh từ số nhiều\.\nYou said: "music festival"/);
  assert.match(find(plan({ log, now }), 'day:2026-12-26').text, /No advice yet/);
  const fake = [['ngày', '2026-12-26', 'Lời khuyên', 'câu bịa']];
  assert.doesNotMatch(find(plan({ log, now, advice: fake }), 'day:2026-12-26').text, /câu bịa/);
});

test('số phút ước lượng "~N" được nhận và luôn hiện dấu ~', () => {
  const parse = (...m) => core.parseLog(m.map((min, i) => row(`2026-12-26 1${i}:00`, 'S' + i, { ...plural, min })), '2026-12-26');
  const day = (...m) => core.dayMessage('2026-12-26', parse(...m), [], config).split('\n')[0];
  assert.match(core.batchMessage(parse('~12')[0]), /⏱ ~12 minutes/);
  assert.match(core.batchMessage(parse('12')[0]), /⏱ 12 minutes/);
  assert.match(core.batchMessage(parse('~ 1')[0]), /⏱ ~1 minute\b/);
  assert.match(day('20', '~10'), /2 sessions, ~30 minutes$/);
  assert.match(day('20', '10'), /2 sessions, 30 minutes$/);
  assert.match(day('~10', ''), /~10 minutes, 1 save with no time given$/);
  assert.match(core.weekMessage('2026-12-27', parse('20', '~10'), []), /~30 minutes/);
  for (const bad of ['~', '~0', '~301', '~~5', '5~', '~abc']) assert.equal(parse(bad)[0].problems.length, 1, bad);
});

test('cấu trúc: mã trong cột Từ mới được đếm một lần mỗi lần lưu và không lẫn vào từ mới', () => {
  const save = (at, phrases) => [row(at, 'A', { ...plural, phrases }), row(at, 'A', { ...tense, phrases })];
  const log = [...save('2026-12-25 10:00', 'swamped; #S01'), ...save('2026-12-26 10:00', '#S01 x1; #S11 ×3; #S99; #S0; #x; get by')];
  const b = core.parseLog(log, '2026-12-26');
  assert.deepEqual({ ...b[1].structures }, { 1: 1, 11: 3 });
  assert.deepEqual([...b[1].phrases], ['get by']);
  assert.match(core.batchMessage(b[1]), /🧱 Structures you used\n• What I like most about[^\n]* ×1\n• [^\n]* ×3$/);
  assert.doesNotMatch(core.batchMessage(b[1]) + core.dayMessage('2026-12-26', b, [], config) + core.weekMessage('2026-12-27', b, []), /#S/);
  const s = core.structureState(b, {});
  assert.equal(s.done(1), true); assert.equal(s.done(11), true); assert.equal(s.next(), 21);
});

test('/cautruc: xen kẽ Part, chưa đủ 2 lần thì giữ nguyên, bỏ qua được', () => {
  const used = (...marks) => core.parseLog([row('2026-12-26 10:00', 'A', { ...plural, phrases: marks.join(';') })], '2026-12-26');
  const ask = (t, b = [], all = {}) => core.structureCommand(t, b, all), num = (r) => Number(r.text.match(/Structure (\d+)/)[1]);
  assert.equal(ask('/homnay'), null); assert.equal(ask('cautruc'), null);
  assert.equal(num(ask('/cautruc')), 1); assert.equal(ask('/cautruc').part, 1);
  assert.equal(num(ask('/cautruc@bot', used('#S01 x2'))), 11);
  assert.equal(num(ask('/cautruc', used('#S01 x2', '#S11 x2'))), 21);
  assert.equal(num(ask('/cautruc', used('#S01 x2', '#S11 x2', '#S21 x2'))), 2);
  assert.match(ask('/cautruc', used('#S01')).text, /Structure 1 \(Part 1\), used 1\/2/);
  assert.equal(num(ask('/cautruc part 2')), 11); assert.equal(num(ask('/cautruc 30')), 30); assert.equal(ask('/cautruc 30').part, 3);
  const skip = ask('/cautruc tiếp');
  assert.match(skip.text, /Skipped number 1/); assert.equal(num(skip), 11); assert.equal(skip.props.STRUCT_SKIP, '1');
  assert.equal(ask('/cautruc tiep', [], skip.props).props.STRUCT_SKIP, '1,11');
  assert.match(ask('/cautruc 99').text, /did not understand "99"/);
  assert.match(ask('/cautruc list', used('#S01 x2', '#S02'), { STRUCT_SKIP: '3' }).text, /1\/30 done[\s\S]*✅ 1\.[\s\S]*🔸 2\.[\s\S]*⏭ 3\.[\s\S]*▫️ 4\./);
  const every = used(...Array.from({ length: 30 }, (_, i) => `#S${i + 1} x2`));
  assert.match(ask('/cautruc', every).text, /🏆/); assert.match(ask('/cautruc part1', every).text, /every Part 1 structure/);
  assert.equal(core.structureLines(every, {}), null);
  const last = ask('/cautruc tiep', used(...Array.from({ length: 29 }, (_, i) => `#S${i + 1} x2`)));
  assert.match(last.text, /🏆/); assert.equal(last.props.STRUCT_SKIP, '30');
});

test('cấu trúc hiện ở lần gọi dậy đầu và /day; nút đúng Part; hướng dẫn cho Claude khớp danh sách', () => {
  const clock = { now: '2026-12-29 07:00' };
  const { app, state } = fakeGoogle([], clock, [['Phiên', 'Link'], ...linkRows()]);
  Object.assign(state.props, { UPDATE_OFFSET: '1', WAKE_ON: 'true', WAKE_TIME: '07:00', START_DATE: '2026-12-29' });
  app.tick(); clock.now = '2026-12-29 07:05'; app.tick();
  const rings = state.sent.filter((m) => /WAKE UP/.test(m.text));
  assert.match(rings[0].text, /🧱 Structure 1 [\s\S]*Reply \/day/); assert.doesNotMatch(rings[1].text, /🧱/);
  const say = (text, id) => { state.updates.push({ update_id: id, message: { chat: { id: 1 }, text } }); app.tick(); return state.sent.at(-1); };
  assert.match(say('/day', 1).text, /Good morning[\s\S]*🧱 Structure 1 /);
  const skip = say('/cautruc tiep', 2);
  assert.equal(state.props.STRUCT_SKIP, '1');
  assert.deepEqual(skip.reply_markup.inline_keyboard.map((r) => r[0].text), ['🎙 ' + SESSIONS[2]]);
  assert.equal(say('/cautruc list', 3).reply_markup, undefined);
  const guide = fs.readFileSync(path.join(__dirname, '../claude/speaking-structures.md'), 'utf8');
  const listed = [...guide.matchAll(/^  (\d+)\. (.+)$/gm)].map((m) => [Number(m[1]), m[2]]);
  assert.deepEqual(listed, [...core.STRUCTURES].map((s, i) => [i + 1, s[0]]));
});

test('hướng dẫn project vừa ô 8.000 ký tự của claude.ai, chừa 150 cho link Sheet', () => {
  const text = fs.readFileSync(path.join(__dirname, '../claude/project-instructions.md'), 'utf8').match(/```text\n([\s\S]*?)\n```/)[1];
  const size = text.replace(/\n/g, '\r\n').length; // ô này tính mỗi lần xuống dòng là hai ký tự
  assert.ok(size <= 7850, String(size));
  assert.match(text, /file "Speaking structures"/);
});

test('ngày chưa học vẫn có tin lúc tổng kết; hôm qua trống thì không gửi bù; Chủ nhật chỉ có tổng kết tuần', () => {
  const at = (date, time, log = []) => plan({ log, now: { date, time } }), k = 'day:2026-12-26';
  const m = find(at('2026-12-26', '22:00'), k);
  assert.match(m.text, /No session saved today[\s\S]*About 2 hours left today/); assert.equal(m.buttons, true);
  const old = [row('2026-12-24 21:00', 'A', plural), row('2026-12-25 21:00', 'A', plural)];
  assert.match(find(at('2026-12-26', '22:00', old), k).text, /About 2 hours left to save your 2-day streak/);
  assert.match(find(at('2026-12-26', '23:58', old), k).text, /🔥 2 minutes left/);
  assert.match(find(at('2026-12-26', '23:59', old), k).text, /🔥 1 minute left/);
  assert.equal(find(at('2026-12-26', '21:59', old), k), undefined);
  assert.equal(find(at('2026-12-27', '00:02', old), k).text, null);
  assert.equal(find(at('2026-12-27', '22:00', old), 'day:2026-12-27'), undefined);
  const full = find(at('2026-12-26', '22:00', [row('2026-12-26 20:00', 'A', plural)]), k);
  assert.match(full.text, /📅 26\/12/); assert.equal(full.buttons, false);
});

test('tin của ngày chưa học có nút và chỉ gửi một lần', () => {
  const { app, state } = fakeGoogle([], { now: '2026-12-29 22:00' }, [['Phiên', 'Link'], ...linkRows()]);
  Object.assign(state.props, { UPDATE_OFFSET: '1', NUDGE_ON: 'false', QUIZ_ON: 'false', START_DATE: '2026-12-29' });
  app.tick(); app.tick();
  const sent = state.sent.filter((m) => /No session saved today/.test(m.text));
  assert.equal(sent.length, 1); assert.equal(sent[0].reply_markup.inline_keyboard.length, 5);
});

test('phiên thứ sáu: part1 ra hai phiên, các tên khác ra một', () => {
  const names = [...SESSIONS, 'IELTS Speaking practice'], links = names.map((session, i) => ({ session, url: chat(i), topic: '', part: '' }));
  const pick = (w) => core.practiceCommand('/luyen ' + w, links).links.map((l) => names.indexOf(l.session));
  for (const [w, want] of [['', [0, 1, 2, 3, 4, 5]], ['part1', [0, 5]], ['part 1', [0, 5]], ['practice', [5]], ['claude', [0]], ['part2', [2]], ['part3', [3]], ['youtube', [4]], ['mô tả', [1]]]) assert.deepEqual([...pick(w)], want, w);
  assert.match(core.practiceCommand('/link part1 ' + chat(9), links).text, /more than one session/);
  assert.equal(core.practiceCommand('/link practice ' + chat(9), links).link.session, 'IELTS Speaking practice');
});

test('gửi bù tổng kết hôm qua, không gửi cho ngày trước khi cài', () => {
  const log = [row('2026-12-25 21:00', 'A')], now = { date: '2026-12-26', time: '00:05' };
  assert.match(find(plan({ log, now }), 'day:2026-12-25').text, /📅 25\/12/);
  assert.equal(find(plan({ log, now, config: { ...config, startDate: '2026-12-26' } }), 'day:2026-12-25'), undefined);
});

test('tổng kết tuần so sánh đúng từ thứ Hai đến Chủ nhật', () => {
  const log = [row('2026-12-13 10:00', 'X', plural), row('2026-12-14 10:00', 'A', { ...plural, band: '5.0' }), row('2026-12-20 23:00', 'B', { ...plural, band: '6.0' }),
    row('2026-12-21 00:10', 'A', { ...tense, min: '30' }), row('2026-12-22 10:00', 'A', { ...tense, min: '' }), row('2026-12-27 21:00', 'B', plural)];
  const r = plan({ log, now: { date: '2026-12-27', time: '22:00' }, sent: { 'day:2026-12-26': '1' } });
  assert.equal(find(r, 'day:2026-12-27'), undefined);
  const { text } = find(r, 'week:2026-12-27');
  assert.match(text, /Week 21\/12–27\/12: 3 sessions, 45 minutes, 1 save with no time given/);
  assert.match(text, /Last week: 2 sessions, 30 minutes, band 5\.5/);
  assert.match(text, /Verb tense: 2 times \(last week: 0\)/);
  assert.match(text, /Singular\/plural: 1 time \(last week: 2\)/);
});

test('tuần đầu tiên và tuần trống', () => {
  const now = { date: '2026-12-27', time: '22:00' };
  assert.match(find(plan({ log: [row('2026-12-22 10:00', 'A')], now }), 'week:2026-12-27').text, /No data from last week/);
  const empty = find(plan({ now }), 'week:2026-12-27').text;
  assert.match(empty, /Nothing saved this week/);
  assert.doesNotMatch(empty, /Band|💡/);
});

test('tin dài được cắt trong giới hạn Telegram', () => {
  const text = core.finish(['x'.repeat(5000)]);
  assert.equal(text.length, 4096);
  assert.match(text, /cut short\)$/);
});

function fakeGoogle(rows, clock, links) {
  const props = { TELEGRAM_TOKEN: 'SECRET', TELEGRAM_CHAT_ID: '1', START_DATE: '2026-12-26', QUIZ_ON: 'false' };
  const state = { props, sent: [], updates: [], mode: 'ok' };
  const sheet = (data) => ({
    getLastRow: () => data.length,
    getRange: (r, c, n, w) => ({ getDisplayValues: () => data.slice(r - 1, r - 1 + n).map((x) => x.slice(0, w)), setValues: (v) => { data[r - 1][c - 1] = v[0][0]; } })
  });
  const app = load({
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    HtmlService: { createHtmlOutput: (t) => ({ html: t }) },
    Utilities: { formatDate: () => clock.now, getUuid: () => 'ab-cd' + (state.uuid = (state.uuid || 0) + 1) },
    PropertiesService: { getScriptProperties: () => ({
      getProperties: () => ({ ...props }), getProperty: (k) => props[k] ?? null,
      setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({
      getSheetByName: (n) => n === 'Links' ? (links ? sheet(links) : null) : sheet(n === 'Log' ? [[...core.LOG_HEADERS], ...rows] : [[...core.ADVICE_HEADERS]]) }) },
    UrlFetchApp: { fetch: (url, o) => {
      if (state.mode === 'throw') throw new Error('failed ' + url);
      if (state.mode === 'ok' && url.endsWith('/getUpdates')) {
        const from = JSON.parse(o.payload).offset ?? 0;
        const result = state.updates.filter((u) => u.update_id >= from);
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ ok: true, result }) };
      }
      if (/\/(set|delete)Webhook$|\/getWebhookInfo$/.test(url)) {
        (state.calls ||= []).push([url.split('/').pop(), JSON.parse(o.payload)]);
        return { getResponseCode: () => (state.failSend ? 500 : 200), getContentText: () => '{"ok":true,"result":{"url":"x","pending_update_count":0}}' };
      }
      if (state.failSend) return { getResponseCode: () => 500 };
      if (state.mode === 'ok') state.sent.push(JSON.parse(o.payload));
      return { getResponseCode: () => (state.mode === 'ok' ? 200 : 500), getContentText: () => '{"ok":true}' };
    } }
  });
  return { app, state };
}

test('cả nhịp chạy: lỗi thì gửi lại, thành công thì không trùng, không lộ token', () => {
  const clock = { now: '2026-12-26 21:06' };
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', plural)], clock);
  state.props['day:2026-12-01'] = '1';
  app.tick();
  assert.equal(state.sent.length, 0);
  assert.equal(state.props['day:2026-12-01'], undefined);
  for (const mode of ['500', 'throw']) {
    state.mode = mode;
    assert.throws(() => app.tick(), (e) => !e.message.includes('SECRET'));
  }
  state.mode = 'ok';
  app.tick(); app.tick();
  assert.equal(state.sent.length, 1);
  assert.equal(state.sent[0].chat_id, '1');
  clock.now = '2026-12-26 22:00';
  app.tick(); app.tick();
  assert.equal(state.sent.length, 2);
  assert.match(state.sent[1].text, /📅/);
});

test('xác nhận lưu kèm lời khuyên ngay, mỗi loại lỗi một câu, tối đa 3', () => {
  const other = [err('a', 'b', 'Mạo từ'), err('c', 'd', 'Giới từ')];
  const [b] = core.parseLog([plural, { ...plural, said: 'two festival' }, tense, ...other]
    .map((e) => row('2026-12-26 21:00', 'A', { ...e, next: 'Thêm s cho số nhiều' })), '2026-12-26');
  const text = core.batchMessage(b);
  assert.match(text, /5 mistakes[\s\S]*Fix these first[\s\S]*💡 Next time: Thêm s cho số nhiều/);
  assert.equal(text.match(/^❌ /gm).length, 3);
  assert.doesNotMatch(text, /two festival/);
});

test('Claude chưa viết lời khuyên thì dùng "Buổi sau" của lần lưu mới nhất', () => {
  const log = [row('2026-12-26 09:00', 'A', { ...plural, next: 'cũ' }), row('2026-12-26 21:00', 'B', { ...tense, next: 'mới' })];
  const r = plan({ log, now: { date: '2026-12-26', time: '22:00' } });
  assert.match(find(r, 'day:2026-12-26').text, /💡 Next time: mới/);
  const week = plan({ log, now: { date: '2026-12-27', time: '22:00' } });
  assert.match(find(week, 'week:2026-12-27').text, /💡 Next time: mới/);
  const written = plan({ log, advice: [['ngày', '2026-12-26', 'Claude viết', '']], now: { date: '2026-12-26', time: '22:00' } });
  assert.match(find(written, 'day:2026-12-26').text, /💡 Claude viết/);
});

test('lệnh /homnay và /tuannay', () => {
  const b = core.parseLog([row('2026-12-26 21:00', 'A', { ...plural, next: 'Thêm s' })], '2026-12-27');
  const ask = (text, date) => core.replyTo(text, b, [], { date, time: '10:00' }, config);
  assert.match(ask('/homnay', '2026-12-26'), /📅 26\/12[\s\S]*Thêm s/);
  assert.match(ask('/HomNay@my_bot', '2026-12-27'), /Nothing saved today[\s\S]*26\/12[\s\S]*Thêm s/);
  assert.match(ask('/tuannay', '2026-12-26'), /📊 Week 21\/12–27\/12: 1 session,/);
  assert.match(ask('hi', '2026-12-26'), /\/homnay/);
  assert.equal(core.replyTo('/homnay', [], [], { date: '2026-12-26', time: '10:00' }, config), '📭 Nothing saved yet.');
});

test('bot chỉ trả lời tin mới của chủ bot, mỗi tin một lần', () => {
  const { app, state } = fakeGoogle([], { now: '2026-12-26 10:00' });
  const say = (update_id, id, text) => state.updates.push({ update_id, message: { chat: { id }, text } });
  say(5, 1, '/homnay');
  app.tick();
  assert.equal(state.sent.length, 0);
  say(6, 1, '/homnay'); say(7, 99, '/homnay');
  app.tick(); app.tick();
  assert.deepEqual(state.sent.map((m) => m.text), ['📭 Nothing saved yet.']);
});

test('phút lẻ không đọc Sheet, trừ khi có lệnh; gửi hỏng thì trả lời lại', () => {
  const clock = { now: '2026-12-26 21:06' };
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', plural)], clock);
  app.tick();
  clock.now = '2026-12-26 21:07';
  app.tick();
  assert.equal(state.sent.length, 0);
  state.updates.push({ update_id: 5, message: { chat: { id: 1 }, text: '/tuannay' } });
  state.failSend = true;
  assert.throws(() => app.tick());
  state.failSend = false;
  app.tick(); app.tick();
  assert.equal(state.sent.filter((m) => /📊/.test(m.text)).length, 1);
});

test('nhận xét nhiều dòng chỉ ghi ở dòng đầu vẫn được gửi đủ', () => {
  const review = '👍 Điểm tốt: có ví dụ\n🎯 Kéo band xuống: thiếu s\n🏋️ Tập 3 phút: nói 5 câu';
  const b = core.parseLog([row('2026-12-26 21:00', 'A', { ...plural, next: review }), row('2026-12-26 21:00', 'A', tense)], '2026-12-26');
  assert.equal(b.length, 1);
  assert.ok(core.batchMessage(b[0]).endsWith('🎓 Feedback\n' + review));
  assert.ok(core.dayMessage('2026-12-26', b, [], config).endsWith('🎓 Feedback\n' + review));
});

test('nhận xét tuần theo yêu cầu gửi một lần; bản lúc 21:30 Chủ nhật đi cùng tổng kết', () => {
  const log = [row('2026-12-23 09:00', 'A', plural)];
  const advice = [['tuần', '2026-12-27', '📈 Tiến bộ: x\n🎯 y', 'fund music festival']];
  const reviews = (r) => r.messages.filter((m) => m.key.startsWith('review:'));
  const mid = reviews(plan({ log, advice, now: { date: '2026-12-24', time: '10:00' } }));
  assert.equal(mid.length, 1);
  assert.match(mid[0].text, /📊 Week 21\/12–27\/12[\s\S]*🎓 Feedback\n📈 Tiến bộ: x[\s\S]*"fund music festival"/);
  assert.equal(reviews(plan({ log, advice, sent: { [mid[0].key]: '1' }, now: { date: '2026-12-24', time: '10:02' } })).length, 0);
  assert.equal(reviews(plan({ log, advice, now: { date: '2026-12-27', time: '21:32' } }))[0].text, null);
  assert.equal(reviews(plan({ log, advice, now: { date: '2026-12-28', time: '08:00' } })).length, 0);
});

test('/gio xem, đổi và từ chối giờ sai', () => {
  const now = { date: '2026-12-26', time: '23:50' };
  const t = (text, c = config) => {
    const r = JSON.parse(JSON.stringify(core.timeCommand(text, c, now, {})));
    for (const k of Object.keys(r.props)) if (k.includes(':')) delete r.props[k];
    return r;
  };
  assert.equal(core.timeCommand('/homnay', config, now, {}), null);
  assert.match(t('/gio').text, /Practice reminder: 20:30[\s\S]*22:00[\s\S]*22:00/);
  assert.deepEqual(t('/gio').props, {});
  assert.deepEqual(t('/gio ngay 21h tuần 20h30').props, { DIGEST_TIME: '21:00', WEEK_TIME: '20:30' });
  assert.match(t('/gio ngày 21:00').text, /arrive separately/);
  assert.doesNotMatch(t('/gio ngay 23:00').text, /arrive separately/);
  assert.deepEqual(t('/gio nhắc tắt').props, { NUDGE_ON: 'false' });
  assert.deepEqual(t('/gio@bot nhac 9:05').props, { NUDGE_TIME: '09:05', NUDGE_ON: 'true' });
  for (const bad of ['/gio ngay', '/gio ngay 25:00', '/gio ngay 7', '/gio thang 21:00', '/gio constructor 21:00', '/gio ngay 08:00',
    '/gio ngay 20:00', '/gio tuan 20:00 ngay x']) {
    assert.deepEqual(t(bad).props, {}, bad);
    assert.match(t(bad).text, /Nothing was changed/);
  }
});

test('giờ ngày và giờ tuần tách riêng', () => {
  const c = { ...config, digestTime: '21:00', weekTime: '20:00' }, log = [row('2026-12-26 09:00', 'A', plural)];
  const has = (date, time, key) => !!find(plan({ log, config: c, now: { date, time }, sent: { 'day:2026-12-25': '1', 'day:2026-12-26': date === '2026-12-27' ? '1' : '' } }), key);
  assert.equal(has('2026-12-26', '20:58', 'day:2026-12-26'), false);
  assert.equal(has('2026-12-26', '21:00', 'day:2026-12-26'), true);
  assert.equal(has('2026-12-27', '19:58', 'week:2026-12-27'), false);
  assert.equal(has('2026-12-27', '20:00', 'week:2026-12-27'), true);
});

test('lời khuyên ngày viết sau tổng kết thì gửi riêng một lần, viết trước thì không gửi trùng', () => {
  const c = { ...config, digestTime: '21:00' }, log = [row('2026-12-26 09:00', 'A', plural)];
  const advice = [['ngày', '2026-12-26', 'Nói 5 câu', '']];
  const late = plan({ log, advice, config: c, now: { date: '2026-12-26', time: '21:32' }, sent: { 'day:2026-12-26': '1' } });
  const m = late.messages.filter((x) => x.key.startsWith('review:'));
  assert.equal(m.length, 1);
  assert.match(m[0].text, /Advice for 26\/12[\s\S]*Nói 5 câu/);
  const same = plan({ log, advice, config: c, now: { date: '2026-12-26', time: '21:32' } });
  assert.match(find(same, 'day:2026-12-26').text, /Nói 5 câu/);
  assert.equal(same.messages.find((x) => x.key.startsWith('review:')).text, null);
});

test('/gio lưu giờ mới và lệnh sau thấy ngay', () => {
  const { app, state } = fakeGoogle([], { now: '2026-12-26 10:01' });
  state.props.UPDATE_OFFSET = '1';
  ['/gio ngay 21:15', '/gio'].forEach((text, i) => state.updates.push({ update_id: i + 1, message: { chat: { id: 1 }, text } }));
  app.tick();
  assert.equal(state.props.DIGEST_TIME, '21:15');
  assert.match(state.sent.at(-1).text, /Current times[\s\S]*21:15/);
});

const quizLog = (rows = [plural, tense]) => core.parseLog(rows.map((e) => row('2026-12-26 21:00', 'A', e)), '2026-12-27');
const quizRun = () => {
  const all = {}, b = quizLog();
  return { all, say: (text, date = '2026-12-27') => {
    const r = core.quizCommand(text, b, all, { date, time: '13:00' });
    if (r) Object.assign(all, r.props);
    return r && r.text;
  }, cards: () => Object.entries(all).filter(([k]) => k.startsWith('card:')).map(([, v]) => v) };
};

test('ôn lỗi: đúng thì giãn ra, bỏ qua dấu câu và viết tắt', () => {
  const q = quizRun();
  assert.equal(q.say('I woke up late'), null);
  assert.match(q.say('/on'), /"I wake up late"/);
  assert.match(q.say('/on'), /"I wake up late"/);
  assert.match(q.say('i woke up late.'), /🎉 Correct!\n🗓 I'll ask you again in 3 days/);
  assert.deepEqual(q.cards(), ['1|2026-12-30']);
  assert.equal(q.say('xin chào'), null);
  assert.match(q.say('/dung'), /already done/);
  assert.match(q.say('/on'), /fund music festival"/);
  assert.match(q.say('/bo'), /Dropped/);
  assert.match(q.say('/on'), /Nothing left/);
  assert.match(q.say('/on', '2026-12-30'), /I wake up late/);
  assert.match(q.say('I woke up late', '2026-12-30'), /7 days/);
  assert.ok(core.sameWords("I’ve just met him; we can't go", 'i have just met him we cannot go'));
});

test('ôn lỗi: khác đáp án thì cho tự so, /dung sửa lại, /dapan tính là chưa nhớ', () => {
  const q = quizRun();
  q.say('/on');
  assert.match(q.say('/dung'), /correction first/);
  assert.match(q.say('I got up late'), /You wrote: I got up late\n✅ Answer: I woke up late[\s\S]*\/dung/);
  assert.deepEqual(q.cards(), ['0|2026-12-28']);
  assert.match(q.say('/dung'), /3 days/);
  assert.match(q.say('/dung'), /already done/);
  assert.deepEqual(q.cards(), ['1|2026-12-30']);
  q.say('/on');
  assert.match(q.say('/dapan'), /fund music festivals/);
  assert.equal(q.cards()[1], '0|2026-12-28');
  assert.match(quizRun().say('/dapan'), /no sentence open/);
  const same = quizRun(); same.say('/on');
  assert.doesNotMatch(same.say('I wake up late'), /\/dung/);
});

test('ôn lỗi tự gửi mỗi ngày một câu, trả lời được qua Telegram', () => {
  const clock = { now: '2026-12-27 11:58' };
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', tense)], clock);
  Object.assign(state.props, { QUIZ_ON: 'true', UPDATE_OFFSET: '1', 'batch:2026-12-26 21:00|A': '1' });
  const quizzes = () => state.sent.filter((m) => /^🔁 Mistake review/.test(m.text)).length;
  app.tick();
  assert.equal(quizzes(), 0);
  clock.now = '2026-12-27 12:00'; app.tick();
  clock.now = '2026-12-27 12:02'; app.tick();
  assert.equal(quizzes(), 1);
  state.updates.push({ update_id: 1, message: { chat: { id: 1 }, text: 'I woke up late' } });
  clock.now = '2026-12-27 12:03'; app.tick();
  assert.match(state.sent.at(-1).text, /🎉 Correct/);
  clock.now = '2026-12-28 12:00'; app.tick();
  assert.equal(quizzes(), 1);
  state.updates.push({ update_id: 2, message: { chat: { id: 1 }, text: '/gio on tat' } });
  clock.now = '2026-12-28 12:01'; app.tick();
  assert.equal(state.props.QUIZ_ON, 'false');
});

test('ngày nhiều phiên: mỗi phiên có lỗi và nhận xét riêng, tin dài được chia', () => {
  const log = [row('2026-12-26 09:00', 'Nói tự do', { ...tense, next: '👍 Tự nhiên\n🎯 Thì' }),
    row('2026-12-26 20:00', 'Miêu tả đồ vật', { ...plural, next: '👍 Tả màu\n🎯 Quên chất liệu' }),
    row('2026-12-26 21:00', 'Nói tự do', { ...plural, next: '👍 Tốt hơn\n🎯 Số nhiều' })];
  const b = core.parseLog(log, '2026-12-26'), text = core.dayMessage('2026-12-26', b, [], config);
  const [, one, two, all] = text.split('━━ ');
  assert.match(one, /^1\. Nói tự do[\s\S]*I wake up late[\s\S]*Tốt hơn/);
  assert.doesNotMatch(one, /chất liệu/);
  assert.match(two, /^2\. Miêu tả đồ vật[\s\S]*fund music[\s\S]*Quên chất liệu/);
  assert.match(all, /^🌐 Across all sessions\n🔁 In more than one session: 🔢 Singular\/plural \(2 sessions\)/);
  assert.match(core.dayMessage('2026-12-26', b, [['ngày', '2026-12-26', 'Lời khuyên chung', '']], config), /Across all sessions[\s\S]*Lời khuyên chung/);
  assert.match(core.weekMessage('2026-12-27', b, []), /By session\n• Nói tự do: 2 saves, band 6\.0[\s\S]*• Miêu tả đồ vật: 1 save,/);
  const long = ['a'.repeat(3000), 'b'.repeat(3000), 'c'.repeat(5000)].join('\n\n'), parts = core.splitMessage(long);
  assert.ok(parts.every((p) => p.length > 0 && p.length <= 4096));
  assert.equal(parts.join('').replace(/\n/g, ''), long.replace(/\n/g, ''));
  assert.equal(core.splitMessage('ngắn').length, 1);
});

test('/homnay và /tuannay lọc theo tên phiên', () => {
  const b = core.parseLog([row('2026-12-26 09:00', 'Luyện nói với Claude', { ...tense, next: 'Thì' }),
    row('2026-12-26 20:00', 'Speaking YouTube', { ...plural, topic: 'du lịch', next: 'Số nhiều' })], '2026-12-27');
  const ask = (text, date = '2026-12-26') => core.replyTo(text, b, [['ngày', '2026-12-26', 'Lời khuyên chung', '']], { date, time: '21:00' }, config);
  assert.match(ask('/homnay youtube'), /1 session[\s\S]*fund music[\s\S]*Số nhiều/);
  assert.doesNotMatch(ask('/homnay youtube'), /wake up|Lời khuyên chung/);
  assert.match(ask('/homnay luyen noi'), /I wake up late/);
  assert.match(ask('/homnay You tube'), /fund music/);
  assert.match(ask('/homnay du lich'), /fund music/);
  assert.match(ask('/homnay youtube', '2026-12-27'), /Your last session, 26\/12[\s\S]*Speaking YouTube/);
  assert.match(ask('/tuannay youtube'), /📊 Week[\s\S]*1 session[\s\S]*Số nhiều/);
  assert.match(ask('/homnay nấu ăn'), /No saved session matches "nấu ăn"[\s\S]*• Luyện nói với Claude\n• Speaking YouTube/);
  assert.match(ask('/homnay'), /2 sessions/);
});

test('lọc đúng từng phiên trong 5 phiên đang dùng', () => {
  const names = ['Luyện speaking with Claude', 'Luyện mô tả và so sánh đồ vật bằng tiếng Anh', 'Sửa bài speaking part 2 IELTS',
    'Chữa speaking part 3 với Claude', 'Luyện thi IELTS 7.0 qua video'];
  const b = core.parseLog(names.map((n, i) => row(`2026-12-26 1${i}:00`, n, { part: 'Tự do' })), '2026-12-26');
  const pick = (w) => core.pickSessions(b, w).map((x) => names.indexOf(x.session) + 1).join();
  const want = { 'part 1': '1', Part1: '1', claude: '1', 'mô tả': '2', 'miêu tả': '2', 'đồ vật': '2', 'part 2': '3', part3: '4', video: '5', YouTube: '5' };
  for (const [w, n] of Object.entries(want)) assert.equal(pick(w), n, w);
});

test('chuỗi ngày và phiên lâu chưa luyện', () => {
  const at = (days) => core.parseLog(days.map(([d, n]) => row(d + ' 10:00', n, plural)), '2026-12-27');
  const b = at([['2026-12-10', 'P2'], ['2026-12-11', 'P1'], ['2026-12-12', 'P1'], ['2026-12-25', 'P1'], ['2026-12-26', 'P1'], ['2026-12-26', 'P3']]);
  assert.deepEqual({ ...core.streaks(b, '2026-12-27') }, { now: 2, best: 3, savedToday: false });
  assert.equal(core.streaks(b, '2026-12-26').now, 2);
  assert.equal(core.streaks(b, '2026-12-28').now, 0);
  assert.equal(core.streaks(at([['2026-12-31', 'x']]), '2027-01-01').now, 0);
  const nudge = core.nudgeMessage(b, '2026-12-27');
  assert.match(nudge, /^🔥 2-day streak[\s\S]*practised "P2" for 17 days/);
  assert.match(core.nudgeMessage([], '2026-12-27'), /^⏰/);
  assert.match(core.streakMessage(b, '2026-12-27'), /Longest: 3 days[\s\S]*• P2: 17 days ago ⚠️[\s\S]*• P3: 1 day ago/);
  assert.match(core.streakMessage([], '2026-12-27'), /Nothing saved yet/);
  const log = [row('2026-12-25 10:00', 'P1', plural), row('2026-12-26 10:00', 'P1', plural)], now = { date: '2026-12-26', time: '10:10' };
  const saved = plan({ log, now, seen: plan({ log, now }).seen });
  assert.match(find(saved, 'batch:2026-12-26 10:00|P1').text, /🔥 2-day streak!$/);
  assert.doesNotMatch(find(saved, 'batch:2026-12-25 10:00|P1').text, /🔥/);
});

test('band tháng: thanh theo tuần, so tháng trước, tự gửi ngày 1', () => {
  const log = [row('2026-11-20 10:00', 'P1', { ...plural, band: '5.5' }), row('2026-11-20 10:00', 'P1', { ...plural, band: '5.5' }),
    row('2026-12-02 10:00', 'P1', { ...tense, band: '6.0' }), row('2026-12-10 10:00', 'P2', { ...plural, band: '6.5' }), row('2026-12-20 10:00', 'P2', { band: '' })];
  const b = core.parseLog(log, '2027-01-01'), text = core.bandMessage('2026-12-31', b);
  assert.match(text, /December 2026\n🎯 Average: 6\.\d ⬆️/);
  assert.match(text, /██████░░░ 6\.0  \(01\/12–06\/12\)\n███████░░ 6\.5  \(07\/12–13\/12\)\n\n/);
  assert.match(text, /• P1: 6\.0 ⬆️ \+0\.5\n• P2: 6\.5\n/);
  assert.match(text, /Singular\/plural: 2\.0 → 0\.3 ✅ down/);
  assert.match(text, /Verb tense: 0\.0 → 0\.3 ⚠️ up/);
  assert.match(text, /Only 3 saves/);
  assert.match(core.bandMessage('2026-10-05', b), /Nothing saved in October/);
  const at = (date, time, l = log) => find(plan({ log: l, now: { date, time } }), 'month:' + date);
  assert.equal(at('2027-01-01', '08:58'), undefined);
  assert.equal(at('2027-01-02', '09:00'), undefined);
  assert.match(at('2027-01-01', '09:00').text, /December 2026/);
  assert.equal(at('2027-01-01', '09:00', []).text, null);
  assert.match(core.replyTo('/band', b, [], { date: '2026-12-27', time: '10:00' }, config), /📈/);
});

test('đổi giờ nhắc sau khi đã nhắc: nhắc lại đúng phút, đúng một lần; giờ đã qua thì từ mai', () => {
  const clock = { now: '2026-12-27 01:02' };
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', plural)], clock);
  Object.assign(state.props, { UPDATE_OFFSET: '1', NUDGE_TIME: '00:38', 'nudge:2026-12-27': '1', 'day:2026-12-26': '1', 'batch:2026-12-26 21:00|A': '1' });
  let id = 0;
  const say = (text) => { state.updates.push({ update_id: ++id, message: { chat: { id: 1 }, text } }); app.tick(); };
  const nudges = () => state.sent.filter((m) => /Got 10 minutes/.test(m.text)).length;
  say('/gio nhac 01:03');
  assert.match(state.sent.at(-1).text, /today at 01:03/);
  assert.equal(nudges(), 0);
  clock.now = '2026-12-27 01:03'; app.tick();
  assert.equal(nudges(), 1);
  clock.now = '2026-12-27 01:04'; app.tick();
  assert.equal(nudges(), 1);
  say('/gio nhac 00:30');
  assert.match(state.sent.at(-1).text, /already passed today, so it starts tomorrow/);
  clock.now = '2026-12-27 01:06'; app.tick();
  assert.equal(nudges(), 1);
  clock.now = '2026-12-28 00:30'; app.tick();
  assert.equal(nudges(), 2);
});

test('đổi giờ ôn lỗi sau khi đã ôn hôm nay thì vẫn gửi câu mới', () => {
  const clock = { now: '2026-12-27 13:00' };
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', plural)], clock);
  Object.assign(state.props, { UPDATE_OFFSET: '1', QUIZ_ON: 'true', 'quizday:2026-12-27': '1', 'batch:2026-12-26 21:00|A': '1',
    QUIZ: JSON.stringify({ id: 'x', step: 0, open: false, asked: '2026-12-27' }) });
  state.updates.push({ update_id: 1, message: { chat: { id: 1 }, text: '/gio on 13:05' } });
  app.tick();
  clock.now = '2026-12-27 13:05'; app.tick(); app.tick();
  assert.equal(state.sent.filter((m) => /^🔁 Mistake review/.test(m.text)).length, 1);
});

test('gọi dậy 5 phút một lần tới khi trả lời, tối đa 12 lần', () => {
  const clock = { now: '2026-12-27 01:10' };
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', plural)], clock);
  Object.assign(state.props, { UPDATE_OFFSET: '1', 'day:2026-12-26': '1', 'batch:2026-12-26 21:00|A': '1' });
  let id = 0;
  const say = (text) => state.updates.push({ update_id: ++id, message: { chat: { id: 1 }, text } });
  const rings = () => state.sent.filter((m) => /WAKE UP/.test(m.text)).length;
  const run = (day, from, to) => { for (let m = from; m <= to; m++) {
    clock.now = `${day} ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; app.tick(); } };
  run('2026-12-27', 359, 362);
  assert.equal(rings(), 0);
  say('/gio sáng 6:01'); clock.now = '2026-12-27 05:00'; app.tick();
  assert.match(state.sent.at(-1).text, /Wake-up call: 06:01[\s\S]*today at 06:01/);
  run('2026-12-27', 360, 371);
  assert.equal(rings(), 3);
  assert.match(state.sent.at(-1).text, /\(3\/12\)/);
  say('dậy rồi'); run('2026-12-27', 372, 440);
  assert.equal(rings(), 3);
  assert.match(state.sent.at(-1).text, /☀️ Good morning[\s\S]*1-day streak/);
  run('2026-12-28', 355, 480);
  assert.equal(rings(), 15);
  run('2026-12-29', 355, 363);
  say('/homnay'); run('2026-12-29', 364, 400);
  assert.equal(rings(), 16);
  say('/gio sang 06:00'); run('2026-12-29', 401, 430);
  assert.match(state.sent.at(-1).text, /from tomorrow at 06:00/);
  assert.equal(rings(), 16);
  say('/gio sang tat'); run('2026-12-29', 431, 432); run('2026-12-30', 355, 380);
  assert.equal(rings(), 16);
});

test('câu động lực đổi theo ngày và theo lần gọi', () => {
  const ring = (date, time) => plan({ config: { ...config, wakeOn: true, wakeTime: '07:00' }, now: { date, time } }).messages.find((m) => m.key.startsWith('wake:')).text;
  const all = Array.from({ length: 12 }, (_, i) => ring('2026-12-28', `07:${String(i * 5).padStart(2, '0')}`).split('\n')[1]);
  assert.match(all[0], /^🌅/);
  assert.match(all[5], /^🛏❌/);
  assert.ok(all.every((x) => x && x !== 'undefined'));
  for (let i = 1; i < 12; i++) assert.notEqual(all[i], all[i - 1]);
  assert.notEqual(ring('2026-12-28', '07:00'), ring('2026-12-29', '07:00'));
  assert.match(core.nudgeMessage([], '2026-12-28'), /💪 \S/);
});

test('webhook: trả lời ngay, chặn sai mã và người lạ, không trả lời trùng', () => {
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', plural)], { now: '2026-12-27 10:01' });
  Object.assign(state.props, { UPDATE_OFFSET: '5', 'batch:2026-12-26 21:00|A': '1', 'day:2026-12-26': '1' });
  const post = (id, text, k = state.props.WEBHOOK_KEY, chat = 1) => app.doPost({ parameter: { k }, postData: { contents: JSON.stringify({ update_id: id, message: { chat: { id: chat }, text } }) } });
  post(6, '/homnay', undefined);
  assert.equal(state.sent.length, 0);
  state.props.WEBAPP_URL = 'https://script.google.com/macros/s/a-b/dev';
  assert.throws(() => app.startWebhook(), /WEBAPP_URL/);
  state.props.WEBAPP_URL = 'https://script.google.com/macros/s/a-b/exec';
  state.failSend = true; assert.throws(() => app.startWebhook()); state.failSend = false;
  assert.equal(state.props.WEBHOOK_KEY, undefined);
  app.startWebhook();
  const set = state.calls.filter((c) => c[0] === 'setWebhook').at(-1)[1];
  assert.equal(set.url, 'https://script.google.com/macros/s/a-b/exec?k=' + state.props.WEBHOOK_KEY);
  post(6, '/homnay', 'sai'); post(6, '/homnay', undefined && ''); post(6, '/homnay', state.props.WEBHOOK_KEY, 99);
  app.doPost(undefined); app.doPost({ parameter: { k: state.props.WEBHOOK_KEY }, postData: { contents: 'x' } });
  const before = state.sent.length;
  assert.equal(post(7, '/homnay').html, '');
  post(7, '/homnay');
  assert.equal(state.sent.length, before + 1);
  post(8, '/gio sang 11:00'); post(9, '/gio');
  assert.match(state.sent.at(-1).text, /Wake-up call: 11:00/);
  state.updates.push({ update_id: 10, message: { chat: { id: 1 }, text: '/homnay' } });
  const n = state.sent.length; app.tick();
  assert.equal(state.sent.length, n);
  app.stopWebhook(); app.tick();
  assert.equal(state.sent.length, n + 1);
});

const SESSIONS = ['Luyện speaking with Claude', 'Luyện mô tả và so sánh đồ vật bằng tiếng Anh', 'Sửa bài speaking part 2 IELTS', 'Chữa speaking part 3 với Claude', 'Luyện thi IELTS 7.0 qua video'];
const chat = (n) => 'https://claude.ai/chat/00000000-0000-4000-8000-00000000000' + n;
const linkRows = () => SESSIONS.map((s, i) => [s, chat(i)]);

test('chỉ nhận link của claude.ai và bỏ phần thừa sau link', () => {
  assert.equal(core.claudeLink(' ' + chat(1) + '?utm=1#x '), chat(1));
  for (const bad of ['http://claude.ai/chat/00000000-0000-4000-8000-000000000001', 'https://claude.ai.evil.com/chat/00000000-0000-4000-8000-000000000001', 'https://claude.ai/share/x', 'javascript:alert(1)', '', undefined]) assert.equal(core.claudeLink(bad), null);
  assert.equal(core.parseLinks([['A', chat(1)], ['', chat(2)], ['B', 'x'], []]).length, 1);
});

test('/luyen ra nút từng phiên, lọc được theo tên quen miệng', () => {
  const links = core.parseLinks(linkRows()), pick = (t) => core.practiceCommand(t, links).links.map((l) => SESSIONS.indexOf(l.session));
  assert.equal(pick('/luyen').length, 5);
  for (const [w, i] of [['part1', 0], ['miêu tả', 1], ['part2', 2], ['part 3', 3], ['youtube', 4]]) assert.deepEqual(pick('/luyen ' + w), [i]);
  assert.equal(pick('/luyen zzz').length, 5);
  assert.equal(core.practiceCommand('/luyen', []).links, undefined);
  assert.equal(core.practiceCommand('/homnay', links), null);
  assert.equal(JSON.stringify(core.linkButtons(links.slice(0, 1))), JSON.stringify([[{ text: '🎙 ' + SESSIONS[0], url: chat(0) }]]));
});

test('/link đổi đúng một phiên trong Sheet; sai thì không đổi gì', () => {
  const links = [['Phiên', 'Link'], ...linkRows()], before = JSON.stringify(links);
  const { app, state } = fakeGoogle([row('2026-12-26 21:00', 'A', plural)], { now: '2026-12-27 10:01' }, links);
  Object.assign(state.props, { UPDATE_OFFSET: '5', WEBHOOK_KEY: 'k', 'day:2026-12-26': '1' });
  let id = 5;
  const post = (text) => { app.doPost({ parameter: { k: 'k' }, postData: { contents: JSON.stringify({ update_id: ++id, message: { chat: { id: 1 }, text } }) } }); return state.sent.at(-1); };
  for (const t of ['/link', '/link part2', '/link part2 https://evil.com', '/link ' + chat(9), '/link zzz ' + chat(9), '/link speaking ' + chat(9)]) { assert.match(post(t).text, /Nothing was changed|Sessions with a link/); assert.equal(JSON.stringify(links), before); }
  const ok = post('/link part2 ' + chat(9) + '?x=1');
  assert.match(ok.text, /✅/); assert.equal(ok.reply_markup.inline_keyboard[0][0].url, chat(9));
  assert.deepEqual(links.map((r) => r[1]), ['Link', chat(0), chat(1), chat(9), chat(3), chat(4)]);
  assert.equal(post('/luyen').reply_markup.inline_keyboard.length, 5);
  assert.equal(post('/homnay').reply_markup, undefined);
});

test('tin gọi dậy có nút; thiếu trang Links thì vẫn gửi, không có nút', () => {
  for (const links of [[['Phiên', 'Link'], ...linkRows()], null, [['sai', 'cột']]]) {
    const { app, state } = fakeGoogle([], { now: '2026-12-29 07:00' }, links);
    Object.assign(state.props, { UPDATE_OFFSET: '1', WAKE_ON: 'true', WAKE_TIME: '07:00', START_DATE: '2026-12-29', 'week:2026-12-27': '1', 'day:2026-12-28': '1' });
    const warn = console.warn; console.warn = () => {}; try { app.tick(); } finally { console.warn = warn; }
    const m = state.sent.find((x) => /WAKE UP/.test(x.text));
    assert.equal(m.reply_markup?.inline_keyboard.length, links?.length === 6 ? 5 : undefined);
  }
});

test('tin gọi dậy có dòng đếm ngược ngày thi', () => {
  const { app, state } = fakeGoogle([row('2026-12-28 21:00', 'A', plural)], { now: '2026-12-29 07:00' }, [['Phiên', 'Link'], ...linkRows()]);
  Object.assign(state.props, { UPDATE_OFFSET: '1', WAKE_ON: 'true', WAKE_TIME: '07:00', START_DATE: '2026-12-29', EXAM: '{"date":"2027-04-01","month":true,"target":7}' });
  app.tick();
  const m = state.sent.find((x) => /WAKE UP/.test(x.text));
  assert.match(m.text, /93 days to April\. 🎯 Target 7\.0, now about 6\.0/);
  assert.equal(m.reply_markup.inline_keyboard.length, 5);
});

test('câu động lực dùng đúng band mục tiêu', () => {
  const all = { EXAM: '{"target":7.5}' };
  assert.equal(core.pickLine(['a {band}.'], '2026-12-28', 3, all), 'a 7.5.');
  assert.equal(core.pickLine(['a {band}.'], '2026-12-28'), 'a 7.0.');
  for (let i = 0; i < 12; i++) {
    const date = core.addDays('2026-12-28', i);
    assert.doesNotMatch(core.nudgeMessage([], date, all), /\{band\}|7\.0/);
    for (const m of plan({ now: { date, time: '07:00' }, sent: all, config: { ...config, wakeOn: true, wakeTime: '06:0' + i % 6 } }).messages) assert.doesNotMatch(m.text || '', /\{band\}|7\.0/);
  }
});

test('/thi: ngày, tháng, mục tiêu, tắt và nhập sai', () => {
  const now = { date: '2026-12-28', time: '10:00' };
  const ask = (t, all = {}) => core.examCommand(t, now, all, []);
  const exam = (t, all) => JSON.parse(ask(t, all).props.EXAM);
  assert.deepEqual(exam('/thi tháng 4 7.0'), { date: '2027-04-01', month: true, target: 7 });
  assert.deepEqual(exam('/thi 04/2027'), { date: '2027-04-01', month: true });
  assert.deepEqual(exam('/thi 17/4', { EXAM: '{"date":"2027-04-01","month":true,"target":7}' }), { date: '2027-04-17', month: false, target: 7 });
  assert.equal(exam('/thi 30/12').date, '2026-12-30');
  assert.deepEqual(exam('/thi 6,5'), { target: 6.5 });
  for (const t of ['31/04', '4', 'abc', '01/01/2020', '13/2027', 'thang 13', '9.5', '20:00', '15/04 zzz']) assert.equal(ask('/thi ' + t).props.EXAM, undefined, t);
  assert.equal(ask('/thi tat').props.EXAM, null);
  assert.equal(ask('/homnay'), null);
  assert.match(core.examLine({ EXAM: '{"date":"2026-12-28"}' }, [], now.date), /Exam day/);
  assert.equal(core.examLine({ EXAM: '{"date":"2026-12-27"}' }, [], now.date), null);
  assert.equal(core.examLine({}, [], now.date), null);
});

test('mọi tin gửi đi đều bằng tiếng Anh', () => {
  const log = [row('2026-12-22 10:00', 'S1', { ...plural, topic: 'music' }), row('2026-12-26 09:00', 'S1', { ...tense, topic: 'music', min: '' }),
    row('2026-12-26 10:00', 'S2', { ...plural, part: 'Tự do', topic: 'music', phrases: 'swamped' }), row('2026-12-25 23:00', 'S1', { topic: 'music' })];
  const b = core.parseLog(log, '2026-12-26'), now = { date: '2026-12-26', time: '10:00' }, one = b.filter((x) => x.session === 'S2');
  const texts = [core.batchMessage(b[0]), core.dayMessage('2026-12-26', b, [], config), core.dayMessage('2026-12-26', one, [], config), core.weekMessage('2026-12-27', b, []),
    core.weekMessage('2026-12-27', [], []), core.bandMessage('2026-12-26', b), core.bandMessage('2026-12-26', []), core.streakMessage(b, now.date), core.streakMessage([], now.date),
    core.streakMessage(b, '2027-01-20'), core.nudgeMessage(b, '2026-12-30'), core.nudgeMessage([], now.date), core.emptyDayMessage([], now), core.emptyDayMessage(b, { date: '2026-12-27', time: '23:59' }), core.awakeMessage(b, '2026-12-27')];
  ['/homnay', '/homnay zzz', '/tuannay', 'hi', '/band', '/chuoi'].forEach((c) => texts.push(core.replyTo(c, b, [], now, config), core.replyTo(c, b, [], { date: '2026-12-28', time: '10:00' }, config)));
  ['/gio', '/gio ngay', '/gio x 21:00', '/gio ngay 99', '/gio ngay 08:00', '/gio ngay 20:00', '/gio ngay 21:00', '/gio nhac 09:00', '/gio sang 06:00 on 12:00', '/gio tuan 20:00', '/gio sang tat']
    .forEach((c) => texts.push(core.timeCommand(c, config, now, {}).text));
  const two = [{ session: 'S1', url: chat(1), topic: '', part: '' }, { session: 'S2', url: chat(2), topic: '', part: '' }];
  ['/luyen', '/luyen s1', '/luyen zzz', '/link', '/link s1', '/link s ' + chat(3), '/link s1 ' + chat(3), '/link ' + chat(3)].forEach((c) => [two, []].forEach((l) => texts.push(core.practiceCommand(c, l).text)));
  ['/thi', '/thi thang 4 7.0', '/thi 15/04', '/thi 7.0', '/thi x', '/thi tat'].forEach((c) => texts.push(core.examCommand(c, now, {}, b).text));
  Array.from({ length: 30 }, (_, i) => '/cautruc ' + (i + 1)).concat(['/cautruc', '/cautruc tiep', '/cautruc zz', '/cautruc list']).forEach((c) => texts.push(core.structureCommand(c, b, {}).text));
  const all = {}, say = (t) => { const r = core.quizCommand(t, b, all, now); if (r) { Object.assign(all, r.props); texts.push(r.text); } };
  ['/dapan', '/on', '/dung', 'wrong one', '/dung', '/dung', '/on', '/dapan', '/on', '/bo', '/on', '/on'].forEach(say);
  assert.match(core.batchMessage(one[0]), /Free talk/);
  assert.ok(texts.length > 40);
  for (const t of texts) assert.doesNotMatch(t, /\n{3}|\n$/);
  for (const t of texts) assert.doesNotMatch(t, /[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]|undefined|\b1 (sessions|minutes|days|saves|mistakes|times)\b/i);
});
