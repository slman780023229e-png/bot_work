// plugins/حالات.js - حفظ + حالات + ستوري في كود واحد
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓

import fs from 'fs'
import path from 'path'

const cleanNum = (jid = '') => String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
const STATUS_DIR = './statuses'
if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true })

// ✦ 1 - مستمع حفظ الستوري - يركب نفسه تلقائيا
function installStatusListener(conn) {
    if (conn._statusListenerAdded) return
    conn._statusListenerAdded = true

    conn.ev.on('messages.upsert', async ({ messages }) => {
        try {
            for (const msg of messages) {
                if (msg.key?.remoteJid !== 'status@broadcast') continue
                if (!msg.message) continue
                if (msg.key.fromMe) continue

                const lidSender = msg.key.participant || ''
                const pnSender = msg.key.participantPn || msg.key.participantAlt || ''
                const realSender = pnSender || lidSender
                const realNum = cleanNum(realSender)
                const lidNum = cleanNum(lidSender)
                const type = Object.keys(msg.message)[0] || ''
                const m = msg.message[type] || {}
                const caption = m.caption || m.text || ''

                console.log(`[حالة وصلت] PN: ${realNum} | LID: ${lidNum} | نوع: ${type}`)

                let name = realNum
                try {
                    const n = await conn.getName(realSender) || await conn.getName(lidSender)
                    if (n && n !== realSender && n !== lidSender) name = n
                } catch {}

                let fileName = ''
                let savedSize = 0
                try {
                    if (type === 'imageMessage' || type === 'videoMessage' || type === 'audioMessage') {
                        const buffer = await conn.downloadMediaMessage(msg)
                        if (buffer && buffer.length > 100) {
                            const ext = type === 'imageMessage' ? 'jpg' : type === 'videoMessage' ? 'mp4' : 'ogg'
                            fileName = `${realNum}_${Date.now()}.${ext}`
                            fs.writeFileSync(path.join(STATUS_DIR, fileName), buffer)
                            savedSize = buffer.length
                            console.log(`[حالة] تم الحفظ: ${fileName} - ${savedSize} بايت`)
                        } else {
                            fileName = `${realNum}_${Date.now()}.txt`
                            fs.writeFileSync(path.join(STATUS_DIR, fileName), caption || 'فشل التحميل')
                        }
                    } else {
                        fileName = `${realNum}_${Date.now()}.txt`
                        fs.writeFileSync(path.join(STATUS_DIR, fileName), caption || 'ستوري نصي')
                        savedSize = caption.length
                    }
                } catch (e) {
                    console.log(`[حالة] فشل التحميل: ${e.message}`)
                    fileName = `${realNum}_${Date.now()}.txt`
                    fs.writeFileSync(path.join(STATUS_DIR, fileName), caption || '')
                }

                if (!global.db.data.statuses) global.db.data.statuses = []
                global.db.data.statuses.unshift({
                    sender: realSender, senderLid: lidSender,
                    lidNum, realNum, num: realNum,
                    name, type, caption, file: fileName, size: savedSize,
                    time: Date.now(),
                    timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
                })
                if (global.db.data.statuses.length > 100) global.db.data.statuses.pop()
            }
        } catch (e) { console.log('[حالات ERROR]', e.message) }
    })
    console.log('[حالات] مستمع الحالات شغال ✅')
}

