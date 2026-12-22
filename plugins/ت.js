// plugins/ترحيب.js
// ✧ ترحيب نيموريا — كل شي هنا، بدون تعديل الهاندلر
// ✦ ما يرحب تلقائي أبداً
// ✦ مود النخبة شغال؟ يشتغل للمطور + اللي عندهم صلاحية بس

import { readFileSync, existsSync } from 'fs'
import path, { dirname } from 'path'
import { fileURLToPath } from 'url'

// ─────────── قراءة مود النخبة من نفس ملف الهاندلر ───────────
let devCache = false
let devCacheTime = 0
const isDevMode = () => {
    try {
        const now = Date.now()
        if (now - devCacheTime < 2000) return devCache
        const p = path.join(dirname(fileURLToPath(import.meta.url)), '..', 'developer.json')
        if (!existsSync(p)) { devCache = false; devCacheTime = now; return false }
        devCache = JSON.parse(readFileSync(p, 'utf-8')).self === true
        devCacheTime = now
        return devCache
    } catch { return devCache }
}

// ─────────── الداتا ───────────
const getConfig = (chatId) => {
    if (!global.db.data.chats[chatId]) global.db.data.chats[chatId] = {}
    if (!global.db.data.chats[chatId].welcomeData) {
        global.db.data.chats[chatId].welcomeData = {
            title: 'عضو جديد',
            links: { ads: '', news: '' },
            allowed: [] // اللي عندهم صلاحية ترحيب
        }
    }
    if (!Array.isArray(global.db.data.chats[chatId].welcomeData.allowed)) global.db.data.chats[chatId].welcomeData.allowed = []
    return global.db.data.chats[chatId].welcomeData
}
const saveDB = async () => { try { if (global.db?.write) await global.db.write() } catch {} }

// ─────────── آخر واحد دخل ───────────
if (!global.lastJoined) global.lastJoined = {}
const getLastJoined = (chatId) => global.lastJoined[chatId] || null

// ─────────── الصلاحيات ───────────
const isROwnerNum = (jid) => {
    const num = String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')
    return (global.owner || []).includes(num)
}
const canWelcome = (m, chatId) => {
    if (isROwnerNum(m.sender)) return true // المطور
    if (getConfig(chatId).allowed.includes(m.sender)) return true // اللي عطيته صلاحية
    if (isDevMode()) return false // مود النخبة شغال → أدمن القروب ما يقدر
    if (m.isAdmin) return true // الوضع العادي → أدمن القروب يقدر يرحب
    return false
}
const canEdit = (m, chatId) => {
    if (isROwnerNum(m.sender)) return true
    if (getConfig(chatId).allowed.includes(m.sender)) return true
    return false // أدمن القروب ما يعدل أبداً
}

// ─────────── النص ───────────
const buildCaption = (cfg, targetJid, title) => {
    const mention = '@' + String(targetJid).split('@')[0]
    return `*⎈━━━━═☾• ❮ 🍃 ❯ •☽═━━━━⎈*
*🔥 ┋ زَأَرَتِ الـعَـزِيـمَـةُ وَ نـيمـوريا تـبـقـى 🍃*
*👑 ┋ وَ تُـوِّجَ الـعَـرْشُ بـانـضـمـام عُـضـو/ة جَـدِيـد/ة*
*⎈━━━━═☾• ❮ ◈ ❯ •☽═━━━━⎈*
*✨ ┋ نُـرَحِّـبُ بِـكَ/ـي فِـي مَـوْطِـنِـكَ الـجَـدِيـدِ، وَ نَـتَـمَـنَّـى أَنْ نَـصْـنَـعَ مَـعـاً أَفْـخَـمَ الـذِّكْـرَيَـاتِ 👑*
*⎈━━━━═☾• ❮ ◈ ❯ •☽═━━━━⎈*
*👤 ┋ الـلـقـب ⤶ 〔 ${title} 〕*
*🔊 ┋ الـمـنـشـن ⤶ 〔 ${mention} 〕*
*⎈━━━━═☾• ❮ ◈ ❯ •☽═━━━━⎈*
*📌 ┋ نـرجـو مـنـك الـانـضـمـام إلـى ⤶*
*📢 ┋ إعـلانـات الـنـقـابـة ⤶ 〔 ${cfg.links.ads || '〔 〕'} 〕*
*📰 ┋ صـحـيـفـة نـيـمـوريا⤶ 〔 ${cfg.links.news || '〔 〕'} 〕*
*⎈━━━━═☾• ❮ 🍃 ❯ •☽═━━━━⎈*
*
*✦┇مَـعَ تَـحِـيَّـةِ إدَارَةِ*
*煌┇⇡ 𝑂⃝⃕🍃 𝑵.𝑰.𝑴🍃˼ نيموريا⇡￤*
*⎈━━━━═☾• ❮ 🍃 ❯ •☽═━━━━⎈*`
}

