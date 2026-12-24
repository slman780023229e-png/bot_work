// handler.js
// ✧ ARTHUR BOT - المعالج الرئيسي - نسخة كاملة نظيفة
// ✦ يقرأ حالة المود من developer.json

import { generateWAMessageFromContent } from '@whiskeysockets/baileys'
import { smsg } from './core/Prototype_core.js'
import { format } from 'util'
import { fileURLToPath } from 'url'
import path, { join } from 'path'
import { unwatchFile, watchFile, readFileSync, writeFileSync, existsSync } from 'fs' // ✦ جديد: ضفت writeFileSync
import chalk from 'chalk'
import fetch from 'node-fetch'

const baileys = await import('@whiskeysockets/baileys')
const { proto } = baileys

const isNumber = (x) => typeof x === 'number' && !isNaN(x)
const delay = (ms) => isNumber(ms) && new Promise((resolve) => setTimeout(resolve, ms))

// ═══════════════════════════════════════
// ✦ قراءة حالة المود من developer.json
// ═══════════════════════════════════════
let devModeCache = false
let devModeCacheTime = 0
function getDevMode() {
    try {
        const now = Date.now()
        // كاش 2 ثانية عشان ما يقرأ الملف كل رسالة
        if (now - devModeCacheTime < 2000) return devModeCache
        const devPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'developer.json')
        if (!existsSync(devPath)) {
            devModeCache = false
            devModeCacheTime = now
            return false
        }
        const data = JSON.parse(readFileSync(devPath, 'utf-8'))
        devModeCache = data.self === true
        devModeCacheTime = now
        return devModeCache
    } catch { return devModeCache }
}

// ═══════════════════════════════════════
// ✦ جديد: إيقاف / تشغيل البوت بالكامل
// ═══════════════════════════════════════
const botStatePath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'bot-state.json')
function getBotStopped() {
    try {
        if (!existsSync(botStatePath)) return false
        return JSON.parse(readFileSync(botStatePath, 'utf-8')).stopped === true
    } catch { return false }
}
function setBotStopped(v) {
    try { writeFileSync(botStatePath, JSON.stringify({ stopped: v })) } catch {}
}

// حماية سبام بذاكرة محدودة وتنظيف دوري.
if (!global.spamMap) global.spamMap = new Map()
const SPAM_WINDOW_MS = 5000
const SPAM_LIMIT = 8
const SPAM_MAX_SENDERS = 10000

function isSpamming(sender) {
    const now = Date.now()
    const key = String(sender || '')
    if (!key) return false
    const recent = (global.spamMap.get(key) || []).filter(t => now - t < SPAM_WINDOW_MS)
    recent.push(now)
    global.spamMap.set(key, recent)
    if (global.spamMap.size > SPAM_MAX_SENDERS) {
        for (const [id, times] of global.spamMap) {
            if (!times.length || now - times[times.length - 1] >= SPAM_WINDOW_MS) global.spamMap.delete(id)
        }
        // سقف صارم حتى لو كان جميع المرسلين نشطين.
        while (global.spamMap.size > SPAM_MAX_SENDERS * 0.8) {
            const oldestKey = global.spamMap.keys().next().value
            if (oldestKey === undefined) break
            global.spamMap.delete(oldestKey)
        }
    }
    return recent.length > SPAM_LIMIT
}

if (!global.__arthurSpamCleanup) {
    global.__arthurSpamCleanup = setInterval(() => {
        const now = Date.now()
        for (const [id, times] of global.spamMap || []) {
            const recent = times.filter(t => now - t < SPAM_WINDOW_MS)
            if (recent.length) global.spamMap.set(id, recent)
            else global.spamMap.delete(id)
        }
    }, 60000)
    global.__arthurSpamCleanup.unref?.()
}

