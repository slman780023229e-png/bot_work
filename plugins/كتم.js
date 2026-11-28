// plugins/كتم.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - كتم وفك كتم 🔇 - على نفس أساس مياو

const getJid = (jid = '') => {
    if (typeof jid === 'object' && jid !== null) {
        jid = jid.id || jid._id || jid.jid || ''
    }
    jid = String(jid || '')
    return jid.split(':')[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net'
}

const getNum = (jid = '') => {
    if (typeof jid === 'object' && jid !== null) jid = jid.id || ''
    return String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
}

// نخزن المكتومين هنا مثل مياو - Map لكل جروب فيه Set للمكتومين
const mutedUsers = new Map()

const getMutedSet = (chat) => {
    if (!mutedUsers.has(chat)) mutedUsers.set(chat, new Set())
    return mutedUsers.get(chat)
}

let handler = async (m, { conn, isAdmin, isBotAdmin }) => {
    try {
        if (!m.isGroup) return

        const commandText = typeof m.text === 'string' ? m.text.trim() : ''
        // هل الرسالة هي كتم او فك كتم ؟
        const isMuteCmd = /^\.?كتم(?:\s|$)/i.test(commandText)
        const isUnmuteCmd = /^\.?فك[\s_]+كتم(?:\s|$)/i.test(commandText)
        if (!isMuteCmd && !isUnmuteCmd) return

        if (!isAdmin) return m.reply('❌ الأمر ده للمشرفين فقط 👑')
        if (!isBotAdmin) return m.reply('❌ لازم أكون مشرف عشان أقدر أحذف رسائله.')

        let target = null
        if (m.mentionedJid?.length) target = m.mentionedJid[0]
        else if (m.quoted?.sender) target = m.quoted.sender
        else if (m.quoted?.participant) target = m.quoted.participant

        if (!target) {
            return m.reply('❌ اعمل منشن للعضو أو رد على رسالته.\n\nمثال:\nكتم @العضو')
        }

        target = getJid(target)

        if (target === getJid(conn.user?.id || conn.user?.jid || '')) {
            return m.reply('😂 مش هكتم نفسي.')
        }

        const metadata = await conn.groupMetadata(m.chat)
        const member = metadata.participants.find(p => getJid(p.id) === target)
        if (!member) return m.reply('❌ العضو مش موجود في الجروب.')

        const admin = member.admin === 'admin' || member.admin === 'superadmin'
        if (admin) return m.reply('❌ مينفعش تكتم مشرف 👑')

        const mutedSet = getMutedSet(m.chat)

        // =========================
        // فك الكتم
        // =========================
        if (isUnmuteCmd) {
            if (!mutedSet.has(target)) return m.reply('❌ العضو ده مش مكتوم.')
            mutedSet.delete(target)
            await m.reply(`🔊 تم فك الكتم عن @${getNum(target)}`)
            return
        }

        // =========================
        // كتم
        // =========================
        if (mutedSet.has(target)) return m.reply('🔇 العضو ده مكتوم بالفعل.')

        mutedSet.add(target)

        await m.reply(
            `🔇 تم كتم @${getNum(target)}\n\n` +
            `🗑️ أي رسالة منه هتتمسح تلقائيًا.\n` +
            `🚫 ومش هيقدر يستخدم أوامر البوت.`
        )

    } catch (e) {
        console.error('[كتم ERROR]', e)
        await m.reply('❌ حصل خطأ أثناء تنفيذ الكتم.')
    }
}

// ✦ هذا هو اللي كان ناقصك - نفس طريقة مياو بالضبط
handler.before = async (m, { conn }) => {
    try {
        if (!m.isGroup) return
        if (!mutedUsers.has(m.chat)) return
        if (!m.key?.id) return
        if (m.key.fromMe) return

        const sender = getJid(m.sender)
        const mutedSet = mutedUsers.get(m.chat)
        if (!mutedSet.has(sender)) return

        // لا تحذف رسائل الكتم / فك الكتم نفسها
        const rawText = (
            m.text ||
            m.msg?.caption ||
            m.msg?.text ||
            m.message?.conversation ||
            m.message?.extendedTextMessage?.text ||
            m.message?.imageMessage?.caption ||
            m.message?.videoMessage?.caption ||
            ''
        )
        const cleanText = String(rawText).trim().toLowerCase()
        if (/^(\.?كتم|\.?فك[\s_]+كتم)/i.test(cleanText)) return

        // ❌ احذف أي شي يرسله المكتوم - نفس سطر مياو بالضبط
        // نص - صورة - فيديو - ملصق - صوتي - ملف
        try {
            await conn.sendMessage(m.chat, { delete: m.key })
        } catch (e) {
            console.log('[كتم] فشل حذف الرسالة:', e.message)
        }

        // امنعه يستخدم اوامر البوت
        return true

    } catch (e) {
        console.error('[كتم BEFORE ERROR]', e)
    }
}

handler.help = ['كتم @منشن', 'فك كتم @منشن']
handler.tags = ['group']
handler.command = /^(كتم|فك_كتم|فك كتم)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true

export default handler