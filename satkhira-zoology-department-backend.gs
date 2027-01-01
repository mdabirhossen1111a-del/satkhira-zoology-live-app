/**
 * Satkhira Zoology Department Live App — Code.gs (backend v12, 2027-01-01)
 * Ekta Google Sheet = tomar online database.
 * ALADA Sheet / ALADA deployment — onno kono app er Sheet er sathe
 * er kono somporko nei — eta sompurno notun Sheet/deployment. Sheet 4 ta:
 *   Data    — sob item (notice, routine, assignment, material, book, link)
 *   Notice  — notice board er latest notice
 *   Updates — ki notun elo tar list (Class Updates / announcement)
 *   Tokens  — student der phone er FCM token (push pathanor thikana)
 * Item akritite thake:
 *   {id, kind, scope, title, type, content, date}
 *   kind: notice | routine | assignment | material | book | link | update
 *   scope: routine hole din (Sunday/Monday/...), onno khetre '' ba subject
 *   content: JSON string — jemon routine hole
 *     {time, subject, room, teacher}, notice hole {category, details},
 *     assignment hole {subject, due, status}, book hole {code, size, url},
 *     material hole {by, note, url}, link hole {url, desc}
 * Deploy > Manage deployments > New version korlei cholbe —
 * eki /exec URL thakbe, notun deploy lagbe na.
 * v1: promanito live-app backend pattern theke notun kore banano — eki actions (ping/save/
 * delete/announce/get/checkpin/changesecret/token/testpush), eki JSONP GET ?w= +
 * ?cb= protocol, eki server PIN lock (ADMIN_SECRET Script Property).
 * v9: announce ekhon push-o pathay — Admin Panel-er Push Notification
 * button theke message dile Updates-e log howar sathe sathe sob token-e
 * FCM notification jabe (age announce sudhu log korto, push jeto na).
 * v17: notification ID-te item id — sendPush_ ekhon FCM data-te `id`
 * field-e item-er id pathay (save path theke). App-er ZoologyMessagingService
 * id-ta hash-e jog kore: ek-i title/body-r alada post alada notification
 * dekhabe; ek-i post duibar ele ek-i ID, tai ager moto ekbar-i dekhabe.
 * Announce/testpush-er kono item id nei — segulo ager moto content hash.
 * v15: notification-e chobi (rich notification) — item-er photoUrl (Drive
 * link) thakle sendPush_ FCM data-te `image` field-e thumbnail URL pathay
 * (https://drive.google.com/thumbnail?id=...&sz=w1200). App-er
 * ZoologyMessagingService seta download kore BigPictureStyle notification
 * dekhay. Purono data:image item-er kono image jay na — FCM data 4KB
 * limit-e data URL dhorbe na. Announce/testpush text-only, ager motoi.
 * v11: push-e `module` field jog — notification-e tap korle app thik oi
 * module-e khulbe (notice->notices, routine->routine, assignment->
 * assignments, result->results, material->materials, book/pdfbook->
 * pdfbooks, link->links, teacher->contact). Manual announce push-er
 * kono module nei — ota Home-e khulbe.
 * v10: push ekhon data-only — age notification+data dutoi pathano hoto,
 * tai background-e system ekta ar app-er service arekta notification
 * dekhato (double). Ekhon sudhu data jay, service ekai ekta dekhay.
 * v8: SERVER LOCK — ekhon theke Admin PIN server eo check hoy.
 * Age PIN shudhu phone er vitore thakto, tai je keu app install
 * kore nijer phone e PIN bosiye Admin Panel khulte parto ar post/
 * delete korte parto. Ekhon save / delete / announce / testpush —
 * ei sob lekha kajer jonno body te `auth` (Admin PIN) lagbe, ar
 * server seta Script Property ADMIN_SECRET er sathe miliye dekhe.
 * Na mille {ok:false, error:'unauthorized'} fire ashe, kichu lekha
 * hoy na. Porar kaj (get/ping) ar token save ager motoi khola —
 * student ra porte parbe, kintu likhte parbe na. Download record
 * (kind AND type — duitai 'download') auth charai save hoy, jate
 * download counter ta chalu thake. Notun action:
 *   checkpin     — {auth} mille {ok:true, checked:true}
 *   changesecret — {auth: purono PIN, newSecret: notun PIN}
 * PIN er value code e kokhono likhbe na — sudhu Script Property
 * ADMIN_SECRET e bosabe (Project Settings > Script Properties).
 * Property na bosano thakle sob lekha kaj bondho thakbe (fail-closed).
 * v7: dui asol bug thik kora —
 * (1) Admin theke notice dile push jeto na: app item pathay
 * type:'notice' diye, kind chara; server sudhu kind==='notice'
 * dekhchilo, tai kokhono push hoto na. Ekhon type BA kind —
 * je kono ekta notice/routine/assignment/result/material/book
 * holei notun post e ekta push jay (details/body/text theke body).
 * (2) Delete sudhu prothom row ta muchto — eki id r duplicate
 * row thakle ekta theke jeto. Ekhon delete sob row muche, ar
 * save er sesh e duplicate row thakle extra gulo muche deya hoy.
 * v6: v5 er 'fix' ta bhul chilo — Apps Script er asol enum nam
 * RSA_SHA_256-i (Google er doc onujayi); RSASSA_... nam e kichu
 * nei, tai v5 eo eki error asto. Tai enum abar RSA_SHA_256, ar
 * private_key er literal \n ke asol newline e bodle neya hoy
 * (Property te key double-escape hoye thakle sign fail korto —
 * v4 er asol karon sombhoboto etai chilo).
 * v5: JWT sign er algorithm er nam thik kora (RSASSA_PKCS1_V1_5_SHA256) —
 * v4 e bhul nam (RS_SHA_256) thakay push pathate giye
 * 'Invalid argument: algorithm' error asto, kono phone e jeto na.
 * v4: native app er phone theke FCM token save hoy ('token' action),
 * ar notun notice dile sob token e push jay (FCM HTTP v1).
 * Push er jonno Firebase service account er JSON ta Script Property te
 * rakhte hoy — property r nam: FCM_SERVICE_ACCOUNT_JSON.
 * Key kono din code er vitore likhbe na — sudhu Property te bosabe.
 * v3 theke: delete ekhon 'delete' AR 'del' — duita nam ei kaj kore, ar
 * get/ping reply te app marker ('satkhira-zoology-v1') ache, jate
 * app bujhte pare server notun.
 * v1 theke: phone WebView fetch POST kaj kore na, tai lekha jay
 * ?w= base64url(JSON) GET diye, ar pora jay ?cb= JSONP diye.
 * Server songe songe {ok:true} janiye dey callback er maddhome.
 * v8 theke: lekha kaj e Admin PIN (auth) lage — dekho ADMIN_SECRET.
 * v9 (chat): Messenger — sobai PIN charai chat post korte pare
 * (kind AND type — duitai 'chat' hole auth lage na, download er moto).
 * Chat kokhono push pathay na, ar 2 din por rat 12-tay (calendar day
 * hisebe) purono chat row muche jay — pruneChat_() prottek get/save e
 * chole, ar chat row 200 tar beshi hole sobcheye purono gulo muche jay.
 * backend v11 (2027-01-01): notun secret-gated action push_token —
 * {auth, fcmToken, title, body, module} dile sudhu oi ekta phone-ei
 * FCM notification jabe (admit-photo result ready hole oi student-er
 * phone-ei janano). auth Admin PIN (ADMIN_SECRET) ba Script Property
 * PUSH_SECRET — jekono ekta mille cholbe; PUSH_SECRET bosale AR
 * Admin PIN na jeneo result notification pathate parbe. Dutoi na
 * bosano thakle fail-closed (unauthorized). module whitelist-e thakle
 * notification tap-e app oi module-e khulbe (result hole 'results').
 * v12 (audit fixes): server forces chat/download type+id namespace and
 * rewrites inner content id/type (inner type ignored for open records);
 * PIN/push-secret rate-limit + lockout (CacheService); spam/size caps;
 * LockService around writes (push sent after lock release); duplicate-id
 * edit+dedupe both keep the FIRST row; PUSH_SECRET_HASH Script Property
 * overrides the built-in push-secret hash (set it to rotate/revoke);
 * get excludes download rows (aggregate in `downloads`), supports
 * limit/offset pagination; meta `fp` fingerprints all returned types;
 * push dedupes tokens and reports honest sent/failed; every new post
 * in a multi-post save notifies; malformed payloads rejected before
 * any write; errors sanitized. Old v8/v9 clients keep working: same
 * actions, same get/meta fields (plus extra fields they ignore).
 * Dedicated open actions also accepted: {action:'chat', item:{...}}
 * and {action:'download', item:{...}} — type is forced from the action.
 */

