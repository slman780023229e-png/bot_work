// plugins/jadibot.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - تنصيب بوت فرعي - كود ثابت ARTHUR78 🤖

import { useMultiFileAuthState, fetchLatestWaWebVersion, makeCacheableSignalKeyStore, proto, generateWAMessageFromContent } from '@whiskeysockets/baileys'
import NodeCache from "node-cache"
import fs from "fs"
import path from "path"
import pino from 'pino'
import chalk from 'chalk'
import { makeWASocket } from '../core/Prototype_core.js'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const gataJBOptions = {}
const maxAttempts = 5
if (!(global.conns instanceof Array)) global.conns = []

// ✅ الكود الثابت
const FIXED_CODE = 'ARTHUR78'
const PAIRING_IMAGE = 'https://files.catbox.moe/81wrja.jpg'

// رموز دول شائعة لتمييز بداية الرقم الدولي بدقة
const COUNTRY_CODES = [
    '967', // اليمن
    '966', // السعودية
    '971', // الإمارات
    '965', // الكويت
    '974', // قطر
    '973', // البحرين
    '968', // عمان
    '962', // الأردن
    '963', // سوريا
    '964', // العراق
    '961', // لبنان
    '970', // فلسطين
    '20',  // مصر
    '212', // المغرب
    '213', // الجزائر
    '216', // تونس
    '218', // ليبيا
    '249', // السودان
    '90',  // تركيا
    '98',  // إيران
    '92',  // باكستان
    '91',  // الهند
    '62',  // إندونيسيا
    '60',  // ماليزيا
    '44',  // بريطانيا
    '49',  // ألمانيا
    '33',  // فرنسا
    '39',  // إيطاليا
    '34',  // إسبانيا
    '7',   // روسيا / كازاخستان
    '1'    // أمريكا / كندا
]

// تحويل الأرقام العربية والفارسية إلى إنجليزية
function normalizeDigits(str = '') {
    return String(str)
        .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
        .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 1776))
}

function extractQuotedText(m) {
    try {
        let q = m.quoted || null
        if (q) {
            return (
                q.text ||
                q.caption ||
                q.conversation ||
                q.message?.conversation ||
                q.message?.extendedTextMessage?.text ||
                q.message?.imageMessage?.caption ||
                q.message?.videoMessage?.caption ||
                ''
            )
        }
        let mq = m.msg?.contextInfo?.quotedMessage
        if (mq) {
            return (
                mq.conversation ||
                mq.extendedTextMessage?.text ||
                mq.imageMessage?.caption ||
                mq.videoMessage?.caption ||
                ''
            )
        }
    } catch {}
    return ''
}

function cleanPhoneCandidate(rawCandidate) {
    let digits = normalizeDigits(String(rawCandidate || '')).replace(/\D/g, '')
    // إزالة 00 في البداية إذا وجدت
    digits = digits.replace(/^00+/, '')
    return digits
}

function detectCountryCode(digits) {
    if (!digits || digits.startsWith('0')) return null
    // ترتيب حسب الطول تنازلياً حتى يطابق 967 قبل 9 مثلاً
    const sortedCodes = [...COUNTRY_CODES].sort((a, b) => b.length - a.length)
    for (const code of sortedCodes) {
        if (digits.startsWith(code)) {
            return code
        }
    }
    return null
}

function isValidPhoneNumber(number) {
    if (!number) return false
    const digits = cleanPhoneCandidate(number)
    if (!digits || digits.startsWith('0')) return false
    if (digits.length < 7 || digits.length > 15) return false
    if (/^(\d)\1+$/.test(digits)) return false
    return true
}

function extractNumber(input) {
    if (!input) return ''
    const normalized = normalizeDigits(String(input))

    // استخراج المقاطع التي تبدأ بـ + أو 00 أو أرقام مفصولة بمسافات/شرطات
    const patterns = normalized.match(/(?:\+|00)?\d[\d\s\-\(\)\.]{5,22}\d|\b\d{7,15}\b/g) || []

    for (const part of patterns) {
        const cleaned = cleanPhoneCandidate(part)
        if (!isValidPhoneNumber(cleaned)) continue

        // إذا بدأ برمز دولة معروف، نرجعه مباشرة
        if (detectCountryCode(cleaned)) {
            return cleaned
        }
    }

    // محاولة ثانية: فحص أي تسلسل أرقام بعد إزالة الرموز
    for (const part of patterns) {
        const cleaned = cleanPhoneCandidate(part)
        if (isValidPhoneNumber(cleaned)) {
            return cleaned
        }
    }

    return ''
}

