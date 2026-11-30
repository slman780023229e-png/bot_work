import fs from 'fs'
import path from 'path'

const STATUS_DIR = './statuses'
const STATUS_FILE = './statuses/statuses.json'
try { if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true }) } catch {}
const cleanNum = (jid = '') => String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
const toJid = (s = '') => {
  s = String(s || '')
  if (s.includes('@')) return s
  return s + '@s.whatsapp.net'
}
const getQuotedSender = (m) => {
  return m.quoted?.sender || m.quoted?.participant || m.quoted?.key?.participant || m.msg?.contextInfo?.participant || m.message?.extendedTextMessage?.contextInfo?.participant || null
}

function loadList() {
  try {
    if (fs.existsSync(STATUS_FILE)) {
      const arr = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'))
      if (Array.isArray(arr)) return arr
    }
  } catch {}
  return []
}
function saveList(list) {
  try { fs.writeFileSync(STATUS_FILE, JSON.stringify(list)) } catch {}
  try { if (global.db?.data) global.db.data.statuses = list } catch {}
}
function getList() {
  try { if (global.db?.data?.statuses?.length) return global.db.data.statuses } catch {}
  const list = loadList()
  try { if (global.db?.data) global.db.data.statuses = list } catch {}
  return list
}

// تحميل قوي: يجرب 3 طرق
async function downloadStatus(conn, msg, content) {
  // الطريقة 1: الرسالة الأصلية كاملة
  try {
    const buf = await conn.downloadMediaMessage(msg)
    if (buf && buf.length > 100) return buf
  } catch (e) { console.log('[تحميل 1 فشل]', e.message) }
  // الطريقة 2: المحتوى المفكوك
  try {
    const buf = await conn.downloadMediaMessage({ ...msg, message: content })
    if (buf && buf.length > 100) return buf
  } catch (e) { console.log('[تحميل 2 فشل]', e.message) }
  // الطريقة 3: downloadContentFromMessage
  try {
    const { downloadContentFromMessage } = await import('@whiskeysockets/baileys')
    const type = Object.keys(content)[0]
    const stream = await downloadContentFromMessage(content[type], type.replace('Message', ''))
    let buf = Buffer.alloc(0)
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk])
    if (buf && buf.length > 100) return buf
  } catch (e) { console.log('[تحميل 3 فشل]', e.message) }
  return null
}

const seen = new Set()
let listenerOn = false
function install(conn) {
  if (!conn || listenerOn) return
  listenerOn = true
  conn.ev.on('messages.upsert', async ({ messages }) => {
    try {
      for (const msg of messages) {
        if (msg.key?.remoteJid !== 'status@broadcast') continue
        if (msg.key?.fromMe) continue
        if (!msg.message) continue
        const id = msg.key.id
        if (id && seen.has(id)) continue
        if (id) seen.add(id)
        if (seen.size > 500) seen.clear()

        let content = msg.message
        if (content.ephemeralMessage) content = content.ephemeralMessage.message || {}
        if (content.viewOnceMessage) content = content.viewOnceMessage.message || {}
        const type = Object.keys(content)[0] || ''
        const m = content[type] || {}
        const caption = m.caption || m.text || content.conversation || ''

        const sender = msg.key.participantPn || msg.key.participantAlt || msg.key.participant || ''
        const senderPn = msg.key.participantPn || ''
        const senderLid = msg.key.participant || ''
        const num = cleanNum(senderPn || sender)
        let name = msg.pushName || ''
        try {
          const n = await conn.getName(sender)
          if (n && n !== sender) name = n
        } catch {}
        if (!name) name = '+' + num

        const list = getList()
        const last = list[0]
        if (last && last.num === num && last.caption === caption && (Date.now() - last.time) < 5000) continue

        let file = `${num}_${Date.now()}.txt`
        let savedSize = 0
        if (type === 'imageMessage' || type === 'videoMessage' || type === 'audioMessage' || type === 'stickerMessage') {
          const buf = await downloadStatus(conn, msg, content)
          if (buf) {
            const ext = type === 'imageMessage' ? 'jpg' : type === 'videoMessage' ? 'mp4' : type === 'audioMessage' ? 'mp3' : 'webp'
            file = `${num}_${Date.now()}.${ext}`
            fs.writeFileSync(path.join(STATUS_DIR, file), buf)
            savedSize = buf.length
            console.log(`[حالة جديدة] ${name} - ${ext} - ${buf.length} بايت`)
          } else {
            fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'نص')
            console.log(`[حالة جديدة] ${name} - فشل تحميل الميديا، حفظنا كلام بس`)
          }
        } else {
          fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'نص')
        }

        list.unshift({ num, sender, senderPn, senderLid, name, type, caption, file, size: savedSize, time: Date.now(), timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' }) })
        if (list.length > 100) {
          const removed = list.splice(100)
          removed.forEach(s => { try { fs.unlinkSync(path.join(STATUS_DIR, s.file)) } catch {} })
        }
        saveList(list)
      }
    } catch (e) { console.log('[حالات خطأ]', e.message) }
  })
}

