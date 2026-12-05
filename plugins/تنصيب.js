// plugins/jadibot.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - تنصيب بوت فرعي - كود ثابت ARTHUR78 🤖

import {
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestWaWebVersion,
    makeCacheableSignalKeyStore,
    prepareWAMessageMedia,
    generateWAMessageFromContent,
    proto
} from '@whiskeysockets/baileys'
import NodeCache from "node-cache"
import fs from "fs"
import path from "path"
import pino from 'pino'
import chalk from 'chalk'
import fetch from 'node-fetch'
import { makeWASocket } from '../core/Prototype_core.js'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const gataJBOptions = {}
const maxAttempts = 999999
if (!(global.conns instanceof Array)) global.conns = []

const FIXED_CODE = 'ARTHUR78'
const PAIRING_IMAGE = 'https://raw.githubusercontent.com/slman780023229e-png/-arthur-media/main/bot/arthur_ra2m47.jpg'

function extractNumber(input) {
    let cleaned = String(input || '').replace(/[\s\-\(\)\.]/g, '')
    cleaned = cleaned.replace(/^\+/, '').replace(/^00/, '')
    let match = cleaned.match(/\d+/)
    return match ? match[0] : ''
}

function isValidPhoneNumber(number) {
    if (!number) return false
    number = String(number).replace(/\D/g, '')
    if (number.length < 7 || number.length > 15) return false
    if (/^(\d)\1+$/.test(number)) return false
    if (number.startsWith('115') && number.length === 11) return false
    return true
}

function cleanNum(jid) {
    if (!jid) return ''
    return String(jid).split(':')[0].split('@')[0].replace(/\D/g, '')
}

async function getRealNumber(m, conn) {
    let candidates = [
        m.key?.participantPn,
        m.key?.remoteJidPn,
        m.participantPn,
        m.key?.participantAlt,
        m.senderPn
    ]
    for (let c of candidates) {
        let num = cleanNum(c)
        if (num.startsWith('967') && num.length === 12) return num
        if (num.length >= 7 && num.length <= 15 && !num.startsWith('115')) return num
    }
    try {
        if (m.isGroup) {
            const meta = await conn.groupMetadata(m.chat)
            const me = meta?.participants?.find(p => p.id === m.sender || p.lid === m.sender || p.jid === m.sender)
            if (me?.pn) {
                let num = cleanNum(me.pn)
                if (num.length >= 7 && num.length <= 15) return num
            }
            const byLid = meta?.participants?.find(p => cleanNum(p.lid) === cleanNum(m.sender))
            if (byLid?.pn) {
                let num = cleanNum(byLid.pn)
                if (num.length >= 7 && num.length <= 15) return num
            }
        }
    } catch {}
    try {
        const lid = cleanNum(m.sender)
        if (conn.signalRepository?.lidMapping?.getPNForLID) {
            const pn = await conn.signalRepository.lidMapping.getPNForLID(`${lid}@lid`)
            if (pn) {
                let num = cleanNum(pn)
                if (num.length >= 7 && num.length <= 15) return num
            }
        }
        if (conn.getJidFromLid) {
            const pn = await conn.getJidFromLid(`${lid}@lid`).catch(() => null)
            if (pn) {
                let num = cleanNum(pn)
                if (num.length >= 7 && num.length <= 15) return num
            }
        }
    } catch {}
    try {
        let chatNum = cleanNum(m.chat)
        if (!m.isGroup && chatNum.length >= 7 && chatNum.length <= 15 && !chatNum.startsWith('115')) return chatNum
    } catch {}
    return ''
}

async function preparePairingImage(conn, url) {
    try {
        const uploadFn = conn.waUploadToServer || conn.uploadFile
        const uploadOpts = typeof uploadFn === 'function' ? { upload: uploadFn.bind(conn) } : {}
        try {
            const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
            if (res.ok) {
                const buf = Buffer.from(await res.arrayBuffer())
                if (buf.length) {
                    return await prepareWAMessageMedia({ image: buf }, uploadOpts)
                }
            }
        } catch {}
        return await prepareWAMessageMedia({ image: { url } }, uploadOpts)
    } catch {
        return null
    }
}

