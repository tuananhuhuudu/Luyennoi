/** @OnlyCurrentDoc Chỉ xin quyền với Sheet đang gắn, không phải mọi bảng tính. */

// Nối Core.gs với Google Sheet, trigger và Telegram.
// Script Properties: TELEGRAM_TOKEN, TELEGRAM_CHAT_ID; tùy chọn NUDGE_TIME, DIGEST_TIME, WEEK_TIME, NUDGE_ON, QUIZ_TIME, QUIZ_ON, WAKE_TIME, WAKE_ON (đổi bằng lệnh /gio).

// Chạy đầu tiên: tạo ba trang đúng cột, để dạng chữ cho Google không tự đổi ngày và số.
function setupSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  [['Log', LOG_HEADERS], ['Advice', ADVICE_HEADERS], ['Links', LINK_HEADERS]].forEach(function (x) {
    const sheet = book.getSheetByName(x[0]) || book.insertSheet(x[0]);
    if (sheet.getLastRow() > 0 && !sameHeaders(sheet, x[1])) {
      throw new Error('Trang "' + x[0] + '" đã có dữ liệu với tiêu đề khác. Hãy đổi tên trang đó rồi chạy lại.');
    }
    sheet.getRange(1, 1, sheet.getMaxRows(), x[1].length).setNumberFormat('@');
    sheet.getRange(1, 1, 1, x[1].length).setValues([x[1]]);
    sheet.setFrozenRows(1);
  });
}

// In chat id của người đã nhắn cho bot, để điền TELEGRAM_CHAT_ID.
function findChatId() {
  const data = callTelegram('getUpdates', {});
  const chats = {};
  data.result.forEach(function (u) { if (u.message) chats[u.message.chat.id] = u.message.chat.first_name || ''; });
  const ids = Object.keys(chats);
  console.log(ids.length ? ids.map(function (id) { return id + '  ' + chats[id]; }).join('\n')
    : 'Chưa thấy tin nào. Hãy nhắn một tin cho bot rồi chạy lại.');
}

function sendTest() {
  sendMessage('👋 Your speaking log bot is connected.');
}

// Bật chạy tự động mỗi phút. Chạy lại bao nhiêu lần cũng chỉ có một trigger.
function setup() {
  setupSheet();
  readConfig();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('START_DATE')) props.setProperty('START_DATE', currentMoment().date);
  stop();
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
  callTelegram('setMyCommands', { commands: [
    { command: 'luyen', description: 'Open a session in Claude' },
    { command: 'homnay', description: 'Today: mistakes and advice' },
    { command: 'tuannay', description: 'This week: summary' },
    { command: 'cautruc', description: 'One structure to practise' },
    { command: 'on', description: 'Review an old mistake' },
    { command: 'chuoi', description: 'Your streak and last practice dates' },
    { command: 'band', description: 'This month: band and mistakes' },
    { command: 'day', description: 'I am up, stop the wake-up call' },
    { command: 'gio', description: 'See or change message times' },
    { command: 'thi', description: 'Exam date and target band' },
    { command: 'link', description: 'Change the link of a session' }
  ] });
}

function stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t);
  });
}

// Mỗi phút xem lệnh mới; chỉ đọc Sheet ở phút chẵn hoặc đúng giờ đã đặt, để tổng thời gian chạy nằm trong hạn mức miễn phí.
function tick() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const all = props.getProperties();
    const now = currentMoment();
    const failures = [];
    let commands = [];
    try { if (!all.WEBHOOK_KEY) commands = newCommands(props, all); } catch (e) { failures.push(e.message); }
    const config = readConfig();
    const onTime = [config.nudgeTime, config.quizTime, config.digestTime, config.weekTime].indexOf(now.time) >= 0 ||
      (wakeSlot(config, all, now) >= 0 && !all[wakeKey(now.date, wakeSlot(config, all, now))]);
    if (!commands.length && !onTime && Number(now.time.slice(-1)) % 2) {
      if (failures.length) throw new Error(failures[0]);
      return;
    }
    const wokeUp = markAwake(commands, props, all, now, config);
    const log = readRows('Log', LOG_HEADERS), advice = readRows('Advice', ADVICE_HEADERS);
    const plan = planTick({
      log: log, advice: advice, now: now, sent: all, seen: JSON.parse(all.SEEN || '{}'), config: config
    });
    const save = saver(props, all);
    props.setProperty('SEEN', JSON.stringify(plan.seen));
    plan.messages.forEach(function (m) {
      try {
        if (m.text !== null) sendMessage(m.text, m.buttons || /^(wake|nudge):/.test(m.key) ? readLinks() : []);
        save(m.props || {});
        props.setProperty(m.key, '1');
      } catch (e) { failures.push(e.message); } // không đánh dấu, lần chạy sau gửi lại
    });
    answerCommands(commands, { props: props, all: all, now: now, log: log, advice: advice, config: config, wokeUp: wokeUp, save: save, failures: failures });
    removeOldMarks(props, all, addDays(now.date, -14));
    if (failures.length) throw new Error('Chưa gửi được ' + failures.length + ' tin: ' + failures[0]);
  } finally {
    lock.releaseLock();
  }
}

