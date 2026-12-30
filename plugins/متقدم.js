// plugins/متقدم.js
// ✧ القديم - شغال على الجوال والويب

import fs from 'fs'
import path from 'path'
import { generateWAMessageFromContent, generateMessageIDV2 } from '@whiskeysockets/baileys'

const ROOT = process.cwd()
const IMAGE_URL = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur.jpg'
const OWNER = '𝓼𝓵𝓶𝓪𝓷'
const OWNER_LINK = 'https://wa.me/967780023229'
const EXCLUDE = new Set(['node_modules', '.git', '.cache', 'sessions', 'tmp', '.github'])

function countFiles(dir) {
    let count = 0
    const stack = [dir]
    while (stack.length) {
        const cur = stack.pop()
        let entries = []
        try { entries = fs.readdirSync(cur, { withFileTypes: true }) } catch { continue }
        for (const e of entries) {
            if (e.isDirectory()) {
                if (!EXCLUDE.has(e.name) && !e.name.startsWith('.')) stack.push(path.join(cur, e.name))
            } else count++
        }
    }
    return count
}

let handler = async (m, { conn }) => {
    try {
        await conn.sendMessage(m.chat, { react: { text: '✨', key: m.key } })

        const entries = fs.readdirSync(ROOT, { withFileTypes: true })
        const folders = entries.filter(d => d.isDirectory() && !EXCLUDE.has(d.name) && !d.name.startsWith('.')).map(d => d.name).sort()
        let total = entries.filter(d => d.isFile()).length
        const list = folders.map(name => {
            const c = countFiles(path.join(ROOT, name))
            total += c
            return { name, count: c }
        })
        const rootFiles = entries.filter(d => d.isFile()).length
        const plugins = list.find(f => f.name === 'plugins')?.count || 0

        const botMeta = {
            isForwarded: true,
            forwardingScore: 1,
            forwardedAiBotMessageInfo: { botJid: "867051314767696@bot" },
            forwardOrigin: 4
        }

        const richMessage = {
            richResponseMessage: {
                messageType: 1,
                submessages: [
                    { messageType: 4, tableMetadata: { title: "✨ ❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ❄️ ✨", rows: [
                        { items: ["👋 أهلاً بك في المتقدم"], isHeading: false },
                        { items: ["⚡ بوتك .. سريع .. فخم .. متكامل"], isHeading: false },
                        { items: [`👑 المطور: ${OWNER}`], isHeading: false }
                    ]}},
                    { messageType: 3, imageMetadata: { imageUrl: { imagePreviewUrl: IMAGE_URL, imageHighResUrl: IMAGE_URL, sourceUrl: OWNER_LINK }, imageText: "❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓", alignment: 2, tapLinkUrl: OWNER_LINK }},
                    { messageType: 4, tableMetadata: { title: "📁 هيكل البوت - مباشر", rows: [
                        { items: ["المجلد", "الملفات"], isHeading: true },
                        { items: ["📂 المجلد الرئيسي", `${rootFiles} ملف`], isHeading: false },
                        { items: ["📂 plugins", `${plugins} ملف`], isHeading: false },
                        ...list.filter(f => f.name !== 'plugins').map(f => ({ items: [`📂 ${f.name}`, `${f.count} ملف`], isHeading: false })),
                        { items: ["📊 المجموع", `${total} ملف في ${folders.length} مجلد`], isHeading: false }
                    ]}},
                    { messageType: 4, tableMetadata: { title: "⚙️ الملفات الرئيسية", rows: [
                        { items: ["📄 handler.js", "معالج الأحداث"], isHeading: false },
                        { items: ["📄 index.js", "نقطة التشغيل"], isHeading: false },
                        { items: ["📄 settings.js", "الإعدادات"], isHeading: false },
                        { items: ["📄 package.json", "الحزم والاعتماديات"], isHeading: false }
                    ]}},
                    { messageType: 4, tableMetadata: { title: "🌟 الميزات", rows: [
                        { items: ["✅ سرعة خرافية"], isHeading: false },
                        { items: ["✅ أوامر كثيرة ومتنوعة"], isHeading: false },
                        { items: ["✅ ذكاء اصطناعي"], isHeading: false },
                        { items: ["✅ تحميلات .. العاب .. ملصقات"], isHeading: false },
                        { items: ["✅ تحديثات مستمرة"], isHeading: false },
                        { items: ["✅ دعم سريع"], isHeading: false }
                    ]}},
                    { messageType: 4, tableMetadata: { title: "📊 الأوامر", rows: [
                        { items: ["الأمر", "الوصف"], isHeading: true },
                        { items: [".اوامر", "القائمة الرئيسية"], isHeading: false },
                        { items: [".مجلد", "مجلدات البوت"], isHeading: false },
                        { items: [".قسم", "أقسام البوت"], isHeading: false },
                        { items: [".مانهوا", "بحث عن مانهوا"], isHeading: false },
                        { items: [".كلود", "ذكاء Claude"], isHeading: false },
                        { items: [".ملصقات", "صناعة ملصقات"], isHeading: false },
                        { items: [".ستوري", "عرض الحالات"], isHeading: false }
                    ]}},
                    { messageType: 5, codeMetadata: { codeLanguage: "javascript", codeBlocks: [
                        { highlightType: 2, codeContent: 'const bot = {' },
                        { highlightType: 3, codeContent: '    name: "𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",' },
                        { highlightType: 4, codeContent: `    owner: "${OWNER}",` },
                        { highlightType: 3, codeContent: `    files: ${total},` },
                        { highlightType: 3, codeContent: '    status: "الأفضل",' },
                        { highlightType: 1, codeContent: '};' }
                    ]}},
                    { messageType: 4, tableMetadata: { title: "© الحقوق", rows: [
                        { items: [`👑 المطور: ${OWNER}`], isHeading: false },
                        { items: ["⚡ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓"], isHeading: false },
                        { items: ["© جميع الحقوق محفوظة"], isHeading: false },
                        { items: ["🚫 يمنع النسخ بدون إذن"], isHeading: false },
                        { items: ["💎 شكراً لاستخدامك البوت"], isHeading: false }
                    ]}}
                ],
                contextInfo: botMeta
            }
        }

        const msg = await generateWAMessageFromContent(m.chat, {
            botForwardedMessage: { message: richMessage }
        }, {
            senderId: conn.user.id,
            userJid: conn.user.id,
            messageId: generateMessageIDV2(conn.user.id)
        })

        await conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id })
        await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })

    } catch (err) {
        console.error("[ARTHUR BOT-Meta]", err)
        await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
    }
}

handler.help = ['متقدم']
handler.tags = ['tools']
handler.command = /^(متقدم|ميتا|meta|rich)$/i
export default handler