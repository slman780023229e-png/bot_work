// plugins/اسم-وصف.js
// ✧ تغيير اسم + وصف القروب

import { readFileSync, existsSync } from 'fs'
import path, { dirname } from 'path'
import { fileURLToPath } from 'url'

let devCache = false
let devCacheTime = 0
const isDevMode = () => {
    try {
        const now = Date.now()
        if (now - devCacheTime < 2000) return devCache
        const p = path.join(dirname(fileURLToPath(import.meta.url)), '..', 'developer.json')
        if (existsSync(p)) {
            const data = JSON.parse(readFileSync(p, 'utf-8'))
            if (data.self === true) { devCache = true; devCacheTime = now; return true }
        }
        if (global.settings?.self === true) { devCache = true; devCacheTime = now; return true }
        if (global.opts?.self === true) { devCache = true; devCacheTime = now; return true }
        devCache = false; devCacheTime = now; return false
    } catch { return devCache }
}

// ─────────── هل هو مطور؟ — نفس منطق الهاندلر بالضبط ───────────
const extractNum = (v) => String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '')
const isROwnerNum = (m, conn) => {
    const senderNum = extractNum(m.sender)
    const botJidNum = extractNum(conn?.user?.jid || conn?.user?.id)
    const botLidNum = extractNum(conn?.user?.lid)

    // ✦ أي رسالة من البوت نفسه = مطور — من key أو من fromMe
    if (m.key?.fromMe === true) return true
    if (m.fromMe === true) return true

    // ✦ رقم البوت jid أو lid = مطور
    if (senderNum && (senderNum === botJidNum || (botLidNum && senderNum === botLidNum))) return true

    // ✦ في قائمة المطورين
    if ((global.owner || []).includes(senderNum)) return true

    return false
}

const canUse = (m, conn) => {
    if (isDevMode()) return isROwnerNum(m, conn)
    if (isROwnerNum(m, conn)) return true
    const allowed = global.db.data.chats[m.chat]?.welcomeData?.allowed || []
    if (allowed.includes(m.sender)) return true
    if (m.isAdmin) return true
    return false
}

const runLogic = async (m, conn, parsedCommand, parsedText) => {
    if (!m.isGroup) return false

    let command = parsedCommand ? String(parsedCommand).toLowerCase().trim() : null
    let args = (parsedText || '').trim()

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

    // ✦ debug — بيطبع لك في التيرمينال ليش كان يرفضك، شيله بعد ما يشتغل
    console.log('[اسم-وصف DEBUG]', {
        sender: m.sender,
        fromMe: m.fromMe,
        keyFromMe: m.key?.fromMe,
        botJid: conn?.user?.jid,
        botLid: conn?.user?.lid,
        owner: global.owner,
        isAdmin: m.isAdmin,
        isDev: isDevMode(),
        isOwner: isROwnerNum(m, conn)
    })

    // ✦ وضع المطورين شغال ومو مطور → صامت، يعتمد على الهاندلر
    if (isDevMode() && !isROwnerNum(m, conn)) return true

    if (!canUse(m, conn)) {
        await conn.sendMessage(m.chat, { text: `❌ الأمر للمشرفين بس` }, { quoted: m })
        return true
    }

    if (command === 'اسم' || command === 'name') {
        let newName = args || m.quoted?.text || m.quoted?.caption || ''
        newName = newName.trim().slice(0, 100)
        if (!newName) return (await conn.sendMessage(m.chat, { text: `⚠️ اكتب الاسم الجديد:\n.اسم نيموريا 🍃` }, { quoted: m }), true)
        try {
            await conn.groupUpdateSubject(m.chat, newName)
            await conn.sendMessage(m.chat, { text: `✅ *تم تغيير اسم القروب*\n📝 ${newName}` }, { quoted: m })
        } catch {
            await conn.sendMessage(m.chat, { text: `❌ ما قدرت أغير الاسم — تأكد البوت أدمن` }, { quoted: m })
        }
        return true
    }

    if (command === 'وصف' || command === 'desc') {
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
        } catch {
            await conn.sendMessage(m.chat, { text: `❌ ما قدرت أغير الوصف — تأكد البوت أدمن` }, { quoted: m })
        }
        return true
    }
    return false
}

const handler = async (m, { conn, command, text }) => {
    await runLogic(m, conn, command, text)
}

handler.help = ['اسم', 'وصف']
handler.tags = ['الاداره']
handler.command = /^(اسم|وصف|name|desc)$/i
handler.group = true
export default handler