// plugins/حفظ-الحالات.js - نسخة تصحيح LID
import fs from 'fs'
import path from 'path'

const cleanNum = (jid = '') => String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
const STATUS_DIR = './statuses'
if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true })

function installStatusListener(conn) {
    if (conn._statusListenerAdded) return
    conn._statusListenerAdded = true

    conn.ev.on('messages.upsert', async ({ messages }) => {
        try {
            for (const msg of messages) {
                if (msg.key?.remoteJid !== 'status@broadcast') continue
                if (!msg.message) continue
                if (msg.key.fromMe) continue

                // ✦ هنا التصحيح: ناخذ الرقم الحقيقي من participantPn
                const lidSender = msg.key.participant || msg.key.remoteJid || ''
                const pnSender = msg.key.participantPn || msg.key.participantAlt || ''
                // الرقم الحقيقي = Pn اذا موجود، والا LID
                const realSender = pnSender || lidSender
                const realNum = cleanNum(realSender)
                const lidNum = cleanNum(lidSender)

                const type = Object.keys(msg.message)[0] || ''
                const m = msg.message[type] || {}
                const caption = m.caption || m.text || ''

                console.log(`[حالة وصلت] LID: ${lidNum} | PN: ${realNum} | النوع: ${type}`)

                let name = realNum
                try {
                    const n = await conn.getName(realSender) || await conn.getName(lidSender)
                    if (n && n !== realSender && n !== lidSender) name = n
                } catch {}

                let fileName = ''
                try {
                    const { downloadContentFromMessage } = await import('@whiskeysockets/baileys')
                    let stream, ext = 'jpg'
                    if (type === 'imageMessage') { stream = await downloadContentFromMessage(m, 'image'); ext = 'jpg' }
                    else if (type === 'videoMessage') { stream = await downloadContentFromMessage(m, 'video'); ext = 'mp4' }
                    else if (type === 'audioMessage') { stream = await downloadContentFromMessage(m, 'audio'); ext = 'ogg' }
                    if (stream) {
                        let buffer = Buffer.from([])
                        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk])
                        fileName = `${realNum}_${Date.now()}.${ext}`
                        fs.writeFileSync(path.join(STATUS_DIR, fileName), buffer)
                    } else {
                        fileName = `${realNum}_${Date.now()}.txt`
                        fs.writeFileSync(path.join(STATUS_DIR, fileName), caption || 'ستوري نصي')
                    }
                } catch (e) {
                    fileName = `${realNum}_${Date.now()}.txt`
                    fs.writeFileSync(path.join(STATUS_DIR, fileName), caption || '')
                }

                if (!global.db.data.statuses) global.db.data.statuses = []
                global.db.data.statuses.unshift({
                    sender: realSender, // الحقيقي
                    senderLid: lidSender, // الوهمي
                    lidNum, realNum,
                    num: realNum, // هذا اللي بندور عليه
                    name, type, caption, file: fileName,
                    time: Date.now(),
                    timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
                })
                if (global.db.data.statuses.length > 100) global.db.data.statuses.pop()
            }
        } catch (e) { console.log('[حالات ERROR]', e.message) }
    })
    console.log('[حالات] تم تركيب المستمع - نسخة LID ✅')
}

let handler = async (m, { conn }) => {
    installStatusListener(conn)
    const list = global.db?.data?.statuses || []
    if (!list.length) return m.reply('❌ للحين ما نزلت أي حالة.')
    let text = `*📸 ╎ الحالات المحفوظة (${list.length})*\n\n`
    list.slice(0, 20).forEach((s, i) => {
        text += `*${i + 1}.* ${s.name} (+${s.num})\n   LID: ${s.lidNum}\n   🕒 ${s.timeStr} | 💬 ${(s.caption || 'بدون كلام').slice(0, 40)}\n\n`
    })
    await m.reply(text)
}
handler.command = /^(حالات|ستوريات)$/i
handler.help = ['حالات']
handler.tags = ['group']
export default handler