// ---------- Admin lock (v8) ----------
// Admin PIN er asol copy sudhu Script Property te thake:
//   Property nam: ADMIN_SECRET
//   (Apps Script editor > Project Settings > Script Properties —
//   PIN ta hate bosate hoy; code e, Sheet e, ba app file e kokhono
//   likhbe na.) Phone e PIN dile app seta prottek save/delete er
//   sathe `auth` hisebe pathay, ar server ekhane miliye dekhe.
var ADMIN_PROP_NAME = 'ADMIN_SECRET';

function adminSecret_() {
  try {
    return String(PropertiesService.getScriptProperties()
      .getProperty(ADMIN_PROP_NAME) || '');
  } catch (e) {
    return '';
  }
}

// Constant-time-ish compare (lengths may differ; still walk both).
function safeEq_(a, b) {
  a = String(a || ''); b = String(b || '');
  var diff = a.length ^ b.length;
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) {
    diff |= (a.charCodeAt(i % Math.max(a.length, 1)) || 0) ^
            (b.charCodeAt(i % Math.max(b.length, 1)) || 0);
  }
  return diff === 0 && a.length === b.length && a.length > 0;
}

function sha256Hex_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    String(text || ''))
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); })
    .join('');
}

// ---- CacheService fixed-window rate counter ----
// Returns true if this hit is within `limit` per `windowSec`, else false.
function rateHit_(key, limit, windowSec) {
  try {
    var cache = CacheService.getScriptCache();
    var bucket = Math.floor(Date.now() / 1000 / windowSec);
    var k = 'rl_' + key + '_' + bucket;
    var cur = parseInt(cache.get(k) || '0', 10) || 0;
    cur++;
    cache.put(k, String(cur), windowSec + 60);
    return cur <= limit;
  } catch (e) {
    return true; // cache down: do not break the app
  }
}

// ---- Auth failure lockout (item 4) ----
// 8 failed non-empty guesses in 10 min -> locked 5 min for that bucket
// ('pin' for Admin PIN, 'push' for push secret). Success clears it.
// Apps Script gives no client IP, so the bucket is global by design.
function authLocked_(bucket) {
  try {
    var until = parseInt(CacheService.getScriptCache()
      .get('lock_' + bucket) || '0', 10) || 0;
    return until > Date.now();
  } catch (e) { return false; }
}
function authFail_(bucket, got) {
  if (!got) return; // empty auth (normal student traffic) never counts
  try {
    var cache = CacheService.getScriptCache();
    var k = 'fail_' + bucket;
    var cur = (parseInt(cache.get(k) || '0', 10) || 0) + 1;
    if (cur >= 8) {
      cache.put('lock_' + bucket, String(Date.now() + 5 * 60 * 1000), 360);
      cache.remove(k);
    } else {
      cache.put(k, String(cur), 600);
    }
  } catch (e) { /* ignore */ }
}
function authOk_(bucket) {
  try {
    var cache = CacheService.getScriptCache();
    cache.remove('fail_' + bucket);
    cache.remove('lock_' + bucket);
  } catch (e) { /* ignore */ }
}

// Pure PIN check, no counters (push_token tries push secret first so a
// valid push secret never counts as a PIN failure).
function pinMatches_(got) {
  var secret = adminSecret_();
  if (!secret) return false;
  got = String(got || '');
  return got !== '' && got.length <= 128 && safeEq_(got, secret);
}

// body.auth ki server er secret er sathe mile? Secret bosano na
// thakle sob somoy false — mane lekha kaj bondho (fail-closed).
// Lockout cholle sothik PIN eo false (5 min).
function authed_(body) {
  var got = String((body && body.auth) || '');
  if (authLocked_('pin')) return false;
  if (pinMatches_(got)) { authOk_('pin'); return true; }
  authFail_('pin', got);
  return false;
}

function needAuth_() {
  return { ok: false, error: 'unauthorized' };
}
function invalid_() { return { ok: false, error: 'invalid request' }; }
function tooLarge_() { return { ok: false, error: 'too large' }; }
function rateLimited_() { return { ok: false, error: 'rate limited' }; }

// ---- Size / shape validation helpers (items 11, 32) ----
function isObj_(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
// String field with cap; returns null if wrong type or over cap.
function strField_(v, cap, required) {
  if (v === undefined || v === null) return required ? null : '';
  if (typeof v === 'number' && isFinite(v)) v = String(v);
  if (typeof v !== 'string') return null;
  if (v.length > cap) return null;
  return v;
}
function trunc_(v, cap) { return String(v || '').substring(0, cap); }

// Real chat/download rows: kind AND type both match (item 36) — a post
// that merely mentions chat/download in one field is never pruned or
// hidden as if it were an open record.
function isChatRow_(kind, type) { return kind === 'chat' && type === 'chat'; }
function isDownloadRow_(kind, type) {
  return kind === 'download' && type === 'download';
}

// LockService wrapper (item 9). Returns null if lock not acquired.
function withWriteLock_(waitMs, fn) {
  var lock = LockService.getScriptLock();
  var got = false;
  try { got = lock.tryLock(waitMs); } catch (e) { got = false; }
  if (!got) return null;
  try { return fn(); } finally {
    try { lock.releaseLock(); } catch (e) { /* ignore */ }
  }
}

// ---------- Sheet toiri / khuje neya ----------
function getSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
  }
  return sh;
}

function dataSheet_() {
  return getSheet_('Data', ['timestamp', 'id', 'kind',
    'scope', 'title', 'type', 'content', 'date']);
}
function noticeSheet_() {
  return getSheet_('Notice', ['timestamp', 'text']);
}
function updatesSheet_() {
  return getSheet_('Updates', ['timestamp', 'message']);
}
function tokensSheet_() {
  return getSheet_('Tokens', ['timestamp', 'token',
    'package', 'last_seen']);
}

// Sheet er sob row object baniye neya
function rows_(sh) {
  var values = sh.getDataRange().getValues();
  var head = values[0];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var obj = {};
    for (var j = 0; j < head.length; j++) {
      obj[head[j]] = values[i][j];
    }
    out.push(obj);
  }
  return out;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// JSONP reply: ?cb= thakle callback(JSON); na thakle plain JSON.
