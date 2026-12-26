const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = (f) => fs.readFileSync(path.join(__dirname, '../apps-script', f), 'utf8');
function load(globals = {}) {
  const ctx = vm.createContext({ console, ...globals });
  vm.runInContext(source('Core.gs') + '\n' + source('Main.gs') +
    '\nthis.LOG_HEADERS = LOG_HEADERS; this.ADVICE_HEADERS = ADVICE_HEADERS;', ctx);
  return ctx;
}
const core = load();
const config = { nudgeTime: '20:30', digestTime: '22:00', nudgeOn: true, startDate: '2026-12-01' };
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
  assert.match(core.batchMessage(b[0]), /⚠️[\s\S]*Dòng 2: band "65"/);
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
  assert.match(find(r3, key).text, /✅ Đã ghi: A[\s\S]*2 lỗi, 15 phút, band 6\.0/);
  assert.equal(count(plan({ log: two, now, seen: r3.seen, sent: { [key]: '1' } })), 0);
});

test('thiếu số phút thì ghi chưa rõ thời lượng', () => {
  const [b] = core.parseLog([row('2026-12-26 21:00', 'A', { min: '' })], '2026-12-26');
  assert.match(core.batchMessage(b), /0 lỗi, chưa rõ thời lượng/);
});

test('nhắc luyện từ 20:30 khi chưa lưu, kèm lỗi cũ', () => {
  const old = [row('2026-12-20 21:00', 'A', plural)], k = 'nudge:2026-12-26';
  const at = (time, o = {}) => find(plan({ log: old, now: { date: '2026-12-26', time }, ...o }), k);
  assert.equal(at('20:25'), undefined);
  assert.match(at('20:30').text, /fund music festival → fund music festivals/);
  assert.equal(at('20:35', { sent: { [k]: '1' } }), undefined);
  assert.equal(at('20:30', { config: { ...config, nudgeOn: false } }), undefined);
  assert.equal(at('20:30', { log: [...old, row('2026-12-26 08:00', 'B')] }), undefined);
  assert.doesNotMatch(at('20:30', { log: [] }).text, /lỗi cũ/);
});

test('tổng kết ngày gộp 4 phiên, 65 phút, lỗi nhiều phiên và lời khuyên', () => {
  const log = [row('2026-12-26 08:00', 'A', { ...plural, min: '20' }), row('2026-12-26 08:00', 'A', { ...tense, min: '20' }),
    row('2026-12-26 09:00', 'B', { ...plural, phrases: 'swamped; made my day' }), row('2026-12-26 10:00', 'C', { phrases: 'swamped' }),
    row('2026-12-26 11:00', 'D'), row('2026-12-25 22:30', 'E')];
  const now = { date: '2026-12-26', time: '22:00' };
  const advice = [['Ngày', '2026-12-26', 'cũ', ''], ['ngày', '2026-12-26', 'Kiểm tra danh từ số nhiều.', 'music festival']];
  const { text } = find(plan({ log, now, advice }), 'day:2026-12-26');
  assert.match(text, /4 phiên, 65 phút/);
  assert.match(text, /Gặp ở nhiều phiên: Số ít\/số nhiều \(2 phiên\)/);
  assert.match(text, /Từ hay: swamped; made my day/);
  assert.match(text, /Lưu muộn tối qua: E/);
  assert.match(text, /💡 Kiểm tra danh từ số nhiều\.\nVí dụ bạn đã nói: "music festival"/);
  assert.match(find(plan({ log, now }), 'day:2026-12-26').text, /Chưa có lời khuyên/);
  const fake = [['ngày', '2026-12-26', 'Lời khuyên', 'câu bịa']];
  assert.doesNotMatch(find(plan({ log, now, advice: fake }), 'day:2026-12-26').text, /câu bịa/);
});

test('ngày trống được đánh dấu nhưng không gửi', () => {
  assert.equal(find(plan({ now: { date: '2026-12-26', time: '22:00' } }), 'day:2026-12-26').text, null);
});

