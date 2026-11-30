// core/imageUploader.js
// ✦ ARTHUR BOT ✦ محرك رفع - 16 موقع مرتب من الأفضل للأسوأ - نسخة كاملة مظبوطة
// 1=GitHub 2=ImgBB 3=Catbox 4=Postimages 5=Freeimage 6=Imgur 7=Telegraph 8=Pomf 9=0x0 10=Uguu 11=Pixeldrain 12=TmpFiles 13=Transfer 14=File.io 15=Gofile 16=Litterbox
// GitHub: مجلد bot + زيادة تلقائية arthur.jpg -> arthur1.jpg -> arthur2.jpg

import fetch from 'node-fetch'
import FormData from 'form-data'
import fs from 'fs'
import path from 'path'

function loadLocalEnvIfNeeded() {
    try {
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
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1)
            if (key && !process.env[key]) process.env[key] = val
        }
    } catch {}
}
loadLocalEnvIfNeeded()

const getEnv = (key) => String(process.env[key] || '').trim()
const DEFAULT_IMGBB_KEY = () => getEnv('IMGBB_API_KEY')
const DEFAULT_FREEIMAGE_KEY = () => getEnv('FREEIMAGE_API_KEY')
const DEFAULT_USERHASH = () => getEnv('CATBOX_USERHASH')
const DEFAULT_PROXY_URL = () => getEnv('UPLOAD_PROXY') || getEnv('CATBOX_PROXY')
const DEFAULT_IMGUR_CLIENT_ID = () => getEnv('IMGUR_CLIENT_ID')
const DEFAULT_POSTIMAGES_KEY = () => getEnv('POSTIMAGES_API_KEY')
const DEFAULT_GH_TOKEN = () => getEnv('GH_MEDIA_TOKEN')
const DEFAULT_GH_OWNER = () => getEnv('GH_MEDIA_OWNER')
// ✦ تعديل: لو الاسم القديم لسى موجود نصلحه تلقائيا ✦
const DEFAULT_GH_REPO = () => {
    let r = getEnv('GH_MEDIA_REPO')
    if (r === '-arthur-media') r = 'arthur'
    return r
}
const DEFAULT_GH_BRANCH = () => getEnv('GH_MEDIA_BRANCH') || 'main'
const DEFAULT_TIMEOUT_MS = 25000

const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0',
    'ArthurBot/2.0'
]

export const SERVER_MAP = {
    '1': 'github', '2': 'imgbb', '3': 'catbox', '4': 'postimages',
    '5': 'freeimage', '6': 'imgur', '7': 'telegraph', '8': 'pomf',
    '9': '0x0', '10': 'uguu', '11': 'pixeldrain', '12': 'tmpfiles',
    '13': 'transfer', '14': 'fileio', '15': 'gofile', '16': 'litterbox'
}
export const SERVER_NAMES = {
    github: 'GitHub', imgbb: 'ImgBB', catbox: 'Catbox', postimages: 'Postimages',
    freeimage: 'Freeimage', imgur: 'Imgur', telegraph: 'Telegraph', pomf: 'Pomf',
    '0x0': '0x0.st', uguu: 'Uguu', pixeldrain: 'Pixeldrain', tmpfiles: 'TmpFiles',
    transfer: 'Transfer.sh', fileio: 'File.io', gofile: 'Gofile', litterbox: 'Litterbox'
}

