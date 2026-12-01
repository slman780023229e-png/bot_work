let handler = async (m, { conn }) => {
if (!m.quoted)
return m.reply('رد على رساله')
return m.reply(m.quoted.text)
} // <-- هنا سكرنا
handler.command = ['اقتبس']
export default handler