// plugins/هات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ رفع + اختصار عبر الوركر

import fs from 'fs'
import path from 'path'
import { uploadMediaSmart } from '../core/imageUploader.js'

// ✦ رابط الوركر - ثابت هنا
const WORKER_URL = 'https://arthur.slman780023229e.workers.dev'
// ✦ رابط الموقع الرئيسي - لو تبيه
const SITE_URL = 'https://arthur.slman780023229e.workers.dev'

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
    'application/pdf': 'pdf',
    'application/zip': 'zip'
}

function cleanName(raw) {
    if (!raw) return null
    let name = raw.trim().toLowerCase()
    const map = { 'ارثر': 'arthur', 'آرثر': 'arthur', 'ارتور': 'arthur' }
    if (map[name]) name = map[name]
    name = name.replace(/\s+/g, '-').replace(/[^a-z0-9\u0600-\u06FF\-_]/gi, '')
    name = name.replace(/-+/g, '-').replace(/^[-_]+|[-_]+$/g, '')
    if (!name || name.length > 20) return null
    return name
}

// ✦ الاختصار عبر الوركر - يشتغل فوراً
function shortenLink(longUrl) {
    try {
        const fileName = longUrl.split('/').pop().split('?')[0]
        if (!fileName) return longUrl
        const t = Date.now()
        // كل الملفات في مجلد haat
        return `${WORKER_URL}/haat/${fileName}?t=${t}`
    } catch { return longUrl }
}

const handler = async (m, { conn, text }) => {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || q.mediaType || ''
    if (!mime || /text|conversation/i.test(mime)) {
        return conn.reply(
            m.chat,
            '✦ *أرسل صورة أو فيديو أو ملف، أو رد على رسالة فيها وسائط واكتب .هات*\n\n' +
            '• بدون اسم: *.هات*\n' +
            '• باسم على كيفك: *.هات ارثر*\n' +
            '• الموقع: ' + SITE_URL,
            m
        )
    }

    await conn.reply(m.chat, '✦ جاري الرفع والاختصار...', m)

    try {
        const buffer = await q.download()
        if (!Buffer.isBuffer(buffer) || !buffer.length) {
            return conn.reply(m.chat, '✦ خطأ: تعذر تحميل الملف من الرسالة.', m)
        }

        const cleanMime = String(mime).split(';')[0].trim().toLowerCase()
        const ext = MIME_EXT[cleanMime] || cleanMime.split('/')[1] || 'bin'
        const customName = cleanName(text)
        const baseName = customName || Math.random().toString(36).slice(2, 8)
        const safeName = customName ? `${baseName}.${ext}` : `arthur_${baseName}.${ext}`

        // ✦ الرفع للبوت الرئيسي / جيت هب
        const result = await uploadMediaSmart(buffer, {
            filename: safeName,
            mime: cleanMime,
            folder: 'haat'
        })

        if (result?.ok && result?.url) {
            const shortUrl = shortenLink(result.url)
            return conn.reply(
                m.chat,
                `✦ *تم الرفع بنجاح*\n` +
                `• *الاسم:* ${safeName}\n` +
                `• *السيرفر:* ${result.server}\n` +
                `• *الرابط المختصر:* ${shortUrl}\n` +
                `• *الرابط الأصلي:* ${result.url}\n` +
                `• *الموقع:* ${SITE_URL}`,
                m
            )
        }
        return conn.reply(m.chat, `✦ *فشل الرفع*\n• *السبب:* ${result?.error || 'فشل غير معروف'}`, m)
    } catch (err) {
        return conn.reply(m.chat, `✦ خطأ في الأمر: ${err?.message || String(err)}`, m)
    }
}

handler.help = ['هات', 'ارفع']
handler.tags = ['tools']
handler.command = /^(هات|ارفع)$/i
export default handler