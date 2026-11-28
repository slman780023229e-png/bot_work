// plugins/بروفايل.js - نسخة تشخيص مؤقتة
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
        else rawTarget = m.sender

        // نجيب اعضاء الجروب عشان نشوف وش فيه
        let found = 'ما لقيناه في الاعضاء'
        try {
            const metadata = await conn.groupMetadata(m.chat)
            const p = metadata.participants.find(x => cleanNum(x.id) === cleanNum(rawTarget) || cleanNum(x.phoneNumber || '') === cleanNum(rawTarget) || cleanNum(x.lid || '') === cleanNum(rawTarget))
            if (p) found = JSON.stringify(p, null, 2)
        } catch (e) { found = 'خطأ groupMetadata: ' + e.message }

        // نجرب الحالة بالخام والحقيقي
        let s1 = 'فشل', s2 = 'فشل'
        try { s1 = JSON.stringify(await conn.fetchStatus(rawTarget)) } catch (e) { s1 = 'خطأ: ' + e.message }
        try { s2 = JSON.stringify(await conn.fetchStatus(getJid(rawTarget))) } catch (e) { s2 = 'خطأ: ' + e.message }

        await m.reply(
            `*تشخيص بروفايل*\n\n` +
            `*الخام:* ${rawTarget}\n` +
            `*الرقم:* ${cleanNum(rawTarget)}\n\n` +
            `*العضو في الجروب:*\n${found}\n\n` +
            `*الحالة بالخام:*\n${s1}\n\n` +
            `*الحالة بالحقيقي:*\n${s2}`
        )
    } catch (e) {
        await m.reply('خطأ: ' + e.message)
    }
}
handler.command = /^(بروفايل|برفايل|برو|profile)$/i
export default handler