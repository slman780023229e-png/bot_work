// core/imageUploader.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ محرك رفع متعدد الخدمات، الـ APIs، وطرق الإرسال

import fetch from 'node-fetch'
import FormData from 'form-data'
import fs from 'fs'
import path from 'path'

// تحميل متغيرات .env محلياً إذا لم تكن محملة مسبقاً في process.env
function loadLocalEnvIfNeeded() {
    try {
        const envPath = path.resolve(process.cwd(), '.env')
        if (!fs.existsSync(envPath)) return
        const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)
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
    } catch {
        // تجاهل أخطاء قراءة .env
    }
}

loadLocalEnvIfNeeded()

const DEFAULT_IMGBB_KEY = process.env.IMGBB_API_KEY || ''
const DEFAULT_FREEIMAGE_KEY = process.env.FREEIMAGE_API_KEY || '6d207e02198a847aa98d0a2a901485a5'
const DEFAULT_USERHASH = process.env.CATBOX_USERHASH || '4478575393ad6a406dcd08cc8'
const DEFAULT_PROXY_URL = process.env.UPLOAD_PROXY || process.env.CATBOX_PROXY || ''
const DEFAULT_TIMEOUT_MS = 25000

const DEFAULT_GH_TOKEN = process.env.GH_MEDIA_TOKEN || ''
const DEFAULT_GH_OWNER = process.env.GH_MEDIA_OWNER || ''
const DEFAULT_GH_REPO = process.env.GH_MEDIA_REPO || ''
const DEFAULT_GH_BRANCH = process.env.GH_MEDIA_BRANCH || 'main'

const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0',
    'ArthurBot/2.0'
]

async function buildProxyAgent(proxyUrl) {
    if (!proxyUrl || !proxyUrl.trim()) return undefined
    try {
        const mod = await import('https-proxy-agent')
        return new mod.HttpsProxyAgent(proxyUrl.trim())
    } catch {
        return undefined
    }
}

async function fetchWithTimeout(url, options, timeoutMs = DEFAULT_TIMEOUT_MS) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
        return await fetch(url, { ...options, signal: controller.signal })
    } finally {
        clearTimeout(timer)
    }
}

async function runWithRetry(fn, retries = 1, delayMs = 700) {
    let lastErr
    for (let i = 0; i <= retries; i++) {
        try {
            return await fn(i)
        } catch (err) {
            lastErr = err
            if (i < retries) {
                await new Promise(r => setTimeout(r, delayMs * (i + 1)))
            }
        }
    }
    throw lastErr
}

// 0) GitHub Repository Upload (روابط raw دائمة طالما المستودع والملف موجودان)
export async function uploadToGitHubRepo(buffer, options = {}) {
    const token = String(options.ghToken ?? process.env.GH_MEDIA_TOKEN ?? DEFAULT_GH_TOKEN).trim()
    const owner = String(options.ghOwner ?? process.env.GH_MEDIA_OWNER ?? DEFAULT_GH_OWNER).trim()
    const repo = String(options.ghRepo ?? process.env.GH_MEDIA_REPO ?? DEFAULT_GH_REPO).trim()
    const branch = String(options.ghBranch ?? process.env.GH_MEDIA_BRANCH ?? DEFAULT_GH_BRANCH).trim() || 'main'
    const agent = options.agent
    const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS

    if (!token || !owner || !repo) {
        throw new Error('GitHub: إعدادات GH_MEDIA_TOKEN أو GH_MEDIA_OWNER أو GH_MEDIA_REPO غير مضبوطة')
    }

    const safeName = String(options.filename || `arthur_${Date.now()}.jpg`).replace(/[^a-zA-Z0-9._-]/g, '_')
    const folder = String(options.folder || 'uploads').replace(/^\/+|\/+$/g, '')
    const encodedPath = (folder ? `${folder}/${Date.now()}_${safeName}` : `${Date.now()}_${safeName}`)
        .split('/')
        .map(part => encodeURIComponent(part))
        .join('/')

    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`

    const res = await fetchWithTimeout(apiUrl, {
        method: 'PUT',
        ...(agent ? { agent } : {}),
        headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/vnd.github+json',
            'Content-Type': 'application/json',
            'User-Agent': USER_AGENTS[2]
        },
        body: JSON.stringify({
            message: `upload ${safeName} via ARTHUR BOT`,
            content: buffer.toString('base64'),
            branch
        })
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.content?.path) {
        throw new Error(`GitHub: ${data?.message || `HTTP ${res.status}`}`)
    }

    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${data.content.path}`
    return {
        url: rawUrl,
        path: data.content.path,
        server: 'GitHub Raw',
        method: 'github-contents-api'
    }
}

