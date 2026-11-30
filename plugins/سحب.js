// plugins/سحب.js
// ✦ ARTHUR BOT ✦ سحب + رابط + حذف_سحب - كله في ملف واحد
// رفع: .سحب 1 ارثر / .سحب 3 ارثر / .رابط 2 ارثر
// حذف: .حذف_سحب / .حذف_سحب 1 / .حذف_سحب غيتهاب 1 / .حذف_سحب الكل
// 1=GitHub 2=ImgBB 3=Catbox 4=Postimages 5=Freeimage 6=Imgur 7=Telegraph 8=Pomf 9=0x0 10=Uguu 11=Pixeldrain 12=TmpFiles 13=Transfer 14=File.io 15=Gofile 16=Litterbox

import fs from 'fs'
import path from 'path'
import { uploadMediaSmart } from '../core/imageUploader.js'

const MIME_EXT = {
    'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png',
    'image/webp': 'webp', 'image/gif': 'gif',
    'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/quicktime': 'mov',
    'audio/mpeg': 'mp3', 'audio/ogg': 'ogg',
    'application/pdf': 'pdf', 'application/zip': 'zip'
}

const SERVERS = {
    '1': 'github', '2': 'imgbb', '3': 'catbox', '4': 'postimages',
    '5': 'freeimage', '6': 'imgur', '7': 'telegraph', '8': 'pomf',
    '9': '0x0', '10': 'uguu', '11': 'pixeldrain', '12': 'tmpfiles',
    '13': 'transfer', '14': 'fileio', '15': 'gofile', '16': 'litterbox'
}
const SERVER_NAMES = {
    github: 'GitHub', imgbb: 'ImgBB', catbox: 'Catbox', postimages: 'Postimages',
    freeimage: 'Freeimage', imgur: 'Imgur', telegraph: 'Telegraph', pomf: 'Pomf',
    '0x0': '0x0.st', uguu: 'Uguu', pixeldrain: 'Pixeldrain', tmpfiles: 'TmpFiles',
    transfer: 'Transfer.sh', fileio: 'File.io', gofile: 'Gofile', litterbox: 'Litterbox'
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

// ✦ جديد: يحول رابط GitHub الطويل لصيغة jsDelivr الأقصر ✦
function makeGithubShort(rawUrl) {
    try {
        const m = String(rawUrl || '').match(/raw\.githubusercontent\.com\/([^\/]+)\/([^\/]+)\/([^\/]+)\/(.+)/)
        if (m) {
            let repo = m[2]
            if (repo === '-arthur-media') repo = 'arthur'
            return `https://cdn.jsdelivr.net/gh/${m[1]}/${repo}@${m[3]}/${m[4]}`
        }
        // لو الرابط فيه الاسم القديم نصلحه
        if (String(rawUrl).includes('-arthur-media')) return String(rawUrl).replace('-arthur-media', 'arthur')
    } catch {}
    return rawUrl
}

async function shortenLink(longUrl) {
    longUrl = makeGithubShort(longUrl)
    const encoded = encodeURIComponent(longUrl)
    try {
        const r1 = await fetch(`https://is.gd/create.php?format=simple&url=${encoded}`)
        const t1 = (await r1.text()).trim()
        if (r1.ok && t1.startsWith('https://is.gd/')) return t1
    } catch {}
    try {
        const r2 = await fetch(`https://v.gd/create.php?format=simple&url=${encoded}`)
        const t2 = (await r2.text()).trim()
        if (r2.ok && t2.startsWith('https://v.gd/')) return t2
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

// ============ ✦ حذف من غيت هاب ✦ ============
function gh() {
    loadEnvFromPossiblePaths()
    let repo = String(process.env.GH_MEDIA_REPO || '').trim()
    if (repo === '-arthur-media') repo = 'arthur'
    return {
        token: String(process.env.GH_MEDIA_TOKEN || '').trim(),
        owner: String(process.env.GH_MEDIA_OWNER || '').trim(),
        repo,
        branch: String(process.env.GH_MEDIA_BRANCH || 'main').trim()
    }
}

async function listGithubFiles() {
    const { token, owner, repo, branch } = gh()
    if (!token || !owner || !repo) throw new Error('غيت هاب مو مضبوط في env')
    const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json', 'User-Agent': 'ArthurBot/2.0' }
    const treeUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`
    const res = await fetch(treeUrl, { headers })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.message || `GitHub: HTTP ${res.status}`)
    let all = []
    if (Array.isArray(data?.tree)) {
        for (const f of data.tree) {
            if (f.type !== 'blob') continue
            if (f.path === '.gitkeep' || f.path.endsWith('/.gitkeep')) continue
            const name = f.path.split('/').pop()
            all.push({ name, path: f.path, sha: f.sha, size: f.size || 0 })
        }
    }
    if (!all.length) {
        const url = `https://api.github.com/repos/${owner}/${repo}/contents?ref=${branch}`
        const r2 = await fetch(url, { headers })
        const d2 = await r2.json().catch(() => null)
        if (Array.isArray(d2)) for (const f of d2) if (f.type === 'file') all.push({ name: f.name, path: f.path, sha: f.sha, size: f.size })
    }
    all.sort((a, b) => b.name.localeCompare(a.name))
    return all
}

async function deleteGithubFile(file) {
    const { token, owner, repo, branch } = gh()
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(file.path).replace(/%2F/g, '/')}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'ArthurBot/2.0' },
        body: JSON.stringify({ message: `delete ${file.name} via ARTHUR BOT`, sha: file.sha, branch })
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`)
    return true
}

async function handleDelete(m, conn, text) {
    const raw = (text || '').trim()
    if (!raw) {
        await react(conn, m, '📋')
        await conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 📋 جاري جلب قائمة غيت هاب...\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        try {
            const all = await listGithubFiles()
            if (!all.length) return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 📂 غيت هاب فاضي، ما فيه ملفات.\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
            let msg = `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 🗑️ *قائمة غيت هاب - ${all.length} ملف*\n*┃*\n`
            all.slice(0, 50).forEach((f, i) => { msg += `*┃* ${i + 1}. ${f.name}\n` })
            if (all.length > 50) msg += `*┃* ... وباقي ${all.length - 50} ملف\n`
            msg += `*┃*\n*┃* • للحذف: *.حذف_سحب 1*\n*┃* • لحذف الكل: *.حذف_سحب الكل*\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`
            return conn.reply(m.chat, msg, m)
        } catch (e) {
            await react(conn, m, '❌')
            return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ ${e.message}\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        }
    }
    let target = raw.replace(/^(غيتهاب|github|قيت|غيت)\s+/i, '').trim()
    const isAll = /^(الكل|كل|all)$/i.test(target)
    if (isAll) {
        await react(conn, m, '⚠️')
        await conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ⚠️ جاري حذف الكل من غيت هاب...\n*┃* ⏳ لا تطلع، هذا ياخذ وقت\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        try {
            const all = await listGithubFiles()
            if (!all.length) return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 📂 غيت هاب فاضي أصلاً.\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
            let ok = 0, fail = 0
            for (const f of all) {
                try { await deleteGithubFile(f); ok++ } catch { fail++ }
                await new Promise(r => setTimeout(r, 300))
            }
            await react(conn, m, '✅')
            return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ✅ *تم حذف الكل*\n*┃*\n*┃* 🗑️ *تم حذف:* ${ok}\n*┃* ❌ *فشل:* ${fail}\n*┃* 📂 *السيرفر:* GitHub\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        } catch (e) {
            await react(conn, m, '❌')
            return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ ${e.message}\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        }
    }
    await react(conn, m, '🗑️')
    try {
        const all = await listGithubFiles()
        if (!all.length) return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 📂 غيت هاب فاضي.\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        let file = null
        if (/^\d+$/.test(target)) {
            const num = parseInt(target)
            file = all[num - 1]
            if (!file) return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ رقم ${num} مو موجود، عندك بس ${all.length} ملف.\n*┃* • شوف القائمة: *.حذف_سحب*\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        } else {
            file = all.find(f => f.name.toLowerCase() === target.toLowerCase()) || all.find(f => f.name.toLowerCase().includes(target.toLowerCase()))
            if (!file) return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ ما لقيت ملف اسمه *${target}*\n*┃* • شوف القائمة: *.حذف_سحب*\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        }
        await deleteGithubFile(file)
        await react(conn, m, '✅')
        return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ✅ *تم الحذف بنجاح*\n*┃*\n*┃* 🗑️ *الملف:* ${file.name}\n*┃* 📂 *المسار:* ${file.path}\n*┃* 📤 *السيرفر:* GitHub\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    } catch (e) {
        await react(conn, m, '❌')
        return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ فشل الحذف: ${e.message}\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    }
}

async function handleUpload(m, conn, text) {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || q.mediaType || ''
    let serverKey = '1'
    let nameText = (text || '').trim()
    const parts = nameText.split(/\s+/).filter(Boolean)
    if (SERVERS[parts[0]]) {
        serverKey = parts[0]
        nameText = parts.slice(1).join(' ')
    }
    const serverKeyName = SERVERS[serverKey]
    const serverShow = SERVER_NAMES[serverKeyName] || serverKeyName

    if (!mime || /text|conversation/i.test(mime)) {
        await react(conn, m, '📥')
        return conn.reply(m.chat,
            `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
            `*┃* 📥 *سحب ورفع*\n` +
            `*┃*\n` +
            `*┃* • رد على صورة / فيديو / ملف واكتب *.سحب*\n` +
            `*┃*\n` +
            `*┃* *الأفضل:*\n` +
            `*┃* • *.سحب 1 ارثر* = GitHub\n` +
            `*┃* • *.سحب 2 ارثر* = ImgBB\n` +
            `*┃* • *.سحب 3 ارثر* = Catbox\n` +
            `*┃* • *.سحب 4 ارثر* = Postimages\n` +
            `*┃* • *.سحب 5 ارثر* = Freeimage\n` +
            `*┃* • *.سحب 6 ارثر* = Imgur\n` +
            `*┃* • *.سحب 7 ارثر* = Telegraph\n` +
            `*┃* • *.سحب 8 ارثر* = Pomf\n` +
            `*┃*\n` +
            `*┃* *الوسط:*\n` +
            `*┃* • *.سحب 9 ارثر* = 0x0.st\n` +
            `*┃* • *.سحب 10 ارثر* = Uguu\n` +
            `*┃* • *.سحب 11 ارثر* = Pixeldrain\n` +
            `*┃* • *.سحب 12 ارثر* = TmpFiles\n` +
            `*┃*\n` +
            `*┃* *الأسوأ - مؤقت:*\n` +
            `*┃* • *.سحب 13 ارثر* = Transfer.sh\n` +
            `*┃* • *.سحب 14 ارثر* = File.io\n` +
            `*┃* • *.سحب 15 ارثر* = Gofile\n` +
            `*┃* • *.سحب 16 ارثر* = Litterbox\n` +
            `*┃*\n` +
            `*┃* • *.سحب ارثر* = تلقائي 1 GitHub\n` +
            `*┃* • *.رابط 3 ارثر* = نفس السحب\n` +
            `*┃* • *.حذف_سحب* = قائمة الحذف\n` +
            `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    }

    await react(conn, m, '📥')
    await conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 📥 جاري سحب الملف...\n*┃* 📤 السيرفر: ${serverShow} (${serverKey})\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)

    try {
        loadEnvFromPossiblePaths()
        const buffer = await q.download()
        if (!Buffer.isBuffer(buffer) || !buffer.length) {
            await react(conn, m, '❌')
            return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ خطأ: تعذر سحب الملف من الرسالة.\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        }
        await react(conn, m, '📤')
        await conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 📤 جاري الرفع...\n*┃* ☁️ قاعد ارفعه لـ ${serverShow}\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)

        const cleanMime = String(mime).split(';')[0].trim().toLowerCase()
        const ext = MIME_EXT[cleanMime] || cleanMime.split('/')[1] || 'bin'
        const customName = cleanName(nameText)
        const baseName = customName || Math.random().toString(36).slice(2, 8)
        const safeName = customName ? `${baseName}.${ext}` : `arthur_${baseName}.${ext}`

        const result = await uploadMediaSmart(buffer, {
            filename: safeName, mime: cleanMime, folder: '',
            server: serverKeyName, serverIndex: serverKey,
            forceServer: serverKeyName, preferredServer: serverKeyName
        })

        if (result?.ok && result?.url) {
            await react(conn, m, '🔗')
            await conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* 🔗 تم الرفع، جاري اختصار الرابط...\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
            const shortUrl = await shortenLink(result.url)
            await react(conn, m, '✅')
            return conn.reply(m.chat,
                `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n` +
                `*┃* ✅ *تم السحب والرفع بنجاح*\n` +
                `*┃*\n` +
                `*┃* 📤 *السيرفر:* ${result.server || serverShow} (${serverKey})\n` +
                `*┃* 📁 *الاسم:* ${safeName}\n` +
                `*┃* 🔗 *الرابط:* ${shortUrl}\n` +
                `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
        }
        await react(conn, m, '❌')
        return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ *فشل الرفع*\n*┃* 📛 *السبب:* ${result?.error || 'فشل غير معروف'}\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    } catch (err) {
        await react(conn, m, '❌')
        return conn.reply(m.chat, `*◇❐ ═━━╾ ⚡ ╼━━═ ❐◇*\n*┃* ❌ خطأ في السحب: ${err?.message || String(err)}\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)
    }
}

const handler = async (m, { conn, text, command }) => {
    const body = (m.text || m.msg?.text || m.msg?.caption || '').trim()
    const firstWord = body.replace(/^[.,!\/]/, '').split(/\s+/)[0]?.toLowerCase() || ''
    const cmd = (command || firstWord || '').toLowerCase().replace(/[-_]/g, '_')
    if (cmd === 'حذف_سحب' || firstWord === 'حذف_سحب' || firstWord === 'حذف-سحب') {
        return handleDelete(m, conn, text)
    }
    return handleUpload(m, conn, text)
}

handler.help = ['سحب', 'رابط', 'حذف_سحب']
handler.tags = ['tools']
handler.command = /^(سحب|رابط|حذف_سحب|حذف-سحب)$/i
export default handler