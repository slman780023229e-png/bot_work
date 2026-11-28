// plugins/هات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ رفع الوسائط + اسم على كيفك + رابط مختصر ينتهي بـ .jpg

import fs from 'fs'
import path from 'path'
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

const WORKER_URL = 'https://arthur-bot.slman780023229e.workers.dev'

function loadEnvFromPossiblePaths() {
    const candidates = [
        path.resolve(process.cwd(), '.env'),
        path.resolve(process.cwd(), '..', '.env')
    ]
    for (const envFile of candidates) {
        try {
            if (!fs.existsSync(envFile)) continue
            const lines = fs.readFileSync(envFile, 'utf-8').split(/\r?\n/)
            for (const line of lines) {
                const trimmed = line.trim()
                if (!trimmed || trimmed.startsWith('#')) continue
                const eqIdx = trimmed.indexOf('=')
                if (eqIdx === -1) continue
                const key = trimmed.slice(0, eqIdx).trim()
                let val = trimmed.slice(eqIdx + 1).trim()
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.slice(1, -1)
                }
                if (key && !process.env[key]) process.env[key] = val
            }
            return envFile
        } catch {}
    }
    return null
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

// ✦ التعديل المزبوط: ناخذ الاسم الحقيقي من رابط الرفع نفسه، مو من safeName
function getRealFileName(longUrl) {
    try {
        if (!longUrl) return null
        if (longUrl.includes('haat/')) {
            return longUrl.split('haat/').pop().split('?')[0].split('/').pop()
        }
        return longUrl.split('/').pop().split('?')[0]
    } catch {
        return null
    }
}

function shortenUrl(longUrl, safeName) {
    try {
        // الاولوية للاسم الحقيقي اللي في الرابط - هذا فيه رقم 1795898324887_
        const realName = getRealFileName(longUrl)
        if (realName) return WORKER_URL + '/' + realName
        if (safeName) return WORKER_URL + '/' + safeName
        return longUrl
    } catch {
        return longUrl
    }
}

const handler = async (m, { conn, text }) => {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || q.mediaType || ''
    if (!mime || /text|conversation/i.test(mime)) {
        return conn.reply(
            m.chat,
            '✦ أرسل صورة أو فيديو أو ملف، أو رد على رسالة فيها وسائط واكتب *.هات*\n\n• بدون اسم: *.هات*\n• باسم على كيفك: *.هات ارثر*',
            m
        )
    }
    await conn.reply(m.chat, '✦ جاري الفحص والرفع...', m)
    try {
        loadEnvFromPossiblePaths()
        const buffer = await q.download()
        if (!Buffer.isBuffer(buffer) || !buffer.length) {
            return conn.reply(m.chat, '✦ خطأ: تعذر تحميل الملف من الرسالة.', m)
        }
        const cleanMime = String(mime).split(';')[0].trim().toLowerCase()
        const ext = MIME_EXT[cleanMime] || cleanMime.split('/')[1] || 'bin'
        const customName = cleanName(text)
        const baseName = customName || Math.random().toString(36).slice(2, 8)
        const safeName = customName
            ? `${baseName}.${ext}`
            : `arthur_${baseName}.${ext}`
        const result = await uploadMediaSmart(buffer, {
            filename: safeName,
            mime: cleanMime,
            folder: 'haat'
        })
        if (result?.ok && result?.url) {
            const ghErrorNote =
                result.server !== 'GitHub Raw' && result.errors?.length
                    ? `\n• *ملاحظة GitHub:* ${result.errors[0]}`
                    : ''
            // ✦ هنا التعديل: نطلع الاسم الحقيقي اللي ترفع فيه فعلا في جيت هب
            const realFileName = getRealFileName(result.url) || safeName
            const finalUrl = shortenUrl(result.url, safeName)
            return conn.reply(
                m.chat,
                `✦ *تم الرفع بنجاح*\n` +
                `• *السيرفر:* ${result.server}\n` +
                `• *الاسم:* ${realFileName}` +
                ghErrorNote +
                `\n• *الرابط:* ${finalUrl}`,
                m
            )
        }
        return conn.reply(
            m.chat,
            `✦ *فشل الرفع من كل الجهات*\n` +
            `• *السبب:* ${result?.error || 'فشل غير معروف'}`,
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