// Callback nam sudhu safe akkhor diye hote hobe, nahole plain JSON.
function respond_(obj, cb) {
  var safe = (cb && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(String(cb)))
    ? String(cb) : '';
  if (safe) {
    return ContentService
      .createTextOutput(safe + '(' + JSON.stringify(obj) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return json_(obj);
}

function logUpdate_(message) {
  updatesSheet_().appendRow([new Date(), message]);
}

// ---------- FCM push (Firebase Cloud Messaging, HTTP v1) ----------
// Firebase project: (NOTUN kore banate hobe — 'Satkhira Zoology Department'.
// Onno kono app er Firebase project / service account ekhane cholbe na.)
// Service account er JSON ta Script Property te thake:
//   Property nam: FCM_SERVICE_ACCOUNT_JSON
//   (Apps Script editor > Project Settings > Script Properties —
//   key ta hate bosate hoy; code e kokhono likhbe na.)
var FCM_PROJECT_ID = 'satkhira-zoology-department'; // NOTUN Firebase project er Project ID (live deployment Version 2-e set kora).
var FCM_PROP_NAME = 'FCM_SERVICE_ACCOUNT_JSON';
var FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

// base64url encode (JWT er jonno, '=' padding chara)
function b64url_(objOrBytes) {
  var bytes = (typeof objOrBytes === 'string')
    ? Utilities.newBlob(objOrBytes).getBytes()
    : objOrBytes;
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

// Service account diye signed JWT baniye OAuth token nao.
// Cache e 55 min rakha hoy, jate prottek push e abar sign korte na hoy.
// Fire ashe: {token: '...'} ba {error: '...'}
function fcmAccessToken_() {
  try {
    var cached = CacheService.getScriptCache().get('fcm_access_token');
    if (cached) return { token: cached };
  } catch (e) { /* cache na thakle notun kore nao */ }

  var prop = PropertiesService.getScriptProperties()
    .getProperty(FCM_PROP_NAME);
  if (!prop) {
    return { error: 'FCM service account not configured' };
  }
  var sa;
  try {
    sa = JSON.parse(prop);
  } catch (e) {
    return { error: 'FCM service account JSON is invalid' };
  }
  if (!sa.client_email || !sa.private_key) {
    return { error: 'FCM service account JSON is incomplete' };
  }

  // private_key te kokhono literal \n (backslash + n) thake, asol
  // newline na — Property te bosanor somoy double-escape hoye gele
  // amon hoy. Abar paste-er somoy space, \r ba vanga newline o
  // dhukte pare — tai key-ta notun kore sajiye nao: header/footer
  // ar sob whitespace fele, 64 kore vag kore abar PEM banano.
  // Age theke thik thakle ei bodol kichu kore na.
  var key = String(sa.private_key).replace(/\\n/g, '\n');
  key = key.replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  key = '-----BEGIN PRIVATE KEY-----\n'
    + key.replace(/(.{64})/g, '$1\n').replace(/\n+$/, '')
    + '\n-----END PRIVATE KEY-----';

  var now = Math.floor(Date.now() / 1000);
  var unsigned = b64url_(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
    + '.' + b64url_(JSON.stringify({
      iss: sa.client_email,
      scope: FCM_SCOPE,
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now
    }));
  var sig = Utilities.computeRsaSignature(
    Utilities.RsaAlgorithm.RSA_SHA_256, unsigned, key);
  var jwt = unsigned + '.' + b64url_(sig);

  var resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    },
    muteHttpExceptions: true
  });
  var data;
  try {
    data = JSON.parse(resp.getContentText());
  } catch (e) {
    return { error: 'Could not get FCM access token' };
  }
  if (!data.access_token) {
    return { error: 'Could not get FCM access token' };
  }
  try {
    CacheService.getScriptCache()
      .put('fcm_access_token', data.access_token, 3300);
  } catch (e) { /* cache na holeo token ta use kora jabe */ }
  return { token: data.access_token };
}

// Sob token e push pathao. Ekta token kharap holeo bakigulo te jabe.
// Ar kaj kore na — amon token (UNREGISTERED) sheet theke muche dao.
// Fire ashe: {ok:true, sent:N, failed:M}
// ba: {ok:false, sent:0, failed:0, error:'...'}
// v15: Drive photo link -> thumbnail URL (app-er photoLinkUrl-er moto).
// FCM data 4KB limit — shudhu choto link pathano jay; data:image kokhono
// pathano jabe na, tai ogulo '' fire ashe. Raw image URL (Drive-er baire)
// chobi-r extension thakle ar 500 akkhor-er moddhe hole jemon ache temon-i jay.
function photoThumbUrl_(u) {
  var s = String(u || '').trim();
  if (!s) return '';
  if (s.indexOf('data:') === 0) return '';
  var m = s.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200';
  var m2 = s.match(/[?&]id=([A-Za-z0-9_-]+)/i);
  if (m2 && s.indexOf('drive.google.com') !== -1) return 'https://drive.google.com/thumbnail?id=' + m2[1] + '&sz=w1200';
  // Drive-er baire raw image URL: chobi-r extension thakle ar 500 akkhor-er
  // moddhe hole jemon ache temon-i jay — onno page-er link kokhono noy.
  if (/^https?:\/\//i.test(s) && s.length <= 500 && /\.(jpe?g|png|gif|webp|bmp)($|[?#])/i.test(s)) return s;
  return '';
}
function sendPush_(title, body, module, imageUrl, itemId) {
  var tokens = rows_(tokensSheet_())
    .map(function (r) { return String(r.token || '').trim(); })
    .filter(function (t) { return t !== ''; });
  return sendPushToTokens_(tokens, title, body, module, imageUrl, itemId);
}

// backend v11: nirdishto token list-e push — sendPush_ (sobai) ar
// push_token action (sudhu ekta phone) dujonei eta use kore.
function sendPushToTokens_(tokens, title, body, module, imageUrl, itemId) {
  // Item 11: push title/body/id always truncated server-side (FCM 4KB).
  title = trunc_(String(title || 'Notun notice'), 100);
  body = trunc_(String(body || ''), 200);
  module = trunc_(String(module || ''), 40);
  imageUrl = trunc_(String(imageUrl || ''), 500);
  itemId = trunc_(String(itemId || ''), 120);
  // Item 30: dedupe tokens — same phone never gets the push twice and
  // sent/failed counts are per unique token.
  var seenTok = {};
  tokens = (tokens || []).map(function (t) { return String(t || '').trim(); })
    .filter(function (t) {
      if (!t || t.length > 1024 || seenTok[t]) return false;
      seenTok[t] = 1;
      return true;
    });
  if (!tokens.length) {
    return { ok: false, sent: 0, failed: 0, total: 0, error: 'no tokens' };
  }
  if (!FCM_PROJECT_ID) {
    return { ok: false, sent: 0, failed: tokens.length,
      total: tokens.length, error: 'push not configured' };
  }

  var acc = fcmAccessToken_();
  if (acc.error) {
    return { ok: false, sent: 0, failed: tokens.length,
      total: tokens.length, error: 'push not configured' };
  }

  // v15: chobi thakle FCM data-te `image` field — app seta download kore
  // BigPictureStyle notification dekhay. Image na thakle field-ta
  // thakbei na, notification ager motoi thakbe.
  var pushData = { title: title, body: body,
    click_action: 'OPEN_APP', module: module };
  if (imageUrl) pushData.image = imageUrl;
  // v17: item id thakle FCM data-te `id` — app seta notification ID-r
  // hash-e jog kore, jate ek-i title/body-r alada post alada dekhay.
  if (itemId) pushData.id = itemId;

  var sent = 0;
  var failed = 0;
  var dead = [];
  var url = 'https://fcm.googleapis.com/v1/projects/'
    + FCM_PROJECT_ID + '/messages:send';
  for (var i = 0; i < tokens.length; i++) {
    try {
      var resp = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + acc.token },
        payload: JSON.stringify({
          message: {
            token: tokens[i],
            android: { priority: 'high' },
            // DATA-ONLY push (v10): age notification+data dutoi pathano
            // hoto, tai background-e system ekta notification dekhato ar
            // app-er ZoologyMessagingService arekta — duto asto. Ekhon
            // sudhu data jay; service title/body data theke pore ekai
            // ekta notification dekhay (foreground + background — duita).
            data: pushData
          }
        }),
        muteHttpExceptions: true
      });
      if (resp.getResponseCode() === 200) {
        sent++;
      } else {
        failed++;
        var txt = resp.getContentText() || '';
        if (txt.indexOf('UNREGISTERED') !== -1) {
          dead.push(tokens[i]);
        }
      }
    } catch (e) {
      failed++;
    }
  }

  if (dead.length) {
    removeTokens_(dead);
  }
  // Item 30: honest ok — true only if every unique token accepted.
  return { ok: failed === 0 && sent > 0, sent: sent, failed: failed,
    total: tokens.length };
}

