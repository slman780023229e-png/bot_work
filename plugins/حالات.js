// plugins/حالات.js - خاص + قروب + ستوري + بوستات + قنوات
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓

import fs from 'fs'
import path from 'path'

const cleanNum = (jid = '') => String(jid || '').split(':')[0].replace(/[^0-9]/g, '')
const STATUS_DIR = './statuses'
const POSTS_DIR = './posts'
if (!fs.existsSync(STATUS_DIR)) fs.mkdirSync(STATUS_DIR, { recursive: true })
if (!fs.existsSync(POSTS_DIR)) fs.mkdirSync(POSTS_DIR, { recursive: true })

const DELETE_AFTER_HOURS = 27
const CHECK_EVERY_MINUTES = 10

function unwrap(msg) {
    let m = msg?.message || {}
    for (let i = 0; i < 5; i++) {
        if (m.viewOnceMessage) m = m.viewOnceMessage.message || {}
        else if (m.viewOnceMessageV2) m = m.viewOnceMessageV2.message || {}
        else if (m.ephemeralMessage) m = m.ephemeralMessage.message || {}
        else if (m.documentWithCaptionMessage) m = m.documentWithCaptionMessage.message || {}
        else break
    }
    return m
}
function getStatuses() { if (!global.db?.data?.statuses) global.db.data.statuses = []; return global.db.data.statuses }
function getPosts() { if (!global.db?.data?.posts) global.db.data.posts = []; return global.db.data.posts }

function loadFromDisk() {
    try {
        const list = getStatuses()
        if (list.length === 0) {
            for (const file of fs.readdirSync(STATUS_DIR)) {
                const fp = path.join(STATUS_DIR, file); const stat = fs.statSync(fp)
                if (stat.size < 100) continue
                const num = file.split('_')[0]
                list.push({ sender: num + '@s.whatsapp.net', senderLid: '', lidNum: '', realNum: num, num, name: num, type: file.endsWith('.mp4') ? 'videoMessage' : 'imageMessage', caption: '', file, size: stat.size, time: stat.mtimeMs, timeStr: new Date(stat.mtimeMs).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }), source: 'status' })
            }
        }
        const plist = getPosts()
        if (plist.length === 0) {
            for (const file of fs.readdirSync(POSTS_DIR)) {
                const fp = path.join(POSTS_DIR, file); const stat = fs.statSync(fp)
                if (stat.size < 100) continue
                plist.push({ file, time: stat.mtimeMs, timeStr: new Date(stat.mtimeMs).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }), source: 'post', name: 'منشور', num: '', caption: '', type: file.endsWith('.mp4') ? 'videoMessage' : 'imageMessage' })
            }
        }
    } catch {}
}
loadFromDisk()

function cleanOld() {
    try {
        const now = Date.now(); const limit = DELETE_AFTER_HOURS * 60 * 60 * 1000
        global.db.data.statuses = getStatuses().filter(s => {
            if (now - (s.time || 0) > limit) { try { const fp = path.join(STATUS_DIR, s.file); if (fs.existsSync(fp)) fs.unlinkSync(fp) } catch {}; return false }
            return true
        })
        global.db.data.posts = getPosts().filter(s => {
            if (now - (s.time || 0) > limit) { try { const fp = path.join(POSTS_DIR, s.file); if (fs.existsSync(fp)) fs.unlinkSync(fp) } catch {}; return false }
            return true
        })
    } catch {}
}

async function saveMedia(conn, msg, content, type, m, caption, folder, fromName, fromNum, source, extra = {}) {
    let fileName = ''; let savedSize = 0
    try {
        if (['imageMessage','videoMessage','audioMessage','stickerMessage','documentMessage'].includes(type)) {
            const buffer = await conn.downloadMediaMessage({ ...msg, message: content })
            if (buffer && buffer.length > 100) {
                const ext = type === 'imageMessage' ? 'jpg' : type === 'videoMessage' ? 'mp4' : type === 'audioMessage' ? 'ogg' : type === 'stickerMessage' ? 'webp' : 'bin'
                fileName = `${fromNum || 'post'}_${Date.now()}.${ext}`
                fs.writeFileSync(path.join(folder, fileName), buffer); savedSize = buffer.length
            } else throw new Error('فاضي')
        } else {
            fileName = `${fromNum || 'post'}_${Date.now()}.txt`
            fs.writeFileSync(path.join(folder, fileName), caption || 'نص')
        }
    } catch {
        fileName = `${fromNum || 'post'}_${Date.now()}.txt`
        fs.writeFileSync(path.join(folder, fileName), caption || '')
    }
    return { fileName, savedSize }
}

