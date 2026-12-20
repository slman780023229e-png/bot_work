// plugins/مود.js
// ✧ ARTHUR BOT - مود المطورين - نسخة ترد دايماً

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const devFile = path.join(__dirname, '..', 'developer.json')

function cleanNum(v) {
    return String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '')
}

// ✦ يفحص وقت التنفيذ، مو وقت التحميل، عشان global.settings يكون جاهز
function getBossList() {
    const list = [
        ...(global.settings?.boss || []),
        ...(global.settings?.protected || []),
        ...(global.owner || []),
        '135974805860531',
        '233144431206490'
    ]
    return [...new Set(list.map(x => cleanNum(x)))]
}

function getMode() {
    try {
        if (!fs.existsSync(devFile)) return false
        const data = JSON.parse(fs.readFileSync(devFile, 'utf-8'))
        return data.self === true
    } catch { return false }
}

function saveMode(isOn, by) {
    try {
        const data = { self: isOn, mode: isOn ? 'developer-only' : 'public', by: by || '', updatedAt: new Date().toISOString() }
        fs.writeFileSync(devFile, JSON.stringify(data, null, 2))
        if (!global.settings) global.settings = {}
        global.settings.self = isOn
        // ✦ صفر الكاش حق handler عشان يقرأ الجديد فوراً
        if (typeof global !== 'undefined') global._devModeCacheTime = 0
        return true
    } catch (e) { console.error(e); return false }
}

const handler = async (m, { conn, text }) => {
    const sender = cleanNum(m.sender)
    const reply = (t) => conn.sendMessage(m.chat, { text: t }, { quoted: m })

    // ✦ يقبل: أساسي + أي مطور في owner
    const BOSS = getBossList()
    const isBoss = BOSS.includes(sender) || m.fromMe === true

    if (!isBoss) {
        return await reply(`🔒 *مود المطورين للأساسيين فقط*\n\nأنت: \`${sender}\`\nالمسموح: ${BOSS.slice(0, 3).join(', ')}`)
    }

    const arg = String(text || '').trim().toLowerCase()
    const botJid = conn.user?.jid
    if (botJid) {
        if (!global.db.data.settings[botJid]) global.db.data.settings[botJid] = {}
        global.db.data.settings[botJid].self = arg.startsWith('تشغيل') || arg === 'on' || arg === '1' ? true : arg.startsWith('ايقاف') || arg === 'off' || arg === '0' ? false : global.db.data.settings[botJid].self
    }
    const isOn = getMode()

    if (['تشغيل', 'on', '1', 'تفعيل', 'فعل'].includes(arg)) {
        saveMode(true, sender)
        try { if (typeof opts !== 'undefined') opts['self'] = true } catch {}
        try { global.opts = global.opts || {}; global.opts['self'] = true } catch {}
        return await reply(`👑 *مود المطورين - تم التشغيل*\n━━━━━━━━━━━━━━\n✅ البوت يرد على المطورين فقط\n✅ الحماية والمستمعات شغالة عادي\n💾 انحفظ في: \`developer.json\`\n\nللطفي: \`.مود ايقاف\``)
    }

    if (['ايقاف', 'off', '0', 'تعطيل', 'طفي'].includes(arg)) {
        saveMode(false, sender)
        try { if (typeof opts !== 'undefined') opts['self'] = false } catch {}
        try { global.opts = global.opts || {}; global.opts['self'] = false } catch {}
        return await reply(`🟢 *مود المطورين - تم الإيقاف*\n━━━━━━━━━━━━━━\n✅ البوت رجع يرد على الكل\n💾 انحفظ في: \`developer.json\``)
    }

    return await reply(
        `👑 *مود المطورين*\n━━━━━━━━━━━━━━\nالحالة: ${isOn ? '🔴 شغال - مطورين فقط' : '🟢 طافي - مفتوح للكل'}\n\n• \`.مود تشغيل\`\n• \`.مود ايقاف\`\n• \`.مود\``
    )
}

handler.help = ['مود']
handler.tags = ['owner']
handler.command = /^(مود)$/i

export default handler