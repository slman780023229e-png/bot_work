let handler = async (m, { conn }) => {
if (!m.isGroup) return m.reply('هذا الامر في الغروبات فقط')
let who = m.mentionedJid[0]
if (!who) return m.reply('منشن الي تريد رفعه')
await conn.groupParticipantsUpdate(m.chat, [who], 'promote')
return m.reply('تم رفعه ✅')
}
handler.command = ['خر']
export default handler