test('gửi bù tổng kết hôm qua, không gửi cho ngày trước khi cài', () => {
  const log = [row('2026-12-25 21:00', 'A')], now = { date: '2026-12-26', time: '00:05' };
  assert.match(find(plan({ log, now }), 'day:2026-12-25').text, /Ngày 25\/12/);
  assert.equal(find(plan({ log, now, config: { ...config, startDate: '2026-12-26' } }), 'day:2026-12-25'), undefined);
});

test('tổng kết tuần so sánh đúng từ thứ Hai đến Chủ nhật', () => {
  const log = [row('2026-12-13 10:00', 'X', plural), row('2026-12-14 10:00', 'A', { ...plural, band: '5.0' }), row('2026-12-20 23:00', 'B', { ...plural, band: '6.0' }),
    row('2026-12-21 00:10', 'A', { ...tense, min: '30' }), row('2026-12-22 10:00', 'A', { ...tense, min: '' }), row('2026-12-27 21:00', 'B', plural)];
  const r = plan({ log, now: { date: '2026-12-27', time: '22:00' }, sent: { 'day:2026-12-26': '1' } });
  assert.equal(find(r, 'day:2026-12-27'), undefined);
  const { text } = find(r, 'week:2026-12-27');
  assert.match(text, /Tuần 21\/12–27\/12: 3 phiên, 45 phút, 1 lần lưu chưa rõ thời lượng/);
  assert.match(text, /Tuần trước: 2 phiên, 30 phút, band 5\.5/);
  assert.match(text, /Thì: 2 lần \(tuần trước 0\)/);
  assert.match(text, /Số ít\/số nhiều: 1 lần \(tuần trước 2\)/);
});

test('tuần đầu tiên và tuần trống', () => {
  const now = { date: '2026-12-27', time: '22:00' };
  assert.match(find(plan({ log: [row('2026-12-22 10:00', 'A')], now }), 'week:2026-12-27').text, /Chưa có dữ liệu tuần trước/);
  const empty = find(plan({ now }), 'week:2026-12-27').text;
  assert.match(empty, /chưa có phiên nào/);
  assert.doesNotMatch(empty, /Band|💡/);
});

test('tin dài được cắt trong giới hạn Telegram', () => {
  const text = core.finish(['x'.repeat(5000)]);
  assert.equal(text.length, 4096);
  assert.match(text, /đã cắt\)$/);
});