// Eki id r ekadhik row thakle prothom ta rekhe baki gulo muche dao
function dedupeData_() {
  var sh = dataSheet_();
  var vals = sh.getDataRange().getValues();
  var firstRow = {};
  for (var i = 1; i < vals.length; i++) {
    var id = String(vals[i][1] || '');
    if (id && firstRow[id] === undefined) firstRow[id] = i + 1;
  }
  for (var d = vals.length - 1; d >= 1; d--) {
    var id2 = String(vals[d][1] || '');
    if (id2 && firstRow[id2] !== d + 1) {
      sh.deleteRow(d + 1);
    }
  }
}

// Mrito token gulo Tokens sheet theke muche dao
// ---------- Messenger chat expiry (v9) ----------
// Chat 2 din por rat 12-tay muche jay: calendar day hisebe —
// ajker 00:00 theke message-er diner 00:00 porjonto byabodhan
// 2 diner beshi hole row ta muche jay. (Sedin post kora message
// sedin + porer 2 din thake, tarporer rat 12-tay muche jay.)
// Chat row 200 tar beshi hole sobcheye purono gulo age muche jay.
function pruneChat_() {
  var sh = dataSheet_();
  var vals = sh.getDataRange().getValues();
  var now = new Date();
  var todayMid = new Date(now.getFullYear(), now.getMonth(),
    now.getDate()).getTime();
  var del = [];
  var chatRows = [];
  for (var r = 1; r < vals.length; r++) {
    var kind = String(vals[r][2] || '');
    var type = String(vals[r][5] || '');
    if (!isChatRow_(kind, type)) continue; // item 36: real chat rows only
    var t = new Date(vals[r][0]).getTime();
    if (!t) { del.push(r + 1); continue; }
    var d = new Date(t);
    var mid = new Date(d.getFullYear(), d.getMonth(),
      d.getDate()).getTime();
    if (todayMid - mid > 2 * 24 * 3600 * 1000) del.push(r + 1);
    else chatRows.push({ row: r + 1, t: t });
  }
  // 200 tar beshi chat thakle sobcheye purono gulo muche dao
  if (chatRows.length > 200) {
    chatRows.sort(function(a, b) { return a.t - b.t; });
    for (var i = 0; i < chatRows.length - 200; i++) {
      del.push(chatRows[i].row);
    }
  }
  del.sort(function(a, b) { return b - a; });
  for (var j = 0; j < del.length; j++) sh.deleteRow(del[j]);
  return del.length;
}

function removeTokens_(dead) {
  withWriteLock_(5000, function () {
    var sh = tokensSheet_();
    var vals = sh.getDataRange().getValues();
    for (var d = vals.length - 1; d >= 1; d--) {
      if (dead.indexOf(String(vals[d][1] || '')) !== -1) {
        sh.deleteRow(d + 1);
      }
    }
  });
}

// ---------- Row cleanup + download aggregate (items 7, 35) ----------
// Caller must hold the write lock. Throttled to once per 6 hours via
// CacheService so ordinary get/save calls stay fast; chat prune (the
// 2-day rule) still runs every time, separately.
var DL_AGG_ID = 'dl:aggregate';
function downloadSummary_(vals) {
  var total = 0, full = 0, update = 0, rows = 0;
  for (var i = 1; i < vals.length; i++) {
    if (!isDownloadRow_(String(vals[i][2] || ''), String(vals[i][5] || ''))) continue;
    if (String(vals[i][1] || '') === DL_AGG_ID) {
      try {
        var agg = JSON.parse(String(vals[i][6] || '{}'));
        full += parseInt(agg.full, 10) || 0;
        update += parseInt(agg.update, 10) || 0;
        total += parseInt(agg.total, 10) || 0;
      } catch (e) { /* malformed aggregate counts as zero */ }
      continue;
    }
    rows++;
    total++;
    if (String(vals[i][3] || '') === 'full') full++;
    else if (String(vals[i][3] || '') === 'update') update++;
  }
  return { total: total, full: full, update: update, rows: rows };
}

// Fold old/excess download rows into one aggregate row (counts kept,
// rows pruned). Keeps the newest 200 individual rows for detail.
function aggregateDownloads_() {
  var sh = dataSheet_();
  var vals = sh.getDataRange().getValues();
  var dlRows = [];
  var aggRow = 0, agg = { total: 0, full: 0, update: 0 };
  var cutoff = Date.now() - 90 * 24 * 3600 * 1000;
  for (var i = 1; i < vals.length; i++) {
    if (!isDownloadRow_(String(vals[i][2] || ''), String(vals[i][5] || ''))) continue;
    if (String(vals[i][1] || '') === DL_AGG_ID) {
      aggRow = i + 1;
      try {
        var parsed = JSON.parse(String(vals[i][6] || '{}'));
        agg.total = parseInt(parsed.total, 10) || 0;
        agg.full = parseInt(parsed.full, 10) || 0;
        agg.update = parseInt(parsed.update, 10) || 0;
      } catch (e) { /* start from zero */ }
      continue;
    }
    dlRows.push({ row: i + 1, scope: String(vals[i][3] || ''),
      t: new Date(vals[i][0]).getTime() || 0 });
  }
  dlRows.sort(function (a, b) { return a.t - b.t; });
  var fold = [];
  for (var j = 0; j < dlRows.length; j++) {
    if (dlRows[j].t < cutoff || j < dlRows.length - 200) fold.push(dlRows[j]);
  }
  if (!fold.length) return 0;
  fold.forEach(function (r) {
    agg.total++;
    if (r.scope === 'full') agg.full++;
    else if (r.scope === 'update') agg.update++;
  });
  var content = JSON.stringify({ id: DL_AGG_ID, type: 'download',
    kind: 'download', aggregate: true, total: agg.total,
    full: agg.full, update: agg.update });
  if (aggRow) {
    sh.getRange(aggRow, 1, 1, 8).setValues([[new Date(), DL_AGG_ID,
      'download', 'aggregate', 'Download aggregate', 'download',
      content, '']]);
  } else {
    sh.appendRow([new Date(), DL_AGG_ID, 'download', 'aggregate',
      'Download aggregate', 'download', content, '']);
  }
  fold.sort(function (a, b) { return b.row - a.row; });
  fold.forEach(function (r) { sh.deleteRow(r.row); });
  return fold.length;
}

function cleanupRows_() {
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get('cleanup_done')) return;
    cache.put('cleanup_done', '1', 21600);
  } catch (e) { /* cache down: still clean, it is bounded */ }
  // Updates: keep newest 200, drop older than 180 days.
  var up = updatesSheet_();
  var uv = up.getDataRange().getValues();
  var upCut = Date.now() - 180 * 24 * 3600 * 1000;
  for (var i = uv.length - 1; i >= 1; i--) {
    var t = new Date(uv[i][0]).getTime() || 0;
    if (i < uv.length - 200 || (t && t < upCut)) up.deleteRow(i + 1);
  }
  // Notice history: keep newest 50.
  var nt = noticeSheet_();
  var nv = nt.getDataRange().getValues();
  for (var n = nv.length - 51; n >= 1; n--) nt.deleteRow(n + 1);
  // Downloads: aggregate + prune (counts preserved in summary).
  aggregateDownloads_();
  // Tokens unseen for 180 days are dead weight.
  var tk = tokensSheet_();
  var tv = tk.getDataRange().getValues();
  var tkCut = Date.now() - 180 * 24 * 3600 * 1000;
  for (var k = tv.length - 1; k >= 1; k--) {
    var seen = new Date(tv[k][3] || tv[k][0]).getTime() || 0;
    if (seen && seen < tkCut) tk.deleteRow(k + 1);
  }
}

