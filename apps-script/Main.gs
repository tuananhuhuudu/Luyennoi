/** @OnlyCurrentDoc Chỉ xin quyền với Sheet đang gắn, không phải mọi bảng tính. */

// Nối Core.gs với Google Sheet, trigger và Telegram.
// Script Properties: TELEGRAM_TOKEN, TELEGRAM_CHAT_ID; tùy chọn NUDGE_TIME, DIGEST_TIME, NUDGE_ON.

// Chạy đầu tiên: tạo hai trang đúng cột, để dạng chữ cho Google không tự đổi ngày và số.
function setupSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  [['Log', LOG_HEADERS], ['Advice', ADVICE_HEADERS]].forEach(function (x) {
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
  sendMessage('👋 Bot nhật ký speaking đã kết nối.');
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
    { command: 'homnay', description: 'Lỗi và lời khuyên hôm nay' },
    { command: 'tuannay', description: 'Tổng kết tuần này' }
  ] });
}

function stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t);
  });
}

// Mỗi phút xem lệnh mới; phút chẵn mới đọc Sheet, để tổng thời gian chạy nằm trong hạn mức miễn phí.
function tick() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const all = props.getProperties();
    const now = currentMoment();
    const failures = [];
    let commands = [];
    try { commands = newCommands(props, all); } catch (e) { failures.push(e.message); }
    if (!commands.length && Number(now.time.slice(-1)) % 2) {
      if (failures.length) throw new Error(failures[0]);
      return;
    }
    const log = readRows('Log', LOG_HEADERS), advice = readRows('Advice', ADVICE_HEADERS), config = readConfig();
    const plan = planTick({
      log: log, advice: advice, now: now, sent: all, seen: JSON.parse(all.SEEN || '{}'), config: config
    });
    props.setProperty('SEEN', JSON.stringify(plan.seen));
    plan.messages.forEach(function (m) {
      try {
        if (m.text !== null) sendMessage(m.text);
        props.setProperty(m.key, '1');
      } catch (e) { failures.push(e.message); } // không đánh dấu, lần chạy sau gửi lại
    });
    const batches = parseLog(log, now.date);
    commands.forEach(function (c) {
      try {
        sendMessage(replyTo(c.text, batches, advice, now, config.digestTime));
        props.setProperty('UPDATE_OFFSET', String(c.next));
      } catch (e) { failures.push(e.message); }
    });
    removeOldMarks(props, all, addDays(now.date, -14));
    if (failures.length) throw new Error('Chưa gửi được ' + failures.length + ' tin: ' + failures[0]);
  } finally {
    lock.releaseLock();
  }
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
    const m = key.match(/^(?:batch|nudge|day|week|review):(\d{4}-\d{2}-\d{2})/);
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

function readConfig() {
  const p = PropertiesService.getScriptProperties().getProperties();
  const config = {
    nudgeTime: p.NUDGE_TIME || '20:30', digestTime: p.DIGEST_TIME || '22:00',
    nudgeOn: p.NUDGE_ON !== 'false', startDate: p.START_DATE || currentMoment().date
  };
  [config.nudgeTime, config.digestTime].forEach(function (t) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) throw new Error('Giờ "' + t + '" sai, cần dạng HH:mm, ví dụ 20:30.');
  });
  return config;
}

function sendMessage(text) {
  const chatId = PropertiesService.getScriptProperties().getProperty('TELEGRAM_CHAT_ID');
  if (!chatId) throw new Error('Thiếu TELEGRAM_CHAT_ID trong Script Properties.');
  callTelegram('sendMessage', { chat_id: chatId, text: text, disable_web_page_preview: true });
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
