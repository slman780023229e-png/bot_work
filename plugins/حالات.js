// plugins/حفظ-الحالات.js
// بدون تعديل الهاندلر - يركب نفسه تلقائيا

import fs from 'fs'
import path from 'path'

const STATUS_DIR = './statuses'
if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true })

// ✦ هذي تشتغل مرة وحدة بس، وتركب مستمع الحالات
function installStatusListener(conn) {
    if (conn._statusListenerAdded) return
    conn._statusListenerAdded = true

    conn.ev.on('messages.upsert', async ({ messages }) => {
        try {
            for (const msg of messages) {
                if (msg.key?.remoteJid !== 'status@broadcast') continue
                if (!msg.message) continue
                if (msg.key.fromMe) continue

                const sender = msg.key.participant || msg.key.remoteJid || msg.key.participantPn || ''
                const type = Object.keys(msg.message)[0] || ''
                const m = msg.message[type] || {}
                const caption = m.caption || m.text || ''

                console.log('[حالة وصلت] من:', sender, 'النوع:', type)

                // نجيب الاسم
                let name = sender.split('@')[0].replace(/[^0-9]/g, '')
                try {
                    const n = await conn.getName(sender)
                    if (n && n !== sender) name = n
                } catch {}

                // نحمل الميديا
                let fileName = ''
                try {
                    const { downloadContentFromMessage } = await import('@whiskeysockets/baileys')
                    let stream
                    let ext = 'jpg'
                    if (type === 'imageMessage') { stream = await downloadContentFromMessage(m, 'image'); ext = 'jpg' }
                    else if (type === 'videoMessage') { stream = await downloadContentFromMessage(m, 'video'); ext = 'mp4' }
                    else if (type === 'audioMessage') { stream = await downloadContentFromMessage(m, 'audio'); ext = 'ogg' }

                    if (stream) {
                        let buffer = Buffer.from([])
                        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk])
                        fileName = `${name.replace(/[^0-9a-zA-Z]/g, '')}_${Date.now()}.${ext}`
                        fs.writeFileSync(path.join(STATUS_DIR, fileName), buffer)
                    } else {
                        fileName = `${Date.now()}.txt`
                        fs.writeFileSync(path.join(STATUS_DIR, fileName), caption || 'ستوري نصي')
                    }
                } catch (e) {
                    console.log('[حفظ حالة فشل تحميل]', e.message)
                    fileName = `${Date.now()}.txt`
                    fs.writeFileSync(path.join(STATUS_DIR, fileName), caption || '')
                }

                if (!global.db.data.statuses) global.db.data.statuses = []
                global.db.data.statuses.unshift({
                    sender, name,
                    num: String(sender).split('@')[0].replace(/[^0-9]/g, ''),
                    type, caption, file: fileName,
                    time: Date.now(),
                    timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
                })
                if (global.db.data.statuses.length > 100) global.db.data.statuses.pop()

                // يرسل لك تنبيه في الخاص - حط رقمك هنا
                // const owner = '966XXXXXXXXX@s.whatsapp.net'
                // await conn.sendMessage(owner, { text: `📸 حالة جديدة من ${name}\n💬 ${caption}` }).catch(()=>{})
            }
        } catch (e) { console.log('[حالات ERROR]', e.message) }
    })
    console.log('[حالات] تم تركيب مستمع الحالات بدون تعديل الهاندلر ✅')
}

let handler = async (m, { conn }) => {
    // اول رسالة تجي للبوت بعد الريستارت، يركب المستمع هنا
    installStatusListener(conn)

    const list = global.db?.data?.statuses || []
    if (!list.length) return m.reply('❌ للحين ما نزلت أي حالة.\n\nلازم واحد ينزل ستوري جديد الحين، والبوت بيحفظه.\n\nملاحظة: لازم تكون ارسلت اي رسالة للبوت قبلها عشان يركب المستمع.')

    let text = `*📸 ╎ الحالات المحفوظة (${list.length})*\n\n`
    list.slice(0, 20).forEach((s, i) => {
        const emoji = s.type === 'imageMessage' ? '🖼️' : s.type === 'videoMessage' ? '🎥' : s.type.includes('audio') ? '🎵' : '💬'
        text += `*${i + 1}.* ${emoji} ${s.name} (+${s.num})\n   🕒 ${s.timeStr} | 💬 ${(s.caption || 'بدون كلام').slice(0, 40)}\n   ↳ اكتب: *حالة ${i + 1}*\n\n`
    })
    await m.reply(text)
}
handler.command = /^(حالات|ستوريات)$/i
handler.help = ['حالات']
handler.tags = ['group']

// امر عرض حالة وحدة
let handler2 = async (m, { conn, args }) => {
    installStatusListener(conn)
    const list = global.db?.data?.statuses || []
    const n = parseInt(args[0]) - 1
    if (isNaN(n) || !list[n]) return m.reply('❌ اكتب: حالة 1')
    const s = list[n]
    const filePath = path.join(STATUS_DIR, s.file)
    if (!fs.existsSync(filePath)) return m.reply('❌ الملف انحذف.')
    const cap = `📸 من: ${s.name} (+${s.num})\n🕒 ${s.timeStr}\n💬 ${s.caption || ''}`
    if (s.type === 'imageMessage') await conn.sendMessage(m.chat, { image: fs.readFileSync(filePath), caption: cap }, { quoted: m })
    else if (s.type === 'videoMessage') await conn.sendMessage(m.chat, { video: fs.readFileSync(filePath), caption: cap }, { quoted: m })
    else if (s.type?.includes('audio')) await conn.sendMessage(m.chat, { audio: fs.readFileSync(filePath), mimetype: 'audio/ogg' }, { quoted: m })
    else await m.reply(cap)
}
handler2.command = /^(حالة)$/i

export default handler
export { handler2 }