function fakeGoogle(rows, clock) {
  const props = { TELEGRAM_TOKEN: 'SECRET', TELEGRAM_CHAT_ID: '1', START_DATE: '2026-12-26' };
  const state = { props, sent: [], updates: [], mode: 'ok' };
  const sheet = (data) => ({
    getLastRow: () => data.length,
    getRange: (r, c, n, w) => ({ getDisplayValues: () => data.slice(r - 1, r - 1 + n).map((x) => x.slice(0, w)) })
  });
  const app = load({
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { formatDate: () => clock.now },
    PropertiesService: { getScriptProperties: () => ({
      getProperties: () => ({ ...props }), getProperty: (k) => props[k] ?? null,
      setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({
      getSheetByName: (n) => sheet(n === 'Log' ? [[...core.LOG_HEADERS], ...rows] : [[...core.ADVICE_HEADERS]]) }) },
    UrlFetchApp: { fetch: (url, o) => {
      if (state.mode === 'throw') throw new Error('failed ' + url);
      if (state.mode === 'ok' && url.endsWith('/getUpdates')) {
        const from = JSON.parse(o.payload).offset ?? 0;
        const result = state.updates.filter((u) => u.update_id >= from);
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ ok: true, result }) };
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
  assert.match(text, /5 lỗi[\s\S]*Sửa trước[\s\S]*💡 Buổi sau: Thêm s cho số nhiều/);
  assert.equal(text.match(/^• /gm).length, 3);
  assert.doesNotMatch(text, /two festival/);
});

test('Claude chưa viết lời khuyên thì dùng "Buổi sau" của lần lưu mới nhất', () => {
  const log = [row('2026-12-26 09:00', 'A', { ...plural, next: 'cũ' }), row('2026-12-26 21:00', 'B', { ...tense, next: 'mới' })];
  const r = plan({ log, now: { date: '2026-12-26', time: '22:00' } });
  assert.match(find(r, 'day:2026-12-26').text, /💡 Buổi sau: mới/);
  const week = plan({ log, now: { date: '2026-12-27', time: '22:00' } });
  assert.match(find(week, 'week:2026-12-27').text, /💡 Buổi sau: mới/);
  const written = plan({ log, advice: [['ngày', '2026-12-26', 'Claude viết', '']], now: { date: '2026-12-26', time: '22:00' } });
  assert.match(find(written, 'day:2026-12-26').text, /💡 Claude viết/);
});

test('lệnh /homnay và /tuannay', () => {
  const b = core.parseLog([row('2026-12-26 21:00', 'A', { ...plural, next: 'Thêm s' })], '2026-12-27');
  const ask = (text, date) => core.replyTo(text, b, [], { date, time: '10:00' }, '22:00');
  assert.match(ask('/homnay', '2026-12-26'), /📅 Ngày 26\/12[\s\S]*Thêm s/);
  assert.match(ask('/HomNay@my_bot', '2026-12-27'), /Hôm nay chưa lưu buổi nào[\s\S]*26\/12[\s\S]*Thêm s/);
  assert.match(ask('/tuannay', '2026-12-26'), /📊 Tuần 21\/12–27\/12: 1 phiên/);
  assert.match(ask('hi', '2026-12-26'), /\/homnay/);
  assert.equal(core.replyTo('/homnay', [], [], { date: '2026-12-26', time: '10:00' }, '22:00'), 'Chưa có buổi nào được lưu.');
});

test('bot chỉ trả lời tin mới của chủ bot, mỗi tin một lần', () => {
  const { app, state } = fakeGoogle([], { now: '2026-12-26 10:00' });
  const say = (update_id, id, text) => state.updates.push({ update_id, message: { chat: { id }, text } });
  say(5, 1, '/homnay');
  app.tick();
  assert.equal(state.sent.length, 0);
  say(6, 1, '/homnay'); say(7, 99, '/homnay');
  app.tick(); app.tick();
  assert.deepEqual(state.sent.map((m) => m.text), ['Chưa có buổi nào được lưu.']);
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
  assert.ok(core.batchMessage(b[0]).endsWith('🎓 Nhận xét\n' + review));
  assert.ok(core.dayMessage('2026-12-26', b, [], '22:00').endsWith('🎓 Nhận xét\n' + review));
});

test('nhận xét tuần theo yêu cầu gửi một lần; bản lúc 21:30 Chủ nhật đi cùng tổng kết', () => {
  const log = [row('2026-12-23 09:00', 'A', plural)];
  const advice = [['tuần', '2026-12-27', '📈 Tiến bộ: x\n🎯 y', 'fund music festival']];
  const reviews = (r) => r.messages.filter((m) => m.key.startsWith('review:'));
  const mid = reviews(plan({ log, advice, now: { date: '2026-12-24', time: '10:00' } }));
  assert.equal(mid.length, 1);
  assert.match(mid[0].text, /📊 Tuần 21\/12–27\/12[\s\S]*🎓 Nhận xét\n📈 Tiến bộ: x[\s\S]*"fund music festival"/);
  assert.equal(reviews(plan({ log, advice, sent: { [mid[0].key]: '1' }, now: { date: '2026-12-24', time: '10:02' } })).length, 0);
  assert.equal(reviews(plan({ log, advice, now: { date: '2026-12-27', time: '21:32' } }))[0].text, null);
  assert.equal(reviews(plan({ log, advice, now: { date: '2026-12-28', time: '08:00' } })).length, 0);
});