function resolveTargetNumber(m, args, text) {
    // 1. من نص الرسالة أو وسائط الأمر (حتى لو فيها كلمة "تنصيب" أو أي نص)
    const directInput = (args && args.length ? args.join(' ') : '') || text || m.text || ''
    let num = extractNumber(directInput)
    if (num) return num

    // 2. من الرسالة المردود عليها تلقائياً
    const qText = extractQuotedText(m)
    num = extractNumber(qText)
    if (num) return num

    return ''
}

async function sendCopyCodeMessage(conn, chatId, quoted, bodyText, codeToCopy, footerText = '𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ⚡') {
    try {
        let msg = generateWAMessageFromContent(chatId, {
            viewOnceMessage: {
                message: {
                    messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
                    interactiveMessage: proto.Message.InteractiveMessage.fromObject({
                        body: proto.Message.InteractiveMessage.Body.create({ text: bodyText }),
                        footer: proto.Message.InteractiveMessage.Footer.create({ text: footerText }),
                        nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.fromObject({
                            buttons: [
                                {
                                    name: "cta_copy",
                                    buttonParamsJson: JSON.stringify({
                                        display_text: "📋 نسخ الكود",
                                        copy_code: codeToCopy
                                    })
                                }
                            ]
                        })
                    })
                }
            }
        }, { quoted })

        await conn.relayMessage(chatId, msg.message, { messageId: msg.key.id })
    } catch {
        await conn.sendMessage(chatId, {
            text: `${bodyText}\n\n📋 *انسخ الكود:* \`${codeToCopy}\``
        }, { quoted })
    }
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

        let number = resolveTargetNumber(m, args, text)

        if (!number) {
            return m.reply(`🤖 *تـنـصـيـب بـوت فـرعـي*\n\n⚠️ لم أجد رقم هاتف صحيح مع رمز الدولة\n\n📌 أمثلة:\n• ${usedPrefix + command} 967780023229\n• ${usedPrefix + command} +20 100 123 4567\n• ${usedPrefix + command} 90 532 123 4567`)
        }
        if (!isValidPhoneNumber(number)) {
            return m.reply(`❌ *رقم غير صالح:* ${number}`)
        }

        const detectedCC = detectCountryCode(number)
        let id = number
        let pathGataJadiBot = path.join('./2BSubBot/', id)
        if (!fs.existsSync(pathGataJadiBot)) fs.mkdirSync(pathGataJadiBot, { recursive: true })

        gataJBOptions.pathGataJadiBot = pathGataJadiBot
        gataJBOptions.m = m
        gataJBOptions.conn = conn
        gataJBOptions.args = args
        gataJBOptions.usedPrefix = usedPrefix
        gataJBOptions.command = command
        gataJBOptions.fromCommand = true

        await m.reply(
            `⏳ *جاري تجهيز البوت الفرعي للرقم:* +${number}` +
            (detectedCC ? `\n🌍 *رمز الدولة:* +${detectedCC}` : '') +
            `\n🔑 *الكود الثابت:* *${FIXED_CODE}*`
        )
        gataJadiBot(gataJBOptions, number)
    } catch (e) {
        return m.reply(`❌ خطأ: ${e.message}`)
    }
}

handler.command = /^(تنصيب|jadibot|serbot|rentbot|subbot|بوت_فرعي)$/i
export default handler