// ─────────── الصورة ───────────
const getTargetImage = async (conn, m, targetJid) => {
    try {
        const quoted = m.quoted
        const isQuotedImage = quoted?.mtype === 'imageMessage' || quoted?.msg?.imageMessage
        if (quoted && isQuotedImage) {
            const buf = await quoted.download().catch(() => null)
            if (buf?.length) return buf
        }
    } catch {}
    try {
        const url = await conn.profilePictureUrl(targetJid, 'image').catch(() => null)
        if (url) {
            const res = await fetch(url)
            const buf = Buffer.from(await res.arrayBuffer())
            if (buf?.length) return buf
        }
    } catch {}
    return null
}

const sendWelcome = async (conn, chatId, targetJid, cfg, title, imageBuffer) => {
    const caption = buildCaption(cfg, targetJid, title)
    if (imageBuffer?.length) await conn.sendMessage(chatId, { image: imageBuffer, caption, mentions: [targetJid] })
    else await conn.sendMessage(chatId, { text: caption, mentions: [targetJid] })
}

const extractLink = (m, args) => {
    const quotedText = m.quoted?.text || m.quoted?.caption || ''
    const fromQuoted = (quotedText || '').match(/(https?:\/\/[^\s]+|www\.[^\s]+|chat\.whatsapp\.com\/[^\s]+)/)
    if (fromQuoted) return fromQuoted[0]
    const fromArgs = (args || '').match(/(https?:\/\/[^\s]+|www\.[^\s]+|chat\.whatsapp\.com\/[^\s]+)/)
    return fromArgs ? fromArgs[0] : null
}

// ─────────── منطق الترحيب كامل — ينادي من مكانين ───────────
const runWelcomeLogic = async (m, conn) => {
    if (!m.isGroup) return false
    const chatId = m.chat
    const cfg = getConfig(chatId)
    const text = (m.text || '').trim()

    // لازم يبدأ بـ .ت أو .ترحيب
    const match = text.match(/^\.(ت|ترحيب|welcome)\s*(.*)$/s)
    if (!match) return false
    const command = match[1]
    const args = (match[2] || '').trim()

    // ✦ منع التكرار: إذا رسالة قديمة أو من البوت نفسه
    if (m.fromMe && !isROwnerNum(m.sender)) return true
    if (!canWelcome(m, chatId)) {
        await conn.sendMessage(chatId, { text: `❌ ما عندك صلاحية الترحيب` }, { quoted: m })
        return true
    }

    // ─────── .ت ───────
    if (command === 'ت') {
        const mentioned = m.mentionedJid || m?.msg?.contextInfo?.mentionedJid || []
        const manualMention = mentioned.length > 0 ? mentioned[0] : null
        const quotedSender = m.quoted?.sender || m?.msg?.contextInfo?.participant || null
        const targetJid = manualMention || quotedSender || getLastJoined(chatId) || m.sender

        let title = args.replace(/@\d+/g, '').trim()
        if (!title) title = cfg.title || 'عضو جديد'
        cfg.title = title
        await saveDB()

        const buffer = await getTargetImage(conn, m, targetJid)
        await sendWelcome(conn, chatId, targetJid, cfg, title, buffer)

        const who = manualMention ? 'المنشن اللي كتبته' : quotedSender ? 'اللي رديت عليه' : getLastJoined(chatId) ? 'آخر واحد دخل' : 'منشنك انت'
        await conn.sendMessage(chatId, {
            text: `✅ *تم إرسال الترحيب*\n*👤 القب:* 〔 ${title} 〕\n*🔊 المنشن:* @${String(targetJid).split('@')[0]} (${who})`,
            mentions: [targetJid]
        }, { quoted: m })
        return true
    }

    // ─────── .ترحيب ───────
    if (command === 'ترحيب' || command === 'welcome') {
        // إعطاء صلاحية — المطور بس
        if (/اعطي|اضف/.test(args)) {
            if (!canEdit(m, chatId)) return (await conn.sendMessage(chatId, { text: `❌ بس المطور يقدر يعطي صلاحية` }, { quoted: m }), true)
            const mentioned = m.mentionedJid || []
            if (!mentioned.length) return (await conn.sendMessage(chatId, { text: `⚠️ منشن الشخص:\n.ترحيب اعطي @فلان` }, { quoted: m }), true)
            if (!cfg.allowed.includes(mentioned[0])) cfg.allowed.push(mentioned[0])
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ صار عنده صلاحية ترحيب\n@${mentioned[0].split('@')[0]}`, mentions: [mentioned[0]] }, { quoted: m })
            return true
        }
        // شيل صلاحية
        if (/شيل|احذف/.test(args) && !/صحيفة|اعلانات/.test(args)) {
            if (!canEdit(m, chatId)) return (await conn.sendMessage(chatId, { text: `❌ بس المطور يقدر يشيل صلاحية` }, { quoted: m }), true)
            const mentioned = m.mentionedJid || []
            const idx = cfg.allowed.indexOf(mentioned[0])
            if (idx !== -1) cfg.allowed.splice(idx, 1)
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ انشالت صلاحيته` }, { quoted: m })
            return true
        }
        // عرض الصلاحيات
        if (/صلاحيات/.test(args)) {
            await conn.sendMessage(chatId, {
                text: `👑 *اللي عندهم صلاحية ترحيب:*\n${cfg.allowed.length ? cfg.allowed.map(j => `• @${j.split('@')[0]}`).join('\n') : 'ما فيه أحد، بس المطور + الأدمن (في الوضع العادي)'}`,
                mentions: cfg.allowed
            }, { quoted: m })
            return true
        }
        // تعديل روابط — المطور + اللي عندهم صلاحية بس
        if (/صحيفة/.test(args)) {
            if (!canEdit(m, chatId)) return (await conn.sendMessage(chatId, { text: `❌ تعديل الروابط للمطور + اللي عندهم صلاحية بس` }, { quoted: m }), true)
            const link = extractLink(m, args)
            if (!link) return (await conn.sendMessage(chatId, { text: `⚠️ رد على الرابط بكتابة:\n.ترحيب عدل رابط صحيفة` }, { quoted: m }), true)
            cfg.links.news = link
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ *تم حفظ رابط الصحيفة*\n📰 ${link}` }, { quoted: m })
            return true
        }
        if (/اعلانات/.test(args)) {
            if (!canEdit(m, chatId)) return (await conn.sendMessage(chatId, { text: `❌ تعديل الروابط للمطور + اللي عندهم صلاحية بس` }, { quoted: m }), true)
            const link = extractLink(m, args)
            if (!link) return (await conn.sendMessage(chatId, { text: `⚠️ رد على الرابط بكتابة:\n.ترحيب عدل رابط اعلانات` }, { quoted: m }), true)
            cfg.links.ads = link
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ *تم حفظ رابط الاعلانات*\n📢 ${link}` }, { quoted: m })
            return true
        }
        if (/تجربة|test/.test(args)) {
            const targetJid = getLastJoined(chatId) || m.sender
            const buffer = await getTargetImage(conn, m, targetJid)
            await sendWelcome(conn, chatId, targetJid, cfg, cfg.title, buffer)
            return true
        }

        const last = getLastJoined(chatId)
        await conn.sendMessage(chatId, {
            text: `🍃 *إعداد الترحيب الحالي*\n\n*👤 القب:* 〔 ${cfg.title} 〕\n*📢 اعلانات:* ${cfg.links.ads || 'مو محفوظ'}\n*📰 صحيفة:* ${cfg.links.news || 'مو محفوظ'}\n*🔊 آخر واحد دخل:* ${last ? '@' + last.split('@')[0] : 'ما فيه أحد دخل بعد الريستارت'}\n\n*الأوامر:*\n.ت ارثر — المنشن = آخر واحد دخل\n.ت ارثر @فلان — المنشن = فلان\nرد على رسالة شخص + .ت ارثر — يرحب فيه هو بصورته\n.ترحيب اعطي @فلان — تعطيه صلاحية\n.ترحيب شيل @فلان — تشيل صلاحيته\n.ترحيب صلاحيات\n.ترحيب عدل رابط صحيفة — رد على الرابط\n.ترحيب عدل رابط اعلانات — رد على الرابط\n.ترحيب تجربة`,
            mentions: last ? [last] : []
        }, { quoted: m })
        return true
    }
    return false
}

