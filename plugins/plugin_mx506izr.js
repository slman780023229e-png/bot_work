let handler = async (m, { conn }) => {
if (m.text === 'احذف') {
if (!m.quoted) return m.reply('رد على الرسالة اللي تبي تحذفها')
await conn.sendMessage(m.chat, { delete: m.quoted.key })
}
}