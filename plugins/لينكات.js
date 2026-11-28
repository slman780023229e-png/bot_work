// plugins/لينكات.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ عرض وتغيير الروابط مع توضيح الموقع والطريقة الناجحة

import fs from 'fs'
import path from 'path'
import { uploadMediaSmart } from '../core/imageUploader.js'

const PLUGINS_DIR = './plugins'
const MAX_MSG_LENGTH = 4500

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

function detectHostFromUrl(url = '') {
    const u = url.toLowerCase()
    if (u.includes('catbox.moe')) return 'Catbox.moe'
    if (u.includes('ibb.co')) return 'ImgBB'
    if (u.includes('freeimage.host')) return 'Freeimage.host'
    if (u.includes('telegra.ph')) return 'Telegraph'
    if (u.includes('pomf2.lain.la')) return 'Pomf2'
    if (u.includes('pomf.lain.la')) return 'Pomf'
    try {
        return new URL(url).hostname
    } catch {
        return 'رابط خارجي'
    }
}

function extractUrls(content) {
    const matches = content.match(/https?:\/\/[^\s'"`\)\],;\\]+/gi) || []
    return matches.filter(u =>
        u.includes('catbox.moe') ||
        u.includes('ibb.co') ||
        u.includes('freeimage.host') ||
        u.includes('telegra.ph') ||
        u.includes('pomf') ||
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
        let urlCount = 0
        let truncated = false

        for (const file of files) {
            const content = fs.readFileSync(path.join(PLUGINS_DIR, file), 'utf-8')
            const urls = extractUrls(content)
            if (urls.length) {
                const section = `*┃* 📁 ${file}\n` +
                    urls.map((u, i) => {
                        urlCount++
                        const host = detectHostFromUrl(u)
                        return `*┃*  ${i + 1} - [${host}] ${u}`
                    }).join('\n') +
                    `\n*┃*\n`

                if (msg.length + section.length > MAX_MSG_LENGTH) {
                    truncated = true
                    break
                }
                fileCount++
                msg += section
            }
        }

        msg += `*┃* 📊 الملفات: ${fileCount} | الروابط: ${urlCount}${truncated ? ' (جزء من القائمة)' : ''}\n`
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
                '⚠️ ╎ رد على صورة/فيديو أو على رسالة فيها رابط واكتب:',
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
        let methodName = ''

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
            serverName = detectHostFromUrl(newUrl)
            methodName = 'رابط جاهز مرسل'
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

            await m.reply(box('⏳', [
                `⏳ ╎ لقيت الملف: ${found.file}`,
                '📤 ╎ جاري تجربة الخدمات والطرق...'
            ]))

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
            const uploaded = await uploadMediaSmart(buffer, {
                filename: `arthur_${Date.now()}.${ext}`,
                mime
            })

            if (!uploaded?.ok || !uploaded?.url) {
                return m.reply(box('❌', [
                    '❌ ╎ فشل الرفع على كل الخدمات',
                    `📌 ╎ التفاصيل: ${uploaded?.error || 'تعذر الرفع'}`,
                    '💡 ╎ أرسل رابطاً جاهزاً بالرد عليه'
                ]))
            }

            newUrl = uploaded.url
            serverName = uploaded.server || detectHostFromUrl(newUrl)
            methodName = uploaded.method || 'رفع تلقائي'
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
            `🌐 ╎ الموقع اللي ضبط: ${serverName}`,
            `⚙️ ╎ الطريقة/API اللي ضبط: ${methodName}`,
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