// ─────────── handler العادي — يشتغل إذا مود النخبة طافي ───────────
const handler = async (m, { conn }) => {
    if (isDevMode()) return // مود النخبة شغال → all هو اللي بيشتغل، عشان ما يتكرر
    await runWelcomeLogic(m, conn)
}

// ─────────── all — يشتغل دايماً، حتى في مود النخبة ───────────
// الهاندلر ينادي all حتى في مود النخبة، فـ هنا بنشغل الترحيب وقتها
handler.all = async (m, { conn }) => {
    try {
        // 1. سجل مستمع الدخول مرة وحدة بس — بس يحفظ، ما يرسل شي
        if (!global._welcomeJoinHooked) {
            global._welcomeJoinHooked = true
            conn.ev.on('group-participants.update', async ({ id, participants, action }) => {
                if (action !== 'add') return
                for (const p of participants) {
                    const jid = typeof p === 'string' ? p : (p.id || p.jid)
                    if (jid) global.lastJoined[id] = jid
                }
            })
        }
        // 2. إذا مود النخبة شغال، شغل الترحيب من هنا
        if (isDevMode()) {
            // منع التكرار إذا الرسالة انعالجت قبل
            if (m._welcomeDone) return
            m._welcomeDone = true
            await runWelcomeLogic(m, conn)
        }
    } catch {}
}

handler.help = ['ت', 'ترحيب']
handler.tags = ['الاداره']
handler.command = /^(ت|ترحيب|welcome)$/i
handler.group = true
// بدون handler.admin — الصلاحية نتحكم فيها داخل الكود فوق
export default handler