// plugins/متقدم.js
// ✧ الرابط شغال - بس صلحت طريقة الصورة

import fs from 'fs'
import path from 'path'
import { generateWAMessageFromContent, generateMessageIDV2 } from '@whiskeysockets/baileys'

const ROOT = process.cwd()
// حط هنا رابطك اللي قلت شغال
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

    const richMessage = {
        richResponseMessage: {
            messageType: 1,
            submessages: [
                { messageType: 4, tableMetadata: { title: "✨ ❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ❄️ ✨", rows: [
                    { items: ["👋 أهلاً بك في المتقدم"], isHeading: false },
                    { items: [`👑 المطور: ${OWNER}`], isHeading: false }
                ]}},

                // ── الصورة - هاذي الطريقة الصح ──
                {
                    messageType: 3,
                    imageMetadata: {
                        // هنا كان الغلط قبل، لازم يكون رابط مباشر مو object
                        imageUrl: IMAGE_URL,
                        imageText: "❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",
                        alignment: 2,
                        tapLinkUrl: OWNER_LINK
                    }
                },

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
                    { items: ["📄 package.json", "الحزم"], isHeading: false }
                ]}},
                { messageType: 5, codeMetadata: { codeLanguage: "javascript", codeBlocks: [
                    { highlightType: 2, codeContent: 'const bot = {' },
                    { highlightType: 3, codeContent: '    name: "𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",' },
                    { highlightType: 4, codeContent: `    owner: "${OWNER}",` },
                    { highlightType: 3, codeContent: `    files: ${total},` },
                    { highlightType: 1, codeContent: '};' }
                ]}},
                { messageType: 4, tableMetadata: { title: "© الحقوق", rows: [
                    { items: [`👑 المطور: ${OWNER}`], isHeading: false },
                    { items: ["© جميع الحقوق محفوظة"], isHeading: false }
                ]}}
            ],
            contextInfo: { isForwarded: true, forwardingScore: 1, forwardedAiBotMessageInfo: { botJid: "867051314767696@bot" }, forwardOrigin: 4 }
        }
    }

    const msg = await generateWAMessageFromContent(m.chat, { botForwardedMessage: { message: richMessage } }, {
        senderId: conn.user.id, userJid: conn.user.id, messageId: generateMessageIDV2(conn.user.id)
    })
    await conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id })
}

handler.help = ['متقدم']
handler.tags = ['tools']
handler.command = /^(متقدم|ميتا|meta|rich)$/i
export default handler