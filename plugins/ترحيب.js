// plugins/ترحيب.js
// ✧ ترحيب نيموريا — نسخة مصلحة ومستقرة
// ✦ ما يرحب تلقائي أبداً — يدوي بس
// ✦ بدون بروفايل — الصورة بس إذا رديت على صورة

import { readFileSync, existsSync } from 'fs'
import path, { dirname } from 'path'
import { fileURLToPath } from 'url'

// ─────────── مود النخبة ───────────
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

// ─────────── تطبيع المعرفات (JID / LID) ───────────
const normId = (jid = '') => String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')
const isSameJid = (a, b) => {
    const na = normId(a)
    const nb = normId(b)
    return Boolean(na && nb && na === nb)
}
const formatMention = (jid = '') => '@' + String(jid).split('@')[0].split(':')[0]

// ─────────── الداتا ───────────
const getConfig = (chatId) => {
    if (!global.db.data.chats[chatId]) global.db.data.chats[chatId] = {}
    if (!global.db.data.chats[chatId].welcomeData) {
        global.db.data.chats[chatId].welcomeData = {
            title: 'عضو جديد',
            links: { ads: '', news: '' },
            allowed: []
        }
    }
    const cfg = global.db.data.chats[chatId].welcomeData
    if (!cfg.links) cfg.links = { ads: '', news: '' }
    if (!Array.isArray(cfg.allowed)) cfg.allowed = []
    if (!cfg.title) cfg.title = 'عضو جديد'
    return cfg
}

const saveDB = async () => {
    try { if (global.db?.write) await global.db.write() } catch {}
}

// ─────────── آخر واحد دخل ───────────
if (!global.lastJoined) global.lastJoined = {}
const getLastJoined = (chatId) => global.lastJoined[chatId] || null

// حفظ الارتباط بالجلسة الحالية بدون تسريب مستمعين
const hookedConns = new WeakSet()
const hookJoinEvent = (conn) => {
    if (!conn?.ev || hookedConns.has(conn)) return
    hookedConns.add(conn)
    conn.ev.on('group-participants.update', async ({ id, participants, action }) => {
        if (action !== 'add' || !id || !Array.isArray(participants)) return
        for (const p of participants) {
            const jid = typeof p === 'string' ? p : (p?.id || p?.jid)
            if (jid) global.lastJoined[id] = jid
        }
    })
}

// ─────────── الصلاحيات ───────────
const isROwnerNum = (jid) => {
    const num = normId(jid)
    return Boolean(num && (global.owner || []).some(o => normId(o) === num))
}

const isAllowedUser = (cfg, jid) => cfg.allowed.some(x => isSameJid(x, jid))

const canWelcome = (m, chatId) => {
    if (isROwnerNum(m.sender)) return true
    if (isAllowedUser(getConfig(chatId), m.sender)) return true
    if (isDevMode()) return false
    if (m.isAdmin) return true
    return false
}

const canEdit = (m, chatId) => {
    if (isROwnerNum(m.sender)) return true
    if (isAllowedUser(getConfig(chatId), m.sender)) return true
    return false
}

// ─────────── النص — إطارات قصيرة بدون كسر التنسيق ───────────
const buildCaption = (cfg, targetJid, title) => {
    const mention = formatMention(targetJid)
    const line = '*⎈━━☾🍃☽━━⎈*'
    const adsLink = cfg.links.ads || 'غير محدد'
    const newsLink = cfg.links.news || 'غير محدد'

    return `${line}
*🔥 ┋ زَأَرَتِ الـعَـزِيـمَـةُ وَ نـيمـوريا تـبـقـى 🍃*
*👑 ┋ وَ تُـوِّجَ الـعَـرْشُ بـانـضـمـام عُـضـو/ة جَـدِيـد/ة*
${line}
*✨ ┋ نُـرَحِّـبُ بِـكَ/ـي فِـي مَـوْطِـنِـكَ الـجَـدِيـدِ، وَ نَـتَـمَـنَّـى أَنْ نَـصْـنَـعَ مَـعـاً أَفْـخَـمَ الـذِّكْـرَيَـاتِ 👑*
${line}
*👤 ┋ الـلـقـب ⤶ 〔 ${title} 〕*
*🔊 ┋ الـمـنـشـن ⤶ 〔 ${mention} 〕*
${line}
*📌 ┋ نـرجـو مـنـك الـانـضـمـام إلـى ⤶*
*📢 ┋ إعـلانـات الـنـقـابـة ⤶ 〔 ${adsLink} 〕*
*📰 ┋ صـحـيـفـة نـيـمـوريا ⤶ 〔 ${newsLink} 〕*
${line}
*✦┇مَـعَ تَـحِـيَّـةِ إدَارَةِ*
*煌┇⇡ 𝑂⃝⃕🍃 𝑵.𝑰.𝑴🍃˼ نيموريا⇡￤*
${line}`
}

