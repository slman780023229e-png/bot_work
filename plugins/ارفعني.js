// plugins/ارفعني.js
// ✧ يرفعك مشرف للقروب اللي ترسل رابطه — بصمت، بدون رسالة في القروب
// ✦ للمطورين بس، صامت لغيرهم

// ─────────── هل هو مطور؟ ───────────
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

const runLogic = async (m, conn, parsedCommand, parsedText) => {
    const text = (m.text || '').trim()
    if (!text) return false

    // ✦ للمطورين بس — صامت
    if (!isROwnerNum(m, conn)) return false

    // ✦ طلع رابط القروب من الرسالة
    const linkMatch = text.match(/(?:chat\.whatsapp\.com\/|whatsapp\.com\/invite\/)([A-Za-z0-9_-]{15,})/)
    if (!linkMatch) return false
    const code = linkMatch[1]

    // إذا كان الأمر .ارفعني أو رسالة فيها رابط بس في الخاص
    const isCommand = /^(ارفعني|رفعني|promote)/i.test((parsedCommand || '').trim()) || text.startsWith('.ارفعني') || text.startsWith('.رفعني')
    const isPrivate = !m.isGroup
    // في القروب، لازم يكون أمر .ارفعني، عشان ما يرفعك على أي رابط ينرسل
    // في الخاص، أي رابط ترسله = ارفعني
    if (!isCommand && !isPrivate) return false

    try {
        // 1. جيب معلومات القروب من الرابط — بدون ما تدخل
        let groupId = null
        try {
            const info = await conn.groupGetInviteInfo(code)
            groupId = info?.id || info?.jid || null
        } catch {}

        // 2. إذا ما قدر يجيبها، يدخل القروب بالرابط
        if (!groupId) {
            try {
                const joined = await conn.groupAcceptInvite(code)
                groupId = typeof joined === 'string' ? joined : joined?.id || joined?.jid || null
            } catch {}
        }
        if (!groupId) {
            // صامت في القروب، بس يرد عليك في الخاص
            if (isPrivate) await conn.sendMessage(m.chat, { text: `❌ ما قدرت أجيب القروب من الرابط` }, { quoted: m })
            return true
        }

        // 3. تأكد البوت داخل القروب، إذا مو داخل يدخل
        try {
            const meta = await conn.groupMetadata(groupId).catch(() => null)
            if (!meta) await conn.groupAcceptInvite(code).catch(() => {})
        } catch {}

        // 4. ارفعك مشرف — بصمت
        await conn.groupParticipantsUpdate(groupId, [m.sender], 'promote')

        // ✦ تأكيد لك انت بس في الخاص، مو في القروب
        // إذا الأمر انكتب في القروب، ما نرسل شي أبداً — صامت تماماً
        if (isPrivate) {
            await conn.sendMessage(m.chat, { text: `✅ تم رفعك مشرف بصمت` }, { quoted: m })
        }
        // إذا في القروب: سكوت تام، لا رسالة ولا شي
        return true

    } catch (e) {
        // صامت — لا ترسل خطأ في القروب
        if (isPrivate) {
            await conn.sendMessage(m.chat, { text: `❌ ما قدرت أرفعك — تأكد البوت أدمن في القروب\n${e?.message || ''}` }, { quoted: m })
        }
        return true
    }
}

const handler = async (m, { conn, command, text }) => {
    await runLogic(m, conn, command, text)
}

// ✦ يشتغل على أي رسالة فيها رابط، مو بس أوامر
handler.all = async (m, { conn }) => {
    try {
        // بس في الخاص، وفي وضع المطورين، عشان الهاندلر ما يوقفه
        // في القروب لازم أمر .ارفعني
        if (!m.isGroup) {
            await runLogic(m, conn, null, null)
        }
    } catch {}
}

handler.help = ['ارفعني']
handler.tags = ['النقابات']
handler.command = /^(ارفعني|رفعني|promote)$/i
export default handler