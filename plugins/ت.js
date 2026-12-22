// plugins/ترحيب.js
// ✧ ARTHUR BOT - ترحيب نيموريا 🍃 ✧
// ✦ مو تلقائي — انت ترسله يدوي بـ .ت
// ✦ المنشن = آخر شخص دخل القروب، إلا إذا ذكرت واحد بنفسك

const getConfig = (chatId) => {
    if (!global.db.data.chats[chatId]) global.db.data.chats[chatId] = {}
    if (!global.db.data.chats[chatId].welcomeData) {
        global.db.data.chats[chatId].welcomeData = {
            image: null,
            title: 'عضو جديد',
            links: { ads: '', news: '' }
        }
    }
    return global.db.data.chats[chatId].welcomeData
}

// ✦ آخر شخص دخل كل قروب
if (!global.lastJoined) global.lastJoined = {}
const getLastJoined = (chatId) => global.lastJoined[chatId] || null

const buildCaption = (cfg, memberJid) => {
    const mention = '@' + String(memberJid).split('@')[0]
    const title = cfg.title || 'عضو جديد'
    const ads = cfg.links.ads || '〔 〕'
    const news = cfg.links.news || '〔 〕'
    return `*⎈━━━━═☾• ❮ 🍃 ❯ •☽═━━━━⎈*\n*🔥 ┋ زَأَرَتِ الـعَـزِيـمَـةُ وَ نـيمـوريا تـبـقـى 🍃*\n*👑 ┋ وَ تُـوِّجَ الـعَـرْشُ بـانـضـمـام عُـضـو/ة جَـدِيـد/ة*\n*⎈━━━━═☾• ❮ ◈ ❯ •☽═━━━━⎈*\n*✨ ┋ نُـرَحِّـبُ بِـكَ/ـي فِـي مَـوْطِـنِـكَ الـجَـدِيـدِ، وَ نَـتَـمَـنَّـى أَنْ نَـصْـنَـعَ مَـعـاً أَفْـخَـمَ الـذِّكْـرَيَـاتِ 👑*\n*⎈━━━━═☾• ❮ ◈ ❯ •☽═━━━━⎈*\n*👤 ┋ الـلـقـب ⤶ 〔 ${title} 〕*\n*🔊 ┋ الـمـنـشـن ⤶ 〔 ${mention} 〕*\n*⎈━━━━═☾• ❮ ◈ ❯ •☽═━━━━⎈*\n*📌 ┋ نـرجـو مـنـك الـانـضـمـام إلـى ⤶*\n*📢 ┋ إعـلانـات الـنـقـابـة ⤶ 〔 ${ads} 〕*\n*📰 ┋ صـحـيـفـة نـيـمـوريا⤶ 〔 ${news} 〕*\n*⎈━━━━═☾• ❮ 🍃 ❯ •☽═━━━━⎈*\n*\n*✦┇مَـعَ تَـحِـيَّـةِ إدَارَةِ*\n*煌┇⇡ 𝑂⃝⃕🍃 𝑵.𝑰.𝑴🍃˼ نيموريا⇡￤*\n*⎈━━━━═☾• ❮ 🍃 ❯ •☽═━━━━⎈*`
}

const sendWelcome = async (conn, chatId, memberJid, cfgOverride) => {
    try {
        const cfg = cfgOverride || getConfig(chatId)
        const caption = buildCaption(cfg, memberJid)
        if (cfg.image) {
            const buffer = Buffer.from(cfg.image, 'base64')
            await conn.sendMessage(chatId, { image: buffer, caption, mentions: [memberJid] })
        } else {
            await conn.sendMessage(chatId, { text: caption, mentions: [memberJid] })
        }
    } catch (e) { console.error('[ترحيب]', e?.message) }
}

// ✦✦✦ مستمع دخول الأعضاء — بس يحفظ آخر واحد دخل، ما يرسل شي ✦✦✦
const registerJoinListener = (conn) => {
    if (global._welcomeJoinRegistered) return
    global._welcomeJoinRegistered = true
    try {
        conn.ev.on('group-participants.update', async ({ id, participants, action }) => {
            try {
                if (action !== 'add') return
                for (const p of participants) {
                    const jid = typeof p === 'string' ? p : (p.id || p.jid)
                    if (!jid) continue
                    // ✦ نحفظ آخر واحد دخل، ولا نرسل شي
                    global.lastJoined[id] = jid
                    console.log('[ترحيب] آخر واحد دخل:', id, jid)
                }
            } catch {}
        })
    } catch {}
}

