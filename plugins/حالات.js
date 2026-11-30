// plugins/حالات.js - متوافق 100% مع @whiskeysockets/baileys@7.0.0-rc14
import fs from 'fs'
import path from 'path'
import { downloadContentFromMessage, getContentType } from '@whiskeysockets/baileys'

const STATUS_DIR = './statuses'
const STATUS_FILE = './statuses/statuses.json'
try { if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true }) } catch {}

// ✦ في rc14 - PN يجي في participantAlt / remoteJidAlt، مو participantPn
const getPn = (msg) => {
  const k = msg?.key || {}
  return k.participantPn || k.participantAlt || k.remoteJidAlt || ''
}
const getLid = (msg) => msg?.key?.participant || ''
const cleanPn = (v = '') => String(v || '').split(':')[0].split('@')[0].replace(/[^0-9]/g, '')
const toJid = (s = '') => String(s || '').includes('@') ? String(s) : cleanPn(s) + '@s.whatsapp.net'
const getQuotedSender = (m) => m.quoted?.sender || m.quoted?.participant || m.quoted?.key?.participant || m.msg?.contextInfo?.participant || m.message?.extendedTextMessage?.contextInfo?.participant || null

async function react(conn, m, emoji) { try { await conn.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {} }
const box = (lines) => `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n${lines}\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`

function loadList() { try { if (fs.existsSync(STATUS_FILE)) { const a = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8')); if (Array.isArray(a)) return a } } catch {} return [] }
function saveList(l) { try { fs.writeFileSync(STATUS_FILE, JSON.stringify(l)) } catch {} }
function getList() { return loadList() }

function unwrap(c) {
  let x = c || {}
  for (let i = 0; i < 5; i++) {
    if (x.ephemeralMessage) x = x.ephemeralMessage.message || {}
    else if (x.viewOnceMessage) x = x.viewOnceMessage.message || {}
    else if (x.viewOnceMessageV2) x = x.viewOnceMessageV2.message || {}
    else if (x.viewOnceMessageV2Extension) x = x.viewOnceMessageV2Extension.message || {}
    else break
  }
  return x
}

// ✦ تحميل مخصص لـ rc14
async function downloadStatusRc14(conn, msg, m, mediaType) {
  // logger حق rc14 - لازم يكون موجود
  const logger = conn.logger || { child: () => ({ info: () => {}, error: () => {}, debug: () => {}, warn: () => {}, trace: () => {} }), info: () => {}, error: () => {} }

  // 1 - downloadMediaMessage - الطريقة الرسمية في rc14
  try {
    const buf = await conn.downloadMediaMessage(msg)
    if (buf && buf.length > 100) return buf
    console.log('[rc14] downloadMediaMessage فاضي:', buf?.length)
  } catch (e) { console.log('[rc14] downloadMediaMessage فشل:', e.message) }

  // 2 - downloadContentFromMessage - في rc14 لازم logger + reuploadRequest
  try {
    console.log('[rc14] downloadContentFromMessage | mediaKey:', !!m.mediaKey, 'directPath:', !!m.directPath, 'url:', !!m.url)
    const stream = await downloadContentFromMessage(m, mediaType, {
      logger: logger.child ? logger.child({}) : logger,
      reuploadRequest: conn.updateMediaMessage || conn.reuploadRequest || (async () => { throw new Error('no reupload in rc14') })
    })
    let buf = Buffer.alloc(0)
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk])
    if (buf && buf.length > 100) return buf
    console.log('[rc14] downloadContentFromMessage فاضي:', buf?.length)
  } catch (e) { console.log('[rc14] downloadContentFromMessage فشل:', e.message) }

  return null
}

async function saveStatus(conn, msg) {
  try {
    if (msg.key?.remoteJid !== 'status@broadcast') return
    if (msg.key?.fromMe) return
    if (!msg.message) return

    let content = unwrap(msg.message)
    // ✦ في rc14 نستخدم getContentType
    let type = ''
    try { type = getContentType(content) || Object.keys(content)[0] || '' } catch { type = Object.keys(content)[0] || '' }

    let m = content[type] || {}
    let caption = ''
    if (type === 'conversation') { caption = content.conversation || ''; m = { text: caption } }
    else if (type === 'extendedTextMessage') caption = m.text || ''
    else caption = m.caption || m.text || content.conversation || ''

    const senderPn = getPn(msg)
    const senderLid = getLid(msg)
    const sender = senderPn || senderLid
    const num = cleanPn(senderPn || senderLid)
    let name = msg.pushName || ''
    try { const n = await conn.getName(sender); if (n && n !== sender) name = n } catch {}
    if (!name) name = '+' + num

    console.log(`[ستوري rc14] ${name} | نوع: ${type} | PN: ${senderPn} | LID: ${senderLid}`)

    const list = getList()
    const last = list[0]
    if (last && last.num === num && last.caption === caption && (Date.now() - last.time) < 5000) return

    let file = `${num}_${Date.now()}.txt`
    let savedSize = 0

    if (type === 'imageMessage' || type === 'videoMessage' || type === 'audioMessage' || type === 'stickerMessage') {
      const mediaType = type.replace('Message', '')
      const buf = await downloadStatusRc14(conn, msg, m, mediaType)
      if (buf) {
        const ext = type === 'imageMessage' ? 'jpg' : type === 'videoMessage' ? 'mp4' : type === 'audioMessage' ? 'mp3' : 'webp'
        file = `${num}_${Date.now()}.${ext}`
        fs.writeFileSync(path.join(STATUS_DIR, file), buf)
        savedSize = buf.length
        console.log(`[حالة جديدة] ${name} - ${ext} - ${buf.length} بايت ✅`)
      } else {
        fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'نص')
        console.log(`[حالة جديدة] ${name} - ❌ فشل تحميل الميديا في rc14`)
      }
    } else {
      fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'ستوري كتابة')
    }

    list.unshift({ num, sender, senderPn, senderLid, name, type, caption, file, size: savedSize, time: Date.now(), timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' }) })
    if (list.length > 100) { const r = list.splice(100); r.forEach(s => { try { fs.unlinkSync(path.join(STATUS_DIR, s.file)) } catch {} }) }
    saveList(list)
  } catch (e) { console.log('[حالات خطأ]', e.message) }
}

let handler = async (m, { conn, command, text }) => {
  const cmd = String(command || '').replace(/_/g, ' ').trim().toLowerCase()
  const arg = String(text || '').trim()
  const getTarget = () => { const q = getQuotedSender(m); if (q) return q; if (m.mentionedJid?.length) return m.mentionedJid[0]; if (m.chat?.endsWith('@s.whatsapp.net')) return m.chat; return null }
  const matchPerson = (list, target) => { if (!target) return []; const tn = cleanPn(target); return list.filter(x => x.sender === target || x.senderPn === target || x.senderLid === target || cleanPn(x.sender) === tn || cleanPn(x.senderPn) === tn || cleanPn(x.senderLid) === tn || x.num === tn) }
  const sendOne = async (s) => {
    const fp = path.join(STATUS_DIR, s.file)
    if (!fs.existsSync(fp)) { await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *الملف انحذف.*`)) }
    // ✦ في rc14 المنشن لازم LID
    const jid = s.senderLid || toJid(s.senderPn || s.sender)
    const isTextStory = s.type === 'conversation' || s.type === 'extendedTextMessage' || s.file.endsWith('.txt')
    const capText = isTextStory ? (s.caption || 'ستوري كتابة') : (s.caption || 'صورة بدون كلام')
    const cap = `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n*┃* 📸 *ستوري*\n*┃*\n*┃* 👤 *صاحب الستوري:* @${cleanPn(s.senderLid || s.senderPn)}\n*┃* 📞 *رقمه:* +${s.num}\n*┃* 📛 *اسمه:* ${s.name}\n*┃* 🕒 *الوقت:* ${s.timeStr}\n*┃* 💬 *الكلام:* ${capText}\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`
    if (s.file.endsWith('.jpg')) return conn.sendMessage(m.chat, { image: fs.readFileSync(fp), caption: cap, mentions: [jid] }, { quoted: m })
    if (s.file.endsWith('.mp4')) return conn.sendMessage(m.chat, { video: fs.readFileSync(fp), caption: cap, mimetype: 'video/mp4', mentions: [jid] }, { quoted: m })
    if (s.file.endsWith('.mp3')) return conn.sendMessage(m.chat, { audio: fs.readFileSync(fp), mimetype: 'audio/mp4', ptt: false }, { quoted: m })
    if (s.file.endsWith('.webp')) return conn.sendMessage(m.chat, { sticker: fs.readFileSync(fp) }, { quoted: m })
    if (isTextStory) return conn.sendMessage(m.chat, { text: cap, mentions: [jid] }, { quoted: m })
    return conn.sendMessage(m.chat, { text: cap + '\n\n⚠️ فشل تحميل الصورة / الفيديو وقت نزول الستوري', mentions: [jid] }, { quoted: m })
  }

  if (cmd === 'مسح حاله' || cmd === 'مسح حالة' || cmd === 'مسح حالات' || cmd === 'مسح') {
    const list = getList()
    if (!list.length) { await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *ما فيه حالات عشان امسحها.* 📸`)) }
    if (!arg || arg === 'الكل' || arg === 'كل' || arg.toLowerCase() === 'all') { list.forEach(s => { try { fs.unlinkSync(path.join(STATUS_DIR, s.file)) } catch {} }); saveList([]); await react(conn, m, '🗑️'); return m.reply(box(`*┃* 🗑️ *تم مسح كل الحالات (الكل)* 📸\n*┃* ✅ *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`)) }
    const n = parseInt(arg); if (isNaN(n) || n < 1 || n > list.length) { await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *اكتب رقم صحيح.*\n*┃*\n*┃* مثال: *مسح_حاله 1*\n*┃* أو: *مسح_حاله الكل*\n*┃*\n*┃* عندك ${list.length} حالة`)) }
    const removed = list.splice(n - 1, 1)[0]; try { fs.unlinkSync(path.join(STATUS_DIR, removed.file)) } catch {}; saveList(list); await react(conn, m, '✅'); return m.reply(box(`*┃* ✅ *تم مسح ستوري رقم ${n}* 🗑️\n*┃* 👤 *صاحبها:* ${removed.name}\n*┃* 📞 *+${removed.num}*`))
  }

  if (cmd === 'ستوري') {
    const list = getList()
    if (!list.length) { await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *ما عندي أي ستوري.* 📸\n*┃* اكتب *حالات* أول شي`)) }
    const n = parseInt(arg); if (!isNaN(n) && n >= 1 && n <= list.length) { await react(conn, m, '📸'); return sendOne(list[n - 1]) }
    const target = getTarget(); if (target) { const mine = matchPerson(list, target); if (!mine.length) { await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *هذا الشخص ما عنده ستوري عندي.*`)) } await react(conn, m, '📸'); return sendOne(mine[0]) }
    await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *اكتب ستوري 1*\n*┃* أو رد على رسالة الشخص واكتب *ستوري*`))
  }

  const list = getList()
  if (!list.length) { await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *للحين ما نزلت أي حالة.* 📸`)) }
  await react(conn, m, '📸')
  const isReply = !!getQuotedSender(m) || !!m.mentionedJid?.length
  const target = getTarget()
  if (isReply && target) {
    const mine = matchPerson(list, target); if (!mine.length) { await react(conn, m, '❌'); return m.reply(box(`*┃* ❌ *هذا الشخص ما عنده ستوري عندي.*`)) }
    let txt = `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n*┃* 📸 *ستوريات ${mine[0].name} (${mine.length})*\n*┃*\n`
    mine.slice(0, 10).forEach((s, i) => { const icon = s.file.endsWith('.jpg') ? '🖼️' : s.file.endsWith('.mp4') ? '🎥' : s.type === 'conversation' ? '✍️' : '💬'; txt += `*┃* *${i+1}.* ${icon} @${cleanPn(s.senderLid || s.senderPn)}\n*┃*    📞 +${s.num} | 🕒 ${s.timeStr}\n*┃*    💬 ${(s.caption || 'بدون كلام').slice(0, 30)}\n*┃*\n` })
    txt += `*┃* رد على رسالته واكتب *ستوري* عشان يجيب آخر ستوري له\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`
    return conn.sendMessage(m.chat, { text: txt, mentions: [mine[0].senderLid || toJid(mine[0].senderPn || mine[0].sender)] }, { quoted: m })
  }
  let txt = `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n*┃* 📸 *الحالات (${list.length})*\n*┃*\n`
  list.slice(0, 20).forEach((s, i) => { const icon = s.file.endsWith('.jpg') ? '🖼️' : s.file.endsWith('.mp4') ? '🎥' : s.type === 'conversation' ? '✍️' : '💬'; txt += `*┃* *${i+1}.* ${icon} ${s.name}\n*┃*    👤 @${cleanPn(s.senderLid || s.senderPn)}\n*┃*    📞 +${s.num} | 🕒 ${s.timeStr}\n*┃*    💬 ${(s.caption || 'بدون كلام').slice(0, 30)}\n*┃*\n` })
  txt += `*┃* لعرض ستوري اكتب: *ستوري 1*\n*┃* أو رد على رسالة أي شخص واكتب: *ستوري*\n*┃* لمسح واحد: *مسح_حاله 1*\n*┃* لمسح الكل: *مسح_حاله الكل*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`
  const mentions = list.slice(0, 20).map(s => s.senderLid || toJid(s.senderPn || s.sender))
  return conn.sendMessage(m.chat, { text: txt, mentions }, { quoted: m })
}

// ✦ المستمع العام - يشتغل من handler.js
handler.onUpsert = async ({ conn, messages }) => {
  for (const msg of messages || []) await saveStatus(conn, msg)
}

handler.help = ['حالات', 'ستوري', 'مسح_حاله']
handler.tags = ['tools']
handler.command = /^(حالات|ستوري|مسح_حاله|مسح_حالة|مسح_حالات|مسح)$/i
export default handler