// plugins/لينكات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ نسخة Catbox مع userhash مركب

import fetch from 'node-fetch'
import FormData from 'form-data'
import { HttpsProxyAgent } from 'https-proxy-agent'
import fs from 'fs'
import path from 'path'

const PLUGINS_DIR = './plugins'
const CATBOX_API = 'https://catbox.moe/user/api.php'
const CATBOX_USERHASH = process.env.CATBOX_USERHASH || '4478575393ad6a406dcd08cc8'
const PROXY_URL = process.env.CATBOX_PROXY || '' // مثال: http://user:pass@ip:port (اختياري)
const MAX_MSG_LENGTH = 4500
const UPLOAD_TIMEOUT_MS = 25000

const MIME_EXT = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg'
}

const box = (icon, lines) => {
    const body = lines.map(l => `*┃* ${l}`).join('\n')
    return `*◇❐ ═━╾ ${icon} ╼━═ ❐◇*\n${body}\n*◇❐ ═━╾ ${icon} ╼━═ ❐◇*`
}

function getProxyAgent() {
    if (!PROXY_URL || !PROXY_URL.trim()) return undefined
    try {
        return new HttpsProxyAgent(PROXY_URL.trim())
    } catch {
        return undefined
    }
}

async function fetchWithTimeout(url, options, timeoutMs = UPLOAD_TIMEOUT_MS) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
        return await fetch(url, { ...options, signal: controller.signal })
    } finally {
        clearTimeout(timer)
    }
}

async function uploadToCatbox(buffer, filename, mime) {
    if (!Buffer.isBuffer(buffer) || !buffer.length) {
        return { ok: false, is412: false, error: 'الملف فارغ أو غير صالح' }
    }

    const agent = getProxyAgent()

    try {
        const form = new FormData()
        form.append('reqtype', 'fileupload')
        if (CATBOX_USERHASH && CATBOX_USERHASH.trim()) {
            form.append('userhash', CATBOX_USERHASH.trim())
        }
        form.append('fileToUpload', buffer, {
            filename,
            contentType: mime,
            knownLength: buffer.length
        })

        const res = await fetchWithTimeout(CATBOX_API, {
            method: 'POST',
            body: form,
            ...(agent ? { agent } : {}),
            headers: {
                ...form.getHeaders(),
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
            }
        })

        const rawText = (await res.text()).trim()

        if (res.status === 412) {
            return {
                ok: false,
                is412: true,
                error: `استجابة السيرفر (412): ${rawText || 'Invalid uploader'}`
            }
        }

        if (!res.ok) {
            return {
                ok: false,
                is412: false,
                error: `استجابة السيرفر (${res.status}): ${rawText.slice(0, 100) || 'خطأ HTTP'}`
            }
        }

        if (/^https?:\/\/(files\.)?catbox\.moe\/\S+/i.test(rawText)) {
            return { ok: true, url: rawText, server: 'Catbox.moe' }
        }

        return {
            ok: false,
            is412: false,
            error: rawText.slice(0, 120) || 'رد غير متوقع من Catbox'
        }
    } catch (err) {
        return {
            ok: false,
            is412: false,
            error: err?.name === 'AbortError'
                ? 'انتهت مهلة الاتصال بـ Catbox'
                : (err?.message || 'تعذر الاتصال بـ Catbox')
        }
    }
}