// ---------- Lekha save korar asol kaj (doPost ar doGet dujonei use kore) ----------
// body: {action:'save', notice, items:[...]}
//    ba {action:'chat'|'download', item:{...}}  (type action theke forced)
//    ba {action:'announce', message}
//    ba {action:'delete' | 'del', id}  (ekta item muche fela)
//    ba {action:'token', token, package}  (phone er FCM token save)
//    ba {action:'testpush', title, body}  (sob token e test push)
//    ba {action:'push_token', auth, fcmToken, title, body, module, id}
// Eki id age theke thakle prothom row tai update hoy ar duplicate row
// muche jay (item 10) — edit ar dedupe dujonei FIRST row rakhe.

var CONTENT_TYPES_ = { notice: 1, routine: 1, assignment: 1, result: 1,
  material: 1, pdfbook: 1, book: 1, link: 1, teacher: 1,
  contact: 1, about: 1 };
var MODULE_BY_TYPE_ = { notice: 'notices', routine: 'routine',
  assignment: 'assignments', result: 'results', material: 'materials',
  book: 'pdfbooks', pdfbook: 'pdfbooks', link: 'links',
  teacher: 'contact' };
var PUSHABLE_TYPES_ = { notice: 1, routine: 1, assignment: 1, result: 1,
  material: 1, book: 1, pdfbook: 1 };

// Item 1 + 11 + 32: ekta item validate + normalize koro, kichu lekhar
// agei. Open record (chat/download) hole server type/kind/id namespace
// force kore ar inner content notun kore banay — inner type/id puropuri
// ignore hoy, tai chat/download diye post banano ba post overwrite
// kora jay na. Content item eo inner id/type/kind outer er sathe
// miliye deya hoy. Fire ashe normalized item, ba {error:...}.
function normalizeItem_(raw, forced) {
  if (!isObj_(raw)) return { error: 'invalid request' };
  var kind = strField_(raw.kind, 40);
  var type = strField_(raw.type, 40);
  if (kind === null || type === null) return { error: 'invalid request' };
  var cls = forced || '';
  if (!cls) {
    if (isChatRow_(kind, type)) cls = 'chat';
    else if (isDownloadRow_(kind, type)) cls = 'download';
    else cls = 'content';
  }

  if (cls === 'chat' || cls === 'download') {
    var rawId = strField_(raw.id, 120);
    if (rawId === null) return { error: 'invalid request' };
    rawId = rawId.replace(/^(chat|dl):/, '');
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(rawId)) {
      rawId = Utilities.getUuid().replace(/-/g, '');
    }
    var nsId = (cls === 'chat' ? 'chat:' : 'dl:') + rawId;
    if (cls === 'chat') {
      var name = trunc_(strField_(raw.title, 200) || 'Student', 40) || 'Student';
      var ctext = strField_(raw.content, 4000);
      if (ctext === null) return { error: 'too large' };
      var inner = {};
      if (ctext) {
        try { inner = JSON.parse(ctext); } catch (e) {
          return { error: 'invalid request' };
        }
        if (!isObj_(inner)) return { error: 'invalid request' };
      }
      // Inner body/title chara baki sob ignore — type/id server er.
      var msgBody = inner.body;
      if (msgBody === undefined && typeof raw.body === 'string') msgBody = raw.body;
      if (typeof msgBody !== 'string' || !msgBody.trim()) {
        return { error: 'invalid request' };
      }
      if (msgBody.length > 2000) return { error: 'too large' };
      var chatInner = { id: nsId, type: 'chat', kind: 'chat',
        title: name, body: trunc_(msgBody, 500), ts: Date.now() };
      if (isObj_(inner.replyTo)) {
        var rid = strField_(inner.replyTo.id, 120) || '';
        chatInner.replyTo = {
          id: /^[A-Za-z0-9_:\-]{0,120}$/.test(rid) ? rid : '',
          name: trunc_(String(inner.replyTo.name || 'Student'), 40),
          text: trunc_(String(inner.replyTo.text || ''), 120) };
      }
      return { cls: cls, id: nsId, kind: 'chat', type: 'chat', scope: '',
        title: name, content: JSON.stringify(chatInner),
        date: trunc_(strField_(raw.date, 50) || '', 50), inner: chatInner };
    }
    var scope = strField_(raw.scope, 20);
    if (scope === null || (scope !== '' && !/^[a-z]{1,20}$/.test(scope))) {
      return { error: 'invalid request' };
    }
    var dlTitle = scope === 'full'
      ? 'Full app (index.html) download' : 'Update file download';
    var dlInner = { id: nsId, type: 'download', kind: 'download',
      scope: scope, title: dlTitle, ts: Date.now() };
    return { cls: cls, id: nsId, kind: 'download', type: 'download',
      scope: scope, title: dlTitle, content: JSON.stringify(dlInner),
      date: trunc_(strField_(raw.date, 50) || '', 50), inner: dlInner };
  }

  // Content item (Admin PIN lage): type whitelist, kind = type forced.
  var ctype = CONTENT_TYPES_[type] ? type
    : (CONTENT_TYPES_[kind] ? kind : '');
  if (!ctype) return { error: 'invalid request' };
  var cid = strField_(raw.id, 120);
  if (cid === null) return { error: 'invalid request' };
  if (!cid) cid = Utilities.getUuid();
  if (!/^[A-Za-z0-9][A-Za-z0-9_:\-]{0,119}$/.test(cid)) {
    return { error: 'invalid request' };
  }
  if (cid.indexOf('chat:') === 0 || cid.indexOf('dl:') === 0) {
    return { error: 'invalid request' }; // open-record namespace reserved
  }
  var cscope = strField_(raw.scope, 100);
  var ctitle = strField_(raw.title, 300);
  var cdate = strField_(raw.date, 50);
  var ccontent = strField_(raw.content, 48000);
  if (cscope === null || ctitle === null || cdate === null) {
    return { error: 'invalid request' };
  }
  if (ccontent === null) return { error: 'too large' };
  var cinner = {};
  if (ccontent) {
    try { cinner = JSON.parse(ccontent); } catch (e) {
      return { error: 'invalid request' };
    }
    if (!isObj_(cinner)) return { error: 'invalid request' };
  }
  if (Object.keys(cinner).length > 60) return { error: 'invalid request' };
  delete cinner.__proto__;
  delete cinner.constructor;
  delete cinner.prototype;
  delete cinner.synced;
  if (!ctitle && typeof cinner.title === 'string') {
    ctitle = trunc_(cinner.title, 300);
  }
  // Inner id/type/kind/title outer er sathe force — mismatch cholbe na.
  cinner.id = cid;
  cinner.type = ctype;
  cinner.kind = ctype;
  cinner.title = ctitle;
  if (typeof cinner.ts !== 'number' || !isFinite(cinner.ts) ||
      cinner.ts <= 0) {
    cinner.ts = Date.now();
  }
  var urlFields = ['url', 'photoUrl', 'link'];
  for (var u = 0; u < urlFields.length; u++) {
    var uv = cinner[urlFields[u]];
    if (uv !== undefined && uv !== null &&
        (typeof uv !== 'string' || uv.length > 2000)) {
      return { error: 'invalid request' };
    }
  }
  return { cls: cls, id: cid, kind: ctype, type: ctype, scope: cscope,
    title: ctitle, content: JSON.stringify(cinner), date: cdate,
    inner: cinner };
}

// Puro save payload age validate koro (item 32) — ekta item kharap
// hole kichui lekha hobe na.
function validateSave_(body, forced) {
  var notice = '';
  if (body.notice !== undefined && body.notice !== null) {
    notice = strField_(body.notice, 2000);
    if (notice === null) return { error: 'too large' };
  }
  var rawItems = body.items;
  if (rawItems === undefined || rawItems === null) rawItems = [];
  if (!Array.isArray(rawItems)) return { error: 'invalid request' };
  if (rawItems.length > 25) return { error: 'too large' };
  var byId = {};
  var order = [];
  var needsAuth = notice !== '';
  for (var i = 0; i < rawItems.length; i++) {
    var it = normalizeItem_(rawItems[i], forced);
    if (it.error) return it;
    if (it.cls === 'content') needsAuth = true;
    if (!byId[it.id]) order.push(it.id);
    // Batch-e eki id dubar ele sesh tai thakbe, row hobe ekta.
    byId[it.id] = it;
  }
  var items = order.map(function (id) { return byId[id]; });
  return { items: items, notice: notice, needsAuth: needsAuth };
}

