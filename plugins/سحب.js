// plugins/سحب.js
// ✦ ARTHUR BOT ✦ سحب 1 = غيت هاب ، سحب 2 = الموقع الثاني ...

import fs from 'fs'
import path from 'path'
import { uploadMediaSmart } from '../core/imageUploader.js'

const MIME_EXT = {
    'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png',
    'image/webp': 'webp', 'image/gif': 'gif',
    'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/quicktime': 'mov',
    'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'application/pdf': 'pdf'
}

// ✦ هنا ترتيب المواقع من ملف core
// 1 = غيت هاب ، 2 = الموقع الثاني ، 3 = الثالث ...
const SERVERS = {
    '1': 'github',
    '2': 'catbox',
    '3': 'telegraph',
    '4': 'uguu',
    '5': 'fileio'
}

function loadEnvFromPossiblePaths() {
    const candidates = [path.resolve(process.cwd(), '.env'), path.resolve(process.cwd(), '..', '.env')]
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
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1)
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

async function react(conn, m, emoji) {
    try { await conn.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

async function shortenLink(longUrl) {
    const encoded = encodeURIComponent(longUrl)
    try {
        const r1 = await fetch(`https://is.gd/create.php?format=simple&url=${encoded}`)
        const t1 = (await r1.text()).trim()
        if (r1.ok && t1.startsWith('https://is.gd/')) return t1
    } catch {}
    try {
        const r2 = await fetch(`https://tinyurl.com/api-create.php?url=${encoded}`)
        const t2 = (await r2.text()).trim()
        if (r2.ok && t2.startsWith('https://tinyurl.com/')) return t2
    } catch {}
    try {
        const r3 = await fetch('https://cleanuri.com/api/v1/shorten', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `url=${encoded}`
        })
        const j3 = await r3.json().catch(() => null)
        if (j3?.result_url) return j3.result_url
    } catch {}
    return longUrl
}

const handler = async (m, { conn, text }) => {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || q.mediaType || ''

    // ✦ تحليل الأمر: سحب 1 ارثر / سحب 2 ارثر / سحب ارثر / رابط 1 ارثر
    let serverKey = '1' // الافتراضي غيت هاب
    let nameText = (text || '').trim()
    const parts = nameText.split(/\s+/)
    if (SERVERS[parts[0]]) {
        serverKey = parts[0]
        nameText = parts.slice(1).join(' ')
    }
    const serverName = SERVERS[serverKey]

    if (!mime || /text|conversation/i.test(mime)) {
        await react(conn, m, '📥')
        return conn.reply(m.chat,
            `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
            `*┃* 📥 *سحب ورفع*\n` +
            `*┃*\n` +
            `*┃* • *.سحب 1 ارثر* = من غيت هاب\n` +
            `*┃* • *.سحب 2 ارثر* = من الموقع الثاني\n` +
            `*┃* • *.سحب 3 ارثر* = من الموقع الثالث\n` +
            `*┃* • *.سحب ارثر* = تلقائي غيت هاب\n` +
            `*┃* • *.رابط 1 ارثر* = نفس السحب\n` +
            `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    }

    await react(conn, m, '📥')
    await conn.reply(m.chat,
        `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
        `*┃* 📥 جاري السحب من ${serverName}...\n` +
        `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)

    try {
        loadEnvFromPossiblePaths()
        const buffer = await q.download()
        if (!Buffer.isBuffer(buffer) || !buffer.length) {
            await react(conn, m, '❌')
            return conn.reply(m.chat,
                `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
                `*┃* ❌ تعذر سحب الملف.\n` +
                `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        }

        await react(conn, m, '📤')
        const cleanMime = String(mime).split(';')[0].trim().toLowerCase()
        const ext = MIME_EXT[cleanMime] || cleanMime.split('/')[1] || 'bin'
        const customName = cleanName(nameText)
        const baseName = customName || Math.random().toString(36).slice(2, 8)
        const safeName = customName ? `${baseName}.${ext}` : `arthur_${baseName}.${ext}`

        // ✦ هنا نرسل رقم السيرفر لـ core
        const result = await uploadMediaSmart(buffer, {
            filename: safeName,
            mime: cleanMime,
            folder: '',
            server: serverName,
            serverIndex: serverKey,
            forceServer: serverName,
            preferredServer: serverName
        })

        if (result?.ok && result?.url) {
            await react(conn, m, '🔗')
            const shortUrl = await shortenLink(result.url)
            await react(conn, m, '✅')
            return conn.reply(m.chat,
                `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
                `*┃* ✅ *تم السحب والرفع بنجاح*\n` +
                `*┃*\n` +
                `*┃* 📤 *السيرفر:* ${result.server || serverName} (${serverKey})\n` +
                `*┃* 📁 *الاسم:* ${safeName}\n` +
                `*┃* 🔗 *الرابط:* ${shortUrl}\n` +
                `*┃* ☁️ *الرابط الأصلي:* ${result.url}\n` +
                `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        }

        await react(conn, m, '❌')
        return conn.reply(m.chat,
            `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
            `*┃* ❌ *فشل الرفع*\n` +
            `*┃* 📛 *السبب:* ${result?.error || 'فشل غير معروف'}\n` +
            `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    } catch (err) {
        await react(conn, m, '❌')
        return conn.reply(m.chat,
            `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
            `*┃* ❌ خطأ: ${err?.message || String(err)}\n` +
            `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    }
}

handler.help = ['سحب', 'لرابط']
handler.tags = ['tools']
handler.command = /^(سحب|رابط)$/i
export default handler