async function sendPairingCardWithCopy(conn, m, bodyText, codeToCopy) {
    const media = await preparePairingImage(conn, PAIRING_IMAGE)
    const codeStr = String(codeToCopy || FIXED_CODE).trim()
    const interactiveMessage = {
        body: { text: bodyText },
        footer: { text: '✦ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 | الأفضل دائماً ✦' },
        header: media?.imageMessage ? {
            title: '𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓',
            hasMediaAttachment: true,
            imageMessage: media.imageMessage
        } : {
            title: '𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓',
            hasMediaAttachment: false
        },
        nativeFlowMessage: {
            buttons: [
                {
                    name: 'cta_copy',
                    buttonParamsJson: JSON.stringify({
                        display_text: '📋 نسخ الكود',
                        copy_code: codeStr
                    })
                }
            ],
            messageParamsJson: ''
        }
    }
    try {
        const outgoing = generateWAMessageFromContent(
            m.chat,
            { viewOnceMessage: { message: { interactiveMessage: proto.Message.InteractiveMessage.fromObject(interactiveMessage) } } },
            { userJid: conn?.user?.jid || conn?.user?.id, quoted: m }
        )
        return await conn.relayMessage(m.chat, outgoing.message, { messageId: outgoing.key.id })
    } catch {
        return await conn.sendMessage(m.chat, {
            image: { url: PAIRING_IMAGE },
            caption: `${bodyText}\n\n*┃* 📋 ╎ الكود: \`${codeStr}\`\n*◇❐ ═╾⚡╼═ ❐◇*`
        }, { quoted: m })
    }
}

// ✅ فحص الجلسة القديمة لما يطلب تنصيب من جديد - فقط هنا يصير الحذف
async function checkOldSession(number, pathGataJadiBot, m) {
    if (!fs.existsSync(path.join(pathGataJadiBot, 'creds.json'))) return 'NEW'
    let oldSock = global.conns.find(c => {
        let j = cleanNum(c.user?.jid || '')
        return j === number || j.endsWith(number) || number.endsWith(j)
    })
    if (oldSock && oldSock.ws?.readyState === 1) {
        await m.reply(`✅ *بوتك شغال اصلا*\n📱 الرقم: *${number}*\nما يحتاج تنصيب من جديد`)
        return 'ALREADY_ONLINE'
    }
    return 'TRY_RECONNECT'
}

let handler = async (m, { conn, args, usedPrefix, command, text }) => {
    try {
        let jadibotOn = true
        try {
            let s = global.db?.data?.settings?.[conn.user.jid]
            if (s && typeof s.jadibotmd !== 'undefined') jadibotOn = s.jadibotmd
        } catch {}
        if (!jadibotOn) return m.reply(`*❌ نظام البوتات الفرعية معطل*`)
        if (conn.user.jid === m.sender) return

        let isGroup = m.isGroup
        let mainBotJid = global.conn?.user?.jid
        let currentBotJid = conn.user?.jid

        if (currentBotJid !== mainBotJid && isGroup && mainBotJid) {
            try {
                let metadata = await conn.groupMetadata(m.chat)
                let mainBotInGroup = metadata.participants.some(p => p.id === mainBotJid)
                if (mainBotInGroup) return
            } catch {}
        }

        let fullText = args.join(' ') || (text || '')
        let number = extractNumber(fullText)

        if (!number) {
            number = await getRealNumber(m, conn)
            if (number.startsWith('115') || number.length > 15) number = ''
            if (number && isValidPhoneNumber(number)) {
                await m.reply(`*◇❐ ═╾⚡╼═ ❐◇*\n*┃* 🤖 ╎ تم أخذ رقمك تلقائياً: *${number}*\n*┃* ⏳ ╎ جاري تجهيز البوت الفرعي لك\n*◇❐ ═╾⚡╼═ ❐◇*`)
            } else {
                number = ''
            }
        }

        if (!number) {
            return m.reply(`*◇❐ ═╾⚡╼═ ❐◇*\n*┃* 🤖 ╎ *تـنـصـيـب بـوت فـرعـي*\n*┃* ⚠️ ╎ تعذر قراءة رقمك تلقائياً\n*┃* 📌 ╎ *${usedPrefix + command} 967780023229*\n*◇❐ ═╾⚡╼═ ❐◇*`)
        }
        if (!isValidPhoneNumber(number)) {
            return m.reply(`❌ *رقم غير صالح:* ${number}`)
        }

        let id = number
        let pathGataJadiBot = path.join('./2BSubBot/', id)
        if (!fs.existsSync(pathGataJadiBot)) fs.mkdirSync(pathGataJadiBot, { recursive: true })

        // ✅ فحص قبل التنصيب: اذا شغال لا تنصب من جديد
        let sessionCheck = await checkOldSession(number, pathGataJadiBot, m)
        if (sessionCheck === 'ALREADY_ONLINE') return

        gataJBOptions.pathGataJadiBot = pathGataJadiBot
        gataJBOptions.m = m
        gataJBOptions.conn = conn
        gataJBOptions.args = args
        gataJBOptions.usedPrefix = usedPrefix
        gataJBOptions.command = command
        gataJBOptions.fromCommand = true

        gataJadiBot(gataJBOptions, number)
    } catch (e) {
        return m.reply(`❌ خطأ: ${e.message}`)
    }
}

