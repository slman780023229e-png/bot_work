// plugins/هات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ رفع + اختصار تلقائي من موقع خارجي - بدون وركر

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

// ✦ اختصار الرابط من مواقع مجانية - بدون مفتاح وبدون وركر
async function shortenLink(longUrl) {
    const encoded = encodeURIComponent(longUrl)

    // 1 - is.gd - اسرع واحد
    try {
        const r1 = await fetch(`https://is.gd/create.php?format=simple&url=${encoded}`)
        const t1 = (await r1.text()).trim()
        if (r1.ok && t1.startsWith('https://is.gd/')) return t1
    } catch {}

    // 2 - tinyurl
    try {
        const r2 = await fetch(`https://tinyurl.com/api-create.php?url=${encoded}`)
        const t2 = (await r2.text()).trim()
        if (r2.ok && t2.startsWith('https://tinyurl.com/')) return t2
    } catch {}

    // 3 - cleanuri
    try {
        const r3 = await fetch('https://cleanuri.com/api/v1/shorten', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `url=${encoded}`
        })
        const j3 = await r3.json().catch(() => null)
        if (j3?.result_url) return j3.result_url
    } catch {}

    // اذا كلهم فشلوا، نرجع الرابط الاصلي
    return longUrl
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
            folder: ''
        })

        if (result?.ok && result?.url) {
            await conn.reply(m.chat, '✦ تم الرفع، جاري اختصار الرابط...', m)
            // ✦ هنا يروح يختصر الرابط من موقع خارجي
            const shortUrl = await shortenLink(result.url)
            const isShortened = shortUrl !== result.url
            return conn.reply(
                m.chat,
                `✦ *تم الرفع بنجاح*\n` +
                `• *السيرفر:* ${result.server}\n` +
                `• *الاسم:* ${safeName}\n` +
                `• *الرابط:* ${shortUrl}` +
                (isShortened ? `` : `\n• *ملاحظة:* تعذر الاختصار، هذا الرابط الأصلي`) +
                `\n• *الرابط الأصلي:* ${result.url}`,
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