function extractUrls(content) {
    const matches = content.match(/https?:\/\/[^\s'"`\)\],;\\]+/gi) || []
    return matches.filter(u =>
        u.includes('catbox.moe') ||
        /\.(jpg|jpeg|png|webp|gif|mp4|mov|webm|mp3|ogg)(\?.*)?$/i.test(u)
    )
}

function findCommandFile(cmdName) {
    const target = cmdName.trim().toLowerCase()
    if (!target || !fs.existsSync(PLUGINS_DIR)) return null

    const files = fs.readdirSync(PLUGINS_DIR).filter(f => f.endsWith('.js'))
    const candidates = []

    for (const file of files) {
        const fullPath = path.join(PLUGINS_DIR, file)
        let content = ''
        try {
            content = fs.readFileSync(fullPath, 'utf-8')
        } catch {
            continue
        }

        let score = 0
        const reasons = []

        if (file.toLowerCase().replace(/\.js$/, '') === target) {
            score += 100
            reasons.push('اسم الملف مطابق')
        }

        const regexMatch = content.match(/handler\.command\s*=\s*\/(.+?)\/[a-z]*/is)
        const arrayMatch = content.match(/handler\.command\s*=\s*\[([^\]]+)\]/is)

        if (regexMatch) {
            const cmds = regexMatch[1]
                .replace(/^\^?\(?|\)?\$?$/g, '')
                .split('|')
                .map(c => c.replace(/\\(.)/g, '$1').trim().toLowerCase())
            if (cmds.includes(target)) {
                score += 90
                reasons.push('موجود في handler.command')
            }
        } else if (arrayMatch) {
            const cmds = arrayMatch[1]
                .split(',')
                .map(c => c.trim().replace(/^['"]|['"]$/g, '').toLowerCase())
            if (cmds.includes(target)) {
                score += 90
                reasons.push('موجود في مصفوفة handler.command')
            }
        }

        if (content.includes(`'${target}'`) || content.includes(`"${target}"`)) {
            score += 20
            reasons.push('موجود كنص')
        }

        if (score > 0) {
            candidates.push({
                file,
                content,
                fullPath,
                score,
                reason: reasons.join(' | ')
            })
        }
    }

    if (!candidates.length) return null
    candidates.sort((a, b) => b.score - a.score)
    return candidates[0]
}

let handler = async (m, { conn, text, command, isOwner }) => {
    const cmd = command.toLowerCase()

    if (!isOwner) {
        return m.reply(box('🚫', ['🚫 ╎ هذا الأمر للمالك فقط.']))
    }

    if (cmd === 'لينكات') {
        const files = fs.readdirSync(PLUGINS_DIR).filter(f => f.endsWith('.js'))
        let msg = `*◇❐ ═━╾ 🔗 ╼━═ ❐◇*\n`
        let fileCount = 0
        let truncated = false

        for (const file of files) {
            const content = fs.readFileSync(path.join(PLUGINS_DIR, file), 'utf-8')
            const urls = extractUrls(content)
            if (urls.length) {
                const section = `*┃* 📁 ${file}\n` +
                    urls.map((u, i) => `*┃*  ${i + 1} - ${u}`).join('\n') +
                    `\n*┃*\n`

                if (msg.length + section.length > MAX_MSG_LENGTH) {
                    truncated = true
                    break
                }
                fileCount++
                msg += section
            }
        }

        msg += `*┃* 📊 عدد الملفات: ${fileCount}${truncated ? ' (جزء من القائمة لتجنب طول الرسالة)' : ''}\n`
        msg += `*◇❐ ═━╾ 🔗 ╼━═ ❐◇*`
        return m.reply(msg)
    }

    if (cmd === 'تغير') {
        const targetCmd = text.trim().split(/\s+/)[0]?.toLowerCase()
        if (!targetCmd) {
            return m.reply(box('⚠️', ['⚠️ ╎ اكتب اسم الأمر:', '📝 ╎ .تغير منيو']))
        }
        if (!m.quoted) {
            return m.reply(box('⚠️', [
                '⚠️ ╎ رد على صورة/فيديو أو على رسالة فيها رابط catbox واكتب:',
                `📝 ╎ .تغير ${targetCmd}`
            ]))
        }

        const found = findCommandFile(targetCmd)
        if (!found) {
            return m.reply(box('❌', [
                `❌ ╎ ما لقيت أي ملف فيه أمر اسمه ${targetCmd}`,
                '🔗 ╎ اكتب .لينكات وشوف الأسماء الصحيحة'
            ]))
        }

        let newUrl = ''
        let serverName = ''
        const q = m.quoted
        const qText =
            q.text ||
            q.caption ||
            q.message?.imageMessage?.caption ||
            q.message?.videoMessage?.caption ||
            q.message?.conversation ||
            ''

        const urlMatch = String(qText).match(/https?:\/\/[^\s'"`\)\],;\\]+/gi)
        if (urlMatch) {
            newUrl = urlMatch[0]
            serverName = 'رابط جاهز'
        } else {
            const mime = (
                q.mimetype ||
                q.msg?.mimetype ||
                q.message?.imageMessage?.mimetype ||
                q.message?.videoMessage?.mimetype ||
                ''
            ).split(';')[0].trim().toLowerCase()

            if (!mime.startsWith('image/') && !mime.startsWith('video/')) {
                return m.reply(box('❌', ['❌ ╎ رد على صورة أو فيديو أو رسالة فيها رابط']))
            }

            await m.reply(box('⏳', [`⏳ ╎ لقيت الملف: ${found.file}`, '📤 ╎ جاري الرفع إلى Catbox.moe...']))

            let buffer = null
            try { if (q.download) buffer = await q.download() } catch {}
            if (!buffer) {
                try { buffer = await conn.downloadMediaMessage(q) } catch {}
            }
            if (!buffer) {
                try { buffer = await conn.downloadMediaMessage({ message: q.message, key: q.key }) } catch {}
            }
            if (!buffer) {
                return m.reply(box('❌', ['❌ ╎ فشل تنزيل الملف من واتساب', '⚠️ ╎ جرب ترد عليه مرة ثانية']))
            }

            const ext = MIME_EXT[mime] || mime.split('/')[1] || 'jpg'
            const uploadRes = await uploadToCatbox(buffer, `arthur_${Date.now()}.${ext}`, mime)

            if (!uploadRes.ok) {
                if (uploadRes.is412) {
                    return m.reply(box('❌', [
                        '❌ ╎ Catbox رفض الرفع من السيرفر (412: Invalid uploader)',
                        '💡 ╎ الحل الأضمن: ارفع الملف على catbox.moe، ثم رد على الرابط واكتب:',
                        `📝 ╎ .تغير ${targetCmd}`
                    ]))
                }

                return m.reply(box('❌', [
                    '❌ ╎ فشل الرفع على Catbox.moe',
                    `📌 ╎ السبب: ${uploadRes.error}`,
                    '💡 ╎ يمكنك إرسال رابط Catbox جاهز بالرد عليه'
                ]))
            }

            newUrl = uploadRes.url
            serverName = uploadRes.server
        }

        const oldUrls = extractUrls(found.content)
        if (!oldUrls.length) {
            return m.reply(box('❌', [`❌ ╎ ملف ${found.file} ما فيه رابط`, `📌 ╎ أمر: ${targetCmd}`]))
        }

        const oldUrl = oldUrls[0]
        if (oldUrl === newUrl) {
            return m.reply(box('⚠️', ['⚠️ ╎ الرابط الجديد مطابق للرابط الحالي بالفعل.']))
        }

        try {
            const newContent = found.content.split(oldUrl).join(newUrl)
            fs.writeFileSync(found.fullPath, newContent, 'utf-8')
            const check = fs.readFileSync(found.fullPath, 'utf-8')
            if (!check.includes(newUrl)) {
                return m.reply(box('❌', ['❌ ╎ فشل التغيير!', `📁 ╎ الملف: ${found.file}`]))
            }
        } catch {
            return m.reply(box('❌', ['❌ ╎ خطأ أثناء حفظ الملف على السيرفر.', `📁 ╎ الملف: ${found.file}`]))
        }

        return m.reply(box('✅', [
            '✅ ╎ تم التغيير فعلاً',
            `📁 ╎ ${found.file}`,
            `📌 ╎ أمر: ${targetCmd}`,
            `🌐 ╎ السيرفر: ${serverName}`,
            `🔍 ╎ لقيته بـ: ${found.reason}`,
            `🔢 ╎ عدد الروابط في الملف: ${oldUrls.length}`,
            ' ',
            'قبل:',
            oldUrl,
            ' ',
            'الحين:',
            newUrl,
            ' ',
            '🔄 ╎ سوي ريستارت للبوت'
        ]))
    }
}

handler.command = /^(لينكات|تغير)$/i
handler.help = ['لينكات', 'تغير']
handler.tags = ['tools']
handler.section = handler.section || handler.tags?.[0] || 'tools'
handler.category = handler.category || handler.section
handler.owner = true
export default handler