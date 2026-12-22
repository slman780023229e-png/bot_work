// plugins/ارفعني.js
// ✧ في الخاص: ارسل رابط القروب → يضيفك / يقبل طلبك / يرفعك مشرف
// ✧ في القروب: .ارفعني + رابط → يرفعك مشرف بصمت
// ✦ للمطورين بس — يرد في الخاص فقط

const extractNum = (v) => String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '')
const isROwnerNum = (m, conn) => {
    const senderNum = extractNum(m.sender)
    const botJidNum = extractNum(conn?.user?.jid || conn?.user?.id)
    const botLidNum = extractNum(conn?.user?.lid)
    if (m.key?.fromMe === true) return true
    if (m.fromMe === true) return true
    if (senderNum && (senderNum === botJidNum || (botLidNum && senderNum === botLidNum))) return true
    if ((global.owner || []).includes(senderNum)) return true
    return false
}

const isGroupChat = (m) => {
    if (typeof m.isGroup === 'boolean') return m.isGroup
    return String(m.chat || '').endsWith('@g.us')
}

const replyPrivate = async (conn, m, text) => {
    await conn.sendMessage(m.chat, { text }, { quoted: m }).catch(() => {})
}

const doPromote = async (m, conn) => {
    const text = (m.text || m.msg?.text || m.body || '').trim()
    if (!text) return false

    const linkMatch = text.match(/(?:chat\.whatsapp\.com\/|whatsapp\.com\/invite\/)([A-Za-z0-9_-]{10,})/)
    if (!linkMatch) return false
    const code = linkMatch[1]

    if (!isROwnerNum(m, conn)) return true

    const inGroup = isGroupChat(m)
    const isCmd = /ارفعني|رفعني|promote/i.test(text)
    if (inGroup && !isCmd) return false

    // ✦ يرد في الخاص فقط
    if (!inGroup) await replyPrivate(conn, m, `⏳ وصل الرابط، جاري تجهيزك...`)

    try {
        // 1. جيب ايدي القروب
        let groupId = null
        let groupName = ''
        try {
            const info = await conn.groupGetInviteInfo(code)
            groupId = info?.id || null
            groupName = info?.subject || ''
            if (!inGroup && groupName) await replyPrivate(conn, m, `ℹ️ القروب: ${groupName}`)
        } catch (e) {
            if (!inGroup) await replyPrivate(conn, m, `⚠️ ما قدرت أجيب معلومات القروب، بحاول أدخل...`)
        }

        // 2. إذا ما لقى الايدي، يدخل بالرابط
        if (!groupId) {
            try {
                const joined = await conn.groupAcceptInvite(code)
                groupId = typeof joined === 'string' ? joined : joined?.id || joined?.jid || null
            } catch (e) {
                if (!inGroup) await replyPrivate(conn, m, `❌ ما قدرت أدخل القروب\nالسبب: ${e?.message || e}`)
                return true
            }
        }
        if (!groupId) {
            if (!inGroup) await replyPrivate(conn, m, `❌ ما قدرت أجيب ايدي القروب`)
            return true
        }

        // 3. تأكد البوت داخل القروب
        try {
            const meta = await conn.groupMetadata(groupId).catch(() => null)
            if (!meta) await conn.groupAcceptInvite(code).catch(() => {})
            else if (groupName === '') groupName = meta.subject || ''
        } catch {}

        // 4. هل انت داخل القروب أصلاً؟
        let isInGroup = false
        try {
            const meta = await conn.groupMetadata(groupId)
            isInGroup = (meta.participants || []).some(p => p.id === m.sender || extractNum(p.id) === extractNum(m.sender))
        } catch {}

        // 5. إذا مو داخل — يحاول يضيفك، وإذا ما قدر يقبل طلب انضمامك
        if (!isInGroup) {
            if (!inGroup) await replyPrivate(conn, m, `👤 انت مو في القروب، بحاول أضيفك...`)

            let added = false
            // ✦ المحاولة 1: يضيفك مباشرة
            try {
                await conn.groupParticipantsUpdate(groupId, [m.sender], 'add')
                added = true
                if (!inGroup) await replyPrivate(conn, m, `✅ تمت إضافتك للقروب`)
            } catch (e) {
                // ما قدر يضيفك — ممكن القروب يطلب موافقة أو انت حاظر الإضافة
                if (!inGroup) await replyPrivate(conn, m, `⚠️ ما قدرت أضيفك مباشرة، بحاول أقبل طلب انضمامك...`)
            }

            // ✦ المحاولة 2: يقبل طلب الانضمام
            if (!added) {
                try {
                    // جيب قائمة طلبات الانضمام
                    const reqs = await conn.groupRequestParticipantsList(groupId).catch(() => [])
                    const hasReq = (reqs || []).some(r => {
                        const jid = r.jid || r.id || r.participant || ''
                        return jid === m.sender || extractNum(jid) === extractNum(m.sender)
                    })
                    if (hasReq) {
                        await conn.groupRequestParticipantsUpdate(groupId, [m.sender], 'approve')
                        added = true
                        if (!inGroup) await replyPrivate(conn, m, `✅ تم قبول طلب انضمامك`)
                    } else {
                        // ما فيه طلب منك — اطلب منك ترسل طلب، وبعدين أرسل الرابط مرة ثانية
                        if (!inGroup) await replyPrivate(conn, m, `⚠️ انت مو في القروب ولا عندك طلب انضمام\n\n📌 اضغط على الرابط واطلب الانضمام، وبعدين ارسل لي الرابط مرة ثانية وأنا أقبلك وأرفعك مشرف`)
                        return true
                    }
                } catch (e) {
                    if (!inGroup) await replyPrivate(conn, m, `❌ ما قدرت أضيفك ولا أقبل طلبك\nالسبب: ${e?.message || e}\n\n📌 تأكد إنك طلبت الانضمام من الرابط أولاً`)
                    return true
                }
            }

            // تأكد إنك دخلت فعلاً قبل الرفع
            await new Promise(r => setTimeout(r, 1500))
        }

        // 6. يرفعك مشرف — بصمت
        try {
            await conn.groupParticipantsUpdate(groupId, [m.sender], 'promote')
        } catch (e) {
            if (!inGroup) await replyPrivate(conn, m, `❌ فشل الرفع\nالسبب: ${e?.message || e}\n\nتأكد البوت أدمن في القروب`)
            return true
        }

        // 7. تأكيد في الخاص فقط، وفي القروب سكوت تام
        if (!inGroup) {
            await replyPrivate(conn, m, `✅ تم ${isInGroup ? 'رفعك' : 'إضافتك ورفعك'} مشرف بصمت 👑\n\nالقروب: ${groupName || groupId}`)
        }
        return true

    } catch (e) {
        if (!inGroup) await replyPrivate(conn, m, `❌ خطأ عام: ${e?.message || e}`)
        return true
    }
}

const handler = async (m, { conn }) => {
    await doPromote(m, conn)
}

handler.all = async (m, { conn }) => {
    await doPromote(m, conn)
}

handler.help = ['ارفعني']
handler.tags = ['النقابات']
handler.command = /^(ارفعني|رفعني|promote)$/i
export default handler