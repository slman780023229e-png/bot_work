// plugins/مجلد.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - جلب وحذف المجلدات 📁

import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)
const ROOT = process.cwd()
const EXCLUDE = ['node_modules', '.git', '.cache', 'sessions', 'data', 'tmp', '.github']

// ─────────────── دوال مساعدة ───────────────

const getFolders = () => fs.readdirSync(ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name)
    .filter(n => !EXCLUDE.includes(n) && !n.startsWith('.'))
    .sort()

const getStats = (dir) => {
    let size = 0, count = 0
    const walk = (d) => {
        for (let f of fs.readdirSync(d)) {
            let p = path.join(d, f)
            try {
                let s = fs.statSync(p)
                if (s.isDirectory()) walk(p)
                else { size += s.size; count++ }
            } catch {}
        }
    }
    try { walk(dir) } catch {}
    return { size, count }
}

const format = (b) =>
    b < 1024 ? b + ' B'
    : b < 1024 * 1024 ? (b / 1024).toFixed(1) + ' KB'
    : b < 1024 * 1024 * 1024 ? (b / 1024 / 1024).toFixed(1) + ' MB'
    : (b / 1024 / 1024 / 1024).toFixed(2) + ' GB'

const findFolder = (folders, input) => {
    if (!isNaN(input)) {
        let n = parseInt(input)
        return (n >= 1 && n <= folders.length) ? folders[n - 1] : null
    }
    return folders.find(f => f.toLowerCase() === input.toLowerCase())
        || folders.find(f => f.toLowerCase().includes(input.toLowerCase()))
}

const makeZip = async (name, folderPath, zipPath) => {
    try {
        const archiver = (await import('archiver')).default
        const out = fs.createWriteStream(zipPath)
        const arc = archiver('zip', { zlib: { level: 9 } })
        return new Promise((res, rej) => {
            out.on('close', () => res(true))
            arc.on('error', rej)
            arc.pipe(out)
            arc.directory(folderPath, name)
            arc.finalize()
        })
    } catch {
        await execAsync(`cd "${ROOT}" && zip -r "${zipPath}" "${name}"`)
    }
}

// ─────────────── الهاندلر الرئيسي ───────────────

let handler = async (m, { conn, text, usedPrefix, isOwner }) => {
    if (!isOwner) return m.reply('🚫 هذا الأمر للمطور فقط')

    const args = (text || '').trim().split(/\s+/)
    const action = args[0]?.toLowerCase() || ''
    const folders = getFolders()

    if (!folders.length) return m.reply('❌ ما لقيت أي مجلد')

    // ─── 1. القائمة : .مجلد ───
    if (!action || action === 'قائمة') {
        const list = folders.map((f, i) => {
            const { size, count } = getStats(path.join(ROOT, f))
            return `*${i + 1}.* 📁 *${f}*\n   ├ 📄 ${count} ملف\n   └ 💾 ${format(size)}`
        }).join('\n\n')

        return m.reply(
`❄️
📁 *كل مجلدات البوت*
📊 العدد: ${folders.length} مجلد

${list}

📌 *للجلب:*
• ${usedPrefix}مجلد جلب 1
• ${usedPrefix}مجلد 1

📌 *للحذف:*
• ${usedPrefix}مجلد حذف 1

𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓`)
    }

    // ─── 2. الحذف : .مجلد حذف 1 ───
    if (action === 'حذف') {
        const input = args[1]
        if (!input) {
            const list = folders.map((f, i) => `*${i + 1}.* 📁 *${f}*`).join('\n')
            return m.reply(`❄️\n🗑️ *حذف مجلد*\n\n${list}\n\n📌 اكتب:\n${usedPrefix}مجلد حذف 1`)
        }

        const name = findFolder(folders, input)
        if (!name) return m.reply(`❌ ما لقيت مجلد اسمه *${input}*`)

        const { size, count } = getStats(path.join(ROOT, name))

        try {
            fs.rmSync(path.join(ROOT, name), { recursive: true, force: true })
            return m.reply(
`❄️
✅ تم حذف المجلد بنجاح

📁 المجلد: ${name}
📄 الملفات: ${count} ملف
💾 الحجم: ${format(size)}
🗑️ انحذف نهائياً`)
        } catch (e) {
            return m.reply(`❌ فشل الحذف: ${e.message}`)
        }
    }

    // ─── 3. الجلب : .مجلد جلب 1 / .مجلد 1 ───
    const input = action === 'جلب' ? args[1] : args[0]
    if (!input) return m.reply(`📌 اكتب: ${usedPrefix}مجلد جلب 1`)

    const name = findFolder(folders, input)
    if (!name) return m.reply(`❌ ما لقيت مجلد اسمه *${input}*`)

    const folderPath = path.join(ROOT, name)
    const { size, count } = getStats(folderPath)
    if (size > 100 * 1024 * 1024) return m.reply(`⚠️ المجلد *${name}* كبير جداً: ${format(size)}`)

    await m.reply(`❄️\n⏳ *جاري ضغط المجلد...*\n\n📁 المجلد: ${name}\n📄 الملفات: ${count} ملف\n💾 الحجم: ${format(size)}`)

    try {
        const tmpDir = path.join(ROOT, 'tmp')
        if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true })

        const zipPath = path.join(tmpDir, `${name}.zip`)
        await makeZip(name, folderPath, zipPath)

        const zipSize = fs.existsSync(zipPath) ? fs.statSync(zipPath).size : 0

        await conn.sendMessage(m.chat, {
            document: fs.readFileSync(zipPath),
            fileName: `${name}.zip`,
            mimetype: 'application/zip',
            caption: `❄️\n✅ تم جلب المجلد بنجاح\n\n📁 المجلد: ${name}\n📄 الملفات: ${count} ملف\n💾 الحجم الأصلي: ${format(size)}\n📦 حجم ZIP: ${format(zipSize)}`
        }, { quoted: m })

        try { fs.unlinkSync(zipPath) } catch {}
    } catch (e) {
        return m.reply(`❌ فشل الجلب: ${e.message}\nثبت archiver: npm i archiver`)
    }
}

handler.help = ['مجلد']
handler.tags = ['owner']
handler.command = /^(مجلد|folder)$/i

export default handler