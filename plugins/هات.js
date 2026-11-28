// plugins/هات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ أمر تجريبي لرفع الصور والفيديوهات والملفات وتوليد الرابط

import { uploadMediaSmart } from '../core/imageUploader.js'

const MIME_EXT = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/3gpp': '3gp',
    'video/quicktime': 'mov',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg',
    'application/pdf': 'pdf'
}

const handler = async (m, { conn }) => {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || q.mediaType || ''

    if (!mime || /text|conversation/i.test(mime)) {
        return conn.reply(
            m.chat,
            '✦ أرسل صورة أو فيديو أو ملف، أو رد على رسالة فيها وسائط واكتب *.هات*',
            m
        )
    }

    await conn.reply(m.chat, '✦ جاري رفع الملف وتوليد الرابط...', m)

    try {
        const buffer = await q.download()
        if (!Buffer.isBuffer(buffer) || !buffer.length) {
            return conn.reply(m.chat, '✦ تعذر قراءة أو تحميل الملف من الرسالة.', m)
        }

        const cleanMime = String(mime).split(';')[0].trim().toLowerCase()
        const ext = MIME_EXT[cleanMime] || cleanMime.split('/')[1] || 'bin'
        const filename = `arthur_${Date.now()}.${ext}`

        const result = await uploadMediaSmart(buffer, {
            filename,
            mime: cleanMime,
            folder: 'haat'
        })

        if (!result?.ok || !result?.url) {
            return conn.reply(
                m.chat,
                `✦ فشل الرفع من جميع الخدمات:\n${result?.error || 'خطأ غير معروف'}`,
                m
            )
        }

        const replyText =
            `✦ *تم الرفع بنجاح*\n` +
            `• *السيرفر:* ${result.server}\n` +
            `• *الطريقة:* ${result.method}\n` +
            `• *الرابط:* ${result.url}`

        return conn.reply(m.chat, replyText, m)
    } catch (err) {
        return conn.reply(
            m.chat,
            `✦ حدث خطأ أثناء تنفيذ الأمر:\n${err?.message || err}`,
            m
        )
    }
}

handler.help = ['هات', 'ارفع']
handler.tags = ['tools']
handler.command = /^(هات|ارفع)$/i

export default handler