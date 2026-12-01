import upload from '../core/uploadImage.js'

let handler = async (m, { conn, usedPrefix, command }) => {
    let q = m.quoted ? m.quoted : m
    let mime = (q.msg || q).mimetype || ''

    if (!q || !mime) return m.reply(`رد على صورة او فيديو او صوت او مستند بـ *${usedPrefix + command}*`)

    if (!/image|video|audio|document/.test(mime)) return m.reply('هذا النوع مو مدعوم')

    await m.react('⏳')
    try {
        let media = await q.download()
        if (!media) return m.reply('ما قدرت احمل الملف')

        let url = await upload(media)

        await m.react('✅')
        await conn.sendMessage(m.chat, {
            text: `🔗 *رابطك:*\n\n${url}`,
            mentions: [m.sender]
        }, { quoted: m })

    } catch (e) {
        console.error(e)
        await m.react('❌')
        m.reply('فشل الرفع، حاول مرة ثانية')
    }
}

handler.help = ['لرابط', 'tourl']
handler.tags = ['tools']
handler.command = ['لرابط', 'tourl', 'link', 'upload', 'toUrl']

export default handler