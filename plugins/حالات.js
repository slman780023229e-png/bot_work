import fs from 'fs'
import path from 'path'

const STATUS_DIR = './statuses'
const STATUS_FILE = './statuses/statuses.json'
try { if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true }) } catch {}

// ✦ تنظيف صح - PN لحاله، LID لحاله
const cleanPn = (v = '') => String(v || '').split(':')[0].split('@')[0].replace(/[^0-9]/g, '')
const cleanNum = cleanPn
const toJid = (s = '') => {
  s = String(s || '')
  if (s.includes('@')) return s
  return cleanPn(s) + '@s.whatsapp.net'
}
const getQuotedSender = (m) => {
  return m.quoted?.sender || m.quoted?.participant || m.quoted?.key?.participant || m.msg?.contextInfo?.participant || m.message?.extendedTextMessage?.contextInfo?.participant || null
}

async function react(conn, m, emoji) {
  try { await conn.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}
const box = (lines) => `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n${lines}\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`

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
  const list = loadList()
  try { if (global.db?.data) global.db.data.statuses = list } catch {}
  return list
}

function unwrap(content) {
  let c = content || {}
  for (let i = 0; i < 5; i++) {
    if (c.ephemeralMessage) c = c.ephemeralMessage.message || {}
    else if (c.viewOnceMessage) c = c.viewOnceMessage.message || {}
    else if (c.viewOnceMessageV2) c = c.viewOnceMessageV2.message || {}
    else if (c.viewOnceMessageV2Extension) c = c.viewOnceMessageV2Extension.message || {}
    else break
  }
  return c
}

