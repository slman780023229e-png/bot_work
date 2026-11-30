import fs from 'fs'
import path from 'path'

const STATUS_DIR = './statuses'
try { if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true }) } catch {}
const cleanNum = (jid = '') => String(jid || '').split(':')[0].replace(/[^0-9]/g, '')

function getList() {
  try {
    if (!global.db?.data?.statuses) {
      if (global.db?.data) global.db.data.statuses = []
      else return []
    }
    return global.db.data.statuses
  } catch { return [] }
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

        let content = msg.message
        if (content.ephemeralMessage) content = content.ephemeralMessage.message || {}
        if (content.viewOnceMessage) content = content.viewOnceMessage.message || {}
        const type = Object.keys(content)[0] || ''
        const m = content[type] || {}
        const caption = m.caption || m.text || content.conversation || ''

        const sender = msg.key.participantPn || msg.key.participantAlt || msg.key.participant || ''
        const num = cleanNum(sender)
        if (!num) continue

        const list = getList()
        const last = list[0]
        if (last && last.num === num && last.caption === caption && (Date.now() - last.time) < 5000) continue

        let file = `${num}_${Date.now()}.txt`
        try {
          if (type === 'imageMessage' || type === 'videoMessage') {
            const buf = await conn.downloadMediaMessage({ ...msg, message: content })
            if (buf && buf.length > 100) {
              file = `${num}_${Date.now()}.${type === 'imageMessage' ? 'jpg' : 'mp4'}`
              fs.writeFileSync(path.join(STATUS_DIR, file), buf)
            } else {
              fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'نص')
            }
          } else {
            fs.writeFileSync(path.join(STATUS_DIR, file), caption || 'نص')
          }
        } catch {
          try { fs.writeFileSync(path.join(STATUS_DIR, file), caption || '') } catch {}
        }

        list.unshift({ num, sender, name: num, type, caption, file, time: Date.now(), timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' }) })
        if (list.length > 100) list.pop()
      }
    } catch (e) { console.log('[حالات خطأ]', e.message) }
  })
}

let handler = async (m, { conn }) => {
  install(conn)
  const text = (m.text || '').trim().toLowerCase()

  if (text === 'مسح حالات') {
    if (global.db?.data) global.db.data.statuses = []
    try { fs.readdirSync(STATUS_DIR).forEach(f => fs.unlinkSync(path.join(STATUS_DIR, f))) } catch {}
    return m.reply('✅ تم مسح كل الحالات القديمة')
  }

  if (text === 'حالات') {
    const list = getList()
    if (!list.length) return m.reply('❌ للحين ما نزلت أي حالة.')
    let txt = `*📸 الحالات (${list.length})*\n\n`
    list.slice(0, 20).forEach((s, i) => {
      const icon = s.file.endsWith('.jpg') ? '🖼️' : s.file.endsWith('.mp4') ? '🎥' : '💬'
      txt += `*${i+1}.* ${icon} +${s.num}\n   🕒 ${s.timeStr} | 💬 ${(s.caption || 'بدون كلام').slice(0, 30)}\n\n`
    })
    txt += `لعرض الصورة: منشن الشخص واكتب *ستوري*`
    return m.reply(txt)
  }

  if (text === 'ستوري') {
    let target = null
    if (m.mentionedJid?.length) target = m.mentionedJid[0]
    else if (m.quoted?.sender) target = m.quoted.sender
    if (!target) return m.reply('❌ منشن الشخص واكتب *ستوري*')
    const n = cleanNum(target)
    const list = getList()
    const mine = list.filter(s => cleanNum(s.num) === n)
    if (!mine.length) return m.reply('❌ ما عندي ستوري له.')
    const s = mine[0]
    const fp = path.join(STATUS_DIR, s.file)
    if (!fs.existsSync(fp)) return m.reply('❌ الملف انحذف.')
    const cap = `📸 ستوري +${s.num}\n🕒 ${s.timeStr}\n💬 ${s.caption || 'بدون كلام'}`
    if (s.file.endsWith('.jpg')) return conn.sendMessage(m.chat, { image: fs.readFileSync(fp), caption: cap }, { quoted: m })
    if (s.file.endsWith('.mp4')) return conn.sendMessage(m.chat, { video: fs.readFileSync(fp), caption: cap, mimetype: 'video/mp4' }, { quoted: m })
    return m.reply(cap)
  }
}

handler.help = ['حالات', 'ستوري', 'مسح حالات']
handler.tags = ['all']
handler.command = /^(حالات|ستوري|مسح حالات)$/i
export default handler