// 1A) ImgBB عبر Base64 API
async function uploadImgBBBase64(buffer, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('ImgBB: مفتاح IMGBB_API_KEY غير مضبوط')

    const form = new FormData()
    form.append('key', apiKey)
    form.append('image', buffer.toString('base64'))

    const res = await fetchWithTimeout('https://api.imgbb.com/1/upload', {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    const url = data?.data?.url || data?.data?.display_url || ''
    if (!res.ok || !data?.success || !url) {
        throw new Error(`ImgBB-b64: ${data?.error?.message || `HTTP ${res.status}`}`)
    }
    return { url, server: 'ImgBB', method: 'base64-api' }
}

// 1B) ImgBB عبر Multipart File API
async function uploadImgBBMultipart(buffer, filename, mime, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('ImgBB: مفتاح IMGBB_API_KEY غير مضبوط')

    const form = new FormData()
    form.append('key', apiKey)
    form.append('image', buffer, { filename, contentType: mime, knownLength: buffer.length })

    const res = await fetchWithTimeout('https://api.imgbb.com/1/upload', {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[1] }
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    const url = data?.data?.url || data?.data?.display_url || ''
    if (!res.ok || !data?.success || !url) {
        throw new Error(`ImgBB-file: ${data?.error?.message || `HTTP ${res.status}`}`)
    }
    return { url, server: 'ImgBB', method: 'multipart-api' }
}

// 2A) Freeimage.host عبر Base64 API
async function uploadFreeimageBase64(buffer, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: مفتاح API غير متوفر')

    const form = new FormData()
    form.append('key', apiKey)
    form.append('action', 'upload')
    form.append('format', 'json')
    form.append('source', buffer.toString('base64'))

    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) {
        throw new Error(`Freeimage-b64: ${data?.error?.message || `HTTP ${res.status}`}`)
    }
    return { url, server: 'Freeimage.host', method: 'base64-api' }
}

// 2B) Freeimage.host عبر Multipart File API
async function uploadFreeimageMultipart(buffer, filename, mime, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: مفتاح API غير متوفر')

    const form = new FormData()
    form.append('key', apiKey)
    form.append('action', 'upload')
    form.append('format', 'json')
    form.append('source', buffer, { filename, contentType: mime, knownLength: buffer.length })

    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[1] }
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) {
        throw new Error(`Freeimage-file: ${data?.error?.message || `HTTP ${res.status}`}`)
    }
    return { url, server: 'Freeimage.host', method: 'multipart-api' }
}

// 3) Pomf / Pomf2 Multipart
async function uploadPomfEndpoint(name, endpoint, baseUrl, buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('files[]', buffer, { filename, contentType: mime, knownLength: buffer.length })

    const res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: {
            ...form.getHeaders(),
            'User-Agent': USER_AGENTS[0],
            'Referer': baseUrl
        }
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    let rawUrl = data?.files?.[0]?.url || data?.url || ''
    if (!rawUrl) throw new Error(`${name}: لم يرجع رابطاً`)
    if (!/^https?:\/\//i.test(rawUrl)) {
        rawUrl = baseUrl.replace(/\/+$/, '') + '/' + rawUrl.replace(/^\/+/, '')
    }
    return { url: rawUrl, server: name, method: 'multipart-files[]' }
}

// 4) Catbox FileUpload (مع userhash ثم بدون userhash)
async function uploadCatboxMultipart(buffer, filename, mime, userhash, agent, timeoutMs, uaIndex = 0) {
    const form = new FormData()
    form.append('reqtype', 'fileupload')
    if (userhash) form.append('userhash', userhash)
    form.append('fileToUpload', buffer, { filename, contentType: mime, knownLength: buffer.length })

    const res = await fetchWithTimeout('https://catbox.moe/user/api.php', {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: {
            ...form.getHeaders(),
            'User-Agent': USER_AGENTS[uaIndex % USER_AGENTS.length],
            'Referer': 'https://catbox.moe/'
        }
    }, timeoutMs)

    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) {
        throw new Error(`Catbox(${userhash ? 'hash' : 'anon'}): ${res.status} ${txt.slice(0, 80)}`)
    }
    return { url: txt, server: 'Catbox.moe', method: userhash ? 'fileupload+userhash' : 'fileupload-anon' }
}

// 5) Catbox URL Upload
async function uploadCatboxByUrl(sourceUrl, userhash, agent, timeoutMs) {
    const form = new FormData()
    form.append('reqtype', 'urlupload')
    if (userhash) form.append('userhash', userhash)
    form.append('url', sourceUrl)

    const res = await fetchWithTimeout('https://catbox.moe/user/api.php', {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)

    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) {
        throw new Error(`Catbox-urlupload: ${res.status} ${txt.slice(0, 80)}`)
    }
    return { url: txt, server: 'Catbox.moe', method: 'urlupload' }
}