// Lưu thuộc tính và cập nhật luôn bản đang giữ trong bộ nhớ; giá trị null là xóa.
function saver(props, all) {
  return function (values) {
    Object.keys(values).forEach(function (k) {
      if (values[k] === null) { props.deleteProperty(k); delete all[k]; } else { props.setProperty(k, values[k]); all[k] = values[k]; }
    });
  };
}

// Nhắn gì cho bot trong lúc gọi dậy cũng là đã dậy.
function markAwake(commands, props, all, now, config) {
  const wokeUp = commands.length > 0 && wakeSlot(config, all, now) >= 0;
  if (wokeUp) { all['wakedone:' + now.date] = '1'; props.setProperty('wakedone:' + now.date, '1'); }
  return wokeUp;
}

function answerCommands(commands, x) {
  if (!commands.length) return;
  const batches = parseLog(x.log, x.now.date);
  commands.forEach(function (c) {
    try {
      const change = timeCommand(c.text, x.config, x.now, x.all), practice = /^\/(luyen|link)\b/i.test(clean(c.text)) ? practiceCommand(c.text, readLinks()) : null;
      const awake = clean(c.text).toLowerCase().indexOf('/day') === 0 || (x.wokeUp && isAwake(c.text));
      const structure = structureCommand(c.text, batches, x.all);
      if (structure && structure.part) structure.links = structureLinks(structure.part);
      const answer = change || practice || structure || examCommand(c.text, x.now, x.all, batches) || (awake && { props: {}, text: awakeMessage(batches, x.now.date, x.all), links: readLinks() }) ||
        quizCommand(c.text, batches, x.all, x.now) || { props: {}, text: replyTo(c.text, batches, x.advice, x.now, x.config) };
      if (answer.link) saveLink(answer.link);
      sendMessage(answer.text, answer.links);
      x.save(answer.props);
      if (change) x.config = readConfig();
      x.props.setProperty('UPDATE_OFFSET', String(c.next));
    } catch (e) { x.failures.push(e.message); }
  });
}

// Telegram gọi vào đây ngay khi có tin (bật bằng startWebhook). Sai mã hoặc không phải chủ bot thì bỏ qua.
// Luôn trả về trang trống với mã 200, nếu không Telegram gửi lại mãi. HtmlService vì ContentService trả về 302.
function doPost(e) {
  const done = HtmlService.createHtmlOutput('');
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('WEBHOOK_KEY');
  if (!key || !e || !e.parameter || e.parameter.k !== key) return done;
  const lock = LockService.getScriptLock();
  try {
    const update = JSON.parse(e.postData.contents), m = update.message;
    if (!m || !m.text || String(m.chat.id) !== props.getProperty('TELEGRAM_CHAT_ID')) return done;
    lock.waitLock(20000);
    const all = props.getProperties(), now = currentMoment(), config = readConfig(), failures = [];
    if (update.update_id < Number(all.UPDATE_OFFSET || 0)) return done; // Telegram gửi lại tin đã trả lời
    const commands = [{ text: m.text, next: update.update_id + 1 }];
    const wokeUp = markAwake(commands, props, all, now, config);
    answerCommands(commands, {
      props: props, all: all, now: now, config: config, wokeUp: wokeUp, save: saver(props, all), failures: failures,
      log: readRows('Log', LOG_HEADERS), advice: readRows('Advice', ADVICE_HEADERS)
    });
    if (failures.length) console.error(failures[0]);
  } catch (err) {
    console.error(err.message);
  } finally {
    lock.releaseLock();
  }
  return done;
}

// Trả lời ngay: chạy sau khi triển khai dạng ứng dụng web (chạy dưới tên tôi, ai cũng gọi được) và điền WEBAPP_URL. Chạy lại để đổi mã.
function startWebhook() {
  const props = PropertiesService.getScriptProperties(), url = props.getProperty('WEBAPP_URL');
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || '')) {
    throw new Error('Thiếu WEBAPP_URL: chép URL ứng dụng web (kết thúc bằng /exec) vào thuộc tính tập lệnh.');
  }
  const old = props.getProperty('WEBHOOK_KEY');
  const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props.setProperty('WEBHOOK_KEY', key);
  try {
    callTelegram('setWebhook', { url: url + '?k=' + key, max_connections: 1, allowed_updates: ['message'] });
  } catch (e) {
    if (old) props.setProperty('WEBHOOK_KEY', old); else props.deleteProperty('WEBHOOK_KEY');
    throw e;
  }
  checkWebhook();
}

// Quay về kiểu mỗi phút xem tin một lần.
function stopWebhook() {
  callTelegram('deleteWebhook', {});
  PropertiesService.getScriptProperties().deleteProperty('WEBHOOK_KEY');
}