// ─────────── الصورة — بس إذا رديت على صورة، بدون بروفايل ───────────
const getQuotedImage = async (m) => {
    const quoted = m.quoted
    const isQuotedImage = quoted?.mtype === 'imageMessage' || quoted?.msg?.imageMessage
    if (!quoted || !isQuotedImage) return { buffer: null, failed: false }

    try {
        const buf = await quoted.download()
        if (buf?.length) return { buffer: buf, failed: false }
        return { buffer: null, failed: true }
    } catch {
        return { buffer: null, failed: true }
    }
}

const sendWelcome = async (conn, chatId, targetJid, cfg, title, imageBuffer) => {
    const caption = buildCaption(cfg, targetJid, title)
    if (imageBuffer?.length) {
        await conn.sendMessage(chatId, { image: imageBuffer, caption, mentions: [targetJid] })
    } else {
        await conn.sendMessage(chatId, { text: caption, mentions: [targetJid] })
    }
}

const extractLink = (m, args) => {
    const quotedText = m.quoted?.text || m.quoted?.caption || ''
    const regex = /(https?:\/\/[^\s<>()]+|www\.[^\s<>()]+|chat\.whatsapp\.com\/[A-Za-z0-9]+)/i
    const fromQuoted = String(quotedText).match(regex)
    if (fromQuoted) return fromQuoted[0].replace(/[.,;؛،)\]}>]+$/, '')
    const fromArgs = String(args || '').match(regex)
    return fromArgs ? fromArgs[0].replace(/[.,;؛،)\]}>]+$/, '') : null
}

