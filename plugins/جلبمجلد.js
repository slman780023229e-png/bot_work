// plugins/جلبمجلد.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - جلب وحذف المجلدات 📁

import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

const EXCLUDE = ['node_modules', '.git', '.cache', '.npm', 'sessions', 'data', 'tmp', '.github']

function getFolders() {
    let root = process.cwd()
    let items = fs.readdirSync(root, { withFileTypes: true })
    let folders = items
        .filter(d => d.isDirectory())
        .map(d => d.name)
        .filter(name => !EXCLUDE.includes(name) && !name.startsWith('.'))
        .sort()
    return folders
}

function getFolderSize(folderPath) {
    let total = 0
    function walk(dir) {
        let files = []
        try { files = fs.readdirSync(dir) } catch { return }
        for (let f of files) {
            let p = path.join(dir, f)
            try {
                let stat = fs.statSync(p)
                if (stat.isDirectory()) walk(p)
                else total += stat.size
            } catch {}
        }
    }
    walk(folderPath)
    return total
}

function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB'
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

function countFiles(folderPath) {
    let count = 0
    function walk(dir) {
        let files = []
        try { files = fs.readdirSync(dir) } catch { return }
        for (let f of files) {
            let p = path.join(dir, f)
            try {
                let stat = fs.statSync(p)
                if (stat.isDirectory()) walk(p)
                else count++
            } catch {}
        }
    }
    walk(folderPath)
    return count
}

