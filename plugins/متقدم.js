// plugins/متقدم.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - متقدم يشتغل على كل الاصدارات

import fs from 'fs'
import path from 'path'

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
    const entries = fs.readdirSync(ROOT, { withFileTypes: true })
    const folders = entries.filter(d => d.isDirectory() && !EXCLUDE.has(d.name) && !d.name.startsWith('.')).map(d => d.name).sort()
    let total = entries.filter(d => d.isFile()).length

    let rows = ''
    for (const name of folders) {
        const c = countFiles(path.join(ROOT, name))
        total += c
        rows += `┃ 📂 ${name}  -  ${c} ملف\n`
    }

    const text = 
`┌── ❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ──┐
┃ 👑 المطور: 𝓼𝓵𝓶𝓪𝓷
┃
┃ 📁 هيكل البوت
${rows}┃
┃ 📄 handler.js | index.js
┃ 📄 settings.js | package.json
┃
┃ 📊 المجموع: ${total} ملف
└── © جميع الحقوق محفوظة ──┘`

    // رسالة عادية - تشتغل على كل اصدارات واتساب
    await conn.sendMessage(m.chat, {
        image: { url: IMAGE_URL },
        caption: text
    }, { quoted: m })
}

handler.help = ['متقدم']
handler.tags = ['tools']
handler.command = /^(متقدم|ميتا|meta)$/i

export default handler