// 6) Telegraph Upload (للصور)
async function uploadToTelegraph(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })

    const res = await fetchWithTimeout('https://telegra.ph/upload', {
        method: 'POST',
        body: form,
        ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    const src = Array.isArray(data) ? data[0]?.src : ''
    if (!res.ok || !src) {
        throw new Error(`Telegraph: ${res.status}`)
    }
    return { url: `https://telegra.ph${src}`, server: 'Telegraph', method: 'multipart-file' }
}

/**
 * دالة موحدة تجرب خدمات متعددة وطرق إرسال مختلفة تلقائياً
 */
export async function uploadMediaSmart(input, options = {}) {
    const imgbbKey = String(options.imgbbKey ?? DEFAULT_IMGBB_KEY).trim()
    const freeimageKey = String(options.freeimageKey ?? DEFAULT_FREEIMAGE_KEY).trim()
    const userhash = String(options.userhash ?? DEFAULT_USERHASH).trim()
    const proxyUrl = String(options.proxyUrl ?? DEFAULT_PROXY_URL).trim()
    const sourceUrl = String(options.sourceUrl || '').trim()
    const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS
    const agent = await buildProxyAgent(proxyUrl)

    const ghToken = String(options.ghToken ?? process.env.GH_MEDIA_TOKEN ?? DEFAULT_GH_TOKEN).trim()
    const ghOwner = String(options.ghOwner ?? process.env.GH_MEDIA_OWNER ?? DEFAULT_GH_OWNER).trim()
    const ghRepo = String(options.ghRepo ?? process.env.GH_MEDIA_REPO ?? DEFAULT_GH_REPO).trim()
    const ghBranch = String(options.ghBranch ?? process.env.GH_MEDIA_BRANCH ?? DEFAULT_GH_BRANCH).trim() || 'main'

    const errors = []

    // إذا تم تمرير رابط نصي مباشر
    if (typeof input === 'string' && /^https?:\/\//i.test(input.trim())) {
        const cleanUrl = input.trim()
        try {
            const res = await runWithRetry(() => uploadCatboxByUrl(cleanUrl, userhash, agent, timeoutMs), 1)
            return { ok: true, ...res, errors }
        } catch (err) {
            errors.push(err?.message || 'فشل urlupload')
        }
        return { ok: false, error: errors.join(' | '), errors }
    }

    let buffer = input
    if (typeof input === 'string' && fs.existsSync(input)) {
        buffer = fs.readFileSync(input)
    }

    if (!Buffer.isBuffer(buffer) || !buffer.length) {
        return { ok: false, error: 'الملف فارغ أو غير صالح', errors }
    }

    const filename = options.filename || `arthur_${Date.now()}.jpg`
    const mime = options.mime || 'image/jpeg'
    const isImage = mime.startsWith('image/')

    const providers = []

    // الأولوية الأولى: رفع إلى مستودع GitHub الخاص بك إذا كانت بياناته مضبوطة
    if (ghToken && ghOwner && ghRepo) {
        providers.push(() => uploadToGitHubRepo(buffer, {
            filename,
            folder: options.folder || 'uploads',
            ghToken,
            ghOwner,
            ghRepo,
            ghBranch,
            agent,
            timeoutMs
        }))
    }

    // خدمات الصور (أكثر من API وأكثر من طريقة إرسال)
    if (isImage) {
        if (imgbbKey) {
            providers.push(() => uploadImgBBBase64(buffer, imgbbKey, agent, timeoutMs))
            providers.push(() => uploadImgBBMultipart(buffer, filename, mime, imgbbKey, agent, timeoutMs))
        }
        if (freeimageKey) {
            providers.push(() => uploadFreeimageBase64(buffer, freeimageKey, agent, timeoutMs))
            providers.push(() => uploadFreeimageMultipart(buffer, filename, mime, freeimageKey, agent, timeoutMs))
        }
        providers.push(() => uploadToTelegraph(buffer, filename, mime, agent, timeoutMs))
    }

    // خدمات عامة (صور، فيديو، صوت، ملفات)
    providers.push(() => uploadPomfEndpoint('Pomf2', 'https://pomf2.lain.la/upload.php', 'https://pomf2.lain.la/', buffer, filename, mime, agent, timeoutMs))
    providers.push(() => uploadPomfEndpoint('Pomf', 'https://pomf.lain.la/upload.php', 'https://pomf.lain.la/', buffer, filename, mime, agent, timeoutMs))

    if (userhash) {
        providers.push(() => uploadCatboxMultipart(buffer, filename, mime, userhash, agent, timeoutMs, 0))
    }
    providers.push(() => uploadCatboxMultipart(buffer, filename, mime, '', agent, timeoutMs, 1))

    if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
        providers.push(() => uploadCatboxByUrl(sourceUrl, userhash, agent, timeoutMs))
    }

    for (const runProvider of providers) {
        try {
            const res = await runWithRetry(() => runProvider(), 1, 600)
            return { ok: true, ...res, errors }
        } catch (err) {
            errors.push(err?.message || 'فشل غير معروف')
        }
    }

    return {
        ok: false,
        error: errors.join(' | '),
        errors
    }
}

export { uploadToGitHubRepo }
export default { uploadMediaSmart, uploadToGitHubRepo }