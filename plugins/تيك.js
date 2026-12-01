import { download, getInfo } from '../core/ytdlp.js'
import { join } from 'path'
import { existsSync, unlinkSync } from 'fs'
import os from 'os'

let handler = async (m, { conn, args, usedPrefix, command }) => {
    let url = args[0]
    if (!url) return m.reply(`ارسل رابط تيك توك\nمثال: *${usedPrefix + command} https://vt.tiktok.com/xxxxx*`)
    if (!/tiktok\.com|vt\.tiktok\.com/.test(url)) return m.reply('هذا مو رابط تيك توك')

    await m.react('⏳')
    try {
        // نجيب معلومات الفيديو اول
        let info = await getInfo(url, { platform: 'tiktok' })
        let title = info.title || 'TikTok Video'
        let author = info.uploader || info.channel || ''

        // مسار مؤقت
        let output = join(os.tmpdir(), `tiktok_${Date.now()}.mp4`)

        // نحمل عن طريق ytdlp
        await download(url, output, {
            platform: 'tiktok',
            maxHeight: 720,
            format: 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best'
        })

        await m.react('✅')
        await conn.sendFile(m.chat, output, 'tiktok.mp4', `*${title}*\n👤 ${author}`, m)

        // نمسح الملف المؤقت
        try { if (existsSync(output)) unlinkSync(output) } catch {}

    } catch (e) {
        console.error(e)
        await m.react('❌')
        m.reply('فشل التحميل، الرابط ممكن يكون خاص او محذوف')
    }
}

handler.help = ['تيك', 'tiktok']
handler.tags = ['downloader']
handler.command = ['تيك', 'tiktok', 'tt', 'tiktokdl']

export default handler