function writeBody_(body) {
  if (!isObj_(body)) return invalid_();
  var action = strField_(body.action, 32) || 'save';
  var known = { save: 1, chat: 1, download: 1, announce: 1, delete: 1,
    del: 1, token: 1, testpush: 1, push_token: 1, checkpin: 1,
    changesecret: 1 };
  if (!known[action]) return { ok: false, error: 'unknown action' };

  if (action === 'checkpin') {
    return authed_(body)
      ? { ok: true, checked: true, app: 'satkhira-zoology-v1' }
      : needAuth_();
  }

  if (action === 'changesecret') {
    var ns = strField_(body.newSecret, 64);
    if (ns === null || ns.trim().length < 4) return invalid_();
    if (!authed_(body)) return needAuth_();
    var changed = withWriteLock_(10000, function () {
      PropertiesService.getScriptProperties()
        .setProperty(ADMIN_PROP_NAME, ns.trim());
      logUpdate_('🔑 Admin PIN bodlano hoyeche');
      return true;
    });
    if (changed === null) return { ok: false, error: 'busy' };
    authOk_('pin');
    return { ok: true, changed: true };
  }

  if (action === 'announce') {
    var msg = strField_(body.message, 500);
    if (msg === null) return tooLarge_();
    if (!authed_(body)) return needAuth_();
    if (!msg.trim()) return { ok: true };
    if (!rateHit_('announce', 20, 60)) return rateLimited_();
    var ann = withWriteLock_(10000, function () {
      var ups = rows_(updatesSheet_());
      if (ups.length) {
        var last = ups[ups.length - 1];
        var lastTime = new Date(last.timestamp).getTime();
        if (String(last.message || '') === msg &&
            (Date.now() - lastTime) < 120000) {
          return { duplicate: true };
        }
      }
      logUpdate_(msg);
      cleanupRows_();
      return { duplicate: false };
    });
    if (ann === null) return { ok: false, error: 'busy' };
    if (ann.duplicate) return { ok: true, duplicate: true };
    // Push lock chere deyar pore (item 9) — FCM slow holeo write atke na.
    var annPush = null;
    try { annPush = sendPush_('📢 Zoology Live App', msg); } catch (e) { /* log thakbe */ }
    return { ok: true, push: annPush };
  }

  if (action === 'delete' || action === 'del') {
    var delId = strField_(body.id, 120);
    if (!delId) return invalid_();
    if (!authed_(body)) return needAuth_();
    var delRes = withWriteLock_(10000, function () {
      var shDel = dataSheet_();
      var vals = shDel.getDataRange().getValues();
      var removed = 0;
      // Legacy chat/download id prefix chara ashte pare — namespaced
      // row tao muche dao, kintu sudhu real chat/download row holei.
      for (var d = vals.length - 1; d >= 1; d--) {
        var rid = String(vals[d][1] || '');
        var rk = String(vals[d][2] || ''), rt = String(vals[d][5] || '');
        var hit = rid === delId ||
          (rid === 'chat:' + delId && isChatRow_(rk, rt)) ||
          (rid === 'dl:' + delId && isDownloadRow_(rk, rt));
        if (hit) { shDel.deleteRow(d + 1); removed++; }
      }
      if (removed) logUpdate_('🗑️ Ekti item muche fela hoyeche');
      return removed;
    });
    if (delRes === null) return { ok: false, error: 'busy' };
    return { ok: true, deleted: delRes > 0, removed: delRes };
  }

  // Phone theke FCM token. Item 37: sudhu oi token-er nijer row-r
  // last_seen (ar khali thakle package) update hoy — onno row/field
  // bodlano jay na. Duplicate token row thakle prothom ta rekhe baki muche.
  if (action === 'token') {
    var tok = strField_(body.token, 1024);
    var pkg = strField_(body.package, 200);
    if (!tok || pkg === null ||
        !/^[A-Za-z0-9_\-:.]{10,1024}$/.test(tok.trim()) ||
        (pkg && !/^[A-Za-z0-9_.]{1,200}$/.test(pkg))) {
      return invalid_();
    }
    tok = tok.trim();
    if (!rateHit_('token', 1000, 3600)) return rateLimited_();
    var tokRes = withWriteLock_(10000, function () {
      var shTok = tokensSheet_();
      var tvals = shTok.getDataRange().getValues();
      var firstRow = 0;
      for (var t = 1; t < tvals.length; t++) {
        if (String(tvals[t][1] || '') === tok) {
          if (!firstRow) firstRow = t + 1;
        }
      }
      if (firstRow) {
        var seen = new Date(tvals[firstRow - 1][3] ||
          tvals[firstRow - 1][0]).getTime() || 0;
        if (Date.now() - seen > 3600 * 1000) {
          shTok.getRange(firstRow, 4).setValue(new Date());
        }
        if (pkg && !String(tvals[firstRow - 1][2] || '')) {
          shTok.getRange(firstRow, 3).setValue(pkg);
        }
        for (var d = tvals.length - 1; d >= 1; d--) {
          if (d + 1 !== firstRow &&
              String(tvals[d][1] || '') === tok) {
            shTok.deleteRow(d + 1);
          }
        }
        return { stored: true, existing: true };
      }
      // Notun token spam cap (item 7).
      if (!rateHit_('token_new', 200, 3600)) return { rate: true };
      shTok.appendRow([new Date(), tok, pkg || '', new Date()]);
      return { stored: true, existing: false };
    });
    if (tokRes === null) return { ok: false, error: 'busy' };
    if (tokRes.rate) return rateLimited_();
    return { ok: true, stored: true, existing: tokRes.existing };
  }

  if (action === 'testpush') {
    var pt = strField_(body.title, 200);
    var pb = strField_(body.body, 500);
    if (pt === null || pb === null) return tooLarge_();
    if (!authed_(body)) return needAuth_();
    if (!rateHit_('testpush', 10, 60)) return rateLimited_();
    return sendPush_(pt || 'Test notification',
      pb || 'Push thik moto kaj korche');
  }

  // Sudhu ekta phone-e push (result ready). Auth: Admin PIN, ba
  // PUSH_SECRET property, ba push-secret hash. Item 8: PUSH_SECRET_HASH
  // property bosale setai ekmatro hash — built-in hash tokhon bondho,
  // tai secret rotate/revoke kora jay property bodlei. Hash property
  // bhul format-e thakle hash path fail-closed (built-in-e fire na).
  if (action === 'push_token') {
    var oneToken = strField_(body.fcmToken, 1024);
    var pushTitle2 = strField_(body.title, 200);
    var pushBody2 = strField_(body.body, 500);
    var pushModule2 = strField_(body.module, 40) || '';
    var pushId2 = strField_(body.id, 120) || '';
    if (!oneToken || pushTitle2 === null || pushBody2 === null) {
      return invalid_();
    }
    oneToken = oneToken.trim();
    var gotAuth = String(body.auth || '');
    var pushAuthed = false;
    if (pinMatches_(gotAuth) && !authLocked_('pin')) {
      pushAuthed = true;
      authOk_('pin');
    } else if (!authLocked_('push')) {
      var props = PropertiesService.getScriptProperties();
      var pushSecret = '';
      var pushHashProp = '';
      try {
        pushSecret = String(props.getProperty('PUSH_SECRET') || '');
        pushHashProp = String(props.getProperty('PUSH_SECRET_HASH') || '')
          .trim().toLowerCase();
      } catch (e) { pushSecret = ''; pushHashProp = ''; }
      if (pushSecret && gotAuth && safeEq_(gotAuth, pushSecret)) {
        pushAuthed = true;
      } else if (gotAuth) {
        var expectedHash = pushHashProp ||
          'b4f4d36694c1121c26dfc53768a8b28d3e44b4caa890d73d2e96eefc84c0e9f6';
        if (/^[0-9a-f]{64}$/.test(expectedHash) &&
            safeEq_(sha256Hex_(gotAuth), expectedHash)) {
          pushAuthed = true;
        }
      }
      if (pushAuthed) authOk_('push');
      else authFail_('push', gotAuth);
    }
    if (!pushAuthed) return needAuth_();
    if (!rateHit_('push_token', 180, 60)) return rateLimited_();
    var okModules = ['notices', 'routine', 'assignments', 'results',
      'materials', 'messenger', 'pdfbooks', 'links', 'settings',
      'contact', 'about', 'more'];
    if (okModules.indexOf(pushModule2) === -1) pushModule2 = '';
    // Item 18: id na thakle/valid na hole server unique id banay —
    // eki title/body-r alada result push alada notification dekhabe.
    if (!/^[A-Za-z0-9][A-Za-z0-9_:\-]{0,119}$/.test(pushId2)) {
      pushId2 = 'push:' + Utilities.getUuid();
    }
    var oneRes = sendPushToTokens_([oneToken],
      pushTitle2 || '🏆 Result ready hoyeche',
      pushBody2 || 'Tomar result toiri — app-er Results-e dekho',
      pushModule2, '', pushId2);
    oneRes.id = pushId2;
    return oneRes;
  }

  // Dedicated open actions: type action thekei forced (item 1).
  var forced = '';
  if (action === 'chat' || action === 'download') {
    forced = action;
    var single = isObj_(body.item) ? body.item : body;
    body = { action: 'save', auth: body.auth, items: [single] };
    action = 'save';
  }

  if (action === 'save') {
    var valid = validateSave_(body, forced);
    if (valid.error) {
      return valid.error === 'too large' ? tooLarge_() : invalid_();
    }
    if (valid.needsAuth && !authed_(body)) return needAuth_();
    if (valid.needsAuth && !rateHit_('admin_save', 240, 60)) {
      return rateLimited_();
    }

    var pushes = [];
    var saveRes = withWriteLock_(10000, function () {
      var sh = dataSheet_();
      var allRows = sh.getDataRange().getValues();
      // Item 10: existing map-e FIRST row — edit otai update kore,
      // dedupeData_()o prothom tai rakhe. Age map-e last row thakto,
      // tai edit-er por dedupe notun edit tai muche felto.
      var existing = {};
      for (var r = 1; r < allRows.length; r++) {
        var eid = String(allRows[r][1] || '');
        if (eid && !existing[eid]) {
          existing[eid] = { row: r + 1,
            kind: String(allRows[r][2] || ''),
            type: String(allRows[r][5] || '') };
        }
      }
      // Pre-check: content diye chat/download row overwrite hobe na;
      // conflict thakle kichui lekha hobe na.
      for (var p = 0; p < valid.items.length; p++) {
        var pit = valid.items[p];
        var ex = existing[pit.id];
        if (pit.cls === 'content' && ex &&
            (isChatRow_(ex.kind, ex.type) ||
             isDownloadRow_(ex.kind, ex.type))) {
          return { conflict: true };
        }
      }
      // Spam caps (item 7): sudhu notun open record gune — sync retry
      // (age thekei ache) rate khay na.
      for (var q = 0; q < valid.items.length; q++) {
        var qit = valid.items[q];
        if (qit.cls === 'content' || existing[qit.id]) continue;
        if (qit.cls === 'chat') {
          if (!rateHit_('chat_name_' +
                sha256Hex_(qit.title).substring(0, 16), 15, 60) ||
              !rateHit_('chat_all', 240, 60)) {
            return { rate: true };
          }
        } else if (!rateHit_('download_all', 240, 60)) {
          return { rate: true };
        }
      }

      if (valid.notice) {
        var notices = rows_(noticeSheet_());
        var latest = notices.length
          ? String(notices[notices.length - 1].text || '') : '';
        if (latest !== valid.notice) {
          noticeSheet_().appendRow([new Date(), valid.notice]);
          logUpdate_('📢 Notun notice deya hoyeche');
          pushes.push({ title: 'Notun notice',
            body: trunc_(valid.notice, 100), module: 'notices',
            image: '', id: 'notice:' + Date.now() });
        }
      }

      var saved = 0, updated = 0, skipped = 0;
      var contentSaved = 0, contentUpdated = 0;
      for (var i = 0; i < valid.items.length; i++) {
        var it = valid.items[i];
        var exRow = existing[it.id];
        if (it.cls !== 'content' && exRow) {
          var sameCls = it.cls === 'chat'
            ? isChatRow_(exRow.kind, exRow.type)
            : isDownloadRow_(exRow.kind, exRow.type);
          if (sameCls) { skipped++; continue; } // retry: ekbar-i thakbe
          // Namespace-e content row boshe ache — notun id diye alada
          // row, post kokhono overwrite hobe na (item 1).
          it.id = (it.cls === 'chat' ? 'chat:' : 'dl:') +
            Utilities.getUuid().replace(/-/g, '');
          it.inner.id = it.id;
          it.content = JSON.stringify(it.inner);
          exRow = null;
        }
        var row = [new Date(), it.id, it.kind, it.scope, it.title,
          it.type, it.content, it.date];
        if (exRow) {
          sh.getRange(exRow.row, 1, 1, row.length).setValues([row]);
          updated++;
          if (it.cls === 'content') contentUpdated++;
        } else {
          sh.appendRow(row);
          existing[it.id] = { row: sh.getLastRow(),
            kind: it.kind, type: it.type };
          saved++;
          if (it.cls === 'content') {
            contentSaved++;
            // Item 31: prottek notun post-er alada push joma rakho —
            // age sudhu prothom tar push jeto.
            if (PUSHABLE_TYPES_[it.type]) {
              var details = String(it.inner.details || it.inner.body ||
                it.inner.text || '');
              pushes.push({
                title: it.title || 'Notun notice',
                body: trunc_(details || it.title, 100),
                module: MODULE_BY_TYPE_[it.type] || '',
                image: photoThumbUrl_(it.inner.photoUrl),
                id: it.id });
            }
          }
        }
      }

      dedupeData_();
      pruneChat_();
      cleanupRows_();
      if (contentSaved > 0) {
        logUpdate_('🆕 ' + contentSaved + ' ti notun item eseche');
      }
      if (contentUpdated > 0) {
        logUpdate_('✏️ ' + contentUpdated + ' ti item update hoyeche');
      }
      return { saved: saved, updated: updated, skipped: skipped };
    });
    if (saveRes === null) return { ok: false, error: 'busy' };
    if (saveRes.conflict) return invalid_();
    if (saveRes.rate) return rateLimited_();

    // Push lock-er baire, prottek notun post-er jonno ekta kore.
    var pushSent = 0, pushFailed = 0;
    for (var pp = 0; pp < pushes.length; pp++) {
      try {
        var pr = sendPush_(pushes[pp].title, pushes[pp].body,
          pushes[pp].module, pushes[pp].image, pushes[pp].id);
        if (pr) {
          pushSent += pr.sent || 0;
          pushFailed += pr.failed || 0;
        }
      } catch (e) { /* push kokhono save noshto korbe na */ }
    }
    return { ok: true, saved: saveRes.saved, updated: saveRes.updated,
      skipped: saveRes.skipped, pushes: pushes.length,
      pushSent: pushSent, pushFailed: pushFailed };
  }

  return { ok: false, error: 'unknown action' };
}

