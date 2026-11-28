// plugins/حفظ-الحالات.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - حفظ ستوري الحالات تلقائيا

import fs from 'fs'
import path from 'path'

const STATUS_DIR = './statuses'
if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true })

// ✦ حفظ الستوري اول ما تنزل
let handler = async (m, { conn }) => {
    // هذا الجزء للحفظ، يشتغل تلقائيا بدون امر
    return
}

// هذي الدالة تشتغل قبل كل رسالة
handler.before = async (m, { conn }) => {
    try {
        // هل هي ستوري؟
        if (m.chat !== 'status@broadcast' && m.key?.remoteJid !== 'status@broadcast') return false
        if (!m.sender) return false

        // لا تحفظ ستوري البوت نفسه
        const botJid = conn.user?.id?.split(':')[0] + '@s.whatsapp.net'
        if (m.sender === botJid) return false

        // حدد نوع الستوري
        const msg = m.message || {}
        const type = Object.keys(msg)[0] || ''
        let ext = 'txt'
        let caption = m.text || m.caption || ''
        let fileName = ''
        let filePath = ''

        // رقم الشخص - نحاول نجيب الحقيقي
        let realNum = m.sender.split('@')[0].replace(/[^0-9]/g, '')
        // اذا كان LID، ندور رقمه الحقيقي من جهات الاتصال
        try {
            const contact = await conn.onWhatsApp(m.sender).catch(() => null)
            // onWhatsApp ما يجيب الرقم الحقيقي للـ LID، فنخليه مثل ما هو
        } catch {}

        let name = ''
        try { name = await conn.getName(m.sender) } catch {}
        if (!name || name === m.sender) name = realNum

        const time = new Date()
        const timeStr = time.toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

        // ✦ نزل الميديا حسب النوع
        if (type === 'imageMessage') {
            ext = 'jpg'
            fileName = `${realNum}_${Date.now()}.jpg`
            filePath = path.join(STATUS_DIR, fileName)
            const buffer = await m.download()
            fs.writeFileSync(filePath, buffer)
        } else if (type === 'videoMessage') {
            ext = 'mp4'
            fileName = `${realNum}_${Date.now()}.mp4`
            filePath = path.join(STATUS_DIR, fileName)
            const buffer = await m.download()
            fs.writeFileSync(filePath, buffer)
        } else if (type === 'audioMessage' || type === 'voiceMessage') {
            ext = 'ogg'
            fileName = `${realNum}_${Date.now()}.ogg`
            filePath = path.join(STATUS_DIR, fileName)
            const buffer = await m.download()
            fs.writeFileSync(filePath, buffer)
        } else {
            // ستوري كلام فقط
            ext = 'txt'
            fileName = `${realNum}_${Date.now()}.txt`
            filePath = path.join(STATUS_DIR, fileName)
            fs.writeFileSync(filePath, caption || 'ستوري نصي')
        }

        // ✦ خزنها في الداتا عشان امر "حالات" يجيبها
        if (!global.db.data.statuses) global.db.data.statuses = []
        global.db.data.statuses.unshift({
            sender: m.sender,
            num: realNum,
            name,
            type,
            caption,
            file: fileName,
            time: Date.now(),
            timeStr
        })
        // نحتفظ بآخر 100 ستوري بس
        if (global.db.data.statuses.length > 100) {
            const old = global.db.data.statuses.pop()
            try { fs.unlinkSync(path.join(STATUS_DIR, old.file)) } catch {}
        }

        console.log(`[حالة جديدة] من ${name} (${realNum}) نوع: ${type} - ${caption?.slice(0, 50)}`)

        // ✦ اختياري: ارسلها لك في الخاص عشان تشوفها اول بأول
        // حط رقمك هنا بدل 966XXXXXXXXX
        // const owner = '966XXXXXXXXX@s.whatsapp.net'
        // await conn.sendMessage(owner, { text: `📸 حالة جديدة من ${name} (+${realNum})\n🕒 ${timeStr}\n💬 ${caption}` }).catch(() => {})

        return false
    } catch (e) {
        console.error('[حفظ حالات ERROR]', e)
        return false
    }
}

// ✦ امر عرض الحالات المحفوظة
handler.command = /^(حالات|ستوريات|status)$/i
handler.help = ['حالات']
handler.tags = ['group']

let handler2 = handler // عشان ما يتلخبط
handler = async (m, { conn }) => {
    try {
        const list = global.db.data.statuses || []
        if (!list.length) return m.reply('❌ للحين ما نزلت أي حالة والبوت شغال.\n\nلازم الشخص ينزل ستوري جديد بعد ما تشغل البوت، الستوري القديم ما ينجاب.')

        let text = `*📸 ╎ الحالات المحفوظة (${list.length})*\n\n`
        list.slice(0, 20).forEach((s, i) => {
            const emoji = s.type === 'imageMessage' ? '🖼️' : s.type === 'videoMessage' ? '🎥' : s.type.includes('audio') ? '🎵' : '💬'
            text += `*${i + 1}.* ${emoji} ${s.name} (+${s.num})\n   🕒 ${s.timeStr} | 💬 ${s.caption?.slice(0, 40) || 'بدون كلام'}\n   ↳ اكتب: *حالة ${i + 1}*\n\n`
        })
        text += `*لعرض حالة معينة اكتب:*\nحالة 1`
        await m.reply(text)
    } catch (e) {
        await m.reply('❌ خطأ في جلب الحالات')
    }
}
handler.before = handler2.before

// ✦ امر عرض حالة معينة
let handlerStatus = async (m, { conn, args }) => {
    try {
        const list = global.db.data.statuses || []
        const num = parseInt(args[0]) - 1
        if (isNaN(num) || !list[num]) return m.reply('❌ اكتب رقم صحيح. مثال: حالة 1')
        const s = list[num]
        const filePath = path.join(STATUS_DIR, s.file)
        if (!fs.existsSync(filePath)) return m.reply('❌ الملف انحذف.')

        const cap = `📸 من: ${s.name} (+${s.num})\n🕒 ${s.timeStr}\n💬 ${s.caption || ''}`
        if (s.type === 'imageMessage') {
            await conn.sendMessage(m.chat, { image: fs.readFileSync(filePath), caption: cap }, { quoted: m })
        } else if (s.type === 'videoMessage') {
            await conn.sendMessage(m.chat, { video: fs.readFileSync(filePath), caption: cap }, { quoted: m })
        } else if (s.type.includes('audio')) {
            await conn.sendMessage(m.chat, { audio: fs.readFileSync(filePath), mimetype: 'audio/ogg' }, { quoted: m })
        } else {
            await m.reply(cap)
        }
    } catch (e) {
        await m.reply('❌ ما قدرت اجيب الحالة.')
    }
}
handlerStatus.command = /^(حالة)$/i
handlerStatus.help = ['حالة 1']
handlerStatus.tags = ['group']

export { handler as default, handlerStatus }