// ─────────── فك الأمر ───────────
const parseCommand = (m, parsedCommand, parsedText) => {
    if (parsedCommand) {
        const cmd = String(parsedCommand).toLowerCase().trim()
        if (cmd === 'ترحيب' || cmd === 'welcome' || cmd === 'ت') {
            return { command: cmd, args: String(parsedText || '').trim() }
        }
    }
    const raw = String(m.text || '').trim().replace(/^[.!/#]\s*/, '')
    const parts = raw.split(/\s+/)
    const first = (parts[0] || '').toLowerCase()
    if (first === 'ترحيب' || first === 'welcome') {
        return { command: first, args: raw.slice(first.length).trim() }
    }
    if (first === 'ت') {
        return { command: 'ت', args: raw.slice(1).trim() }
    }
    return null
}

// ─────────── المنطق كامل ───────────
const runWelcomeLogic = async (m, conn, parsedCommand, parsedText) => {
    if (!m.isGroup) return false
    const chatId = m.chat
    const cfg = getConfig(chatId)

    const parsed = parseCommand(m, parsedCommand, parsedText)
    if (!parsed) return false
    const { command, args } = parsed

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

        // حذف المنشن من النص (يدعم الأرقام الطويلة و LID)
        let title = args.replace(/@[^\s]+/g, '').trim()
        if (!title) title = cfg.title || 'عضو جديد'

        const { buffer, failed } = await getQuotedImage(m)
        await sendWelcome(conn, chatId, targetJid, cfg, title, buffer)
        if (failed) {
            await conn.sendMessage(chatId, { text: `⚠️ تم إرسال الترحيب بدون صورة (تعذّر تحميل الصورة التي رددت عليها)` }, { quoted: m })
        }
        return true
    }

    // ─────── .ترحيب ───────
    if (command === 'ترحيب' || command === 'welcome') {
        // تعديل اللقب الافتراضي
        if (/^لقب\b/.test(args)) {
            if (!canEdit(m, chatId)) {
                await conn.sendMessage(chatId, { text: `❌ تعديل اللقب الافتراضي للمطور + اللي عندهم صلاحية بس` }, { quoted: m })
                return true
            }
            const newTitle = args.replace(/^لقب\b/, '').trim()
            if (!newTitle) {
                await conn.sendMessage(chatId, { text: `⚠️ اكتب اللقب:\n.ترحيب لقب عضو جديد` }, { quoted: m })
                return true
            }
            cfg.title = newTitle
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ *تم تحديث اللقب الافتراضي:* 〔 ${newTitle} 〕` }, { quoted: m })
            return true
        }

        // إعطاء صلاحية
        if (/اعطي|اضف/.test(args)) {
            if (!canEdit(m, chatId)) {
                await conn.sendMessage(chatId, { text: `❌ بس المطور أو المخوّلين يقدرون يعطون صلاحية` }, { quoted: m })
                return true
            }
            const mentioned = m.mentionedJid || m?.msg?.contextInfo?.mentionedJid || []
            if (!mentioned.length) {
                await conn.sendMessage(chatId, { text: `⚠️ منشن الشخص:\n.ترحيب اعطي @فلان` }, { quoted: m })
                return true
            }
            const target = mentioned[0]
            if (!isAllowedUser(cfg, target)) cfg.allowed.push(target)
            await saveDB()
            await conn.sendMessage(chatId, {
                text: `✅ صار عنده صلاحية ترحيب\n${formatMention(target)}`,
                mentions: [target]
            }, { quoted: m })
            return true
        }

        // سحب صلاحية
        if (/شيل|احذف/.test(args) && !/صحيفة|اعلانات/.test(args)) {
            if (!canEdit(m, chatId)) {
                await conn.sendMessage(chatId, { text: `❌ بس المطور أو المخوّلين يقدرون يشيلون صلاحية` }, { quoted: m })
                return true
            }
            const mentioned = m.mentionedJid || m?.msg?.contextInfo?.mentionedJid || []
            if (!mentioned.length) {
                await conn.sendMessage(chatId, { text: `⚠️ منشن الشخص:\n.ترحيب شيل @فلان` }, { quoted: m })
                return true
            }
            const target = mentioned[0]
            const before = cfg.allowed.length
            cfg.allowed = cfg.allowed.filter(j => !isSameJid(j, target))
            await saveDB()
            await conn.sendMessage(chatId, {
                text: cfg.allowed.length < before ? `✅ انشالت صلاحيته` : `⚠️ ما كان عنده صلاحية أصلاً`
            }, { quoted: m })
            return true
        }

        // عرض الصلاحيات
        if (/صلاحيات/.test(args)) {
            await conn.sendMessage(chatId, {
                text: `👑 *اللي عندهم صلاحية ترحيب:*\n${cfg.allowed.length ? cfg.allowed.map(j => `• ${formatMention(j)}`).join('\n') : 'ما فيه أحد، بس المطور + الأدمن (في الوضع العادي)'}`,
                mentions: cfg.allowed
            }, { quoted: m })
            return true
        }

        // حذف رابط صحيفة
        if (/(حذف|احذف|شيل|امسح).*صحيفة/.test(args)) {
            if (!canEdit(m, chatId)) {
                await conn.sendMessage(chatId, { text: `❌ حذف الروابط للمطور + اللي عندهم صلاحية بس` }, { quoted: m })
                return true
            }
            cfg.links.news = ''
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ *تم حذف رابط الصحيفة*` }, { quoted: m })
            return true
        }

        // حذف رابط اعلانات
        if (/(حذف|احذف|شيل|امسح).*اعلانات/.test(args)) {
            if (!canEdit(m, chatId)) {
                await conn.sendMessage(chatId, { text: `❌ حذف الروابط للمطور + اللي عندهم صلاحية بس` }, { quoted: m })
                return true
            }
            cfg.links.ads = ''
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ *تم حذف رابط الإعلانات*` }, { quoted: m })
            return true
        }

        // تعديل رابط صحيفة
        if (/صحيفة/.test(args)) {
            if (!canEdit(m, chatId)) {
                await conn.sendMessage(chatId, { text: `❌ تعديل الروابط للمطور + اللي عندهم صلاحية بس` }, { quoted: m })
                return true
            }
            const link = extractLink(m, args)
            if (!link) {
                await conn.sendMessage(chatId, { text: `⚠️ رد على الرابط بكتابة:\n.ترحيب عدل رابط صحيفة` }, { quoted: m })
                return true
            }
            cfg.links.news = link
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ *تم حفظ رابط الصحيفة*\n📰 ${link}` }, { quoted: m })
            return true
        }

        // تعديل رابط اعلانات
        if (/اعلانات/.test(args)) {
            if (!canEdit(m, chatId)) {
                await conn.sendMessage(chatId, { text: `❌ تعديل الروابط للمطور + اللي عندهم صلاحية بس` }, { quoted: m })
                return true
            }
            const link = extractLink(m, args)
            if (!link) {
                await conn.sendMessage(chatId, { text: `⚠️ رد على الرابط بكتابة:\n.ترحيب عدل رابط اعلانات` }, { quoted: m })
                return true
            }
            cfg.links.ads = link
            await saveDB()
            await conn.sendMessage(chatId, { text: `✅ *تم حفظ رابط الإعلانات*\n📢 ${link}` }, { quoted: m })
            return true
        }

        // تجربة الترحيب
        if (/تجربة|test/.test(args)) {
            const targetJid = getLastJoined(chatId) || m.sender
            const { buffer, failed } = await getQuotedImage(m)
            await sendWelcome(conn, chatId, targetJid, cfg, cfg.title, buffer)
            if (failed) {
                await conn.sendMessage(chatId, { text: `⚠️ تعذّر تحميل الصورة التي رددت عليها، تم إرسال التجربة كنص` }, { quoted: m })
            }
            return true
        }

        // .ترحيب لحاله → عرض الإعدادات
        const last = getLastJoined(chatId)
        await conn.sendMessage(chatId, {
            text: `🍃 *إعداد الترحيب الحالي*

*👤 اللقب الافتراضي:* 〔 ${cfg.title} 〕
*📢 إعلانات:* ${cfg.links.ads || 'غير محدد'}
*📰 صحيفة:* ${cfg.links.news || 'غير محدد'}
*🔊 آخر واحد دخل:* ${last ? formatMention(last) : 'ما فيه أحد دخل بعد الريستارت'}

*الأوامر:*
.ت ارثر — المنشن = آخر واحد دخل (بدون تغيير الافتراضي)
.ت ارثر @فلان — المنشن = فلان
رد على صورة + .ت ارثر — يرحب بالصورة
.ترحيب لقب ... — تغيير اللقب الافتراضي
.ترحيب اعطي @فلان
.ترحيب شيل @فلان
.ترحيب صلاحيات
.ترحيب عدل رابط صحيفة — رد على الرابط
.ترحيب عدل رابط اعلانات — رد على الرابط
.ترحيب حذف رابط صحيفة
.ترحيب حذف رابط اعلانات
.ترحيب تجربة`,
            mentions: last ? [last] : []
        }, { quoted: m })
        return true
    }

    return false
}

// ─────────── handler العادي — إذا مود النخبة طافي ───────────
const handler = async (m, { conn, command, text }) => {
    hookJoinEvent(conn)
    if (isDevMode()) return
    await runWelcomeLogic(m, conn, command, text)
}

// ─────────── all — يشتغل دايماً، حتى في مود النخبة ───────────
handler.all = async (m, { conn }) => {
    try {
        hookJoinEvent(conn)
        if (isDevMode()) {
            if (m._welcomeDone) return
            m._welcomeDone = true
            await runWelcomeLogic(m, conn, null, null)
        }
    } catch {}
}

handler.help = ['ت', 'ترحيب']
handler.tags = ['الاداره']
handler.command = /^(ترحيب|welcome|ت)$/i
handler.group = true
export default handler