// GET diye lekha: ?w= base64url(JSON) decode kore writeBody_ chalao.
// Payload size cap + malformed hole sanitized error (items 11, 32, 34).
function getWrite_(w) {
  var text = String(w || '');
  if (!text || text.length > 150000) return tooLarge_();
  if (!/^[A-Za-z0-9\-_]+={0,2}$/.test(text)) return invalid_();
  text = text.replace(/-/g, '+').replace(/_/g, '/');
  while (text.length % 4) text += '=';
  var body;
  try {
    var decoded = Utilities.newBlob(
      Utilities.base64Decode(text)).getDataAsString();
    if (decoded.length > 200000) return tooLarge_();
    body = JSON.parse(decoded);
  } catch (e) {
    return invalid_();
  }
  return writeBody_(body);
}

// Get/meta-r jonno Data row sajano: download row bad (item 19),
// duplicate id-r prothom tai (item 10), field cap (items 7, 19).
function publicItems_(vals) {
  var seen = {};
  var out = [];
  for (var i = 1; i < vals.length; i++) {
    var kind = String(vals[i][2] || ''), type = String(vals[i][5] || '');
    if (isDownloadRow_(kind, type)) continue;
    var id = trunc_(String(vals[i][1] || ''), 120);
    if (!id || seen[id]) continue;
    seen[id] = 1;
    out.push({
      id: id,
      kind: trunc_(kind, 40),
      scope: trunc_(String(vals[i][3] || ''), 100),
      title: trunc_(String(vals[i][4] || ''), 300),
      type: trunc_(type, 40),
      content: trunc_(String(vals[i][6] || ''), 50000),
      date: trunc_(String(vals[i][7] || ''), 50),
      _ts: new Date(vals[i][0]).getTime() || 0
    });
  }
  return out;
}

