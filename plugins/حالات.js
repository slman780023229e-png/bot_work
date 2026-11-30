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

let listenerOn = false
function install(conn) {
  if (!conn || listenerOn) return
  listenerOn = true
  console.log('[حالات] المستمع اشتغل ✅')
  try {
    conn.ev.on('messages.upsert', async ({ messages }) => {
      try {
        for (const msg of messages) {
          if (msg.key?.remoteJid !== 'status@broadcast') continue
          if (msg.key?.fromMe) continue
          if (!msg.message) continue
          const sender = msg.key.participantPn || msg.key.participantAlt || msg.key.participant || ''
          const num = cleanNum(sender)
          // نحفظ نص بس في هذي التجربة
          const file = `${num}_${Date.now()}.txt`
          try { fs.writeFileSync(path.join(STATUS_DIR, file), 'test') } catch {}
          const list = getList()
          list.unshift({ num, sender, name: num, type: 'text', caption: 'test', file, time: Date.now(), timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' }) })
          console.log(`[حالة] وصلت من ${num}`)
        }
      } catch (e) { console.log('[حالات خطأ]', e.message) }
    })
  } catch (e) { console.log('[حالات ما قدر يشغل المستمع]', e.message) }
}

let handler = async (m, { conn }) => {
  install(conn)
  const list = getList()
  return m.reply(`حالات شغال ✅ وعندي ${list.length} حالة`)
}

handler.help = ['حالات']
handler.tags = ['all']
handler.command = /^(حالات)$/i
export default handler