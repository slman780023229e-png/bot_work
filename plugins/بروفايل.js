// plugins/بروفايل.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - بروفايل + الحالة - حل LID النهائي

const cleanNum = (jid = '') => {
    if (typeof jid === 'object' && jid !== null) jid = jid.id || jid._id || jid.jid || ''
    return String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
}

const getJid = (jid = '') => {
    if (typeof jid === 'object' && jid !== null) jid = jid.id || jid._id || jid.jid || ''
    return String(jid || '').split(':')[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net'
}

let handler = async (m, { conn }) => {
    try {
        let rawTarget = null
        if (m.mentionedJid?.length) rawTarget = m.mentionedJid[0]
        else if (m.quoted?.sender) rawTarget = m.quoted.sender
        else if (m.quoted?.participant) rawTarget = m.quoted.participant
        else if (m.quoted?.key?.participant) rawTarget = m.quoted.key.participant
        else rawTarget = m.sender

        const rawNum = cleanNum(rawTarget)

        // ✦ 1 - نطلع الرقم الحقيقي من phoneNumber
        let realJid = null
        let memberInfo = null
        try {
            const metadata = await conn.groupMetadata(m.chat)
            const p = metadata.participants.find(x =>
                cleanNum(x.id) === rawNum ||
                cleanNum(x.phoneNumber || '') === rawNum ||
                cleanNum(x.lid || '') === rawNum
            )
            if (p) {
                memberInfo = p
                // الاولوية لـ phoneNumber لانه هو الرقم الحقيقي
                if (p.phoneNumber && cleanNum(p.phoneNumber)) {
                    realJid = getJid(p.phoneNumber)
                } else if (String(p.id || '').endsWith('@s.whatsapp.net')) {
                    realJid = getJid(p.id)
                }
            }
        } catch {}

        // اذا ما لقينا phoneNumber، نستخدم الخام
        if (!realJid) realJid = getJid(rawTarget)
        const num = cleanNum(realJid)

        // ✦ 2 - الاسم بالرقم الحقيقي
        let name = ''
        try { name = await conn.getName(realJid) } catch {}
        if (!name || name === realJid) {
            try { name = await conn.getName(rawTarget) } catch {}
        }
        if (!name || name === realJid) {
            try {
                const c = await conn.onWhatsApp(realJid).catch(() => null)
                name = c?.[0]?.notify || ''
            } catch {}
        }
        if (!name || name === realJid) name = '+' + num

        // ✦ 3 - صورة البروفايل بالرقم الحقيقي
        let ppUrl = null
        try { ppUrl = await conn.profilePictureUrl(realJid, 'image') } catch {}
        if (!ppUrl) {
            try { ppUrl = await conn.profilePictureUrl(rawTarget, 'image') } catch {}
        }

        // ✦ 4 - الحالة - لازم بالرقم الحقيقي 212... مو بالـ LID
        let statusText = '❌ ما عنده حالة / مخفيها'
        let statusDate = ''
        try {
            const res = await conn.fetchStatus(realJid)
            const data = Array.isArray(res) ? res[0] : res
            const txt = data?.status?.status || data?.status || ''
            if (txt && txt.trim()) {
                statusText = txt.trim()
                const setAt = data?.status?.setAt || data?.setAt
                if (setAt && setAt !== '1970-01-01T00:00:00.000Z') {
                    const d = new Date(setAt)
                    statusDate = `\n*┃* 📅 ╎ ${d.toLocaleDateString('ar-EG')} - ${d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`
                }
            }
        } catch (e) {
            console.log('[بروفايل] fetchStatus فشل:', e.message)
        }

        const role = memberInfo?.admin === 'superadmin' ? '👑 مالك الجروب' : memberInfo?.admin === 'admin' ? '👑 مشرف' : memberInfo ? '👤 عضو' : ''

        const caption =
`*◇❐ ═━━╾👤 ╼━━═ ❐◇*
*┃* 👤 ╎ *بروفايل*
*┃* 
*┃* 📛 ╎ الاسم: ${name}
*┃* 📞 ╎ الرقم: +${num}
${role ? `*┃* 👥 ╎ ${role}\n` : ''}*┃* 
*┃* 💬 ╎ *الحالة / البايو:*
*┃* ${statusText}${statusDate}
*┃* 
*┃* 🔗 ╎ wa.me/${num}
*◇❐ ═━━╾👤 ╼━━═ ❐◇*`

        if (ppUrl) {
            await conn.sendMessage(m.chat, { image: { url: ppUrl }, caption, mentions: [realJid] }, { quoted: m })
        } else {
            await conn.sendMessage(m.chat, { text: caption, mentions: [realJid] }, { quoted: m })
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