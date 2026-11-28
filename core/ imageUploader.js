// core/imageUploader.js
// ✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✦ محرك رفع - كل المفاتيح من env فقط، ما فيه مفاتيح مكتوبة في الكود
// ✦ معدل: رفع مباشر بدون مجلد وبدون رقم - الملف باسمه فقط

import fetch from 'node-fetch'
import FormData from 'form-data'
import fs from 'fs'
import path from 'path'

// ✅ نقرأ .env محلياً فقط لو ما كان محمل في متغيرات البيئة
// في الاستضافة، المتغيرات تكون محملة أصلاً، فهذا ما يضر
function loadLocalEnvIfNeeded() {
    try {
        // لو التوكن موجود أصلاً في البيئة، لا تقرأ .env
        if (process.env.GH_MEDIA_TOKEN) return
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
            if (key && !process.env[key]) process.env[key] = val
        }
    } catch {}
}

loadLocalEnvIfNeeded()

// ✅ كل المفاتيح من env فقط - ما فيه رقم مكتوب هنا
const getEnv = (key) => String(process.env[key] || '').trim()

const DEFAULT_IMGBB_KEY = () => getEnv('IMGBB_API_KEY')
const DEFAULT_FREEIMAGE_KEY = () => getEnv('FREEIMAGE_API_KEY')
const DEFAULT_USERHASH = () => getEnv('CATBOX_USERHASH')
const DEFAULT_PROXY_URL = () => getEnv('UPLOAD_PROXY') || getEnv('CATBOX_PROXY')
const DEFAULT_IMGUR_CLIENT_ID = () => getEnv('IMGUR_CLIENT_ID')
const DEFAULT_POSTIMAGES_KEY = () => getEnv('POSTIMAGES_API_KEY')

const DEFAULT_GH_TOKEN = () => getEnv('GH_MEDIA_TOKEN')
const DEFAULT_GH_OWNER = () => getEnv('GH_MEDIA_OWNER')
const DEFAULT_GH_REPO = () => getEnv('GH_MEDIA_REPO')
const DEFAULT_GH_BRANCH = () => getEnv('GH_MEDIA_BRANCH') || 'main'

const DEFAULT_TIMEOUT_MS = 25000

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
    } catch { return undefined }
}

async function fetchWithTimeout(url, options, timeoutMs = DEFAULT_TIMEOUT_MS) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try { return await fetch(url, { ...options, signal: controller.signal }) }
    finally { clearTimeout(timer) }
}

async function runWithRetry(fn, retries = 1, delayMs = 700) {
    let lastErr
    for (let i = 0; i <= retries; i++) {
        try { return await fn(i) }
        catch (err) {
            lastErr = err
            if (i < retries) await new Promise(r => setTimeout(r, delayMs * (i + 1)))
        }
    }
    throw lastErr
}

// 0) GitHub - الأولوية الأولى لأنه من env و دائم
// ✦ معدل: الملف مباشرة في الجذر، بدون مجلد وبدون Date.now()
export async function uploadToGitHubRepo(buffer, options = {}) {
    const token = String(options.ghToken ?? DEFAULT_GH_TOKEN()).trim()
    const owner = String(options.ghOwner ?? DEFAULT_GH_OWNER()).trim()
    const repo = String(options.ghRepo ?? DEFAULT_GH_REPO()).trim()
    const branch = String(options.ghBranch ?? DEFAULT_GH_BRANCH()).trim() || 'main'
    const agent = options.agent
    const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS

    if (!token || !owner || !repo) {
        throw new Error('GitHub: ضع GH_MEDIA_TOKEN و GH_MEDIA_OWNER و GH_MEDIA_REPO في env')
    }

    const safeName = String(options.filename || `arthur_${Date.now()}.jpg`).replace(/[^a-zA-Z0-9._-]/g, '_')

    // ✦ الملف مباشرة باسمه فقط - بدون مجلد وبدون رقم
    const encodedPath = encodeURIComponent(safeName)

    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`

    // ✦ اذا الملف موجود بنفس الاسم، نجيب الـ sha عشان نستبدله
    let existingSha = null
    try {
        const check = await fetchWithTimeout(apiUrl + `?ref=${branch}`, {
            method: 'GET',
            ...(agent ? { agent } : {}),
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/vnd.github+json',
                'User-Agent': USER_AGENTS[2]
            }
        }, timeoutMs)
        if (check.ok) {
            const checkData = await check.json().catch(() => null)
            if (checkData?.sha) existingSha = checkData.sha
        }
    } catch {}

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
            branch,
            ...(existingSha ? { sha: existingSha } : {})
        })
    }, timeoutMs)

    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.content?.path) {
        throw new Error(`GitHub: ${data?.message || `HTTP ${res.status}`}`)
    }

    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${data.content.path}`
    return { url: rawUrl, path: data.content.path, server: 'GitHub Raw', method: 'github-contents-api' }
}