function normalizeServerName(raw) {
    if (raw === undefined || raw === null) return ''
    let s = String(raw).trim().toLowerCase()
    if (!s) return ''
    if (SERVER_MAP[s]) return SERVER_MAP[s]
    const aliases = {
        'github raw': 'github', 'github': 'github', 'gh': 'github',
        'imgbb': 'imgbb', 'catbox': 'catbox', 'catbox.moe': 'catbox',
        'postimages': 'postimages', 'freeimage': 'freeimage', 'freeimage.host': 'freeimage',
        'imgur': 'imgur', 'telegraph': 'telegraph', 'pomf': 'pomf', 'pomf2': 'pomf',
        '0x0': '0x0', '0x0.st': '0x0', 'uguu': 'uguu', 'pixeldrain': 'pixeldrain',
        'tmpfiles': 'tmpfiles', 'transfer': 'transfer', 'transfer.sh': 'transfer',
        'fileio': 'fileio', 'file.io': 'fileio', 'gofile': 'gofile', 'litterbox': 'litterbox'
    }
    return aliases[s] || s
}

async function buildProxyAgent(proxyUrl) {
    if (!proxyUrl || !proxyUrl.trim()) return undefined
    try { const mod = await import('https-proxy-agent'); return new mod.HttpsProxyAgent(proxyUrl.trim()) } catch { return undefined }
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
        try { return await fn(i) } catch (err) { lastErr = err; if (i < retries) await new Promise(r => setTimeout(r, delayMs * (i + 1))) }
    }
    throw lastErr
}

// 1) GitHub - مجلد bot + زيادة تلقائية: arthur.jpg -> arthur1.jpg -> arthur2.jpg
export async function uploadToGitHubRepo(buffer, options = {}) {
    const token = String(options.ghToken ?? DEFAULT_GH_TOKEN()).trim()
    const owner = String(options.ghOwner ?? DEFAULT_GH_OWNER()).trim()
    let repo = String(options.ghRepo ?? DEFAULT_GH_REPO()).trim()
    if (repo === '-arthur-media') repo = 'arthur'
    const branch = String(options.ghBranch ?? DEFAULT_GH_BRANCH()).trim() || 'main'
    const agent = options.agent
    const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS
    if (!token || !owner || !repo) throw new Error('GitHub: ضع GH_MEDIA_TOKEN و GH_MEDIA_OWNER و GH_MEDIA_REPO في env')

    const safeNameRaw = String(options.filename || `arthur_${Date.now()}.jpg`).replace(/[^a-zA-Z0-9._-]/g, '_')
    const folder = String(options.folder || 'bot').replace(/^\/+|\/+$/g, '') || 'bot'

    const dotIdx = safeNameRaw.lastIndexOf('.')
    const base = dotIdx > 0 ? safeNameRaw.slice(0, dotIdx) : safeNameRaw
    const ext = dotIdx > 0 ? safeNameRaw.slice(dotIdx) : ''

    const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json', 'User-Agent': USER_AGENTS[2] }

    let finalName = safeNameRaw
    for (let i = 0; i <= 999; i++) {
        const tryName = i === 0 ? `${base}${ext}` : `${base}${i}${ext}`
        const tryPath = folder ? `${folder}/${tryName}` : tryName
        const tryEncoded = tryPath.split('/').map(part => encodeURIComponent(part)).join('/')
        const checkUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${tryEncoded}`
        try {
            const checkRes = await fetchWithTimeout(checkUrl, { method: 'GET', ...(agent ? { agent } : {}), headers }, timeoutMs)
            if (checkRes.status === 404) { finalName = tryName; break }
            if (checkRes.ok) continue
            finalName = tryName; break
        } catch { finalName = tryName; break }
    }

    const cleanPath = folder ? `${folder}/${finalName}` : finalName
    const encodedPath = cleanPath.split('/').map(part => encodeURIComponent(part)).join('/')
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`

    const res = await fetchWithTimeout(apiUrl, { method: 'PUT', ...(agent ? { agent } : {}), headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `upload ${finalName} via ARTHUR BOT`, content: buffer.toString('base64'), branch }) }, timeoutMs)
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.content?.path) throw new Error(`GitHub: ${data?.message || `HTTP ${res.status}`}`)
    // ✦ تعديل: رابط jsDelivr أقصر من raw.githubusercontent ✦
    const rawUrl = `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${data.content.path}`
    return { url: rawUrl, path: data.content.path, server: 'GitHub', method: 'github-contents-api' }
}

