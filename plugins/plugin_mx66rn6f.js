let handler = async (m, { conn }) =>  {
if (!m.isGroup) return m.reply('الغروب فقط')
let who = m.mentionedJid[0]
if (!who)
return m.reply('منشن')
awati conn.groupParticipantsUpdate(m.chat, [who], 'promote')
return m.reply('تم الرفع')
}
handler command = ['رف']
export default handler