// plugins/بروفايل.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - بروفايل + الحالة - يحل مشكلة رقم LID

const cleanNum = (jid = '') => {
    if (typeof jid === 'object' && jid !== null) jid = jid.id || jid._id || jid.jid || ''
    return String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
}

const getJid = (jid = '') => {
    if (typeof jid === 'object' && jid !== null) jid = jid.id || jid._id || jid.jid || ''
    jid = String(jid || '')
    const num = jid.split(':')[0].replace(/[^0-9]/g, '')
    return num + '@s.whatsapp.net'
}

// ✦ اهم دالة: تحول الرقم الوهمي LID للرقم الحقيقي
async function resolveRealJid(conn, chat, rawJid) {
    let jid = String(rawJid || '')
    // اذا هو اصلا رقم حقيقي s.whatsapp.net خلاص
    if (jid.endsWith('@s.whatsapp.net') && !jid.includes('@lid')) {
        return getJid(jid)
    }
    // اذا جاي من LID او من quoted
    const lidNum = cleanNum(jid)

    // نحاول نجيبه من اعضاء الجروب
    try {
        if (chat?.endsWith('@g.us')) {
            const metadata = await conn.groupMetadata(chat)
            for (const p of metadata.participants || []) {
                const pId = String(p.id || '')
                const pPhone = String(p.phoneNumber || p.pn || '')
                // قارن الـ LID مع id العضو
                if (cleanNum(pId) === lidNum && pPhone) {
                    return getJid(pPhone)
                }
                // بعض النسخ تخزن الرقم الحقيقي في id والـ LID في lid
                if (p.lid && cleanNum(p.lid) === lidNum && pId.endsWith('@s.whatsapp.net')) {
                    return getJid(pId)
                }
                // اذا العضو نفسه رقمه الحقيقي مطابق
                if (pId.endsWith('@s.whatsapp.net') && cleanNum(pId) === lidNum) {
                    return getJid(pId)
                }
            }
        }
    } catch {}

    // اذا ما لقيناه، نرجع مثل ما هو
    return getJid(jid)
}

let handler = async (m, { conn }) => {
    try {
        // 1 - حدد الهدف الخام
        let rawTarget = null
        if (m.mentionedJid?.length) rawTarget = m.mentionedJid[0]
        else if (m.quoted?.sender) rawTarget = m.quoted.sender
        else if (m.quoted?.participant) rawTarget = m.quoted.participant
        else if (m.quoted?.key?.participant) rawTarget = m.quoted.key.participant
        else rawTarget = m.sender

        // 2 - حوله للرقم الحقيقي
        const target = await resolveRealJid(conn, m.chat, rawTarget)
        const num = cleanNum(target)

        await conn.sendMessage(m.chat, { react: { text: '🔍', key: m.key } }).catch(() => {})

        // 3 - الاسم - نجرب بالرقم الحقيقي اول، بعدين بالخام
        let name = ''
        try { name = await conn.getName(target) } catch {}
        if (!name || name === target || cleanNum(name) === num) {
            try { name = await conn.getName(rawTarget) } catch {}
        }
        if (!name || name === target) {
            try {
                const contact = await conn.onWhatsApp(target).catch(() => null)
                name = contact?.[0]?.notify || ''
            } catch {}
        }
        if (!name || name === target) name = '+' + num

        // 4 - صورة البروفايل - نجرب الحقيقي بعدين الوهمي
        let ppUrl = null
        try { ppUrl = await conn.profilePictureUrl(target, 'image') } catch {}
        if (!ppUrl) {
            try { ppUrl = await conn.profilePictureUrl(rawTarget, 'image') } catch {}
        }

        // 5 - الحالة - لازم بالرقم الحقيقي، مو بالـ LID
        let statusText = '❌ ما عنده حالة / مخفيها'
        let statusDate = ''
        try {
            const status = await conn.fetchStatus(target)
            if (status?.status) {
                statusText = status.status
                if (status.setAt) {
                    const d = new Date(status.setAt)
                    statusDate = `\n*┃* 📅 ╎ تاريخها: ${d.toLocaleDateString('ar-EG')} - ${d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`
                }
            } else {
                // جرب بالرقم الخام كمحاولة اخيرة
                const status2 = await conn.fetchStatus(rawTarget).catch(() => null)
                if (status2?.status) statusText = status2.status
            }
        } catch {
            statusText = '❌ الحالة مخفية / خصوصية - لازم تكون مسجله عندك'
        }

        // 6 - هل هو في الجروب؟
        let groupInfo = ''
        if (m.isGroup) {
            try {
                const metadata = await conn.groupMetadata(m.chat)
                const member = metadata.participants.find(p => {
                    return cleanNum(p.id) === cleanNum(rawTarget) || cleanNum(p.phoneNumber || '') === num || cleanNum(p.id) === num
                })
                if (member) {
                    const role = member.admin === 'superadmin' ? '👑 مالك الجروب' : member.admin === 'admin' ? '👑 مشرف' : '👤 عضو'
                    groupInfo = `\n*┃* 👥 ╎ في الجروب: ${role}`
                }
            } catch {}
        }

        const caption =
`*◇❐ ═━━╾👤 ╼━━═ ❐◇*
*┃* 👤 ╎ *بروفايل*
*┃* 
*┃* 📛 ╎ الاسم: ${name}
*┃* 📞 ╎ الرقم: +${num}
*┃* 
*┃* 💬 ╎ *الحالة / البايو:*
*┃* ${statusText}${statusDate}
*┃* 
*┃* 🔗 ╎ wa.me/${num}
${groupInfo}
*◇❐ ═━━╾👤 ╼━━═ ❐◇*`

        if (ppUrl) {
            await conn.sendMessage(m.chat, {
                image: { url: ppUrl },
                caption,
                mentions: [target]
            }, { quoted: m })
        } else {
            await conn.sendMessage(m.chat, {
                text: caption + `\n*┃* 🖼️ ╎ ما عنده صورة بروفايل`,
                mentions: [target]
            }, { quoted: m })
        }

    } catch (e) {
        console.error('[بروفايل ERROR]', e)
        await m.reply('❌ ما قدرت أجيب بروفايله.')
    }
}

handler.help = ['بروفايل @منشن']
handler.tags = ['group']
handler.command = /^(بروفايل|برفايل|برو|profile)$/i

export default handler