const handler = async (m, { conn, text, command }) => {
    const chatId = m.chat
    registerJoinListener(conn)
    const cfg = getConfig(chatId)

    // ═══════════════════════════════════════
    // ✦ .ت ارثر — رد على صورة
    // ✦ المنشن = آخر واحد دخل تلقائياً
    // ✦ .ت ارثر و @فلان — المنشن = فلان
    // ═══════════════════════════════════════
    if (/^(ت)$/i.test(command)) {
        const quoted = m.quoted
        const isImage = quoted?.mtype === 'imageMessage' || m?.msg?.contextInfo?.quotedMessage?.imageMessage
        if (!quoted || !isImage) {
            return await conn.sendMessage(chatId, { text: `⚠️ رد على صورة بكتابة:\n.ت ارثر` }, { quoted: m })
        }

        // ✦ القب = النص بعد .ت، بدون المنشن
        let title = (text || '').trim()
        // ✦ هل ذكر واحد بنفسه؟ .ت ارثر و @123...
        let manualMention = null
        const mentionMatch = (m.text || '').match(/@(\d+)/)
        // منشن من واتساب نفسه — mentionedJid
        const mentioned = m.mentionedJid || m?.msg?.contextInfo?.mentionedJid || []
        if (mentioned.length > 0) manualMention = mentioned[0]
        else if (mentionMatch) manualMention = mentionMatch[1] + '@s.whatsapp.net'

        title = title.replace(/@\d+/g, '').replace(/و\s*$/, '').trim()
        if (!title) title = cfg.title || 'عضو جديد'

        // ✦ الصورة
        let buffer = null
        try { buffer = await quoted.download() } catch {}
        if (!buffer?.length) {
            return await conn.sendMessage(chatId, { text: `❌ ما قدرت أحمل الصورة` }, { quoted: m })
        }

        // ✦ المنشن: اللي ذكرته انت أولاً، وإلا آخر واحد دخل، وإلا انت
        const targetJid = manualMention || getLastJoined(chatId) || m.sender

        // ✦ حفظ الإعداد + إرسال الترحيب الحين
        cfg.title = title
        cfg.image = buffer.toString('base64')

        await sendWelcome(conn, chatId, targetJid, cfg)

        return await conn.sendMessage(chatId, {
            text: `✅ *تم إرسال الترحيب*\n*👤 القب:* 〔 ${title} 〕\n*🔊 المنشن:* @${String(targetJid).split('@')[0]} ${manualMention ? '(اللي ذكرته انت)' : getLastJoined(chatId) ? '(آخر واحد دخل)' : '(ما فيه أحد دخل، حطيت منشنك)'}`
        }, { quoted: m })
    }

    // ═══════════════════════════════════════
    // ✦ .ترحيب — أوامر الروابط والتجربة
    // ═══════════════════════════════════════
    if (/^(ترحيب|welcome)$/i.test(command)) {
        const args = (text || '').trim()

        if (/عدل.*صحيفة|صحيفة.*عدل/.test(args)) {
            const quotedText = m.quoted?.text || m.quoted?.caption || m?.msg?.contextInfo?.quotedMessage?.conversation || m?.msg?.contextInfo?.quotedMessage?.extendedTextMessage?.text || ''
            const linkMatch = (quotedText || args).match(/(https?:\/\/[^\s]+|www\.[^\s]+|chat\.whatsapp\.com\/[^\s]+)/)
            const link = linkMatch ? linkMatch[0] : args.replace(/عدل.*صحيفة|صحيفة.*/g, '').trim()
            if (!link) return await conn.sendMessage(chatId, { text: `⚠️ رد على الرابط بكتابة:\n.ترحيب عدل رابط صحيفة` }, { quoted: m })
            cfg.links.news = link
            return await conn.sendMessage(chatId, { text: `✅ *تم حفظ رابط الصحيفة*\n📰 ${link}` }, { quoted: m })
        }

        if (/عدل.*اعلانات|اعلانات.*عدل/.test(args)) {
            const quotedText = m.quoted?.text || m.quoted?.caption || m?.msg?.contextInfo?.quotedMessage?.conversation || m?.msg?.contextInfo?.quotedMessage?.extendedTextMessage?.text || ''
            const linkMatch = (quotedText || args).match(/(https?:\/\/[^\s]+|www\.[^\s]+|chat\.whatsapp\.com\/[^\s]+)/)
            const link = linkMatch ? linkMatch[0] : args.replace(/عدل.*اعلانات|اعلانات.*/g, '').trim()
            if (!link) return await conn.sendMessage(chatId, { text: `⚠️ رد على الرابط بكتابة:\n.ترحيب عدل رابط اعلانات` }, { quoted: m })
            cfg.links.ads = link
            return await conn.sendMessage(chatId, { text: `✅ *تم حفظ رابط الاعلانات*\n📢 ${link}` }, { quoted: m })
        }

        // تجربة — بمنشن آخر واحد دخل
        if (/تجربة|test/.test(args)) {
            const targetJid = getLastJoined(chatId) || m.sender
            return await sendWelcome(conn, chatId, targetJid, cfg)
        }

        // عرض الإعداد + آخر واحد دخل
        const last = getLastJoined(chatId)
        return await conn.sendMessage(chatId, {
            text: `🍃 *إعداد الترحيب الحالي*\n\n*👤 القب:* 〔 ${cfg.title} 〕\n*🖼️ الصورة:* ${cfg.image ? '✅ محفوظة' : '❌ مو محفوظة'}\n*📢 اعلانات:* ${cfg.links.ads || 'مو محفوظ'}\n*📰 صحيفة:* ${cfg.links.news || 'مو محفوظ'}\n*🔊 آخر واحد دخل:* ${last ? '@' + last.split('@')[0] : 'ما فيه أحد دخل بعد الريستارت'}\n\n*الأوامر:*\n.ت ارثر — رد على صورة (المنشن = آخر واحد دخل)\n.ت ارثر و @فلان — المنشن = فلان\n.ترحيب عدل رابط صحيفة — رد على الرابط\n.ترحيب عدل رابط اعلانات — رد على الرابط\n.ترحيب تجربة`,
            mentions: last ? [last] : []
        }, { quoted: m })
    }
}

handler.help = ['ت', 'ترحيب']
handler.tags = ['الاداره']
handler.command = /^(ت|ترحيب|welcome)$/i
export default handler