// ---------- Student app theke pora: doGet ----------
// ?action=ping  -> {ok:true, app:'satkhira-zoology-v1'}
// ?action=get   -> {ok:true, app, notice, items, updates, tokens,
//                   downloads:{total,full,update}, total, offset, limit,
//                   hasMore}  (download row items-e nei; ?limit=&offset=
//                   dile pagination, na dile ager moto sob item)
// ?action=meta  -> {ok:true, app, items:N, latest:<ms>, fp:<hash>,
//                   downloads:{...}} — fp sob returned type (chat shoho)
//                   + notice + updates fingerprint kore (item 33);
//                   purono client items/latest diyei kaj kore.
// ?action=checkpin&auth=<PIN> -> mille {ok:true, checked:true}
// ?w=<base64url JSON> -> lekha save kore {ok:true, saved:N}
// ?cb=<name> dile sob reply JSONP hoy: name({...});
// Ojana action-e error (item 34) — age chupchap get hoye jeto.
function doGet(e) {
  var cb = (e && e.parameter && e.parameter.cb) || '';
  try {
    var params = (e && e.parameter) || {};

    if (params.w) {
      return respond_(getWrite_(params.w), cb);
    }

    var action = params.action || 'get';
    if (action !== 'ping' && action !== 'get' && action !== 'meta' &&
        action !== 'checkpin') {
      return respond_({ ok: false, error: 'unknown action' }, cb);
    }

    if (action === 'ping') {
      return respond_({ ok: true, app: 'satkhira-zoology-v1' }, cb);
    }

    if (action === 'checkpin') {
      return respond_(authed_({ auth: params.auth || '' })
        ? { ok: true, checked: true, app: 'satkhira-zoology-v1' }
        : needAuth_(), cb);
    }

    // Chat prune + cleanup write lock-e; lock busy thakle prune bad
    // diyei pora cholbe (get kokhono atke thakbe na).
    withWriteLock_(2000, function () {
      pruneChat_();
      cleanupRows_();
      return true;
    });

    var dataVals = dataSheet_().getDataRange().getValues();
    var items = publicItems_(dataVals);
    var downloads = downloadSummary_(dataVals);
    delete downloads.rows;

    var noticeRows = rows_(noticeSheet_());
    var notice = noticeRows.length
      ? trunc_(String(noticeRows[noticeRows.length - 1].text || ''), 2000)
      : '';
    var noticeTs = noticeRows.length
      ? (new Date(noticeRows[noticeRows.length - 1].timestamp)
          .getTime() || 0)
      : 0;

    var updateRows = rows_(updatesSheet_());
    var updateTs = updateRows.length
      ? (new Date(updateRows[updateRows.length - 1].timestamp)
          .getTime() || 0)
      : 0;

    var latest = Math.max(noticeTs, updateTs);
    for (var li = 0; li < items.length; li++) {
      if (items[li]._ts > latest) latest = items[li]._ts;
    }

    if (action === 'meta') {
      // Item 33: fingerprint-e sob returned type-er prottek row
      // (id/kind/type/timestamp/title/content-hash) + notice + updates.
      // Download row get-e jay na bole fp-teo nei — oder aggregate
      // alada `downloads` field-e jay, tai download hole sob phone
      // ojotha puro pull kore na.
      var parts = items.map(function (it) {
        return [it.id, it.kind, it.type, it._ts, it.title,
          sha256Hex_(it.content)].join('|');
      });
      parts.push('notice|' + noticeTs + '|' + sha256Hex_(notice));
      parts.push('updates|' + updateRows.length + '|' + updateTs);
      return respond_({ ok: true, app: 'satkhira-zoology-v1',
        items: items.length, latest: latest,
        fp: sha256Hex_(parts.join('\n')),
        downloads: downloads }, cb);
    }

    // Pagination (item 34): limit/offset na dile ager moto sob item
    // (purono client), dile clamp kora page + total/hasMore.
    var total = items.length;
    var offset = parseInt(params.offset, 10);
    var limit = parseInt(params.limit, 10);
    if (isNaN(offset) || offset < 0) offset = 0;
    if (isNaN(limit) || limit <= 0) limit = total;
    if (limit > 500 && params.limit !== undefined) limit = 500;
    var page = items.slice(offset, offset + limit).map(function (it) {
      return { id: it.id, kind: it.kind, scope: it.scope,
        title: it.title, type: it.type, content: it.content,
        date: it.date };
    });

    var updates = updateRows.slice(-20).reverse()
      .map(function (r) {
        return { timestamp: trunc_(String(r.timestamp || ''), 50),
                 message: trunc_(String(r.message || ''), 500) };
      });

    // Token sonkha dedupe kore — token nije kokhono pathano hoy na.
    var tokenSeen = {};
    rows_(tokensSheet_()).forEach(function (r) {
      var t = String(r.token || '').trim();
      if (t) tokenSeen[t] = 1;
    });

    return respond_({ ok: true, app: 'satkhira-zoology-v1',
                      notice: notice,
                      items: page, updates: updates,
                      tokens: Object.keys(tokenSeen).length,
                      downloads: downloads,
                      total: total, offset: offset,
                      limit: page.length,
                      hasMore: offset + page.length < total }, cb);
  } catch (err) {
    // Item 34: error sanitize — vitore ki holo baire jabe na.
    return respond_({ ok: false, error: 'server error' }, cb);
  }
}

// ---------- Admin app theke pathano: doPost ----------
// action=save     -> {auth, notice, items:[...]} (download/chat record
//                    auth charai chole, type/id server force kore)
// action=chat|download -> {item:{...}} open record, type action theke
// action=announce -> {auth, message} Updates e log + push
// action=delete   -> {auth, id} row muche fele ('del' nam eo chole)
// action=token    -> {token, package} Tokens sheet e save kore
// action=testpush -> {auth, title, body} sob token e test push
// action=push_token -> {auth, fcmToken, title, body, module, id}
// action=checkpin -> {auth} mille {ok:true, checked:true}
// action=changesecret -> {auth: purono PIN, newSecret: notun PIN}
function doPost(e) {
  try {
    var contents = (e && e.postData && e.postData.contents) || '';
    if (contents.length > 1000000) return json_(tooLarge_());
    var body = {};
    if (contents) {
      try { body = JSON.parse(contents); } catch (err) {
        return json_(invalid_());
      }
    }
    return json_(writeBody_(body));
  } catch (err) {
    return json_({ ok: false, error: 'server error' });
  }
}
