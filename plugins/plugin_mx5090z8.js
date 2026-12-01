let handler = async (m, { conn }) => {
if (m.text === 'ح') {
if (!m.quoted) return m.reply('رد على الرسالة اللي تبي احذفها')
await conn.sendMessage(m.chat, { delete: m.quoted.key })
}
}