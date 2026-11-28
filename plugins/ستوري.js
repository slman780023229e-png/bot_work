// plugins/ستوري.js
// منشن او رد على رسالة شخص بـ "ستوري" -> يجيب اخر ستوري حفظه له

import fs from 'fs'
import path from 'path'

const cleanNum = (jid = '') => String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
const STATUS_DIR = './statuses'

let handler = async (m, { conn, args }) => {
    try {
        // ✦ 1 - نحدد الشخص من المنشن او الرد
        let rawTarget = null
        if (m.mentionedJid?.length) rawTarget = m.mentionedJid[0]
        else if (m.quoted?.sender) rawTarget = m.quoted.sender
        else if (m.quoted?.participant) rawTarget = m.quoted.participant
        else if (m.quoted?.key?.participant) rawTarget = m.quoted.key.participant

        if (!rawTarget) return m.reply('❌ منشن الشخص او رد على رسالته واكتب:\n*ستوري*')

        const rawNum = cleanNum(rawTarget)

        // ✦ 2 - نجيب رقمه الحقيقي من الاعضاء (عشان LID)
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

        // ✦ 3 - ندور في الحالات المحفوظة
        const list = global.db?.data?.statuses || []
        // ندور كل ستوريات هذا الشخص، مرتبة من الجديد للقديم
        const mine = list.filter(s => {
            const sNum = cleanNum(s.sender) || cleanNum(s.num)
            const sNameNum = cleanNum(s.num)
            return realNums.includes(sNum) || realNums.includes(sNameNum) || realNums.includes(cleanNum(s.sender))
        })

        if (!mine.length) {
            let name = ''
            try { name = await conn.getName(rawTarget) } catch {}
            return m.reply(
                `❌ ما عندي أي ستوري محفوظ لـ ${name || '+' + rawNum}\n\n` +
                `لازم ينزل ستوري *جديد* بعد ما شغلت كود الحفظ، والبوت بيحفظه.\n` +
                `الستوري القديم اللي نزل قبل تشغيل البوت ما ينجاب.`
            )
        }

        // اذا كتب "ستوري 2" يجيب الثاني، والا يجيب الاحدث
        const idx = (parseInt(args[0]) || 1) - 1
        const s = mine[idx] || mine[0]
        const filePath = path.join(STATUS_DIR, s.file)
        if (!fs.existsSync(filePath)) return m.reply('❌ ملف الستوري انحذف من الاستضافة.')

        const cap = `📸 ستوري ${s.name || ''} (+${s.num})\n🕒 ${s.timeStr}\n💬 ${s.caption || 'بدون كلام'}\n\n📌 هذا ستوري رقم ${idx + 1} من ${mine.length} - اكتب *ستوري ${idx + 2}* للقديم`

        if (s.type === 'imageMessage') {
            await conn.sendMessage(m.chat, { image: fs.readFileSync(filePath), caption: cap, mentions: [rawTarget] }, { quoted: m })
        } else if (s.type === 'videoMessage') {
            await conn.sendMessage(m.chat, { video: fs.readFileSync(filePath), caption: cap, mentions: [rawTarget] }, { quoted: m })
        } else if (s.type?.includes('audio')) {
            await conn.sendMessage(m.chat, { audio: fs.readFileSync(filePath), mimetype: 'audio/ogg' }, { quoted: m })
        } else {
            await m.reply(cap)
        }

    } catch (e) {
        console.log('[ستوري ERROR]', e)
        await m.reply('❌ ما قدرت اجيب ستوريه.')
    }
}

handler.help = ['ستوري @منشن']
handler.tags = ['group']
handler.command = /^(ستوري|حالتو|حاله|جيب ستوري|ستوريه)$/i
export default handler