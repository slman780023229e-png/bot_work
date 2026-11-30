import axios from 'axios'
import FormData from 'form-data'

let handler = async (m, { conn }) => {
  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  if (!mime) return m.reply('❌ رد على صورة')
  let media = await q.download()
  await m.reply('⏳ جاري الرفع...')

  try {
    let form = new FormData()
    form.append('file', media, 'file.jpg')
    let { data } = await axios.post('https://tmpfiles.org/api/v1/upload', form, { headers: form.getHeaders() })
    let url = data.data.url.replace('tmpfiles.org/dl/', 'tmpfiles.org/dl/')
    return m.reply(`✅ تم:\n${url}`)
  } catch (e) {
    try {
      let form2 = new FormData()
      form2.append('files[]', media, 'file.jpg')
      let { data } = await axios.post('https://uguu.se/upload.php', form2, { headers: form2.getHeaders() })
      return m.reply(`✅ تم:\n${data.files[0].url}`)
    } catch (e2) {
      m.reply('❌ فشل: ' + e2.message)
    }
  }
}
handler.command = /^(رابط|tourl)$/i
export default handler