async function makeZip(folderName, folderPath, zipPath) {
    try {
        const archiver = (await import('archiver')).default
        const output = fs.createWriteStream(zipPath)
        const archive = archiver('zip', { zlib: { level: 9 } })
        return new Promise((resolve, reject) => {
            output.on('close', () => resolve(true))
            archive.on('error', (e) => reject(e))
            archive.pipe(output)
            archive.directory(folderPath, folderName)
            archive.finalize()
        })
    } catch {
        try {
            await execAsync(`cd "${process.cwd()}" && zip -r "${zipPath}" "${folderName}"`)
            return true
        } catch (e) {
            throw new Error('ما قدرت اضغط المجلد. ثبت archiver: npm i archiver')
        }
    }
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
    let isDelete = /^(حذفمجلد|حذف_مجلد|delfolder|deletefolder|حذف)$/i.test(command)
    let folders = getFolders()
    if (!folders.length) return m.reply('❌ ما لقيت أي مجلد')
    let input = (text || '').trim()

    // ===== ميزة الحذف =====
    if (isDelete) {
        if (!input) {
            let list = folders.map((f, i) => `*${i + 1}.* 📁 *${f}*`).join('\n')
            return m.reply(`*🗑️ حذف مجلد*\n\n${list}\n\n📌 للحذف اكتب:\n• ${usedPrefix}حذفمجلد 1\n• ${usedPrefix}حذفمجلد plugins`)
        }
        // تأكيد الحذف
        if (input.startsWith('تأكيد')) {
            let target = input.replace('تأكيد', '').trim()
            let folderName = ''
            if (!isNaN(target)) {
                let num = parseInt(target)
                if (num < 1 || num > folders.length) return m.reply('❌ رقم غلط')
                folderName = folders[num - 1]
            } else {
                folderName = folders.find(f => f.toLowerCase() === target.toLowerCase()) || folders.find(f => f.toLowerCase().includes(target.toLowerCase()))
                if (!folderName) return m.reply('❌ ما لقيت المجلد')
            }
            let folderPath = path.join(process.cwd(), folderName)
            try {
                fs.rmSync(folderPath, { recursive: true, force: true })
                return m.reply(`✅ تم حذف المجلد بنجاح\n\n📁 المجلد: ${folderName}\n🗑️ انحذف نهائياً`)
            } catch (e) {
                return m.reply(`❌ فشل الحذف: ${e.message}`)
            }
        }
        // اول مرة يطلب حذف - نطلب تأكيد
        let folderName = ''
        if (!isNaN(input)) {
            let num = parseInt(input)
            if (num < 1 || num > folders.length) return m.reply('❌ رقم غلط')
            folderName = folders[num - 1]
        } else {
            folderName = folders.find(f => f.toLowerCase() === input.toLowerCase()) || folders.find(f => f.toLowerCase().includes(input.toLowerCase()))
            if (!folderName) return m.reply(`❌ ما لقيت مجلد اسمه *${input}*`)
        }
        let folderPath = path.join(process.cwd(), folderName)
        let size = formatBytes(getFolderSize(folderPath))
        let files = countFiles(folderPath)
        return m.reply(`⚠️ *تأكيد الحذف*\n\n📁 المجلد: ${folderName}\n📄 الملفات: ${files} ملف\n💾 الحجم: ${size}\n\n❌ *هذا الحذف نهائي وما يرجع!*\n\nللتأكيد اكتب:\n${usedPrefix}حذفمجلد تأكيد ${folderName}`)
    }

    // ===== ميزة الجلب - نفس الكود القديم =====
    if (!input) {
        let list = folders.map((f, i) => {
            let folderPath = path.join(process.cwd(), f)
            let size = formatBytes(getFolderSize(folderPath))
            let files = countFiles(folderPath)
            return `*${i + 1}.* 📁 *${f}*\n   ├ 📄 الملفات: ${files} ملف\n   └ 💾 الحجم: ${size}`
        }).join('\n\n')
        return m.reply(`*◇❐ ═━╾📁 ╼━═ ❐◇*\n\n  📁 *كل مجلدات البوت*\n  📊 العدد: ${folders.length} مجلد\n\n*◇❐ ═━╾📁 ╼━═ ❐◇*\n\n${list}\n\n*◇❐ ═━╾📁 ╼━═ ❐◇*\n\n  📌 *للجلب اكتب:*\n  • ${usedPrefix + command} 1\n  • ${usedPrefix + command} plugins\n  📌 *للحذف اكتب:*\n  • ${usedPrefix}حذفمجلد 1\n\n*◇❐ ═━╾📁 ╼━═ ❐◇*\n  𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓`)
    }

    let folderName = ''
    if (!isNaN(input)) {
        let num = parseInt(input)
        if (num < 1 || num > folders.length) return m.reply(`❌ ما فيه مجلد رقم ${num}`)
        folderName = folders[num - 1]
    } else {
        folderName = folders.find(f => f.toLowerCase() === input.toLowerCase()) || folders.find(f => f.toLowerCase().includes(input.toLowerCase()))
        if (!folderName) return m.reply(`❌ ما لقيت مجلد اسمه *${input}*`)
    }

    let folderPath = path.join(process.cwd(), folderName)
    let size = getFolderSize(folderPath)
    let files = countFiles(folderPath)
    if (size > 100 * 1024 * 1024) return m.reply(`⚠️ المجلد *${folderName}* كبير جداً: ${formatBytes(size)}`)

    await m.reply(`⏳ *جاري ضغط المجلد...*\n\n📁 المجلد: ${folderName}\n📄 الملفات: ${files} ملف\n💾 الحجم: ${formatBytes(size)}`)
    try {
        let zipName = `${folderName}.zip`
        if (!fs.existsSync(path.join(process.cwd(), 'tmp'))) {
            try { fs.mkdirSync(path.join(process.cwd(), 'tmp'), { recursive: true }) } catch {}
        }
        let zipPath = path.join(process.cwd(), 'tmp', zipName)
        await makeZip(folderName, folderPath, zipPath)
        let zipSize = fs.existsSync(zipPath) ? fs.statSync(zipPath).size : 0
        await conn.sendMessage(m.chat, {
            document: fs.readFileSync(zipPath),
            fileName: zipName,
            mimetype: 'application/zip',
            caption: `✅ تم جلب المجلد بنجاح\n\n📁 المجلد: ${folderName}\n📄 الملفات: ${files} ملف\n💾 الحجم الأصلي: ${formatBytes(size)}\n📦 حجم ZIP: ${formatBytes(zipSize)}`
        }, { quoted: m })
        try { fs.unlinkSync(zipPath) } catch {}
    } catch (e) {
        return m.reply(`❌ فشل جلب المجلد: ${e.message}`)
    }
}

handler.help = ['جلبمجلد', 'حذفمجلد']
handler.tags = ['owner']
handler.command = /^(جلبمجلد|جلب_مجلد|getfolder|folder|مجلدات|حذفمجلد|حذف_مجلد|delfolder|deletefolder|حذف)$/i

export default handler