// 2) ImgBB
async function uploadImgBBBase64(buffer, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('ImgBB: IMGBB_API_KEY غير مضبوط')
    const form = new FormData(); form.append('key', apiKey); form.append('image', buffer.toString('base64'))
    const res = await fetchWithTimeout('https://api.imgbb.com/1/upload', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.data?.url || data?.data?.display_url || ''
    if (!res.ok || !data?.success || !url) throw new Error(`ImgBB-b64: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'ImgBB', method: 'base64-api' }
}
async function uploadImgBBMultipart(buffer, filename, mime, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('ImgBB: IMGBB_API_KEY غير مضبوط')
    const form = new FormData(); form.append('key', apiKey); form.append('image', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://api.imgbb.com/1/upload', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[1] } }, timeoutMs)
    const data = await res.json().catch(() => null)
    const url = data?.data?.url || data?.data?.display_url || ''
    if (!res.ok || !data?.success || !url) throw new Error(`ImgBB-file: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'ImgBB', method: 'multipart-api' }
}

// 5) Freeimage
async function uploadFreeimageBase64(buffer, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: FREEIMAGE_API_KEY غير مضبوط')
    const form = new FormData(); form.append('key', apiKey); form.append('action', 'upload'); form.append('format', 'json'); form.append('source', buffer.toString('base64'))
    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) throw new Error(`Freeimage-b64: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'Freeimage.host', method: 'base64-api' }
}
async function uploadFreeimageMultipart(buffer, filename, mime, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: FREEIMAGE_API_KEY غير مضبوط')
    const form = new FormData(); form.append('key', apiKey); form.append('action', 'upload'); form.append('format', 'json'); form.append('source', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[1] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) throw new Error(`Freeimage-file: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'Freeimage.host', method: 'multipart-api' }
}
async function uploadFreeimageByUrl(sourceUrl, apiKey, agent, timeoutMs) {
    if (!apiKey) throw new Error('Freeimage: FREEIMAGE_API_KEY غير مضبوط')
    const form = new FormData(); form.append('key', apiKey); form.append('action', 'upload'); form.append('format', 'json'); form.append('source', sourceUrl)
    const res = await fetchWithTimeout('https://freeimage.host/api/1/upload', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.image?.url || data?.image?.display_url || ''
    if (!res.ok || data?.status_code !== 200 || !url) throw new Error(`Freeimage-url: ${data?.error?.message || `HTTP ${res.status}`}`)
    return { url, server: 'Freeimage.host', method: 'url-api' }
}

// 8) Pomf
async function uploadPomfEndpoint(name, endpoint, baseUrl, buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('files[]', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout(endpoint, { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0], 'Referer': baseUrl } }, timeoutMs)
    const data = await res.json().catch(() => null); let rawUrl = data?.files?.[0]?.url || data?.url || ''
    if (!rawUrl) throw new Error(`${name}: لم يرجع رابطاً`)
    if (!/^https?:\/\//i.test(rawUrl)) rawUrl = baseUrl.replace(/\/+$/, '') + '/' + rawUrl.replace(/^\/+/, '')
    return { url: rawUrl, server: name, method: 'multipart-files[]' }
}

// 3) Catbox
async function uploadCatboxMultipart(buffer, filename, mime, userhash, agent, timeoutMs, uaIndex = 0) {
    const form = new FormData(); form.append('reqtype', 'fileupload'); if (userhash) form.append('userhash', userhash); form.append('fileToUpload', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://catbox.moe/user/api.php', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[uaIndex % USER_AGENTS.length], 'Referer': 'https://catbox.moe/' } }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`Catbox: ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: 'Catbox.moe', method: userhash ? 'fileupload+userhash' : 'fileupload-anon' }
}
async function uploadCatboxByUrl(sourceUrl, userhash, agent, timeoutMs) {
    const form = new FormData(); form.append('reqtype', 'urlupload'); if (userhash) form.append('userhash', userhash); form.append('url', sourceUrl)
    const res = await fetchWithTimeout('https://catbox.moe/user/api.php', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`Catbox-urlupload: ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: 'Catbox.moe', method: 'urlupload' }
}

// 16) Litterbox
async function uploadLitterbox(buffer, filename, mime, agent, timeoutMs, time = '72h') {
    const form = new FormData(); form.append('reqtype', 'fileupload'); form.append('time', time); form.append('fileToUpload', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://litterbox.catbox.moe/resources/internals/api.php', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`Litterbox: ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: 'Litterbox', method: 'fileupload-temp' }
}

// 7) Telegraph
async function uploadToTelegraph(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://telegra.ph/upload', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const src = Array.isArray(data) ? data[0]?.src : ''
    if (!res.ok || !src) throw new Error(`Telegraph: ${res.status}`)
    return { url: `https://telegra.ph${src}`, server: 'Telegraph', method: 'multipart-file' }
}

// 4) Postimages
async function uploadPostimagesMultipart(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length }); if (DEFAULT_POSTIMAGES_KEY()) form.append('key', DEFAULT_POSTIMAGES_KEY()); form.append('optsize', '0'); form.append('expire', '0')
    const res = await fetchWithTimeout('https://postimages.org/json/rr', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0], 'Referer': 'https://postimages.org/' } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.url || data?.direct || data?.image || ''
    if (!res.ok || !url) throw new Error(`Postimages: ${res.status}`)
    return { url, server: 'Postimages', method: 'multipart-json' }
}
async function uploadPostimagesByUrl(sourceUrl, agent, timeoutMs) {
    const form = new FormData(); form.append('url', sourceUrl); form.append('optsize', '0'); form.append('expire', '0')
    const res = await fetchWithTimeout('https://postimages.org/json/rr', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.url || data?.direct || ''
    if (!res.ok || !url) throw new Error(`Postimages-url: ${res.status}`)
    return { url, server: 'Postimages', method: 'url-json' }
}

// 6) Imgur
async function uploadImgurBase64(buffer, clientId, agent, timeoutMs) {
    if (!clientId) throw new Error('Imgur: IMGUR_CLIENT_ID غير مضبوط')
    const form = new FormData(); form.append('image', buffer.toString('base64')); form.append('type', 'base64')
    const res = await fetchWithTimeout('https://api.imgur.com/3/image', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'Authorization': `Client-ID ${clientId}`, 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.data?.link || ''
    if (!res.ok || !data?.success || !url) throw new Error(`Imgur-b64: ${data?.data?.error || `HTTP ${res.status}`}`)
    return { url, server: 'Imgur', method: 'base64-api' }
}
async function uploadImgurMultipart(buffer, filename, mime, clientId, agent, timeoutMs) {
    if (!clientId) throw new Error('Imgur: IMGUR_CLIENT_ID غير مضبوط')
    const form = new FormData(); form.append('image', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://api.imgur.com/3/image', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'Authorization': `Client-ID ${clientId}`, 'User-Agent': USER_AGENTS[1] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.data?.link || ''
    if (!res.ok || !data?.success || !url) throw new Error(`Imgur-file: ${data?.data?.error || `HTTP ${res.status}`}`)
    return { url, server: 'Imgur', method: 'multipart-api' }
}

// 9) 0x0.st
async function uploadZeroX(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://0x0.st', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`0x0.st: ${res.status} ${txt.slice(0, 80)}`)
    return { url: txt, server: '0x0.st', method: 'multipart-file' }
}

// 10) Uguu
async function uploadUguu(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('files[]', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://uguu.se/upload.php', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.files?.[0]?.url || ''
    if (!res.ok || !url) throw new Error(`Uguu: ${res.status}`)
    return { url, server: 'Uguu', method: 'multipart-files[]' }
}

// 12) TmpFiles
async function uploadTmpFiles(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.data?.url || ''
    if (!res.ok || !url) throw new Error(`TmpFiles: ${res.status}`)
    const direct = url.replace('tmpfiles.org/', 'tmpfiles.org/dl/')
    return { url: direct, server: 'TmpFiles', method: 'multipart-file' }
}

// 11) Pixeldrain
async function uploadPixeldrain(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://pixeldrain.com/api/file', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const id = data?.id || ''
    if (!res.ok || !id) throw new Error(`Pixeldrain: ${res.status}`)
    return { url: `https://pixeldrain.com/u/${id}`, server: 'Pixeldrain', method: 'api-file' }
}
// 13) Transfer.sh
async function uploadTransfer(buffer, filename, mime, agent, timeoutMs) {
    const res = await fetchWithTimeout(`https://transfer.sh/${encodeURIComponent(filename)}`, { method: 'PUT', body: buffer, ...(agent ? { agent } : {}), headers: { 'Content-Type': mime, 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const txt = (await res.text()).trim()
    if (!res.ok || !/^https?:\/\//i.test(txt)) throw new Error(`Transfer.sh: ${res.status}`)
    return { url: txt, server: 'Transfer.sh', method: 'put-file' }
}
// 14) File.io
async function uploadFileIo(buffer, filename, mime, agent, timeoutMs) {
    const form = new FormData(); form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length })
    const res = await fetchWithTimeout('https://file.io', { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.link || ''
    if (!res.ok || !url) throw new Error(`File.io: ${res.status}`)
    return { url, server: 'File.io', method: 'multipart-file' }
}
// 15) Gofile
async function uploadGofile(buffer, filename, mime, agent, timeoutMs) {
    const srvRes = await fetchWithTimeout('https://api.gofile.io/servers', { ...(agent ? { agent } : {}), headers: { 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const srvData = await srvRes.json().catch(() => null); const server = srvData?.data?.servers?.[0]?.name || 'store1'
    const form = new FormData(); form.append('file', buffer, { filename, contentType: mime, knownLength: buffer.length }); form.append('token', ''); form.append('folderId', '')
    const res = await fetchWithTimeout(`https://${server}.gofile.io/uploadFile`, { method: 'POST', body: form, ...(agent ? { agent } : {}), headers: { ...form.getHeaders(), 'User-Agent': USER_AGENTS[0] } }, timeoutMs)
    const data = await res.json().catch(() => null); const url = data?.data?.downloadPage || ''
    if (!res.ok || !url) throw new Error(`Gofile: ${res.status}`)
    return { url, server: 'Gofile', method: 'api-upload' }
}

export async function uploadMediaSmart(input, options = {}) {
    const imgbbKey = String(options.imgbbKey ?? DEFAULT_IMGBB_KEY()).trim()
    const freeimageKey = String(options.freeimageKey ?? DEFAULT_FREEIMAGE_KEY()).trim()
    const userhash = String(options.userhash ?? DEFAULT_USERHASH()).trim()
    const proxyUrl = String(options.proxyUrl ?? DEFAULT_PROXY_URL()).trim()
    const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS
    const agent = await buildProxyAgent(proxyUrl)
    const imgurId = String(options.imgurClientId ?? DEFAULT_IMGUR_CLIENT_ID()).trim()
    const ghToken = String(options.ghToken ?? DEFAULT_GH_TOKEN()).trim()
    const ghOwner = String(options.ghOwner ?? DEFAULT_GH_OWNER()).trim()
    let ghRepo = String(options.ghRepo ?? DEFAULT_GH_REPO()).trim()
    if (ghRepo === '-arthur-media') ghRepo = 'arthur'
    const ghBranch = String(options.ghBranch ?? DEFAULT_GH_BRANCH()).trim() || 'main'
    const errors = []

    const candidates = [options.serverIndex, options.forceServer, options.server, options.preferredServer]
    let forcedName = ''
    let forcedRaw = ''
    for (const c of candidates) {
        if (c === undefined || c === null) continue
        const s = String(c).trim()
        if (!s) continue
        if (/^(1[0-6]|[1-9])$/.test(s)) { forcedRaw = s; forcedName = SERVER_MAP[s]; break }
        if (!forcedName) { forcedRaw = s; forcedName = normalizeServerName(s) }
    }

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

    const all = []
    if (ghToken && ghOwner && ghRepo) all.push({ key: 'github', run: () => uploadToGitHubRepo(buffer, { filename, folder: options.folder || 'bot', ghToken, ghOwner, ghRepo, ghBranch, agent, timeoutMs }) })
    if (isImage) {
        if (imgbbKey) { all.push({ key: 'imgbb', run: () => uploadImgBBBase64(buffer, imgbbKey, agent, timeoutMs) }); all.push({ key: 'imgbb', run: () => uploadImgBBMultipart(buffer, filename, mime, imgbbKey, agent, timeoutMs) }) }
    }
    all.push({ key: 'catbox', run: () => uploadCatboxMultipart(buffer, filename, mime, userhash || '', agent, timeoutMs, userhash ? 0 : 1) })
    if (isImage) {
        all.push({ key: 'postimages', run: () => uploadPostimagesMultipart(buffer, filename, mime, agent, timeoutMs) })
        if (freeimageKey) { all.push({ key: 'freeimage', run: () => uploadFreeimageBase64(buffer, freeimageKey, agent, timeoutMs) }); all.push({ key: 'freeimage', run: () => uploadFreeimageMultipart(buffer, filename, mime, freeimageKey, agent, timeoutMs) }) }
        if (imgurId) { all.push({ key: 'imgur', run: () => uploadImgurBase64(buffer, imgurId, agent, timeoutMs) }); all.push({ key: 'imgur', run: () => uploadImgurMultipart(buffer, filename, mime, imgurId, agent, timeoutMs) }) }
        all.push({ key: 'telegraph', run: () => uploadToTelegraph(buffer, filename, mime, agent, timeoutMs) })
    }
    all.push({ key: 'pomf', run: () => uploadPomfEndpoint('Pomf2', 'https://pomf2.lain.la/upload.php', 'https://pomf2.lain.la/', buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'pomf', run: () => uploadPomfEndpoint('Pomf', 'https://pomf.lain.la/upload.php', 'https://pomf.lain.la/', buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: '0x0', run: () => uploadZeroX(buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'uguu', run: () => uploadUguu(buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'pixeldrain', run: () => uploadPixeldrain(buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'tmpfiles', run: () => uploadTmpFiles(buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'transfer', run: () => uploadTransfer(buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'fileio', run: () => uploadFileIo(buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'gofile', run: () => uploadGofile(buffer, filename, mime, agent, timeoutMs) })
    all.push({ key: 'litterbox', run: () => uploadLitterbox(buffer, filename, mime, agent, timeoutMs, '72h') })

    let providers = all
    if (forcedName) {
        const filtered = all.filter(p => p.key === forcedName)
        if (!filtered.length) {
            return { ok: false, error: `السيرفر ${forcedName} (${forcedRaw}) مو متاح لهذا النوع من الملفات`, errors }
        }
        providers = filtered
    }

    for (const p of providers) {
        try { const res = await runWithRetry(() => p.run(), 1, 600); return { ok: true, ...res, errors } }
        catch (err) { errors.push(`${SERVER_NAMES[p.key] || p.key}: ${err?.message || 'فشل'}`) }
    }
    return { ok: false, error: errors.join(' | '), errors }
}
export default { uploadMediaSmart, uploadToGitHubRepo, SERVER_MAP, SERVER_NAMES }