export async function gataJadiBot(options, number) {
    let { pathGataJadiBot, m, conn } = options
    if (!fs.existsSync(pathGataJadiBot)) fs.mkdirSync(pathGataJadiBot, { recursive: true })

    try {
        const { version } = await fetchLatestWaWebVersion()
        const msgRetry = (MessageRetryMap) => {}
        const msgRetryCache = new NodeCache()
        const { state, saveCreds } = await useMultiFileAuthState(pathGataJadiBot)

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
        let pairingSent = false
        const botName = `Sub-bot (+${number})`

        async function connectionUpdate(update) {
            const { connection, lastDisconnect, isNewLogin, qr } = update
            if (isNewLogin) sock.isInit = false

            if (qr && !pairingSent) {
                pairingSent = true
                try {
                    let secret = ''
                    try {
                        secret = await sock.requestPairingCode(number, FIXED_CODE)
                    } catch {
                        secret = await sock.requestPairingCode(number)
                    }

                    let rawCode = String(secret || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
                    let formattedCode = rawCode ? (rawCode.match(/.{1,4}/g)?.join('-') || rawCode) : FIXED_CODE

                    if (m?.chat) {
                        let captionMsg = `♡⃟⃝ ♡ ☙ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ☙ ♡
☙ ⃞̸͢𑁃̚ ♡ ⃞̸͢𑁃̚ ☙
│
│ ♡ *🤖 تـنـصـيـب بـوت فـرعـي*
│
│ ♡ ˖⁺‧₊˚♡˚₊‧⁺˖ ♡
│ ⚔️ *الـكـود:* ${formattedCode}
│ 🔑 الكود الثابت: ${FIXED_CODE}
│
│ ❄️ *الـخـطـوات:*
│ ❶ افتح الواتساب على رقم +${number}
│ ❷ اضغط على الثلاث نقاط
│ ❸ اضغط على الأجهزة المرتبطة
│ ❹ اختر ربط برقم الهاتف
│ ❺ أدخل الكود أعلاه
│
♡⃟⃝ ♡ ☙ ☘ ☙ ♡ ♡⃟⃝`

                        await conn.sendMessage(m.chat, {
                            image: { url: PAIRING_IMAGE },
                            caption: captionMsg,
                            footer: '✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✧'
                        }, { quoted: m })

                        await sendCopyCodeMessage(
                            conn,
                            m.chat,
                            m,
                            `📋 *كود التنصيب جاهز للنسخ:*\n\`\`\`${formattedCode}\`\`\``,
                            formattedCode,
                            '𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ⚡'
                        )
                    }
                } catch (e) {
                    pairingSent = false
                    if (m?.chat) {
                        await conn.sendMessage(m.chat, {
                            text: `❌ فشل طلب الكود للرقم +${number}\n\nالسبب: ${e.message}`
                        }, { quoted: m })
                    }
                }
            }

            const reason = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.output?.payload?.statusCode
            if (connection === 'close') {
                if (reason === 428 || reason === 408 || reason === 515) {
                    if (reconnectAttempts < maxAttempts) {
                        reconnectAttempts++
                        await sleep(Math.pow(2, reconnectAttempts) * 1000)
                        await creloadHandler(true).catch(console.error)
                    }
                }
                if (reason === 440 || reason === 405 || reason === 401 || reason === 403) {
                    try { sock.ws.close() } catch {}
                    sock.ev.removeAllListeners()
                    let i = global.conns.indexOf(sock)
                    if (i >= 0) global.conns.splice(i, 1)
                    if (reason === 405 || reason === 401 || reason === 403) {
                        try { fs.rmSync(pathGataJadiBot, { recursive: true, force: true }) } catch {}
                    }
                }
            }

            if (connection == 'open') {
                reconnectAttempts = 0
                const oldIndex = global.conns.findIndex(c => c.user?.jid === sock.user?.jid && c !== sock)
                if (oldIndex >= 0) {
                    try { global.conns[oldIndex].ws.close() } catch {}
                    global.conns.splice(oldIndex, 1)
                }
                sock.isInit = true
                global.conns.push(sock)
                console.log(chalk.bold.cyanBright(`\n🟢 ${botName} connected\n`))
                if (m?.chat) {
                    await conn.sendMessage(m.chat, {
                        text: `✅ *تــم الاتــصــال بــنــجــاح*\n\n📱 الــرقــم: +${number}\n\n🤖 البوت الفرعي جاهز للعمل`
                    }, { quoted: m })
                }
            }
        }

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
        if (m?.chat) {
            await conn.sendMessage(m.chat, {
                text: `❌ خطأ في التنصيب: ${e.message}`
            }, { quoted: m })
        }
    }
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
}