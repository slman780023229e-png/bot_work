// plugins/admin.js
// ✧ 𝐄𝐕𝐄𝐑𝐍𝐈𝐆𝐇𝐓 𝐁𝐎𝐓 - ترقية أو إعفاء عضو 👑

const handler = async (m, { conn, command, isAdmin, isOwner }) => {

    const react = async (emoji) => {
        try {
            if (m.react) await m.react(emoji)
            else await conn.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
        } catch {}
    }

    // ✅ دالة الزخرفة - نفس زخرفتك بس العلامة تتغير حسب الحالة، بدون برق
    const box = (icon, lines) => {
        let body = lines.map(l => `*┃* ${l}`).join('\n')
        return `*◇❐ ═━╾ ${icon} ╼━═ ❐◇*\n${body}\n*◇❐ ═━╾ ${icon} ╼━═ ❐◇*`
    }

    if (!m.isGroup) {
        await react('❌')
        return m.reply(box('❌', [
            `❌ ╎ الأمر ده للجروبات فقط.`
        ]))
    }

    if (!isAdmin && !isOwner) {
        await react('🚫')
        return m.reply(box('🚫', [
            `🚫 ╎ الأمر ده للمشرفين فقط.`
        ]))
    }

    let user = null

    const getJid = (x) => {
        if (!x) return null
        if (typeof x === 'string') {
            if (x.includes('@')) return x
            if (/^\d{8,20}$/.test(x)) {
                return x + '@s.whatsapp.net'
            }
        }
        return (
            x.id ||
            x.jid ||
            x.sender ||
            x.participant ||
            x.key?.participant ||
            null
        )
    }

    const contexts = [
        m.msg?.contextInfo,
        m.message?.extendedTextMessage?.contextInfo,
        m.message?.imageMessage?.contextInfo,
        m.message?.videoMessage?.contextInfo,
        m.message?.conversation?.contextInfo,
        m.contextInfo
    ].filter(Boolean)

    for (const ctx of contexts) {
        const list =
            ctx.mentionedJid ||
            ctx.mentionedJids ||
            ctx.mentions ||
            []
        if (Array.isArray(list) && list.length) {
            user = getJid(list[0])
            if (user) break
        }
    }

    if (!user && Array.isArray(m.mentionedJid)) {
        if (m.mentionedJid.length) {
            user = getJid(m.mentionedJid[0])
        }
    }

    if (!user && m.quoted) {
        user =
            getJid(m.quoted.sender) ||
            getJid(m.quoted.participant) ||
            getJid(m.quoted.key?.participant) ||
            getJid(
                m.quoted.msg?.contextInfo?.participant
            ) ||
            getJid(
                m.quoted.message
                    ?.extendedTextMessage
                    ?.contextInfo
                    ?.participant
            )
    }

    if (!user) {
        const text =
            String(
                m.text ||
                m.body ||
                m.message?.conversation ||
                ''
            )
        const match =
            text.match(/@(\d{8,20})/)
        if (match) {
            user =
                match[1] +
                '@s.whatsapp.net'
        }
    }

    if (user) {
        try {
            if (conn.convertLidToRealJid) {
                user =
                    await conn.convertLidToRealJid(
                        user,
                        m.chat
                    )
            }
        } catch {}
        user =
            String(user)
    }

    if (!user || !user.includes('@')) {
        await react('⚠️')
        return m.reply(box('⚠️', [
            `⚠️ ╎ منشن العضو أو اعمل رد على رسالته.`
        ]))
    }

    try {

        let isAlreadyAdmin = false
        try {
            let metadata = await conn.groupMetadata(m.chat)
            let participant = metadata.participants?.find(p => {
                let jid = String(p.id || p.jid || '')
                return jid === user || jid.split('@')[0] === user.split('@')[0]
            })
            isAlreadyAdmin = !!(participant?.admin === 'admin' || participant?.admin === 'superadmin')
        } catch {}

        // =====================================
        // ترقية
        // =====================================

        if (
            /^(ترقيه|رفع|ارفع|promote)$/i
                .test(command)
        ) {

            if (isAlreadyAdmin) {
                await react('👑')
                return m.reply(box('👑', [
                    `👑 ╎ هذا الشخص مشرف بفعل.`,
                    `👤 ╎ @${user.split('@')[0]}`
                ]))
            }

            await conn.groupParticipantsUpdate(
                m.chat,
                [user],
                'promote'
            )

            await react('👑')

            await conn.sendMessage(
                m.chat,
                {
                    text: box('👑', [
                        `👑 ╎ تمت ترقية العضو`,
                        `👤 ╎ @${user.split('@')[0]}`,
                        `✨ ╎ إلى مشرف.`,
                        `👑 ╎ من قبل @${m.sender.split('@')[0]}`
                    ]),
                    mentions: [
                        user,
                        m.sender
                    ]
                },
                {
                    quoted: m
                }
            )

            return
        }

        // =====================================
        // إعفاء
        // =====================================

        if (
            /^(اعفاء|تنزيل|demote)$/i
                .test(command)
        ) {

            if (!isAlreadyAdmin) {
                await react('⚠️')
                return m.reply(box('⚠️', [
                    `⚠️ ╎ هذا الشخص مو مشرف بفعل.`,
                    `👤 ╎ @${user.split('@')[0]}`
                ]))
            }

            await conn.groupParticipantsUpdate(
                m.chat,
                [user],
                'demote'
            )

            await react('📉')

            await conn.sendMessage(
                m.chat,
                {
                    text: box('📉', [
                        `📉 ╎ تم إعفاء العضو`,
                        `👤 ╎ @${user.split('@')[0]}`,
                        `🛡️ ╎ من الإشراف.`,
                        `👑 ╎ من قبل @${m.sender.split('@')[0]}`
                    ]),
                    mentions: [
                        user,
                        m.sender
                    ]
                },
                {
                    quoted: m
                }
            )

            return
        }

    } catch (e) {

        console.error(
            'SPARKIL ADMIN ERROR:',
            e
        )

        await react('❌')

        return m.reply(box('❌', [
            `❌ ╎ فشلت العملية.`,
            `⚠️ ╎ تأكد أن البوت مشرف وأن العضو موجود بالجروب.`
        ]))
    }
}

handler.help = [
    'ترقيه',
    'اعفاء'
]

handler.tags = [
    'group'
]

handler.section = handler.section || handler.tags?.[0] || 'group'
handler.category = handler.category || handler.section
handler.group = true
handler.admin = true
handler.botAdmin = true

handler.command =
    /^(ترقيه|رفع|ارفع|promote|اعفاء|تنزيل|demote)$/i

export default handler