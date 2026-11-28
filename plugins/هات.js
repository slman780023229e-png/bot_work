// plugins/هات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ اختبار مباشر لرفع GitHub وعرض أي خطأ في الواتساب

import fetch from 'node-fetch'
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

    await conn.reply(m.chat, '✦ جاري الفحص والرفع...', m)

    try {
        const buffer = await q.download()
        if (!Buffer.isBuffer(buffer) || !buffer.length) {
            return conn.reply(m.chat, '✦ خطأ: تعذر تحميل الملف من الرسالة.', m)
        }

        const cleanMime = String(mime).split(';')[0].trim().toLowerCase()
        const ext = MIME_EXT[cleanMime] || cleanMime.split('/')[1] || 'bin'
        const safeName = `arthur_${Date.now()}.${ext}`
        const filePath = `haat/${safeName}`

        const token = (process.env.GH_MEDIA_TOKEN || '').trim()
        const owner = (process.env.GH_MEDIA_OWNER || '').trim()
        const repo = (process.env.GH_MEDIA_REPO || '').trim()
        const branch = (process.env.GH_MEDIA_BRANCH || 'main').trim()

        let ghReason = ''

        if (!token || !owner || !repo) {
            ghReason =
                `متغيرات GitHub غير واصلة للبوت: ` +
                `TOKEN=${token ? 'موجود' : 'فارغ'} | ` +
                `OWNER=${owner || 'فارغ'} | ` +
                `REPO=${repo || 'فارغ'}`
        } else {
            try {
                const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`
                const res = await fetch(apiUrl, {
                    method: 'PUT',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Accept': 'application/vnd.github+json',
                        'Content-Type': 'application/json',
                        'User-Agent': 'ARTHUR-BOT'
                    },
                    body: JSON.stringify({
                        message: `upload ${safeName}`,
                        content: buffer.toString('base64'),
                        branch
                    })
                })

                const data = await res.json().catch(() => ({}))
                if (res.ok && data?.content?.path) {
                    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${data.content.path}`
                    return conn.reply(
                        m.chat,
                        `✦ *تم الرفع إلى GitHub بنجاح*\n` +
                        `• *السيرفر:* GitHub Raw\n` +
                        `• *المسار:* ${data.content.path}\n` +
                        `• *الرابط:* ${rawUrl}`,
                        m
                    )
                } else {
                    ghReason = `HTTP ${res.status} - ${data?.message || 'رفض GitHub بدون رسالة'}`
                }
            } catch (e) {
                ghReason = `Exception: ${e?.message || String(e)}`
            }
        }

        // إذا فشل GitHub نرفع للموقع الثاني ونعرض سبب الفشل في الواتساب
        const fallback = await uploadMediaSmart(buffer, {
            filename: safeName,
            mime: cleanMime,
            folder: 'haat'
        })

        if (fallback?.ok && fallback?.url) {
            return conn.reply(
                m.chat,
                `✦ *تم الرفع عبر السيرفر البديل فقط*\n` +
                `• *سبب عدم الرفع لـ GitHub:* ${ghReason}\n` +
                `• *السيرفر:* ${fallback.server}\n` +
                `• *الطريقة:* ${fallback.method}\n` +
                `• *الرابط:* ${fallback.url}`,
                m
            )
        }

        return conn.reply(
            m.chat,
            `✦ *فشل الرفع من كل الجهات*\n` +
            `• *سبب GitHub:* ${ghReason}\n` +
            `• *البديل:* ${fallback?.error || 'فشل'}`,
            m
        )
    } catch (err) {
        return conn.reply(
            m.chat,
            `✦ خطأ في الأمر: ${err?.message || String(err)}`,
            m
        )
    }
}

handler.help = ['هات', 'ارفع']
handler.tags = ['tools']
handler.command = /^(هات|ارفع)$/i

export default handler