function installListener(conn) {
    if (!conn || conn._statusListenerAdded) return
    conn._statusListenerAdded = true
    loadFromDisk(); cleanOld()
    if (!global._statusCleaner) global._statusCleaner = setInterval(cleanOld, CHECK_EVERY_MINUTES * 60 * 1000)

    conn.ev.on('messages.upsert', async ({ messages }) => {
        try {
            for (const msg of messages) {
                if (msg.key.fromMe) continue
                if (!msg.message) continue
                const remoteJid = msg.key?.remoteJid || ''
                const content = unwrap(msg)
                const type = Object.keys(content)[0] || ''
                const m = content[type] || {}
                const caption = m.caption || m.text || content.conversation || ''
                const isStatus = remoteJid === 'status@broadcast'
                const isChannel = remoteJid.includes('@newsletter') // بوست قناة
                const isGroup = remoteJid.endsWith('@g.us') // قروب

                // ══ 1- ستوري شخصي ══
                if (isStatus) {
                    const lidSender = msg.key.participant || ''
                    const pnSender = msg.key.participantPn || msg.key.participantAlt || ''
                    const realSender = pnSender || lidSender
                    const realNum = cleanNum(realSender)
                    let name = realNum
                    try { const n = await conn.getName(realSender) || await conn.getName(lidSender); if (n && !n.includes('@')) name = n } catch {}
                    const { fileName, savedSize } = await saveMedia(conn, msg, content, type, m, caption, STATUS_DIR, name, realNum, 'status')
                    const list = getStatuses()
                    if (list.some(s => s.file === fileName)) continue
                    list.unshift({ sender: realSender, senderLid: lidSender, lidNum: cleanNum(lidSender), realNum, num: realNum, name, type, caption, file: fileName, size: savedSize, time: Date.now(), timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }), source: 'status' })
                    if (list.length > 200) list.pop()
                    console.log(`[حالة] ✅ ${name} - ${type}`)
                }

                // ══ 2- بوست قناة / بوست قروب ══
                // القناة: اي رسالة من newsletter
                // القروب: اي صورة/فيديو في قروب (يعتبر بوست قروب)
                else if (isChannel || isGroup) {
                    // في القروب: لا تحفظ كل رسالة، احفظ بس الصور/فيديو عشان ما يمتلئ
                    if (isGroup && !['imageMessage','videoMessage','stickerMessage'].includes(type)) continue
                    const senderJid = msg.key.participant || msg.key.participantPn || remoteJid
                    const senderNum = cleanNum(senderJid)
                    let groupName = isChannel ? 'قناة' : 'قروب'
                    let senderName = senderNum
                    try {
                        if (isGroup) {
                            const meta = await conn.groupMetadata(remoteJid)
                            groupName = meta.subject || 'قروب'
                            senderName = await conn.getName(senderJid) || senderNum
                        } else {
                            // اسم القناة
                            try { const meta = await conn.newsletterMetadata?.('jid', remoteJid); if (meta?.name) groupName = meta.name } catch {}
                        }
                    } catch {}
                    const { fileName, savedSize } = await saveMedia(conn, msg, content, type, m, caption, POSTS_DIR, senderName, senderNum, isChannel ? 'channel' : 'group')
                    const list = getPosts()
                    list.unshift({ sender: senderJid, groupJid: remoteJid, groupName, name: senderName, num: senderNum, type, caption, file: fileName, size: savedSize, time: Date.now(), timeStr: new Date().toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }), source: isChannel ? 'channel' : 'group' })
                    if (list.length > 200) list.pop()
                    console.log(`[بوست] ✅ ${groupName} - ${senderName} - ${type}`)
                }
                if (global.db?.write) await global.db.write().catch(()=>{})
            }
        } catch (e) { console.log('[حالات ERROR]', e.message) }
    })
    console.log('[حالات + بوستات] شغال ✅ خاص + قروب + قناة')
}