// ✦ أهم تعديل - نصلح الـ key قبل التحميل
async function downloadStatus(conn, msg, content, m) {
  // ننسخ الرسالة ونحط participant = PN الصح، مو LID
  const pn = msg.key?.participantPn || msg.key?.participantAlt || ''
  const fixedMsg = {
    ...msg,
    key: {
      ...msg.key,
      remoteJid: 'status@broadcast',
      // ✦ هنا كان الغلط - لازم participant يكون PN عشان يفك تشفير الميديا
      participant: pn ? cleanPn(pn) + '@s.whatsapp.net' : msg.key.participant,
      participantPn: pn,
    }
  }

  // 1 - بالرسالة المصلحة
  try {
    const buf = await conn.downloadMediaMessage(fixedMsg)
    if (buf && buf.length > 100) return buf
    console.log('[تحميل] المصلحة فاضية:', buf?.length)
  } catch (e) { console.log('[تحميل المصلحة فشل]', e.message) }

  // 2 - بالرسالة الأصلية
  try {
    const buf = await conn.downloadMediaMessage(msg)
    if (buf && buf.length > 100) return buf
  } catch (e) { console.log('[تحميل الأصلية فشل]', e.message) }

  // 3 - مباشرة من المحتوى
  try {
    const { downloadContentFromMessage } = await import('@whiskeysockets/baileys')
    const type = Object.keys(content)[0]
    const mediaType = type.replace('Message', '')
    console.log('[تحميل] نوع:', mediaType, 'mediaKey موجود؟', !!m.mediaKey, 'url موجود؟', !!m.url, 'directPath موجود؟', !!m.directPath)
    const stream = await downloadContentFromMessage(m, mediaType)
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
  console.log('[حالات] ✅ مستمع الستوريات شغال')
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

        let content = unwrap(msg.message)
        const type = Object.keys(content)[0] || ''

        // ✦ ستوري الكتابة - هنا كان الغلط
        let m = content[type] || {}
        let caption = ''
        if (type === 'conversation') {
          caption = content.conversation || ''
          m = { text: caption }
        } else if (type === 'extendedTextMessage') {
          caption = m.text || ''
        } else {
          caption = m.caption || m.text || content.conversation || ''
        }

        const sender = msg.key.participantPn || msg.key.participantAlt || msg.key.participant || ''
        const senderPn = msg.key.participantPn || ''
        const senderLid = msg.key.participant || ''
        const num = cleanPn(senderPn || sender)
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
          const buf = await downloadStatus(conn, msg, content, m)
          if (buf) {
            const ext = type === 'imageMessage' ? 'jpg' : type === 'videoMessage' ? 'mp4' : type === 'audioMessage' ? 'mp3' : 'webp'
            file = `${num}_${Date.now()}.${ext}`
            fs.writeFileSync(path.join(STATUS_DIR, file), buf)
            savedSize = buf.length
            console.log(`[حالة جديدة] ${name} - ${ext} - ${buf.length} بايت ✅`)
          } else {
            fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'نص')
            console.log(`[حالة جديدة] ${name} - ❌ فشل تحميل الميديا`)
          }
        } else {
          // ✦ كتابة - نحفظ الكلام الصح مو كلمة "نص"
          fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'ستوري كتابة بدون كلام')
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
    const tn = cleanPn(target)
    return list.filter(x => x.sender === target || x.senderPn === target || x.senderLid === target || cleanPn(x.sender) === tn || cleanPn(x.senderPn) === tn || cleanPn(x.senderLid) === tn || x.num === tn)
  }
  const sendOne = async (s) => {
    const fp = path.join(STATUS_DIR, s.file)
    if (!fs.existsSync(fp)) {
      await react(conn, m, '❌')
      return m.reply(box(`*┃* ❌ *الملف انحذف.*`))
    }
    const jid = toJid(s.senderPn || s.sender)
    // ✦ لو ستوري كتابة، نعرض الكلام نفسه، مو "صورة بدون كلام"
    const isTextStory = s.type === 'conversation' || s.type === 'extendedTextMessage' || s.file.endsWith('.txt')
    const capText = isTextStory ? (s.caption || 'ستوري كتابة') : (s.caption || 'صورة بدون كلام')
    const cap = `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n*┃* 📸 *ستوري*\n*┃*\n*┃* 👤 *صاحب الستوري:* @${cleanPn(jid)}\n*┃* 📞 *رقمه:* +${s.num}\n*┃* 📛 *اسمه:* ${s.name}\n*┃* 🕒 *الوقت:* ${s.timeStr}\n*┃* 💬 *الكلام:* ${capText}\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`
    if (s.file.endsWith('.jpg')) return conn.sendMessage(m.chat, { image: fs.readFileSync(fp), caption: cap, mentions: [jid] }, { quoted: m })
    if (s.file.endsWith('.mp4')) return conn.sendMessage(m.chat, { video: fs.readFileSync(fp), caption: cap, mimetype: 'video/mp4', mentions: [jid] }, { quoted: m })
    if (s.file.endsWith('.mp3')) return conn.sendMessage(m.chat, { audio: fs.readFileSync(fp), mimetype: 'audio/mp4', ptt: false }, { quoted: m })
    if (s.file.endsWith('.webp')) return conn.sendMessage(m.chat, { sticker: fs.readFileSync(fp) }, { quoted: m })
    // ✦ ستوري كتابة - نرسلها كنص عادي، مو خطأ
    if (isTextStory) return conn.sendMessage(m.chat, { text: cap, mentions: [jid] }, { quoted: m })
    return conn.sendMessage(m.chat, { text: cap + '\n\n⚠️ فشل تحميل الصورة / الفيديو وقت نزول الستوري، انحفظت كلام بس.\nجرب امسحها وانزل ستوري جديدة', mentions: [jid] }, { quoted: m })
  }

  if (cmd === 'مسح حاله' || cmd === 'مسح حالة' || cmd === 'مسح حالات' || cmd === 'مسح') {
    const list = getList()
    if (!list.length) {
      await react(conn, m, '❌')
      return m.reply(box(`*┃* ❌ *ما فيه حالات عشان امسحها.* 📸`))
    }
    if (!arg || arg === 'الكل' || arg === 'كل' || arg.toLowerCase() === 'all') {
      list.forEach(s => { try { fs.unlinkSync(path.join(STATUS_DIR, s.file)) } catch {} })
      saveList([])
      await react(conn, m, '🗑️')
      return m.reply(box(`*┃* 🗑️ *تم مسح كل الحالات (الكل)* 📸\n*┃* ✅ *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`))
    }
    const n = parseInt(arg)
    if (isNaN(n) || n < 1 || n > list.length) {
      await react(conn, m, '❌')
      return m.reply(box(`*┃* ❌ *اكتب رقم صحيح.*\n*┃*\n*┃* مثال: *مسح_حاله 1*\n*┃* أو: *مسح_حاله الكل*\n*┃*\n*┃* عندك ${list.length} حالة`))
    }
    const removed = list.splice(n - 1, 1)[0]
    try { fs.unlinkSync(path.join(STATUS_DIR, removed.file)) } catch {}
    saveList(list)
    await react(conn, m, '✅')
    return m.reply(box(`*┃* ✅ *تم مسح ستوري رقم ${n}* 🗑️\n*┃* 👤 *صاحبها:* ${removed.name}\n*┃* 📞 *+${removed.num}*`))
  }

  if (cmd === 'ستوري') {
    const list = getList()
    if (!list.length) {
      await react(conn, m, '❌')
      return m.reply(box(`*┃* ❌ *ما عندي أي ستوري.* 📸\n*┃* اكتب *حالات* أول شي`))
    }
    const n = parseInt(arg)
    if (!isNaN(n) && n >= 1 && n <= list.length) {
      await react(conn, m, '📸')
      return sendOne(list[n - 1])
    }
    const target = getTarget()
    if (target) {
      const mine = matchPerson(list, target)
      if (!mine.length) {
        await react(conn, m, '❌')
        return m.reply(box(`*┃* ❌ *هذا الشخص ما عنده ستوري عندي.*\n*┃* جرب اكتب *حالات* وشوف مين منزل ستوري`))
      }
      await react(conn, m, '📸')
      return sendOne(mine[0])
    }
    await react(conn, m, '❌')
    return m.reply(box(`*┃* ❌ *اكتب ستوري 1*\n*┃* أو رد على رسالة الشخص واكتب *ستوري*`))
  }

  const list = getList()
  if (!list.length) {
    await react(conn, m, '❌')
    return m.reply(box(`*┃* ❌ *للحين ما نزلت أي حالة.* 📸`))
  }
  await react(conn, m, '📸')

  const isReply = !!getQuotedSender(m) || !!m.mentionedJid?.length
  const target = getTarget()
  if (isReply && target) {
    const mine = matchPerson(list, target)
    if (!mine.length) {
      await react(conn, m, '❌')
      return m.reply(box(`*┃* ❌ *هذا الشخص ما عنده ستوري عندي.*`))
    }
    let txt = `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n*┃* 📸 *ستوريات ${mine[0].name} (${mine.length})*\n*┃*\n`
    mine.slice(0, 10).forEach((s, i) => {
      const icon = s.file.endsWith('.jpg') ? '🖼️' : s.file.endsWith('.mp4') ? '🎥' : s.type === 'conversation' || s.type === 'extendedTextMessage' ? '✍️' : '💬'
      txt += `*┃* *${i+1}.* ${icon} @${cleanPn(toJid(s.senderPn || s.sender))}\n*┃*    📞 +${s.num} | 🕒 ${s.timeStr}\n*┃*    💬 ${(s.caption || 'بدون كلام').slice(0, 30)}\n*┃*\n`
    })
    txt += `*┃* رد على رسالته واكتب *ستوري* عشان يجيب آخر ستوري له\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`
    return conn.sendMessage(m.chat, { text: txt, mentions: [toJid(mine[0].senderPn || mine[0].sender)] }, { quoted: m })
  }

  let txt = `*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*\n*┃* 📸 *الحالات (${list.length})*\n*┃*\n`
  list.slice(0, 20).forEach((s, i) => {
    const icon = s.file.endsWith('.jpg') ? '🖼️' : s.file.endsWith('.mp4') ? '🎥' : s.type === 'conversation' || s.type === 'extendedTextMessage' ? '✍️' : '💬'
    txt += `*┃* *${i+1}.* ${icon} ${s.name}\n*┃*    👤 @${cleanPn(toJid(s.senderPn || s.sender))}\n*┃*    📞 +${s.num} | 🕒 ${s.timeStr}\n*┃*    💬 ${(s.caption || 'بدون كلام').slice(0, 30)}\n*┃*\n`
  })
  txt += `*┃* لعرض ستوري اكتب: *ستوري 1*\n*┃* أو رد على رسالة أي شخص واكتب: *ستوري*\n*┃* لمسح واحد: *مسح_حاله 1*\n*┃* لمسح الكل: *مسح_حاله الكل*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n*◇❐ ═━━╾ 📸 ╼━━═ ❐◇*`
  const mentions = list.slice(0, 20).map(s => toJid(s.senderPn || s.sender))
  return conn.sendMessage(m.chat, { text: txt, mentions }, { quoted: m })
}

handler.all = async (m, { conn }) => {
  install(conn)
  return
}

handler.help = ['حالات', 'ستوري', 'مسح_حاله']
handler.tags = ['tools']
handler.command = /^(حالات|ستوري|مسح_حاله|مسح_حالة|مسح_حالات|مسح)$/i
export default handler