// 1A) ImgBB Base64
async function uploadImgBBBase64(buffer, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('ImgBB: IMGBB_API_KEY غير مضبوط في env')
    const form = new FormData()
    form.append('key', apiKey)
    form.append('image', buffer.toString('base64'))
    const res = await fetchWithTimeout('https://api.imgbb.com/1/upload', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.data?.url || data?.data?.display_url || ''
    if (!res.ok || !data?.success || !url) throw new Error(`ImgBB-b64: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'ImgBB', method: 'base64-api' }
}

// 1B) ImgBB Multipart
async function uploadImgBBMultipart(buffer, filename, mime, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('ImgBB: IMGBB_API_KEY غير مضبوط في env')
    const form = new FormData()
    form.append('key', apiKey)
    form.append('image', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://api.imgbb.com/1/upload', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[1] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.data?.url || data?.data?.display_url || ''
    if (!res.ok || !data?.success || !url) throw new Error(`ImgBB-file: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'ImgBB', method: 'multipart-api' }
}

// 2A) Freeimage Base64
async function uploadFreeimageBase64(buffer, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: FREEIMAGE_API_KEY غير مضبوط في env')
    const form = new FormData()
    form.append('key', apiKey)
    form.append('action', 'upload')
    form.append('format', 'json')
    form.append('source', buffer.toString('base64'))
    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) throw new Error(`Freeimage-b64: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'Freeimage.host', method: 'base64-api' }
}

// 2B) Freeimage Multipart
async function uploadFreeimageMultipart(buffer, filename, mime, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: FREEIMAGE_API_KEY غير مضبوط في env')
    const form = new FormData()
    form.append('key', apiKey)
    form.append('action', 'upload')
    form.append('format', 'json')
    form.append('source', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[1] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) throw new Error(`Freeimage-file: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'Freeimage.host', method: 'multipart-api' }
}

// 2C) Freeimage عبر الرابط
async function uploadFreeimageByUrl(sourceUrl, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: FREEIMAGE_API_KEY غير مضبوط في env')
    const form = new FormData()
    form.append('key', apiKey)
    form.append('action', 'upload')
    form.append('format', 'json')
    form.append('source', sourceUrl)
    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) throw new Error(`Freeimage-url: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'Freeimage.host', method: 'url-api' }
}

// 3) Pomf
async function uploadPomfEndpoint(name, endpoint, baseUrl, buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('files[]', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout(endpoint, {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0], 'Referer': baseUrl }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    let rawUrl = data?.files?.[0]?.url || data?.url || ''
    if (!rawUrl) throw new Error(`${name}: لم يرجع رابطاً`)
    if (!/^https?:\/\//i.test(rawUrl)) rawUrl = baseUrl.replace(/\/+$/, '') + '/' + rawUrl.replace(/^\/+/, '')
    return { url: rawUrl, server: name, method: 'multipart-files[]' }
}

// 4) Catbox Multipart
async function uploadCatboxMultipart(buffer, filename, mime, userhash, agent, timeoutMs, uaIndex = 0) {
    const form = new FormData()
    form.append('reqtype', 'fileupload')
    if (userhash) form.append('userhash', userhash)
    form.append('fileToUpload', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://catbox.moe/user/api.php', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[uaIndex % USER_AGENTS.length], 'Referer': 'https://catbox.moe/' }
    }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`Catbox(${userhash ? 'hash' : 'anon'}): ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: 'Catbox.moe', method: userhash ? 'fileupload+userhash' : 'fileupload-anon' }
}

// 5) Catbox URL
async function uploadCatboxByUrl(sourceUrl, userhash, agent, timeoutMs) {
    const form = new FormData()
    form.append('reqtype', 'urlupload')
    if (userhash) form.append('userhash', userhash)
    form.append('url', sourceUrl)
    const res = await fetchWithTimeout('https://catbox.moe/user/api.php', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`Catbox-urlupload: ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: 'Catbox.moe', method: 'urlupload' }
}

// 5B) Litterbox
async function uploadLitterbox(buffer, filename, mime, agent, timeoutMs, time = '72h') {
    const form = new FormData()
    form.append('reqtype', 'fileupload')
    form.append('time', time)
    form.append('fileToUpload', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://litterbox.catbox.moe/resources/internals/api.php', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`Litterbox: ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: 'Litterbox', method: 'fileupload-temp' }
}