let handler = async (m, { conn, args, text }) => {
    installListener(conn)
    const cmd = (m.text || '').trim().toLowerCase().split(' ')[0]
    const isListStatus = ['حالات','ستوريات'].includes(cmd)
    const isListPosts = ['بوستات','منشورات','بوست','قنوات'].includes(cmd)

    // ━━━ حالات ━━━
    if (isListStatus) {
        cleanOld(); const list = getStatuses()
        if (!list.length) return m.reply('❌ للحين ما نزلت أي حالة.')
        let txt = `*📸 ╎ الحالات (${list.length})*\n\n`
        list.slice(0, 20).forEach((s, i) => {
            const emoji = s.type === 'imageMessage' ? '🖼️' : s.type === 'videoMessage' ? '🎥' : '💬'
            txt += `*${i+1}.* ${emoji} ${s.name} (+${s.num})\n   🕒 ${s.timeStr}\n   💬 ${(s.caption || 'بدون كلام').slice(0,40)}\n\n`
        })
        txt += `لعرض ستوري: رد واكتب *ستوري*`
        return m.reply(txt)
    }

    // ━━━ بوستات القروبات والقنوات ━━━
    if (isListPosts) {
        cleanOld(); const list = getPosts()
        if (!list.length) return m.reply('❌ للحين ما نزل أي بوست في قروب أو قناة.\nلازم ينزل بوست جديد بعد تشغيل البوت.')
        let txt = `*📰 ╎ بوستات القروبات والقنوات (${list.length})*\n\n`
        list.slice(0, 20).forEach((s, i) => {
            const emoji = s.source === 'channel' ? '📢' : '👥'
            txt += `*${i+1}.* ${emoji} ${s.groupName} | ${s.name}\n   🕒 ${s.timeStr}\n   💬 ${(s.caption || 'بدون كلام').slice(0,40)}\n\n`
        })
        txt += `لعرض بوست: رد واكتب *بوست 1*`
        return m.reply(txt)
    }

    // ━━━ عرض ستوري او بوست لشخص ━━━
    if (cmd === 'ستوري' || cmd === 'بوست') {
        const wantPost = cmd === 'بوست'
        let rawTarget = null
        if (m.mentionedJid?.length) rawTarget = m.mentionedJid[0]
        else if (m.quoted?.sender) rawTarget = m.quoted.sender
        else if (m.quoted?.participant) rawTarget = m.quoted.participant
        else if (m.quoted?.key?.participant) rawTarget = m.quoted.key.participant

        // اذا كتب "بوست 2" بدون منشن، جيب الثاني من القائمة
        if (!rawTarget) {
            const list = wantPost ? getPosts() : getStatuses()
            const idx = (parseInt(args[0]) || 1) - 1
            const s = list[idx]
            if (!s) return m.reply(`❌ ما فيه ${wantPost ? 'بوست' : 'ستوري'} بهذا الرقم.`)
            return sendFile(conn, m, s, idx, list.length, wantPost)
        }

        const rawNum = cleanNum(rawTarget)
        const list = wantPost ? getPosts() : getStatuses()
        const mine = list.filter(s => [cleanNum(s.num), cleanNum(s.sender)].includes(rawNum) || cleanNum(s.sender) === rawNum)
        if (!mine.length) return m.reply(`❌ ما عندي ${wantPost ? 'بوست' : 'ستوري'} له.`)
        const idx = (parseInt(args[0]) || 1) - 1
        const s = mine[idx] || mine[0]
        return sendFile(conn, m, s, idx, mine.length, wantPost)
    }
}

async function sendFile(conn, m, s, idx, total, isPost) {
    const folder = isPost ? POSTS_DIR : STATUS_DIR
    const filePath = path.join(folder, s.file)
    if (!fs.existsSync(filePath)) return m.reply('❌ الملف انحذف.')
    if (fs.statSync(filePath).size < 100) return m.reply('❌ الميديا فاضية.')
    const cap = `${isPost ? '📰 بوست' : '📸 ستوري'} ${s.name} ${s.groupName ? '| ' + s.groupName : ''}\n🕒 ${s.timeStr}\n💬 ${s.caption || 'بدون كلام'}\n\n📌 ${idx+1} من ${total}`
    const ext = s.file.split('.').pop().toLowerCase()
    if (['jpg','jpeg','png','webp'].includes(ext)) await conn.sendMessage(m.chat, { image: fs.readFileSync(filePath), caption: cap }, { quoted: m })
    else if (['mp4','mov'].includes(ext)) await conn.sendMessage(m.chat, { video: fs.readFileSync(filePath), caption: cap, mimetype: 'video/mp4' }, { quoted: m })
    else if (['ogg','mp3','opus'].includes(ext)) await conn.sendMessage(m.chat, { audio: fs.readFileSync(filePath), mimetype: 'audio/ogg' }, { quoted: m })
    else await m.reply(cap)
}

handler.all = async (m, { conn }) => { installListener(conn) }
handler.before = async (m, { conn }) => { installListener(conn) }

handler.help = ['حالات', 'ستوري', 'بوستات', 'بوست']
handler.tags = ['all'] // ← شلت group عشان يشتغل في الخاص كمان
handler.command = /^(حالات|ستوريات|ستوري|بوستات|منشورات|بوست|قنوات)$/i
export default handler
if (global.conn) installListener(global.conn)