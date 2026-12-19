// plugins/اوامر.js
// ✧ ARTHUR BOT - قائمة R - صورة + أقسام مرتبة + زرين جنب بعض + بدون تكرار

import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import fetch from 'node-fetch'
import { ButtonV2 } from '../core/NIXCODE.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// ═══════════════════════════════════════
// روابط الصور السابقة
// ═══════════════════════════════════════
const MENU_IMAGE = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main.jpg'

const SECTION_IMAGES = {
    'إدارة المجموعات': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main1.jpg',
    'التحميلات': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main2.jpg',
    'الألعاب': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main3.jpg',
    'النظام': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main4.jpg',
    'الترفيه': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main5.jpg',
    'النقابات': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur_o5t55b.jpg',
    'الأدوات': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur_yy442f.jpg',
    'الذكاء الاصطناعي': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur_eqxf92.jpg',
    'الموسيقى': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main2.jpg',
    'الإسلامي': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main4.jpg',
    'المجتمع': 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main1.jpg'
}

// ✦ ترتيب الأقسام - هذا اللي يرتبها
const CATEGORY_ORDER = [
    'إدارة المجموعات',
    'التحميلات',
    'الألعاب',
    'الترفيه',
    'النقابات',
    'الأدوات',
    'الذكاء الاصطناعي',
    'الموسيقى',
    'الإسلامي',
    'المجتمع',
    'المطور',
    'النظام',
    'أخرى'
]

class RMenu {
    constructor(conn, m) {
        this.conn = conn
        this.m = m
        this.categories = new Map()
    }

