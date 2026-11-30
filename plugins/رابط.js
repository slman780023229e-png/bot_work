import fs from 'fs'
import axios from 'axios'
import FormData from 'form-data'

let handler = async (m, { conn }) => {
  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  if (!mime || !/image|video/.test(mime)) 
    return m.reply('❌ رد على صورة أو فيديو واكتب *رابط*')

  let media = await q.download()
  let form = new FormData()
  form.append('reqtype', 'fileupload')
  form.append('fileToUpload', media, { filename: 'file.' + mime.split('/')[1] })

  m.reply('⏳ جاري الرفع...')

  try {
    let { data } = await axios.post('https://catbox.moe/user/api.php', form, {
      headers: form.getHeaders()
    })
    conn.sendMessage(m.chat, { text: `✅ تم الرفع:\n\n${data}` }, { quoted: m })
  } catch (e) {
    m.reply('❌ فشل الرفع: ' + e.message)
  }
}

handler.help = ['راب']
handler.tags = ['tools']
handler.command = /^(رابط|لرابط|tourl)$/i

export default handler