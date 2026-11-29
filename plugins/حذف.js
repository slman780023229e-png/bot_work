// plugins/حذف.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - أمر الحذف السريع ✧

const handler = async (m, { conn, isAdmin, isROwner }) => {

    // لازم تعمل رد على رسالة
    if (!m.quoted) {
        return m.reply('❌ اعمل رد على الرسالة اللي عايز تحذفها واكتب .حذف')
    }

    // المشرفين فقط
    if (m.isGroup && !isAdmin && !isROwner) {
        return m.reply('❌ الأمر ده للمشرفين فقط.')
    }

    try {
        const q = m.quoted

        const id = q.id || q.key?.id || q.stanzaId
        const participant = q.sender || q.participant || q.key?.participant
        const fromMe = q.fromMe ?? q.key?.fromMe ?? false

        if (!id) return m.reply('❌ مش قادر اقرأ ID الرسالة.')

        // 1. رسالة الرد اللي تبي تحذفها
        const deleteQuoted = {
            remoteJid: m.chat,
            fromMe: fromMe,
            id: id,
            participant: participant
        }

        // 2. رسالة الأمر .حذف نفسها
        const deleteCommand = {
            remoteJid: m.chat,
            fromMe: m.key.fromMe,
            id: m.key.id,
            participant: m.sender
        }

        // حذف الاثنين مع بعض - هذا اللي يخليه اسرع
        await Promise.all([
            conn.sendMessage(m.chat, { delete: deleteQuoted }),
            conn.sendMessage(m.chat, { delete: deleteCommand })
        ])

    } catch (error) {
        console.error('[DELETE ERROR]', error)
        await m.reply('❌ فشل حذف الرسالة. تأكد أن البوت مشرف.')
    }
}

handler.command = /^(حذف|مسح|امسح|delete|del)$/i
handler.help = ['حذف']
handler.tags = ['group']
handler.group = true
handler.botAdmin = true

export default handler