// Không in đường link, vì trong đó có mã bí mật.
function checkWebhook() {
  const w = callTelegram('getWebhookInfo', {}).result;
  console.log('Webhook ' + (w.url ? 'đang bật' : 'đang tắt') + ', tin chờ: ' + w.pending_update_count + ', lỗi gần nhất: ' + (w.last_error_message || 'không'));
}

// Tin mới của chủ bot. Tin của người khác, và tin có từ trước khi bật tính năng này, bị bỏ qua.
function newCommands(props, all) {
  const first = !all.UPDATE_OFFSET;
  const updates = callTelegram('getUpdates', first ? {} : { offset: Number(all.UPDATE_OFFSET) }).result;
  const mine = first ? [] : updates.filter(function (u) {
    return u.message && u.message.text && String(u.message.chat.id) === all.TELEGRAM_CHAT_ID;
  });
  // Còn lệnh cần trả lời thì để tick dời mốc sau khi gửi được.
  if (!mine.length && (first || updates.length)) {
    props.setProperty('UPDATE_OFFSET', String(updates.length ? updates[updates.length - 1].update_id + 1 : 1));
  }
  return mine.map(function (u) { return { text: u.message.text, next: u.update_id + 1 }; });
}

function removeOldMarks(props, all, before) {
  Object.keys(all).forEach(function (key) {
    const m = key.match(/^(?:batch|nudge|day|week|review|quizday|month|wake|wakedone):(\d{4}-\d{2}-\d{2})/);
    if (m && m[1] < before) props.deleteProperty(key);
  });
}

function currentMoment() {
  const s = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm').split(' ');
  return { date: s[0], time: s[1] };
}

function sameHeaders(sheet, headers) {
  return sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0]
    .every(function (v, i) { return clean(v) === headers[i]; });
}

function readRows(name, headers) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet || !sameHeaders(sheet, headers)) {
    throw new Error('Trang "' + name + '" thiếu hoặc sai tiêu đề. Hãy sửa dòng 1 hoặc chạy setupSheet.');
  }
  const last = sheet.getLastRow();
  return last < 2 ? [] : sheet.getRange(2, 1, last - 1, headers.length).getDisplayValues();
}

// Thiếu trang "Links" hay trang bị hỏng thì tin vẫn gửi, chỉ không có nút.
function readLinks() {
  try { return parseLinks(readRows('Links', LINK_HEADERS)); } catch (e) { console.warn(e.message); return []; }
}

// Các phiên hợp với Part của cấu trúc; không có phiên nào khớp thì đưa tất cả.
function structureLinks(part) {
  const links = readLinks(), picked = pickSessions(links, 'part' + part);
  return picked.length ? picked : links;
}

function saveLink(link) {
  const at = readRows('Links', LINK_HEADERS).findIndex(function (r) { return clean(r[0]) === link.session; });
  if (at < 0) throw new Error('Không thấy phiên trong trang "Links".');
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Links').getRange(at + 2, 2, 1, 1).setValues([[link.url]]);
}

function readConfig() {
  const p = PropertiesService.getScriptProperties().getProperties();
  const config = {
    nudgeTime: p.NUDGE_TIME || '20:30', digestTime: p.DIGEST_TIME || '22:00', weekTime: p.WEEK_TIME || '22:00',
    wakeTime: p.WAKE_TIME || '06:00', wakeOn: p.WAKE_ON === 'true',
    quizTime: p.QUIZ_TIME || '12:00', quizOn: p.QUIZ_ON !== 'false',
    nudgeOn: p.NUDGE_ON !== 'false', startDate: p.START_DATE || currentMoment().date
  };
  [config.nudgeTime, config.digestTime, config.weekTime, config.quizTime, config.wakeTime].forEach(function (t) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) throw new Error('Giờ "' + t + '" sai, cần dạng HH:mm, ví dụ 20:30.');
  });
  return config;
}

// links: các phiên cần nút mở; nút nằm dưới phần cuối của tin.
function sendMessage(text, links) {
  const chatId = PropertiesService.getScriptProperties().getProperty('TELEGRAM_CHAT_ID');
  if (!chatId) throw new Error('Thiếu TELEGRAM_CHAT_ID trong Script Properties.');
  splitMessage(text).forEach(function (part, i, parts) {
    const payload = { chat_id: chatId, text: part, disable_web_page_preview: true };
    if (links && links.length && i === parts.length - 1) payload.reply_markup = { inline_keyboard: linkButtons(links) };
    callTelegram('sendMessage', payload);
  });
}

function callTelegram(method, payload) {
  const token = PropertiesService.getScriptProperties().getProperty('TELEGRAM_TOKEN');
  if (!token) throw new Error('Thiếu TELEGRAM_TOKEN trong Script Properties.');
  let response;
  try {
    response = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true
    });
  } catch (e) {
    throw new Error('Không kết nối được Telegram.'); // lỗi gốc có thể chứa token trong URL
  }
  if (response.getResponseCode() !== 200) {
    throw new Error('Telegram trả về mã ' + response.getResponseCode() + '.');
  }
  return JSON.parse(response.getContentText());
}
