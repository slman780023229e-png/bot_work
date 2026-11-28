// plugins/هات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ نسخة مقاومة لأخطاء الاستيراد وترد في الواتساب

import fs from 'fs'
import path from 'path'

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
                if (key && !process.env[key]) {
                    process.env[key] = val
                }
            }
            return envFile
        } catch {
            // تجاهل
        }
    }
    return null
}

async function getFetch() {
    if (typeof globalThis.fetch === 'function') {
        return globalThis.fetch.bind(globalThis)
    }
    try {
        const mod = await import('node-fetch')
        return mod.default
    } catch {
        return null
    }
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

        const loadedEnvPath = loadEnvFromPossiblePaths()
        const fetchFn = await getFetch()

        const cleanMime = String(mime).split(';')[0].trim().toLowerCase()
        const ext = MIME_EXT[cleanMime] || cleanMime.split('/')[1] || 'bin'
        const safeName = `arthur_${Date.now()}.${ext}`
        const filePath = `haat/${safeName}`

        const token = (process.env.GH_MEDIA_TOKEN || '').trim()
        const owner = (process.env.GH_MEDIA_OWNER || '').trim()
        const repo = (process.env.GH_MEDIA_REPO || '').trim()
        const branch = (process.env.GH_MEDIA_BRANCH || 'main').trim()

        let ghReason = ''

        if (!fetchFn) {
            ghReason = 'دالة fetch غير متوفرة في بيئة التشغيل'
        } else if (!token || !owner || !repo) {
            ghReason =
                `ملف .env: ${loadedEnvPath || 'غير موجود'} | ` +
                `TOKEN=${token ? 'موجود' : 'فارغ'} | ` +
                `OWNER=${owner || 'فارغ'} | ` +
                `REPO=${repo || 'فارغ'}`
        } else {
            try {
                const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`
                const res = await fetchFn(apiUrl, {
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

        // محاولة الاستعانة بـ uploadMediaSmart إذا كان متاحاً
        let fallback = null
        try {
            const uploaderMod = await import('../core/imageUploader.js')
            if (typeof uploaderMod?.uploadMediaSmart === 'function') {
                fallback = await uploaderMod.uploadMediaSmart(buffer, {
                    filename: safeName,
                    mime: cleanMime,
                    folder: 'haat'
                })
            }
        } catch (impErr) {
            fallback = { ok: false, error: `تعذر تحميل imageUploader: ${impErr?.message || impErr}` }
        }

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