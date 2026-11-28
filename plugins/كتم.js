// plugins/كتم.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - كتم + فك كتم + حذف تلقائي في ملف واحد 🔇

const normalizeJid = jid => {
    if (!jid) return null
    return jid.includes(':')
        ? jid.replace(/:\d+@/, '@')
        : jid
}

const getTarget = m => {
    // منشن
    if (m.mentionedJid?.length)
        return normalizeJid(m.mentionedJid[0])

    // رد على رسالة
    if (m.quoted?.sender)
        return normalizeJid(m.quoted.sender)

    if (m.quoted?.participant)
        return normalizeJid(m.quoted.participant)

    return null
}

const handler = async (m, { conn, isAdmin, isBotAdmin }) => {
    try {
        if (!m.isGroup) return
        if (!m.sender) return

        const sender = normalizeJid(m.sender)
        const text = (m.text || '').trim()

        global.db.data.mutedUsers ??= {}
        global.db.data.mutedUsers[m.chat] ??= {}

        // =========================
        // 1 - هل الرسالة هي أمر كتم / فك كتم ؟
        // =========================
        const isMuteCmd = /^(كتم|فك_كتم|فك كتم)/i.test(text)

        if (isMuteCmd) {
            if (!isAdmin) return m.reply('❌ الأمر ده للمشرفين فقط 👑')
            if (!isBotAdmin) return m.reply('❌ لازم أكون مشرف عشان أقدر أحذف رسائله.')

            const target = getTarget(m)
            if (!target) return m.reply(
                '❌ اعمل منشن للعضو أو رد على رسالته.\n\n' +
                'مثال:\n' +
                'كتم @العضو'
            )

            const botJid = normalizeJid(conn.user?.id)
            if (target === botJid) return m.reply('😂 مش هكتم نفسي.')

            const metadata = await conn.groupMetadata(m.chat)
            const member = metadata.participants.find(p => normalizeJid(p.id) === target)
            if (!member) return m.reply('❌ العضو مش موجود في الجروب.')

            const admin = member.admin === 'admin' || member.admin === 'superadmin'
            if (admin) return m.reply('❌ مينفعش تكتم مشرف 👑')

            // ----- فك الكتم -----
            if (/^فك[\s_]+كتم$/i.test(text)) {
                if (!global.db.data.mutedUsers[m.chat][target])
                    return m.reply('❌ العضو ده مش مكتوم.')

                delete global.db.data.mutedUsers[m.chat][target]

                await conn.sendMessage(m.chat, {
                    text: `🔊 تم فك الكتم عن @${target.split('@')[0]}`,
                    mentions: [target]
                }, { quoted: m })
                return true
            }

            // ----- كتم -----
            if (global.db.data.mutedUsers[m.chat][target])
                return m.reply('🔇 العضو ده مكتوم بالفعل.')

            global.db.data.mutedUsers[m.chat][target] = true

            await conn.sendMessage(m.chat, {
                text: `🔇 تم كتم @${target.split('@')[0]}\n\n` +
                    `🗑️ أي رسالة منه هتتمسح تلقائيًا.\n` +
                    `🚫 ومش هيقدر يستخدم أوامر البوت.`,
                mentions: [target]
            }, { quoted: m })
            return true
        }

        // =========================
        // 2 - حارس الكتم: اذا المرسل مكتوم، امسح رسالته
        // =========================
        const isMuted = global.db.data.mutedUsers[m.chat]?.[sender]
        if (!isMuted) return

        // امسح الرسالة
        try {
            await conn.sendMessage(m.chat, {
                delete: {
                    remoteJid: m.chat,
                    fromMe: false,
                    id: m.key.id,
                    participant: m.key.participant || m.sender
                }
            })
        } catch {
            try { await conn.sendMessage(m.chat, { delete: m.key }) } catch {}
        }

        // امنعه يستخدم اي أمر
        return true

    } catch (e) {
        console.error('❌ ARTHUR BOT MUTE ERROR:', e)
    }
}

// ✦ مهم جدا: هذا اللي يخليه يشتغل على كل رسالة، مو بس على أمر الكتم
// عشان كذا شلنا handler.command وحطينا handler.all
handler.all = true
handler.group = true

export default handler