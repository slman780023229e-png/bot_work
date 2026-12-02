let handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('هذا الامر للجروبات بس')
  
  let who = m.mentionedJid?.[0] || m.quoted?.sender
  if (!who) return m.reply('منشن الشخص او رد على رسالته بـ رف')
  
  await conn.groupParticipantsUpdate(m.chat, [who], 'promote')
  return m.reply('تم رفعه مشرف ✅')
}
handler.command = ['رف']
export default handler