export async function handler(chatUpdate) {

    this.msgqueque = this.msgqueque || []
    this.uptime = this.uptime || Date.now()
    if (!chatUpdate) return
    if (!chatUpdate?.messages) return

    let m = chatUpdate.messages[chatUpdate.messages.length - 1]
    if (!m) return

    // ═══════════════════════════════════════
    // ✦ جديد: إيقاف كامل - ما يشتغل شي إلا أمر تشغيل من المالك
    // ═══════════════════════════════════════
    try {
        const rawText = (m.message?.conversation || m.message?.extendedTextMessage?.text || '').trim()
        const cmd = rawText.replace(/^\./, '').trim()
        const senderNumRaw = String(m.key?.participant || m.key?.remoteJid || '').split('@')[0].split(':')[0].replace(/\D/g, '')
        const isOwnerRaw = m.key?.fromMe || (global.owner || []).map(String).includes(senderNumRaw)

        if (isOwnerRaw && (cmd === 'ايقاف' || cmd === 'إيقاف')) {
            setBotStopped(true)
            await this.sendMessage(m.key.remoteJid, { text: '⛔ تم إيقاف البوت بالكامل.\nاكتب *تشغيل* عشان يرجع يشتغل.' })
            return
        }
        if (getBotStopped()) {
            if (isOwnerRaw && cmd === 'تشغيل') {
                setBotStopped(false)
                await this.sendMessage(m.key.remoteJid, { text: '✅ تم تشغيل البوت.' })
            }
            return // واقف: تجاهل كل شي ثاني
        }
    } catch {}

    // مستمع عام - يشتغل دايماً، حتى في وضع المطورين
    try {
        for (let name in global.plugins) {
            let plugin = global.plugins[name]
            if (!plugin || plugin.disabled) continue
            const fn = plugin.onUpsert || plugin.listener
            if (typeof fn === 'function') {
                try { await fn.call(this, { conn: this, chatUpdate, messages: chatUpdate.messages, type: chatUpdate.type }) } catch {}
            }
        }
    } catch {}

    if (global.db.data == null) await global.loadDatabase()

    try {
        m = await smsg(this, m) || m
        if (!m) return

        const senderIdOnly = String(m.sender || '').split('@')[0].split(':')[0]
        const isBossSpamCheck = ['135974805860531', '233144431206490'].includes(senderIdOnly)
        if (!isBossSpamCheck && !m.fromMe && isSpamming(m.sender)) return

        try {
            let user = global.db.data.users[m.sender]
            if (!user || typeof user !== 'object' || Array.isArray(user)) user = global.db.data.users[m.sender] = {}
            if (user) {
                if (!('name' in user)) user.name = m.name
                if (!('premium' in user)) user.premium = false
                if (!isNumber(user.premiumTime)) user.premiumTime = 0
                if (!('banned' in user)) user.banned = false
                if (!('BannedReason' in user)) user.BannedReason = ''
            } else {
                global.db.data.users[m.sender] = { name: m.name, premium: false, premiumTime: 0, banned: false, BannedReason: '' }
            }

            let chat = global.db.data.chats[m.chat]
            if (!chat || typeof chat !== 'object' || Array.isArray(chat)) chat = global.db.data.chats[m.chat] = {}
            if (chat) {
                if (!('isBanned' in chat)) chat.isBanned = false
                if (!('welcome' in chat)) chat.welcome = true
                if (!('detect' in chat)) chat.detect = false
                if (!('sWelcome' in chat)) chat.sWelcome = ''
                if (!('sBye' in chat)) chat.sBye = ''
                if (!('sPromote' in chat)) chat.sPromote = ''
                if (!('sDemote' in chat)) chat.sDemote = ''
                if (!('delete' in chat)) chat.delete = false
                if (!('stickers' in chat)) chat.stickers = false
                if (!('autosticker' in chat)) chat.autosticker = false
                if (!('audios' in chat)) chat.audios = true
                if (!('reaction' in chat)) chat.reaction = true
                if (!('viewonce' in chat)) chat.viewonce = false
                if (!('modoadmin' in chat)) chat.modoadmin = false
                if (!('autorespond' in chat)) chat.autorespond = true
                if (!('game' in chat)) chat.game = true
                if (!('game2' in chat)) chat.game2 = true
                if (!('simi' in chat)) chat.simi = false
                if (!('primaryBot' in chat)) chat.primaryBot = null
                if (!('antilink' in chat)) chat.antilink = false
                if (!isNumber(chat.expired)) chat.expired = 0
            } else {
                global.db.data.chats[m.chat] = {
                    isBanned: false, welcome: true, detect: true, sWelcome: '', sBye: '', sPromote: '', sDemote: '',
                    delete: false, stickers: false, autosticker: false, audios: false, reaction: true, viewonce: false,
                    modoadmin: false, autorespond: true, game: true, game2: true, simi: false, primaryBot: null, antilink: false, expired: 0
                }
            }

            const botJid = this.user?.jid
            if (!botJid) throw new Error('Bot JID is not available while initializing settings')
            let settings = global.db.data.settings[botJid]
            if (!settings || typeof settings !== 'object' || Array.isArray(settings)) settings = global.db.data.settings[botJid] = {}
            if (settings) {
                if (!('self' in settings)) settings.self = false
                if (!('autoread' in settings)) settings.autoread = false
                if (!('restrict' in settings)) settings.restrict = false
                if (!('jadibotmd' in settings)) settings.jadibotmd = true
                if (!('prefix' in settings)) settings.prefix = '.'
            } else {
                global.db.data.settings[this.user.jid] = { self: false, autoread: false, restrict: false, jadibotmd: true, prefix: '.' }
            }
        } catch (e) { console.error(e) }

        var settings = global.db.data.settings[this.user.jid]
        const prefix = /^\./

        const extractNum = (v) => String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '')
        const senderNum = extractNum(m.sender)
        const botJidNum = extractNum(this.user?.jid || this.user?.id)
        const botLidNum = extractNum(this.user?.lid)
        const isBotNumber = Boolean(m.fromMe || (senderNum && (senderNum === botJidNum || (botLidNum && senderNum === botLidNum))))

        const isROwner = (global.owner || []).includes(senderNum) || isBotNumber
        const isOwner = isROwner
        const isPrems = isROwner || (global.prems || []).includes(senderNum) || (global.db.data.users[m.sender]?.premiumTime > 0)

        if (m.id?.startsWith('EVO') || m.id?.startsWith('Lyru-') || m.id?.startsWith('EvoGlobalBot-') ||
            (m.id?.startsWith('BAE5') && m.id?.length === 16) || m.id?.startsWith('B24E') ||
            (m.id?.startsWith('8SCO') && m.id?.length === 20) || m.id?.startsWith('FizzxyTheGreat-')) {
            return
        }

        if (opts['nyimak']) return

        // ═══════════════════════════════════════
        // ✦ وضع المطورين - يقرأ من developer.json
        // الأوامر توقف على غير المطورين، بس المستمعات تشتغل
        // ═══════════════════════════════════════
        const devMode = getDevMode() || opts['self'] === true || global.settings?.self === true
        if (!isROwner && devMode) {
            // شغل كل مستمعات all - حماية، انتي لينك، ردود، الخ
            try {
                const ___dirnameSelf = path.join(path.dirname(fileURLToPath(import.meta.url)), './plugins')
                for (let name in global.plugins) {
                    let plugin = global.plugins[name]
                    if (!plugin || plugin.disabled) continue
                    if (typeof plugin.all === 'function') {
                        try { await plugin.all.call(this, m, { chatUpdate, conn: this, __dirname: ___dirnameSelf, __filename: join(___dirnameSelf, name) }) } catch {}
                    }
                    if (typeof plugin.before === 'function') {
                        try { await plugin.before.call(this, m, { match: null, conn: this, participants: [], groupMetadata: null, user: {}, bot: {}, isROwner, isOwner, isRAdmin: false, isAdmin: false, isPrems, chatUpdate, __dirname: ___dirnameSelf, __filename: join(___dirnameSelf, name) }) } catch {}
                    }
                }
            } catch {}
            return // ← نوقف الأوامر بس، المستمعات اشتغلت فوق
        }

        if (opts['pconly'] && m.chat?.endsWith('g.us')) return
        if (opts['gconly'] && !m.chat?.endsWith('g.us')) return
        if (opts['swonly'] && m.chat !== 'status@broadcast') return
        if (typeof m.text !== 'string') m.text = ''

        // ✦ إصلاح isAdmin للبوت نفسه
        if (m.isGroup && isBotNumber) {
            try {
                if (m.isBotAdmin) {
                    m.isAdmin = true
                } else {
                    const metaFix = await this.groupMetadata(m.chat).catch(() => null)
                    const botP = (metaFix?.participants || []).find(p => {
                        const pid = String(p.id || p.jid || '').split('@')[0].split(':')[0]
                        return pid === senderNum || pid === botJidNum || pid === botLidNum
                    })
                    if (botP?.admin === 'admin' || botP?.admin === 'superadmin') {
                        m.isAdmin = true
                        m.isBotAdmin = true
                    }
                }
            } catch {}
        }

        if (m.isGroup && !isROwner && m.isBotAdmin) {
            let chat = global.db.data.chats[m.chat]
            let isAdmin = m.isAdmin || false
            if (chat?.antilink && !isAdmin) {
                const urlRegex = /(https?:\/\/[^\s]+)|(www\.[^\s]+)/g
                if (urlRegex.test(m.text || '')) {
                    try {
                        await this.sendMessage(m.chat, { delete: m.key })
                        let warn = await this.sendMessage(m.chat, { text: `⚠️ *${m.pushName || 'العضو'}* ممنوع إرسال الروابط!`, mentions: [m.sender] })
                        setTimeout(() => { this.sendMessage(m.chat, { delete: warn.key }).catch(() => {}) }, 5000)
                    } catch {}
                    return
                }
            }
        }

        try {
            let buttonId = null
            if (m.message?.buttonsResponseMessage) {
                buttonId = m.message.buttonsResponseMessage.selectedButtonId
            } else if (m.message?.templateButtonReplyMessage) {
                const templateMsg = m.message.templateButtonReplyMessage
                buttonId = templateMsg.selectedId || templateMsg.selectedDisplayText
            } else if (m.message?.interactiveResponseMessage) {
                const intMsg = m.message.interactiveResponseMessage
                if (intMsg.nativeFlowResponseMessage) {
                    const native = intMsg.nativeFlowResponseMessage
                    buttonId = native.id
                    if (!buttonId && native.paramsJson) {
                        try { const params = JSON.parse(native.paramsJson); buttonId = params.id || params.selected_id } catch {}
                    }
                }
                if (!buttonId && intMsg.listResponseMessage) {
                    const listMsg = intMsg.listResponseMessage
                    buttonId = listMsg.singleSelectReply?.selectedRowId
                    if (!buttonId) buttonId = listMsg.title || listMsg.description
                }
            }
            if (buttonId) {
                let finalId = buttonId.trim()
                if (!finalId.startsWith('.')) finalId = '.' + finalId
                finalId = finalId.replace(/^\.\./, '.')
                m.text = finalId
                m.isCommand = true
            }
        } catch (err) { console.error('[BUTTON ERROR]', err) }

        if (!global.lastMessages) global.lastMessages = []
        global.lastMessages.push({ sender: m.sender, senderName: m.pushName || m.name || 'مجهول', text: m.text || m.body || m.message?.conversation || '', body: m.body || '', isGroup: m.isGroup, chat: m.chat, time: Date.now() })
        if (global.lastMessages.length > 30) global.lastMessages.shift()

        let usedPrefix
        const ___dirname = path.join(path.dirname(fileURLToPath(import.meta.url)), './plugins')
        let commandMatched = false

        for (let name in global.plugins) {
            let plugin = global.plugins[name]
            if (!plugin) continue
            if (plugin.disabled) continue
            const __filename = join(___dirname, name)

            if (typeof plugin.all === 'function') {
                try { await plugin.all.call(this, m, { chatUpdate, conn: this, __dirname: ___dirname, __filename }) } catch (e) { console.error(e) }
            }

            if (!opts['restrict'] && plugin.tags?.includes('admin')) continue

            const str2Regex = (str) => str.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')
            let _prefix = plugin.customPrefix ? plugin.customPrefix : this.prefix ? this.prefix : prefix

            let matchCandidates = _prefix instanceof RegExp ? [[_prefix.exec(m.text), _prefix]] :
                Array.isArray(_prefix) ? _prefix.map(p => { let re = p instanceof RegExp ? p : new RegExp(str2Regex(p)); return [re.exec(m.text), re] }) :
                typeof _prefix === 'string' ? [[new RegExp(str2Regex(_prefix)).exec(m.text), new RegExp(str2Regex(_prefix))]] :
                [[null, null]]

            let match = null
            for (let i = 0; i < matchCandidates.length; i++) {
                if (matchCandidates[i][0]) { match = matchCandidates[i]; break }
            }

            if (typeof plugin.before === 'function') {
                let beforeResult = false
                try {
                    beforeResult = await plugin.before.call(this, m, {
                        match, conn: this, participants: [], groupMetadata: null, user: {}, bot: {},
                        isROwner, isOwner, isRAdmin: false,
                        isAdmin: Boolean(m.isAdmin), isBotAdmin: Boolean(m.isBotAdmin),
                        isPrems, chatUpdate, __dirname: ___dirname, __filename
                    })
                } catch (e) { console.error(`[plugin.before:${name}]`, e) }
                if (beforeResult) continue
            }

            if (typeof plugin !== 'function') continue
            if (!match) continue

            usedPrefix = (match[0] || [])[0] || ''
            let noPrefix = m.text.slice(usedPrefix.length)
            let parts = noPrefix.trim().split(/\s+/).filter(v => v)
            let command = parts[0] ? parts[0].toLowerCase() : ''
            let args = parts.slice(1)
            let _args = noPrefix.trim().split(/\s+/).slice(1)
            let text = _args.join(' ')

            let isAccept = false
            if (plugin.command instanceof RegExp) {
                plugin.command.lastIndex = 0
                isAccept = plugin.command.test(command)
            } else if (Array.isArray(plugin.command)) {
                for (let i = 0; i < plugin.command.length; i++) {
                    const cmd = plugin.command[i]
                    if (cmd instanceof RegExp) { cmd.lastIndex = 0; if (cmd.test(command)) { isAccept = true; break } }
                    else if (cmd.toLowerCase() === command) { isAccept = true; break }
                }
            } else if (typeof plugin.command === 'string') {
                isAccept = plugin.command.toLowerCase() === command
            }

            if (!isAccept) continue
            m.plugin = name
            commandMatched = true

            // ✦ إصلاح البوت أدمن - هنا الأساسي
            let isAdmin = m.isAdmin || false
            if (!isAdmin && isBotNumber && m.isGroup) {
                try {
                    if (m.isBotAdmin) {
                        isAdmin = true
                        m.isAdmin = true
                    } else {
                        const meta2 = await this.groupMetadata(m.chat).catch(() => null)
                        const botP2 = (meta2?.participants || []).find(p => {
                            const pid = String(p.id || p.jid || '').split('@')[0].split(':')[0]
                            return pid === senderNum || pid === botJidNum || pid === botLidNum
                        })
                        if (botP2?.admin === 'admin' || botP2?.admin === 'superadmin') {
                            isAdmin = true
                            m.isAdmin = true
                        }
                    }
                } catch {}
            }
            const isBotAdmin = m.isBotAdmin || false

            if (m.chat in global.db.data.chats || m.sender in global.db.data.users) {
                let chat = global.db.data.chats[m.chat]
                let user = global.db.data.users[m.sender]
                if (!['owner-unbanchat.js'].includes(name) && chat?.isBanned && !isROwner) return
                if (name !== 'owner-unbanchat.js' && name !== 'owner-exec.js' && name !== 'owner-exec2.js' && name !== 'tool-delete.js' && chat?.isBanned && !isROwner) return
                if (m.text && user?.banned && !isROwner) return
            }

            let adminMode = global.db.data.chats[m.chat]?.modoadmin
            if (adminMode && !isOwner && !isROwner && m.isGroup && !isAdmin) continue

            if (plugin.rowner && !isROwner) { global.dfail('rowner', m, this); continue }
            if (plugin.owner && !isOwner) { global.dfail('owner', m, this); continue }
            if (plugin.premium && !isPrems) { global.dfail('premium', m, this); continue }
            if (plugin.group && !m.isGroup) { global.dfail('group', m, this); continue }
            else if (plugin.botAdmin && !isBotAdmin) { global.dfail('botAdmin', m, this); continue }
            else if (plugin.admin && !isAdmin) { global.dfail('admin', m, this); continue }
            if (plugin.private && m.isGroup) { global.dfail('private', m, this); continue }

            m.isCommand = true
            let extra = { match, usedPrefix, noPrefix, _args, args, command, text, conn: this, participants: [], groupMetadata: null, user: {}, bot: {}, isROwner, isOwner, isRAdmin: false, isAdmin: isAdmin, isBotAdmin: isBotAdmin, isPrems, chatUpdate, __dirname: ___dirname, __filename }

            try { await plugin.call(this, m, extra) } catch (e) { m.error = e; console.error(e); if (e) m.reply(format(e) || 'Error') }
            finally { if (typeof plugin.after === 'function') { try { await plugin.after.call(this, m, extra) } catch {} } }
            break
        }

    } catch (e) { console.error(e) }

    try { if (!opts['noprint']) await (await import('./core/print.js')).default(m, this) } catch {}
    let settingsREAD = global.db.data.settings[this.user.jid] || {}
    if (opts['autoread']) await this.readMessages([m.key])
}

