// plugins/متقدم.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - جدول واحد + الصورة جواته

import fs from 'fs'
import path from 'path'
import { generateWAMessageFromContent, generateMessageIDV2 } from '@whiskeysockets/baileys'

const ROOT = process.cwd()
const IMAGE_URL = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur.jpg'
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
    // حساب الملفات الحقيقي
    const entries = fs.readdirSync(ROOT, { withFileTypes: true })
    const folders = entries.filter(d => d.isDirectory() && !EXCLUDE.has(d.name) && !d.name.startsWith('.')).map(d => d.name).sort()
    let total = entries.filter(d => d.isFile()).length
    const list = folders.map(name => {
        const c = countFiles(path.join(ROOT, name))
        total += c
        return { name, count: c }
    })

    const richMessage = {
        richResponseMessage: {
            messageType: 1,
            submessages: [
                {
                    // جدول واحد فقط، والصورة جواته
                    messageType: 4,
                    tableMetadata: {
                        title: "❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",
                        rows: [
                            { items: ["👑 المطور: 𝓼𝓵𝓶𝓪𝓷"], isHeading: false },
                            { items: ["📁 هيكل البوت"], isHeading: true },
                            ...list.map(f => ({ items: [`📂 ${f.name}`, `${f.count} ملف`], isHeading: false })),
                            { items: ["📄 handler.js", "index.js"], isHeading: false },
                            { items: ["📄 settings.js", "package.json"], isHeading: false },
                            { items: [`📊 المجموع`, `${total} ملف`], isHeading: false },
                            { items: ["© جميع الحقوق محفوظة"], isHeading: false }
                        ]
                    },
                    // الصورة داخل نفس الجدول
                    imageMetadata: {
                        imageUrl: {
                            imagePreviewUrl: IMAGE_URL,
                            imageHighResUrl: IMAGE_URL,
                            sourceUrl: "https://wa.me/967780023229"
                        },
                        imageText: "❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",
                        alignment: 2,
                        tapLinkUrl: "https://wa.me/967780023229"
                    }
                }
            ]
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
}

handler.help = ['متقدم']
handler.tags = ['tools']
handler.command = /^(متقدم|ميتا|meta)$/i

export default handler