    getFiles(dir, out = []) {
        let entries = []
        try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return out }
        for (const e of entries) {
            if (e.name.startsWith('.') || e.name === 'node_modules') continue
            const full = path.join(dir, e.name)
            if (e.isDirectory()) this.getFiles(full, out)
            else if (e.isFile() && e.name.endsWith('.js') && e.name !== 'اوامر.js') out.push(full)
        }
        return out
    }

    clean(v) {
        return String(v ?? '').trim().replace(/^[.!/#]+/, '').replace(/[\r\n]+/g, ' ').trim()
    }

    fromRegex(pattern) {
        if (!(pattern instanceof RegExp)) return []
        let src = pattern.source.replace(/^\^/, '').replace(/\$$/, '').replace(/^\(\?:/, '').replace(/\)$/, '')
        return src.split('|').map(p => p.replace(/\\(.)/g, '$1').replace(/[()[\]{}?*+.$^]/g, '').trim()).filter(p => p.length > 1)
    }

    // أمر واحد بس من كل ملف - عشان ما يتكرر فحص / سرعة
    getOneCommand(plugin) {
        let list = []
        if (Array.isArray(plugin?.help)) list.push(...plugin.help)
        let raw = plugin?.command
        if (Array.isArray(raw)) list.push(...raw)
        else if (typeof raw === 'string') list.push(raw)
        else if (raw instanceof RegExp) list.push(...this.fromRegex(raw))
        for (let c of list) {
            c = this.clean(c)
            if (!c || c.length > 30) continue
            return c.split(/\s+/)[0]
        }
        return null
    }

    getCategory(plugin) {
        let raw = plugin?.category ?? (Array.isArray(plugin?.tags) ? plugin.tags[0] : plugin?.tags) ?? 'أخرى'
        let v = String(raw).trim().toLowerCase()
        const map = {
            group: 'إدارة المجموعات', groups: 'إدارة المجموعات',
            download: 'التحميلات', downloader: 'التحميلات',
            games: 'الألعاب', game: 'الألعاب',
            fun: 'الترفيه', entertainment: 'الترفيه',
            tools: 'الأدوات', tool: 'الأدوات',
            ai: 'الذكاء الاصطناعي',
            owner: 'المطور', main: 'النظام', system: 'النظام',
            music: 'الموسيقى', islamic: 'الإسلامي'
        }
        return map[v] || String(raw).trim() || 'أخرى'
    }

    async load() {
        const files = this.getFiles(__dirname)
        const seen = new Set()
        for (const file of files) {
            try {
                const stat = fs.statSync(file)
                const plugin = (await import(`${pathToFileURL(file).href}?r=${stat.mtimeMs}`))?.default
                if (!plugin || (!plugin.command && !plugin.customPrefix)) continue
                const cmd = this.getOneCommand(plugin)
                if (!cmd) continue
                if (seen.has(cmd)) continue
                seen.add(cmd)
                const cat = this.getCategory(plugin)
                if (!this.categories.has(cat)) this.categories.set(cat, new Set())
                this.categories.get(cat).add(cmd)
            } catch {}
        }
    }

    // ✦ ترتيب الأقسام حسب CATEGORY_ORDER
    getSortedCategories() {
        return [...this.categories.keys()].sort((a, b) => {
            let ai = CATEGORY_ORDER.indexOf(a)
            let bi = CATEGORY_ORDER.indexOf(b)
            if (ai === -1) ai = 999
            if (bi === -1) bi = 999
            return ai - bi
        })
    }

    buildText() {
        let total = 0
        let text = `*◇❐ ══╾⚡╼══ ❐◇*\n`
        text += `*┃* 👑 ╎ *قائمة ARTHUR BOT*\n`
        text += `*┃* 📂 ╎ الأقسام: *${this.categories.size}*\n`

        for (let cat of this.getSortedCategories()) {
            let cmds = [...this.categories.get(cat)].sort()
            total += cmds.length
            text += `\n*┃* 📂 ╎ *${cat}* (${cmds.length})\n`
            for (let c of cmds) text += `*┃* ⚡ ╎ .${c}\n`
        }

        text += `\n*┃* ⚔️ ╎ مجموع الأوامر: *${total}*\n`
        text += `*◇❐ ══╾⚡╼══ ❐◇*`
        return text
    }

    // ✦ زرين جنب بعض
    buildButtons(prefix = '.') {
        return [
            { display: '👑 المطور', id: `${prefix}المطور` },
            { display: '🤖 تنصيب', id: `${prefix}تنصيب` }
        ]
    }

    // ✦ تحميل الصورة من الرابط
    async loadImage() {
        try {
            const res = await fetch(MENU_IMAGE, { headers: { 'User-Agent': 'Mozilla/5.0' } })
            if (!res.ok) return null
            const buf = Buffer.from(await res.arrayBuffer())
            if (!buf.length) return null
            return buf
        } catch { return null }
    }

    async send() {
        await this.load()
        const text = this.buildText()
        const buttons = this.buildButtons('.')
        const imgBuf = await this.loadImage()

        // 1 - ButtonV2 مع صورة + زرين
        if (typeof ButtonV2 === 'function') {
            try {
                const card = new ButtonV2(this.conn).setBody(text).setFooter('© 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓')
                if (imgBuf && typeof card.setThumbnail === 'function') card.setThumbnail(imgBuf)
                if (typeof card.addButton === 'function') {
                    for (const b of buttons) card.addButton(b.display, b.id)
                }
                return await card.send(this.m.chat)
            } catch {}
        }

        // 2 - صورة + كابشن + زرين
        if (imgBuf) {
            try {
                return await this.conn.sendMessage(this.m.chat, {
                    image: imgBuf,
                    caption: text,
                    footer: '© 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓',
                    buttons: buttons.map(b => ({
                        buttonId: b.id,
                        buttonText: { displayText: b.display },
                        type: 1
                    })),
                    headerType: 4
                }, { quoted: this.m })
            } catch {}
        }

        // 3 - نص + زرين بدون صورة
        try {
            return await this.conn.sendMessage(this.m.chat, {
                text,
                footer: '© 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓',
                buttons: buttons.map(b => ({
                    buttonId: b.id,
                    buttonText: { displayText: b.display },
                    type: 1
                })),
                headerType: 1
            }, { quoted: this.m })
        } catch {}

        return await this.conn.sendMessage(this.m.chat, { text }, { quoted: this.m })
    }
}

const handler = async (m, { conn }) => {
    try {
        await conn.sendMessage(m.chat, { react: { text: '⚡', key: m.key } }).catch(() => {})
        const menu = new RMenu(conn, m)
        await menu.send()
    } catch (e) {
        console.error('[R MENU]', e)
        return m.reply('❌ حصل خطأ في القائمة')
    }
}

handler.help = ['R']
handler.tags = ['main']
handler.command = /^(R)$/i

export default handler