export async function participantsUpdate({ id, participants, action }) {
    if (getBotStopped()) return // ✦ جديد
    if (getDevMode()) return
    if (opts['self']) return
    if (this.isInit) return
    if (global.db.data == null) await global.loadDatabase()
    let chat = global.db.data.chats[id] || {}
    let text = ''
    try {
        let participantJid = ''
        if (Array.isArray(participants) && participants.length > 0) {
            const first = participants[0]
            if (typeof first === 'string') participantJid = first
            else if (first && typeof first === 'object') participantJid = first.id || first.jid || ''
        } else if (participants && typeof participants === 'string') participantJid = participants
        else if (participants && typeof participants === 'object') participantJid = participants.id || participants.jid || ''
        switch (action) {
            case 'promote': text = chat.sPromote || this.spromote || '@user is now Admin'; break
            case 'demote': text = chat.sDemote || this.sdemote || '@user is no longer Admin'; break
            default: return
        }
        if (text && participantJid) {
            await this.sendMessage(id, { text: text.replace('@user', '@' + participantJid.split('@')[0]), mentions: [participantJid] })
        }
    } catch (err) { console.error('[participantsUpdate]', err.message) }
}

export async function groupsUpdate(groupsUpdate) {
    if (getBotStopped()) return // ✦ جديد
    if (getDevMode()) return
    if (opts['self']) return
    for (const groupUpdate of groupsUpdate) {
        const id = groupUpdate.id
        if (!id) continue
        const messages = []
        if (typeof groupUpdate.subject === 'string' && groupUpdate.subject.trim()) messages.push(`✦ تم تغيير اسم المجموعة إلى: ${groupUpdate.subject.trim()}`)
        if (typeof groupUpdate.desc === 'string' && groupUpdate.desc.trim()) messages.push('✦ تم تحديث وصف المجموعة.')
        if (typeof groupUpdate.announce === 'boolean') messages.push(groupUpdate.announce ? '✦ تم تفعيل وضع الإعلان.' : '✦ تم السماح للأعضاء بإرسال الرسائل.')
        if (typeof groupUpdate.restrict === 'boolean') messages.push(groupUpdate.restrict ? '✦ تم تقييد إعدادات المجموعة للمشرفين.' : '✦ أصبحت إعدادات المجموعة متاحة للأعضاء.')
        if (messages.length) await this.sendMessage(id, { text: messages.join('\n') }).catch(() => {})
    }
}