// 6) Telegraph
async function uploadToTelegraph(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://telegra.ph/upload', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const src = Array.isArray(data) ? data[0]?.src : ''
    if (!res.ok || !src) throw new Error(`Telegraph: ${res.status}`)
    return { url: `https://telegra.ph${src}`, server: 'Telegraph', method: 'multipart-file' }
}

// 7A) Postimages Multipart
async function uploadPostimagesMultipart(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    if (DEFAULT_POSTIMAGES_KEY()) form.append('key', DEFAULT_POSTIMAGES_KEY())
    form.append('optsize', '0')
    form.append('expire', '0')
    const res = await fetchWithTimeout('https://postimages.org/json/rr', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0], 'Referer': 'https://postimages.org/' }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.url || data?.direct || data?.image || ''
    if (!res.ok || !url) throw new Error(`Postimages: ${res.status}`)
    return { url, server: 'Postimages', method: 'multipart-json' }
}

// 7B) Postimages URL
async function uploadPostimagesByUrl(sourceUrl, agent, timeoutMs) {
    const form = new FormData()
    form.append('url', sourceUrl)
    form.append('optsize', '0')
    form.append('expire', '0')
    const res = await fetchWithTimeout('https://postimages.org/json/rr', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.url || data?.direct || ''
    if (!res.ok || !url) throw new Error(`Postimages-url: ${res.status}`)
    return { url, server: 'Postimages', method: 'url-json' }
}

// 8A) Imgur Base64
async function uploadImgurBase64(buffer, clientId, agent, timeoutMs) {
    if (!clientId) throw new Error('Imgur: IMGUR_CLIENT_ID غير مضبوط في env')
    const form = new FormData()
    form.append('image', buffer.toString('base64'))
    form.append('type', 'base64')
    const res = await fetchWithTimeout('https://api.imgur.com/3/image', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'Authorization': `Client-ID ${clientId}`, 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.data?.link || ''
    if (!res.ok || !data?.success || !url) throw new Error(`Imgur-b64: ${data?.data?.error || `HTTP ${res.status}`}`)
    return { url, server: 'Imgur', method: 'base64-api' }
}

// 8B) Imgur Multipart
async function uploadImgurMultipart(buffer, filename, mime, clientId, agent, timeoutMs) {
    if (!clientId) throw new Error('Imgur: IMGUR_CLIENT_ID غير مضبوط في env')
    const form = new FormData()
    form.append('image', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://api.imgur.com/3/image', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'Authorization': `Client-ID ${clientId}`, 'User-Agent': USER_AGENTS[1] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.data?.link || ''
    if (!res.ok || !data?.success || !url) throw new Error(`Imgur-file: ${data?.data?.error || `HTTP ${res.status}`}`)
    return { url, server: 'Imgur', method: 'multipart-api' }
}

// 9) 0x0.st
async function uploadZeroX(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://0x0.st', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`0x0.st: ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: '0x0.st', method: 'multipart-file' }
}

// 10) Uguu
async function uploadUguu(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('files[]', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://uguu.se/upload.php', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.files?.[0]?.url || ''
    if (!res.ok || !url) throw new Error(`Uguu: ${res.status}`)
    return { url, server: 'Uguu', method: 'multipart-files[]' }
}

// 11) TmpFiles
async function uploadTmpFiles(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData()
    form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://tmpfiles.org/api/v1/upload', {
        method: 'POST', body: form, ...(agent ? { agent } : {}),
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] }
    }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.data?.url || ''
    if (!res.ok || !url) throw new Error(`TmpFiles: ${res.status}`)
    const direct = url.replace('tmpfiles.org/', 'tmpfiles.org/dl/')
    return { url: direct, server: 'TmpFiles', method: 'multipart-file' }
}

export async function uploadMediaSmart(input, options = {}) {
    // ✅ نقرأ من env كل مرة، عشان لو غيرت المتغير في الاستضافة بدون ريستارت يشتغل
    const imgbbKey = String(options.imgbbKey ?? DEFAULT_IMGBB_KEY()).trim()
    const freeimageKey = String(options.freeimageKey ?? DEFAULT_FREEIMAGE_KEY()).trim()
    const userhash = String(options.userhash ?? DEFAULT_USERHASH()).trim()
    const proxyUrl = String(options.proxyUrl ?? DEFAULT_PROXY_URL()).trim()
    const sourceUrl = String(options.sourceUrl || '').trim()
    const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS
    const agent = await buildProxyAgent(proxyUrl)
    const imgurId = String(options.imgurClientId ?? DEFAULT_IMGUR_CLIENT_ID()).trim()

    const ghToken = String(options.ghToken ?? DEFAULT_GH_TOKEN()).trim()
    const ghOwner = String(options.ghOwner ?? DEFAULT_GH_OWNER()).trim()
    const ghRepo = String(options.ghRepo ?? DEFAULT_GH_REPO()).trim()
    const ghBranch = String(options.ghBranch ?? DEFAULT_GH_BRANCH()).trim() || 'main'

    const errors = []

    if (typeof input === 'string' && /^https?:\/\//i.test(input.trim())) {
        const cleanUrl = input.trim()
        const urlProviders = [
            () => uploadCatboxByUrl(cleanUrl, userhash, agent, timeoutMs),
            () => uploadPostimagesByUrl(cleanUrl, agent, timeoutMs),
            () => uploadFreeimageByUrl(cleanUrl, freeimageKey, agent, timeoutMs)
        ]
        for (const run of urlProviders) {
            try { const res = await runWithRetry(() => run(), 1); return { ok: true, ...res, errors } }
            catch (err) { errors.push(err?.message || 'فشل urlupload') }
        }
        return { ok: false, error: errors.join(' | '), errors }
    }

    let buffer = input
    if (typeof input === 'string' && fs.existsSync(input)) buffer = fs.readFileSync(input)
    if (!Buffer.isBuffer(buffer) || !buffer.length) return { ok: false, error: 'الملف فارغ أو غير صالح', errors }

    const filename = options.filename || `arthur_${Date.now()}.jpg`
    const mime = options.mime || 'image/jpeg'
    const isImage = mime.startsWith('image/')

    const providers = []

    // ✅ 1 - GitHub أولاً لأنه من env و دائم - بدون folder
    if (ghToken && ghOwner && ghRepo) {
        providers.push(() => uploadToGitHubRepo(buffer, { filename, folder: '', ghToken, ghOwner, ghRepo, ghBranch, agent, timeoutMs }))
    }

    if (isImage) {
        if (imgbbKey) {
            providers.push(() => uploadImgBBBase64(buffer, imgbbKey, agent, timeoutMs))
            providers.push(() => uploadImgBBMultipart(buffer, filename, mime, imgbbKey, agent, timeoutMs))
        }
        if (freeimageKey) {
            providers.push(() => uploadFreeimageBase64(buffer, freeimageKey, agent, timeoutMs))
            providers.push(() => uploadFreeimageMultipart(buffer, filename, mime, freeimageKey, agent, timeoutMs))
        }
        providers.push(() => uploadPostimagesMultipart(buffer, filename, mime, agent, timeoutMs))
        if (imgurId) {
            providers.push(() => uploadImgurBase64(buffer, imgurId, agent, timeoutMs))
            providers.push(() => uploadImgurMultipart(buffer, filename, mime, imgurId, agent, timeoutMs))
        }
        providers.push(() => uploadToTelegraph(buffer, filename, mime, agent, timeoutMs))
    }

    providers.push(() => uploadPomfEndpoint('Pomf2', 'https://pomf2.lain.la/upload.php', 'https://pomf2.lain.la/', buffer, filename, mime, agent, timeoutMs))
    providers.push(() => uploadPomfEndpoint('Pomf', 'https://pomf.lain.la/upload.php', 'https://pomf.lain.la/', buffer, filename, mime, agent, timeoutMs))

    if (userhash) providers.push(() => uploadCatboxMultipart(buffer, filename, mime, userhash, agent, timeoutMs, 0))
    providers.push(() => uploadCatboxMultipart(buffer, filename, mime, '', agent, timeoutMs, 1))
    providers.push(() => uploadZeroX(buffer, filename, mime, agent, timeoutMs))
    providers.push(() => uploadUguu(buffer, filename, mime, agent, timeoutMs))
    providers.push(() => uploadTmpFiles(buffer, filename, mime, agent, timeoutMs))
    providers.push(() => uploadLitterbox(buffer, filename, mime, agent, timeoutMs, '72h'))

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

    return { ok: false, error: errors.join(' | '), errors }
}

export default { uploadMediaSmart, uploadToGitHubRepo }