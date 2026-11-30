import axios from 'axios'
import FormData from 'form-data'

let handler = async (m, { conn }) => {
  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  if (!/image|video|audio|sticker/.test(mime)) return m.reply('❌ رد على صورة / فيديو')

  await m.reply('⏳ جاري الرفع...')
  let media = await q.download()
  
  // 1 - محاولة catbox
  try {
    let form = new FormData()
    form.append('reqtype', 'fileupload')
    form.append('fileToUpload', media, 'file.'+mime.split('/')[1])
    let { data } = await axios.post('https://catbox.moe/user/api.php', form, { headers: form.getHeaders() })
    if (data.startsWith('https://')) return conn.sendMessage(m.chat, { text: `✅ catbox:\n${data}` }, { quoted: m })
  } catch {}

  // 2 - محاولة 0x0.st - مضمون جدا
  try {
    let form = new FormData()
    form.append('file', media, 'file.'+mime.split('/')[1])
    let { data } = await axios.post('https://0x0.st', form, { headers: form.getHeaders() })
    return conn.sendMessage(m.chat, { text: `✅ 0x0.st:\n${data}` }, { quoted: m })
  } catch (e) {
    m.reply('❌ فشل الكل: ' + e.message)
  }
}
handler.command = /^(رابط|tourl)$/i
export default handler