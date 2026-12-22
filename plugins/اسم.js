// plugins/اسم-وصف.js
// ✧ تغيير اسم + وصف القروب — كل شي هنا، بدون تعديل الهاندلر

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

// ─────────── الصلاحيات — نفس الترحيب ───────────
const isROwnerNum = (jid) => {
    const num = String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')
    return (global.owner || []).includes(num)
}
const canUse = (m) => {
    if (isROwnerNum(m.sender)) return true
    const allowed = global.db.data.chats[m.chat]?.welcomeData?.allowed || []
    if (allowed.includes(m.sender)) return true
    if (isDevMode()) return false
    if (m.isAdmin) return true
    return false
}

// ─────────── المنطق ───────────
const runLogic = async (m, conn, parsedCommand, parsedText) => {
    if (!m.isGroup) return false

    let command = parsedCommand ? String(parsedCommand).toLowerCase().trim() : null
    let args = (parsedText || '').trim()

    // إذا جاي من all، نفك من النص
    if (!command) {
        const raw = (m.text || '').trim().replace(/^\.\s*/, '')
        const parts = raw.split(/\s+/)
        const first = (parts[0] || '').toLowerCase()
        if (first === 'اسم' || first === 'وصف' || first === 'desc' || first === 'name') {
            command = first
            args = raw.slice(first.length).trim()
        } else return false
    }

    if (command !== 'اسم' && command !== 'وصف' && command !== 'name' && command !== 'desc') return false

    if (!canUse(m)) {
        await conn.sendMessage(m.chat, { text: `❌ ما عندك صلاحية تغيير اسم / وصف القروب` }, { quoted: m })
        return true
    }

    // ─────── الاسم ───────
    if (command === 'اسم' || command === 'name') {
        // إذا رديت على رسالة، خذ نصها كاسم
        let newName = args || m.quoted?.text || m.quoted?.caption || ''
        newName = newName.trim().slice(0, 100)
        if (!newName) return (await conn.sendMessage(m.chat, { text: `⚠️ اكتب الاسم الجديد:\n.اسم نيموريا 🍃` }, { quoted: m }), true)
        try {
            await conn.groupUpdateSubject(m.chat, newName)
            await conn.sendMessage(m.chat, { text: `✅ *تم تغيير اسم القروب*\n📝 ${newName}` }, { quoted: m })
        } catch (e) {
            await conn.sendMessage(m.chat, { text: `❌ ما قدرت أغير الاسم — تأكد البوت أدمن` }, { quoted: m })
        }
        return true
    }

    // ─────── الوصف ───────
    if (command === 'وصف' || command === 'desc') {
        // مسح الوصف
        if (/^حذف|مسح|ازالة|إزالة|clear/.test(args)) {
            try {
                await conn.groupUpdateDescription(m.chat, '')
                await conn.sendMessage(m.chat, { text: `✅ تم مسح وصف القروب` }, { quoted: m })
            } catch { await conn.sendMessage(m.chat, { text: `❌ ما قدرت أمسح الوصف — تأكد البوت أدمن` }, { quoted: m }) }
            return true
        }

        let newDesc = args || m.quoted?.text || m.quoted?.caption || ''
        newDesc = newDesc.trim().slice(0, 2000)
        if (!newDesc) return (await conn.sendMessage(m.chat, { text: `⚠️ اكتب الوصف الجديد:\n.وصف هذا قروب نيموريا 🍃\n\nأو رد على رسالة + .وصف\n.وصف حذف — لمسح الوصف` }, { quoted: m }), true)
        try {
            await conn.groupUpdateDescription(m.chat, newDesc)
            await conn.sendMessage(m.chat, { text: `✅ *تم تغيير وصف القروب*\n📝 ${newDesc.slice(0, 200)}` }, { quoted: m })
        } catch (e) {
            await conn.sendMessage(m.chat, { text: `❌ ما قدرت أغير الوصف — تأكد البوت أدمن` }, { quoted: m })
        }
        return true
    }
    return false
}

// ─────────── handler العادي ───────────
const handler = async (m, { conn, command, text }) => {
    if (isDevMode()) return
    await runLogic(m, conn, command, text)
}

// ─────────── all — حتى في مود النخبة ───────────
handler.all = async (m, { conn }) => {
    try {
        if (isDevMode()) {
            if (m._nameDescDone) return
            m._nameDescDone = true
            await runLogic(m, conn, null, null)
        }
    } catch {}
}

handler.help = ['اسم', 'وصف']
handler.tags = ['الاداره']
handler.command = /^(اسم|وصف|name|desc)$/i
handler.group = true
export default handler