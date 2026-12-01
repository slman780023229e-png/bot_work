let handler = async (m, { conn }) => {
if (!m.isGroup) return m.reply('هذا الامر في الغروبات فقط')
let who = m.mentionedJid[0]
if (!who) return m.reply('منشن الي تريد خفضه')
await conn.groupParticipantsUpdate(m.chat, [who], 'demote')
return m.reply('تم خفض')
}
handler.command = ['خر']
export default handler