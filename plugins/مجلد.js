// plugins/مجلد.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - Folder Manager | Pro Version

import fs from 'fs/promises'
import fss from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)
const ROOT = process.cwd()

const CONFIG = Object.freeze({
    exclude: new Set(['node_modules', '.git', '.cache', 'sessions', 'data', 'tmp', '.github']),
    maxZipSize: 100 * 1024 * 1024,
    tmpDir: path.join(ROOT, 'tmp')
})

// ─────────── Service : كل المنطق هنا، بعيد عن الواتساب ───────────
class FolderService {
    static async list() {
        const entries = await fs.readdir(ROOT, { withFileTypes: true })
        const folders = entries
            .filter(d => d.isDirectory() && !CONFIG.exclude.has(d.name) && !d.name.startsWith('.'))
            .map(d => d.name)
            .sort((a, b) => a.localeCompare(b))

        const result = []
        for (const name of folders) {
            const stats = await this.getStats(path.join(ROOT, name))
            result.push({ name, ...stats })
        }
        return result
    }

    static async getStats(dir) {
        let size = 0, count = 0
        const stack = [dir]
        while (stack.length) {
            const current = stack.pop()
            const entries = await fs.readdir(current, { withFileTypes: true }).catch(() => [])
            for (const e of entries) {
                const p = path.join(current, e.name)
                if (e.isDirectory()) stack.push(p)
                else {
                    const s = await fs.stat(p).catch(() => null)
                    if (s) { size += s.size; count++ }
                }
            }
        }
        return { size, count }
    }

    // حماية: يمنع ../ والمسارات المطلقة
    static resolve(name) {
        if (!name || name.includes('..') || path.isAbsolute(name)) return null
        const resolved = path.resolve(ROOT, name)
        if (!resolved.startsWith(ROOT + path.sep)) return null
        return resolved
    }

    static find(folders, input) {
        if (/^\d+$/.test(input)) {
            const n = Number(input)
            return folders[n - 1] || null
        }
        const lower = input.toLowerCase()
        return folders.find(f => f.name.toLowerCase() === lower)
            || folders.find(f => f.name.toLowerCase().includes(lower))
            || null
    }

    static async remove(name) {
        const target = this.resolve(name)
        if (!target) throw new Error('مسار غير آمن')
        const stats = await this.getStats(target)
        await fs.rm(target, { recursive: true, force: true })
        return stats
    }

    static async zip(name) {
        const folderPath = this.resolve(name)
        if (!folderPath) throw new Error('مسار غير آمن')
        await fs.mkdir(CONFIG.tmpDir, { recursive: true })
        const zipPath = path.join(CONFIG.tmpDir, `${name}.zip`)
        try {
            const { default: archiver } = await import('archiver')
            await new Promise((resolve, reject) => {
                const out = fss.createWriteStream(zipPath)
                const arc = archiver('zip', { zlib: { level: 9 } })
                out.on('close', resolve)
                arc.on('error', reject)
                arc.pipe(out)
                arc.directory(folderPath, name)
                arc.finalize()
            })
        } catch {
            await execAsync(`cd "${ROOT}" && zip -r "${zipPath}" "${name}"`)
        }
        return zipPath
    }
}

// ─────────── View : تنسيق الردود فقط ───────────
const View = {
    size: (b) => b < 1024 ? `${b} B` : b < 1024 ** 2 ? `${(b / 1024).toFixed(1)} KB` : b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${(b / 1024 ** 3).toFixed(2)} GB`,
    list: (folders, prefix) => `❄️\n📁 *كل مجلدات البوت*\n📊 العدد: ${folders.length} مجلد\n\n` +
        folders.map((f, i) => `*${i + 1}.* 📁 *${f.name}*\n   ├ 📄 ${f.count} ملف\n   └ 💾 ${View.size(f.size)}`).join('\n\n') +
        `\n\n📌 *للجلب:* ${prefix}مجلد جلب 1\n📌 *للحذف:* ${prefix}مجلد حذف 1\n\n𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓`,
    deleted: (name, s) => `❄️\n✅ تم حذف المجلد بنجاح\n\n📁 المجلد: ${name}\n📄 الملفات: ${s.count} ملف\n💾 الحجم: ${View.size(s.size)}\n🗑️ انحذف نهائياً`,
    deleteList: (folders, prefix) => `❄️\n🗑️ *حذف مجلد*\n\n` + folders.map((f, i) => `*${i + 1}.* 📁 *${f.name}*`).join('\n') + `\n\n📌 اكتب:\n${prefix}مجلد حذف 1`
}

// ─────────── Controller : الهاندلر صار بس توجيه ───────────
let handler = async (m, { conn, text, usedPrefix, isOwner }) => {
    if (!isOwner) return m.reply('🚫 هذا الأمر للمطور فقط')

    const [action = '', ...rest] = (text || '').trim().split(/\s+/)
    const folders = await FolderService.list()
    if (!folders.length) return m.reply('❌ ما لقيت أي مجلد')

    // .مجلد
    if (!action || action === 'قائمة') return m.reply(View.list(folders, usedPrefix))

    // .مجلد حذف
    if (action === 'حذف') {
        const input = rest[0]
        if (!input) return m.reply(View.deleteList(folders, usedPrefix))
        const folder = FolderService.find(folders, input)
        if (!folder) return m.reply(`❌ ما لقيت مجلد اسمه *${input}*`)
        try {
            const stats = await FolderService.remove(folder.name)
            return m.reply(View.deleted(folder.name, stats))
        } catch (e) {
            return m.reply(`❌ فشل الحذف: ${e.message}`)
        }
    }

    // .مجلد جلب / .مجلد 1
    const input = action === 'جلب' ? rest[0] : action
    if (!input) return m.reply(`📌 اكتب: ${usedPrefix}مجلد جلب 1`)

    const folder = FolderService.find(folders, input)
    if (!folder) return m.reply(`❌ ما لقيت مجلد اسمه *${input}*`)
    if (folder.size > CONFIG.maxZipSize) return m.reply(`⚠️ المجلد *${folder.name}* كبير جداً: ${View.size(folder.size)}`)

    await m.reply(`❄️\n⏳ *جاري ضغط المجلد...*\n\n📁 المجلد: ${folder.name}\n📄 الملفات: ${folder.count} ملف\n💾 الحجم: ${View.size(folder.size)}`)

    try {
        const zipPath = await FolderService.zip(folder.name)
        const zipSize = (await fs.stat(zipPath)).size
        await conn.sendMessage(m.chat, {
            document: await fs.readFile(zipPath),
            fileName: `${folder.name}.zip`,
            mimetype: 'application/zip',
            caption: `❄️\n✅ تم جلب المجلد بنجاح\n\n📁 المجلد: ${folder.name}\n📄 الملفات: ${folder.count} ملف\n💾 الحجم الأصلي: ${View.size(folder.size)}\n📦 حجم ZIP: ${View.size(zipSize)}`
        }, { quoted: m })
        await fs.unlink(zipPath).catch(() => {})
    } catch (e) {
        return m.reply(`❌ فشل الجلب: ${e.message}`)
    }
}

handler.help = ['مجلد']
handler.tags = ['owner']
handler.command = /^(مجلد|folder)$/i
export default handler