let handler = async (m, { conn, command, text }) => {
  install(conn)
  const cmd = String(command || '').replace(/_/g, ' ').trim().toLowerCase()
  const arg = String(text || '').trim()

  const getTarget = () => {
    const q = getQuotedSender(m)
    if (q) return q
    if (m.mentionedJid?.length) return m.mentionedJid[0]
    if (m.chat && m.chat.endsWith('@s.whatsapp.net')) return m.chat
    return null
  }
  const matchPerson = (list, target) => {
    if (!target) return []
    const tn = cleanNum(target)
    return list.filter(x => x.sender === target || x.senderPn === target || x.senderLid === target || cleanNum(x.sender) === tn || cleanNum(x.senderPn) === tn || cleanNum(x.senderLid) === tn || x.num === tn)
  }
  const sendOne = async (s) => {
    const fp = path.join(STATUS_DIR, s.file)
    if (!fs.existsSync(fp)) return m.reply('❌ الملف انحذف.')
    const jid = toJid(s.senderPn || s.sender)
    const cap = `📸 *ستوري*\n\n👤 صاحب الستوري: @${cleanNum(jid)}\n📞 رقمه: +${s.num}\n📛 اسمه: ${s.name}\n🕒 الوقت: ${s.timeStr}\n💬 الكلام: ${s.caption || 'صورة بدون كلام'}`
    // مهم: نتأكد ان الملف صورة / فيديو فعلا، مو txt
    if (s.file.endsWith('.jpg')) return conn.sendMessage(m.chat, { image: fs.readFileSync(fp), caption: cap, mentions: [jid] }, { quoted: m })
    if (s.file.endsWith('.mp4')) return conn.sendMessage(m.chat, { video: fs.readFileSync(fp), caption: cap, mimetype: 'video/mp4', mentions: [jid] }, { quoted: m })
    if (s.file.endsWith('.mp3')) return conn.sendMessage(m.chat, { audio: fs.readFileSync(fp), mimetype: 'audio/mp4', ptt: false }, { quoted: m })
    if (s.file.endsWith('.webp')) return conn.sendMessage(m.chat, { sticker: fs.readFileSync(fp) }, { quoted: m })
    return conn.sendMessage(m.chat, { text: cap + '\n\n⚠️ هذي الستوري كانت نص بس، ما كان فيها صورة', mentions: [jid] }, { quoted: m })
  }

  if (cmd === 'مسح حاله' || cmd === 'مسح حالة' || cmd === 'مسح حالات' || cmd === 'مسح') {
    const list = getList()
    if (!list.length) return m.reply('❌ ما فيه حالات عشان امسحها.')
    if (!arg || arg === 'الكل' || arg === 'كل' || arg.toLowerCase() === 'all') {
      list.forEach(s => { try { fs.unlinkSync(path.join(STATUS_DIR, s.file)) } catch {} })
      saveList([])
      return m.reply('✅ تم مسح كل الحالات (الكل)')
    }
    const n = parseInt(arg)
    if (isNaN(n) || n < 1 || n > list.length) return m.reply(`❌ اكتب رقم صحيح.\nمثال: *مسح_حاله 1*\nأو: *مسح_حاله الكل*\n\nعندك ${list.length} حالة`)
    const removed = list.splice(n - 1, 1)[0]
    try { fs.unlinkSync(path.join(STATUS_DIR, removed.file)) } catch {}
    saveList(list)
    return m.reply(`✅ تم مسح ستوري رقم ${n}\n👤 صاحبها: ${removed.name}\n📞 +${removed.num}`)
  }

  if (cmd === 'ستوري') {
    const list = getList()
    if (!list.length) return m.reply('❌ ما عندي أي ستوري.\nاكتب *حالات* أول شي')
    const n = parseInt(arg)
    if (!isNaN(n) && n >= 1 && n <= list.length) return sendOne(list[n - 1])
    const target = getTarget()
    if (target) {
      const mine = matchPerson(list, target)
      if (!mine.length) return m.reply('❌ هذا الشخص ما عنده ستوري عندي.\nجرب اكتب *حالات* وشوف مين منزل ستوري')
      return sendOne(mine[0])
    }
    return m.reply('❌ اكتب *ستوري 1*\nأو رد على رسالة الشخص واكتب *ستوري*')
  }

  const list = getList()
  if (!list.length) return m.reply('❌ للحين ما نزلت أي حالة.')
  const isReply = !!getQuotedSender(m) || !!m.mentionedJid?.length
  const target = getTarget()
  if (isReply && target) {
    const mine = matchPerson(list, target)
    if (!mine.length) return m.reply('❌ هذا الشخص ما عنده ستوري عندي.')
    let txt = `*📸 ستوريات ${mine[0].name} (${mine.length})*\n\n`
    mine.slice(0, 10).forEach((s, i) => {
      const icon = s.file.endsWith('.jpg') ? '🖼️' : s.file.endsWith('.mp4') ? '🎥' : '💬'
      txt += `*${i+1}.* ${icon} @${cleanNum(toJid(s.senderPn || s.sender))}\n   📞 +${s.num} | 🕒 ${s.timeStr}\n   💬 ${(s.caption || 'بدون كلام').slice(0, 30)}\n\n`
    })
    txt += `رد على رسالته واكتب *ستوري* عشان يجيب آخر ستوري له`
    return conn.sendMessage(m.chat, { text: txt, mentions: [toJid(mine[0].senderPn || mine[0].sender)] }, { quoted: m })
  }

  let txt = `*📸 الحالات (${list.length})*\n\n`
  list.slice(0, 20).forEach((s, i) => {
    const icon = s.file.endsWith('.jpg') ? '🖼️' : s.file.endsWith('.mp4') ? '🎥' : '💬'
    txt += `*${i+1}.* ${icon} ${s.name}\n   👤 @${cleanNum(toJid(s.senderPn || s.sender))}\n   📞 +${s.num} | 🕒 ${s.timeStr}\n   💬 ${(s.caption || 'بدون كلام').slice(0, 30)}\n\n`
  })
  txt += `لعرض ستوري اكتب: *ستوري 1*\nأو رد على رسالة أي شخص واكتب: *ستوري*\nلمسح واحد: *مسح_حاله 1*\nلمسح الكل: *مسح_حاله الكل*`
  const mentions = list.slice(0, 20).map(s => toJid(s.senderPn || s.sender))
  return conn.sendMessage(m.chat, { text: txt, mentions }, { quoted: m })
}

handler.help = ['حالات', 'ستوري', 'مسح_حاله']
handler.tags = ['all']
handler.command = /^(حالات|ستوري|مسح_حاله|مسح_حالة|مسح_حالات|مسح)$/i
export default handler