handler.command = /^(تنصيب|jadibot|serbot|rentbot|subbot|بوت_فرعي)$/i
export default handler

export async function gataJadiBot(options, number) {
    let { pathGataJadiBot, m, conn } = options
    let isManualInstall = options.fromCommand === true
    if (!fs.existsSync(pathGataJadiBot)) fs.mkdirSync(pathGataJadiBot, { recursive: true })

    try {
        const { version } = await fetchLatestWaWebVersion()
        const msgRetry = (MessageRetryMap) => {}
        const msgRetryCache = new NodeCache()
        const { state, saveState, saveCreds } = await useMultiFileAuthState(pathGataJadiBot)

        const connectionOptions = {
            logger: pino({ level: 'fatal' }),
            printQRInTerminal: false,
            auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })) },
            msgRetry,
            msgRetryCache,
            browser: ['Windows', 'Chrome', '110.0.5481.177'],
            version: version,
            generateHighQualityLinkPreview: true
        }

        let sock = makeWASocket(connectionOptions)
        sock.isInit = false
        let isInit = true
        let reconnectAttempts = 0
        let isReconnecting = false
        let keepAliveInterval = null
        let monitorInterval = null
        const botName = `Sub-bot (+${number})`

        async function connectionUpdate(update) {
            const { connection, lastDisconnect, isNewLogin, qr } = update
            if (isNewLogin) sock.isInit = false
            if (qr) {
                try {
                    let secret = ''
                    try {
                        secret = await sock.requestPairingCode(number, FIXED_CODE)
                        console.log('[jadibot] تم طلب الكود الثابت ARTHUR78 للرقم', number)
                    } catch (e) {
                        console.log('[jadibot] واتساب رفض الكود الثابت، بجيب كود عشوائي:', e.message)
                        secret = await sock.requestPairingCode(number)
                    }
                    secret = secret?.match(/.{1,4}/g)?.join('-') || secret
                    if (m?.chat) {
                        const bodyMsg =
`*◇❐ ═╾⚡╼═ ❐◇*
*┃* 🤖 ╎ *تـنـصـيـب بـوت فـرعـي*
*┃* ⚔️ ╎ الكود: *${secret}*
*┃* 🔑 ╎ الكود الثابت: *${FIXED_CODE}*
*┃* 📱 ╎ الرقم: *${number}*
*┃* ❶ ╎ افتح واتساب على رقمك
*┃* ❷ ╎ الثلاث نقاط ← الأجهزة المرتبطة
*┃* ❸ ╎ ربط برقم الهاتف وأدخل الكود
*◇❐ ═╾⚡╼═ ❐◇*`
                        await sendPairingCardWithCopy(conn, m, bodyMsg, secret)
                    }
                    console.log('[jadibot] كود التنصيب للرقم', number, ':', secret)
                } catch (e) {
                    console.log('[jadibot] فشل طلب الكود:', e.message)
                    if (m?.chat) await conn.sendMessage(m.chat, { text: `❌ فشل طلب الكود للرقم ${number}\n\nالسبب: ${e.message}` }, { quoted: m })
                }
            }

            const reason = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.output?.payload?.statusCode

            if (connection === 'close') {
                if (keepAliveInterval) clearInterval(keepAliveInterval)

                // ✅ الحالة الوحيدة اللي نمسح فيها الجلسة: تنصيب يدوي + خطأ 401
                // يعني المستخدم طلب تنصيب وواتساب قال ان الجلسة ماتت
                if (isManualInstall && (reason === 401 || reason === 403)) {
                    console.log(`[jadibot] ${number} تنصيب يدوي فشل 401 - حذف الجلسة وطلب كود جديد`)
                    try { sock.ws.close() } catch {}
                    sock.ev.removeAllListeners()
                    let i = global.conns.indexOf(sock)
                    if (i >= 0) global.conns.splice(i, 1)
                    try { fs.rmSync(pathGataJadiBot, { recursive: true, force: true }) } catch {}
                    if (m?.chat) await conn.sendMessage(m.chat, { text: `⚠️ الجلسة القديمة للرقم ${number} انتهت، جاري طلب كود جديد... ارسل تنصيب مرة ثانية` }, { quoted: m }).catch(()=>{})
                    return
                }

                // ✅ غير كذا: تلقائي = ممنوع حذف الجلسة أبدا، اعادة اتصال فقط
                if (!isReconnecting) {
                    isReconnecting = true
                    reconnectAttempts++
                    let delay = Math.min(5000 * reconnectAttempts, 30000)
                    console.log(`[jadibot] ${number} انقطع (${reason}) - اعادة اتصال تلقائية بعد ${delay/1000} ثانية - بدون حذف جلسة - محاولة ${reconnectAttempts}`)
                    await sleep(delay)
                    isReconnecting = false
                    // بعد اول اعادة اتصال ناجحة، نلغي وضع التنصيب اليدوي عشان ما يمسح بعدين
                    isManualInstall = false
                    await creloadHandler(true).catch(console.error)
                }
            }

            if (connection == 'open') {
                reconnectAttempts = 0
                isReconnecting = false
                isManualInstall = false // نجح الاتصال، صار تلقائي من الحين
                const oldIndex = global.conns.findIndex(c => c.user?.jid === sock.user?.jid && c !== sock)
                if (oldIndex >= 0) {
                    try { global.conns[oldIndex].ws.close() } catch {}
                    global.conns.splice(oldIndex, 1)
                }
                sock.isInit = true
                global.conns.push(sock)
                console.log(chalk.bold.cyanBright(`\n🟢 ${botName} connected\n`))

                if (keepAliveInterval) clearInterval(keepAliveInterval)
                keepAliveInterval = setInterval(() => {
                    try { sock.sendPresenceUpdate('available') } catch {}
                }, 25000)

                if (m?.chat && options.fromCommand) {
                    // نرسل رسالة النجاح مرة واحدة فقط
                    options.fromCommand = false
                    await conn.sendMessage(m.chat, {
                        text: `*◇❐ ═╾⚡╼═ ❐◇*\n*┃* ✅ ╎ *تـم الاتـصـال بـنـجـاح*\n*┃* 📱 ╎ الرقم: *${number}*\n*┃* 🤖 ╎ البوت الفرعي جاهز للعمل\n*◇❐ ═╾⚡╼═ ❐◇*`
                    }, { quoted: m }).catch(()=>{})
                }
            }
        }

        // ✅ مراقب: لو طفى يرجعه تلقائي بدون كود وبدون حذف
        if (monitorInterval) clearInterval(monitorInterval)
        monitorInterval = setInterval(async () => {
            try {
                if (!sock.user || sock.ws?.readyState === 3) {
                    console.log(`[jadibot] مراقب: ${number} طافي، جاري اعادة تشغيله بدون حذف جلسة...`)
                    await creloadHandler(true).catch(()=>{})
                }
            } catch {}
        }, 30000)

        setInterval(async () => {
            if (!sock.user) {
                try { sock.ws.close() } catch {}
                sock.ev.removeAllListeners()
                let i = global.conns.indexOf(sock)
                if (i >= 0) global.conns.splice(i, 1)
            }
        }, 60000)

        let handler = await import('../handler.js')
        let creloadHandler = async function (restatConn) {
            try {
                const Handler = await import(`../handler.js?update=${Date.now()}`).catch(console.error)
                if (Object.keys(Handler || {}).length) handler = Handler
            } catch (e) { console.error('Reload error: ', e) }
            if (restatConn) {
                const oldChats = sock.chats
                try { sock.ws.close() } catch {}
                sock.ev.removeAllListeners()
                sock = makeWASocket(connectionOptions, { chats: oldChats })
                isInit = true
                setTimeout(() => joinChannels(sock), 8000)
            }
            if (!isInit) {
                sock.ev.off('messages.upsert', sock.handler)
                sock.ev.off('group-participants.update', sock.participantsUpdate)
                sock.ev.off('groups.update', sock.groupsUpdate)
                sock.ev.off('message.delete', sock.onDelete)
                sock.ev.off('call', sock.onCall)
                sock.ev.off('connection.update', sock.connectionUpdate)
                sock.ev.off('creds.update', sock.credsUpdate)
            }
            sock.handler = handler.handler.bind(sock)
            sock.participantsUpdate = handler.participantsUpdate.bind(sock)
            sock.groupsUpdate = handler.groupsUpdate.bind(sock)
            sock.onDelete = handler.deleteUpdate.bind(sock)
            sock.onCall = handler.callUpdate.bind(sock)
            sock.connectionUpdate = connectionUpdate.bind(sock)
            sock.credsUpdate = saveCreds.bind(sock, true)
            sock.ev.on('messages.upsert', sock.handler)
            sock.ev.on('group-participants.update', sock.participantsUpdate)
            sock.ev.on('groups.update', sock.groupsUpdate)
            sock.ev.on('message.delete', sock.onDelete)
            sock.ev.on('call', sock.onCall)
            sock.ev.on('connection.update', sock.connectionUpdate)
            sock.ev.on('creds.update', sock.credsUpdate)
            isInit = false
            return true
        }
        creloadHandler(false)
    } catch (e) {
        console.log('[jadibot] خطأ عام:', e.message)
        if (m?.chat) await conn.sendMessage(m.chat, { text: `❌ خطأ في التنصيب: ${e.message}` }, { quoted: m }).catch(()=>{})
    }
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
}