export async function callUpdate(callUpdate) {
    if (getBotStopped()) return // ✦ جديد
    for (let nk of callUpdate) {
        if (!nk.isGroup && nk.status === 'offer') {
            await this.updateBlockStatus(nk.from, 'block')
        }
    }
}

export async function deleteUpdate(message) {
    if (getBotStopped()) return // ✦ جديد
    try {
        const { fromMe, id, participant, remoteJid } = message
        if (fromMe) return
        if (typeof this.serializeM !== 'function' || typeof this.loadMessage !== 'function') return
        let msg = await this.serializeM(this.loadMessage(id))
        let chat = global.db.data.chats[msg?.chat] || {}
        if (!chat?.delete) return
        if (!msg) return
        let isGroup = remoteJid.endsWith('@g.us')
        let isPrivate = !isGroup && remoteJid.endsWith('@s.whatsapp.net')
        if (!isGroup && !isPrivate) return
        const antideleteMessage = `*╭━━⬣ ANTI-DELETE ⬣━━ ⦇🦅⦈*\n*┃📑 Mensaje eliminado por:* @${participant.split('@')[0]}\n*┃💬 Mensaje:* ${msg.text}\n*╰━━━⬣ ANTI-DELETE ⬣━━╯*`
        await this.sendMessage(msg.chat, { text: antideleteMessage, mentions: [participant] }, { quoted: msg })
        this.copyNForward(msg.chat, msg).catch(e => console.log(e, msg))
    } catch (e) { console.error(e) }
}

global.dfail = async (type, m, conn) => {
    const msg = global.dfailMessages[type]
    if (!msg) return
    try {
        return await conn.sendMessage(m.chat, { text: msg }, { quoted: m })
    } catch (err) {
        console.error(err)
        return conn.sendMessage(m.chat, { text: msg }, { quoted: m })
    }
}