// ✦ 2 - الهاندلر الواحد لكل الاوامر
let handler = async (m, { conn, args, text }) => {
    installStatusListener(conn)

    const cmd = (m.text || '').trim().toLowerCase().split(' ')[0]
    const isList = cmd === 'حالات' || cmd === 'ستوريات'

    // ━━━ امر: حالات - يعرض القائمة ━━━
    if (isList) {
        const list = global.db?.data?.statuses || []
        if (!list.length) return m.reply('❌ للحين ما نزلت أي حالة.\n\nلازم واحد ينزل ستوري جديد بعد تشغيل البوت.')
        let txt = `*📸 ╎ الحالات المحفوظة (${list.length})*\n\n`
        list.slice(0, 20).forEach((s, i) => {
            const emoji = s.type === 'imageMessage' ? '🖼️' : s.type === 'videoMessage' ? '🎥' : s.type.includes('audio') ? '🎵' : '💬'
            txt += `*${i + 1}.* ${emoji} ${s.name} (+${s.num})\n   🕒 ${s.timeStr} | 📁 ${s.file} | ${s.size || 0} بايت\n   💬 ${(s.caption || 'بدون كلام').slice(0, 40)}\n\n`
        })
        txt += `*لعرض ستوري شخص معين:*\nرد على رسالته واكتب: *ستوري*`
        return m.reply(txt)
    }

    // ━━━ امر: ستوري - منشن او رد ━━━
    // الاستخدام: ستوري | ستوري @فلان | رد + ستوري | ستوري 2
    let rawTarget = null
    if (m.mentionedJid?.length) rawTarget = m.mentionedJid[0]
    else if (m.quoted?.sender) rawTarget = m.quoted.sender
    else if (m.quoted?.participant) rawTarget = m.quoted.participant
    else if (m.quoted?.key?.participant) rawTarget = m.quoted.key.participant
    if (!rawTarget) return m.reply('❌ منشن الشخص او رد على رسالته واكتب:\n*ستوري*\n\nمثال: رد على رسالته واكتب ستوري')

    const rawNum = cleanNum(rawTarget)
    let realNums = [rawNum]
    try {
        const meta = await conn.groupMetadata(m.chat)
        const p = meta.participants.find(x =>
            cleanNum(x.id) === rawNum ||
            cleanNum(x.phoneNumber || '') === rawNum ||
            cleanNum(x.lid || '') === rawNum
        )
        if (p) {
            if (p.phoneNumber) realNums.push(cleanNum(p.phoneNumber))
            if (p.id) realNums.push(cleanNum(p.id))
            if (p.lid) realNums.push(cleanNum(p.lid))
        }
    } catch {}

    const list = global.db?.data?.statuses || []
    const mine = list.filter(s => {
        const nums = [cleanNum(s.num), cleanNum(s.realNum), cleanNum(s.lidNum), cleanNum(s.sender), cleanNum(s.senderLid)]
        return realNums.some(r => nums.includes(r))
    })

    if (!mine.length) return m.reply(`❌ ما عندي أي ستوري محفوظ له.\n\nلازم ينزل ستوري *جديد* بعد تشغيل البوت، الستوري القديم ما ينجاب.`)

    const idx = (parseInt(args[0]) || 1) - 1
    const s = mine[idx] || mine[0]
    const filePath = path.join(STATUS_DIR, s.file)
    if (!fs.existsSync(filePath)) return m.reply('❌ ملف الستوري انحذف من الاستضافة.')
    const fileSize = fs.statSync(filePath).size
    if (fileSize < 100) return m.reply(`❌ الستوري انحفظ بس الميديا فاضية (${fileSize} بايت).\nخليه ينزل ستوري جديد.`)

    const cap = `📸 ستوري ${s.name || ''} (+${s.num})\n🕒 ${s.timeStr}\n💬 ${s.caption || 'بدون كلام'}\n\n📌 ستوري ${idx + 1} من ${mine.length} - اكتب *ستوري ${idx + 2}* للقديم`
    const ext = s.file.split('.').pop().toLowerCase()

    if (ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp') {
        await conn.sendMessage(m.chat, { image: fs.readFileSync(filePath), caption: cap, mentions: [rawTarget] }, { quoted: m })
    } else if (ext === 'mp4' || ext === 'mov') {
        await conn.sendMessage(m.chat, {
            video: fs.readFileSync(filePath),
            caption: cap, mentions: [rawTarget],
            mimetype: 'video/mp4', fileName: `status_${s.num}.mp4`
        }, { quoted: m })
    } else if (ext === 'ogg' || ext === 'mp3' || ext === 'opus') {
        await conn.sendMessage(m.chat, { audio: fs.readFileSync(filePath), mimetype: 'audio/ogg' }, { quoted: m })
    } else {
        await m.reply(cap)
    }
}

handler.help = ['حالات', 'ستوري @منشن']
handler.tags = ['group']
handler.command = /^(حالات|ستوريات|ستوري|حالتو|حاله|جيب ستوري|ستوريه)$/i
export default handler