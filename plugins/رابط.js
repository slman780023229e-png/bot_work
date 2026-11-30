import axios from 'axios'
import FormData from 'form-data'

let handler = async (m, { conn }) => {
  let q = m.quoted ? m.quoted : m
  if (!q.mimetype) return m.reply('❌ رد على صورة')
  let media = await q.download()
  await m.reply('⏳ جاري الرفع الدائم...')
  try {
    let form = new FormData()
    form.append('file', media, 'image.jpg')
    let { data } = await axios.post('https://telegra.ph/upload', form, { headers: form.getHeaders() })
    let url = 'https://telegra.ph' + data[0].src
    m.reply(`✅ رابط دائم:\n${url}`)
  } catch (e) { m.reply('❌ ' + e.message) }
}
handler.command = /^(رابط|tourl)$/i
export default handler