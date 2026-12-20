// plugins/كاشف.js
// ✧ ARTHUR BOT — Device Scanner + Join Request + كاشف الكل
// Baileys 7.0.0-rc14

const cooldown = new Map()
const COOLDOWN = 30_000
const pending = new Map()
const EXPIRE_MS = 15 * 60 * 1000 // 15 دقيقة
const scanAllCooldown = new Map()

function normalizeJid(jid) {
  if (!jid || typeof jid !== 'string') return ''
  return jid.trim().replace(/:\d+@/, '@')
}

function unwrapMessage(message) {
  let msg = message
  while (msg) {
    const next = msg.ephemeralMessage?.message || msg.viewOnceMessage?.message || msg.viewOnceMessageV2?.message || msg.documentWithCaptionMessage?.message
    if (!next) break
    msg = next
  }
  return msg || {}
}

function getMessageText(message) {
  const msg = unwrapMessage(message)
  return (msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.videoMessage?.caption || msg.documentMessage?.caption || '').trim()
}

function getContextInfo(message) {
  const msg = unwrapMessage(message)
  return (msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || msg.documentMessage?.contextInfo || msg.buttonsResponseMessage?.contextInfo || msg.templateButtonReplyMessage?.contextInfo || null)
}

function wasSentRecently(key) {
  const now = Date.now()
  const previous = cooldown.get(key) || 0
  if (now - previous < COOLDOWN) return true
  cooldown.set(key, now)
  if (cooldown.size > 1000) {
    for (const [k, time] of cooldown) {
      if (now - time > COOLDOWN) cooldown.delete(k)
    }
  }
  return false
}

async function scanDevices(sock, jid) {
  jid = normalizeJid(jid)
  if (!jid || (!jid.endsWith('@s.whatsapp.net') && !jid.endsWith('@lid'))) return { status: 'unknown', devices: [] }
  if (typeof sock.getUSyncDevices !== 'function') return { status: 'unsupported', devices: [] }
  try {
    const devices = await sock.getUSyncDevices([jid], false, false)
    if (!Array.isArray(devices)) return { status: 'unknown', devices: [] }
    const linked = devices.filter(d => Number(d.device) > 0)
    return { status: 'success', devices: linked }
  } catch (e) {
    console.error('[ARTHUR SCANNER]', e)
    return { status: 'error', devices: [] }
  }
}

function formatResult(result) {
  if (result.status === 'unsupported') return '⚠️ إصدار Baileys الحالي لا يوفر فحص الأجهزة.'
  if (result.status !== 'success') return '⚠️ تعذر الحصول على بيانات الأجهزة من واتساب.'
  if (result.devices.length > 0) return `🔗 *تم العثور على أجهزة إضافية*\n📱 عدد الأجهزة الإضافية: *${result.devices.length}*`
  return '📱 *لم يتم العثور على أجهزة إضافية.*'
}

function addPending(sock, groupId, participant) {
  if (!pending.has(groupId)) pending.set(groupId, [])
  const list = pending.get(groupId)
  const oldIdx = list.findIndex(p => p.participant === participant)
  if (oldIdx !== -1) { clearTimeout(list[oldIdx].timer); list.splice(oldIdx, 1) }
  const item = { participant, expiresAt: Date.now() + EXPIRE_MS, timer: null, msgId: '' }
  item.timer = setTimeout(async () => {
    const arr = pending.get(groupId) || []
    const idx = arr.findIndex(p => p.participant === participant)
    if (idx !== -1) arr.splice(idx, 1)
    try {
      await sock.sendMessage(groupId, {
        text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⏰ *انتهت المهلة*\n*┃* 👤 العضو: @${participant.split('@')[0]}\n*┃* ❌ لم يتم الرد خلال 15 دقيقة\n*┃* اكتب *موافق* الآن ما بيشتغل، لازم يرسل طلب جديد\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`,
        mentions: [participant]
      })
    } catch {}
  }, EXPIRE_MS)
  list.push(item)
  return item
}

async function sendJoinAlert(sock, groupId, participant, type) {
  const jid = normalizeJid(participant)
  if (!jid) return
  const key = `${groupId}:${jid}:${type}`
  if (wasSentRecently(key)) return
  const result = await scanDevices(sock, jid)
  const report = formatResult(result)
  const number = jid.replace('@s.whatsapp.net', '').replace('@lid', ' (LID)')
  const title = type === 'request' ? 'طلب انضمام جديد' : 'انضمام عضو جديد'
  let pendingItem = null
  if (type === 'request') pendingItem = addPending(sock, groupId, jid)
  const message = type === 'request'
    ? `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔗 *آرثر — كاشف الأجهزة*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📌 الحالة: *${title}*\n*┃* 👤 العضو: @${number}\n*┃*\n*┃* ${report.split('\n').join('\n*┃* ')}\n*┃*\n*┃* ✅ رد بـ *موافق* أو *قبول* للقبول\n*┃* ❌ رد بـ *رفض* للرفض\n*┃* ⏰ المهلة: *15 دقيقة فقط*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
    : `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔗 *آرثر — كاشف الأجهزة*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📌 الحالة: *${title}*\n*┃* 👤 العضو: @${number}\n*┃*\n*┃* ${report.split('\n').join('\n*┃* ')}\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
  const sent = await sock.sendMessage(groupId, { text: message, mentions: [jid] })
  if (pendingItem && sent?.key?.id) pendingItem.msgId = sent.key.id
}

async function isAdminOrBoss(sock, groupId, sender) {
  if (!sender) return false
  if (normalizeJid(sender) === normalizeJid(sock.user?.jid || sock.user?.id || '')) return true
  try {
    const clean = String(sender).split('@')[0].split(':')[0]
    const bosses = [...(global.settings?.boss || []), ...(global.owner || [])].map(x => String(x).split('@')[0])
    if (bosses.includes(clean)) return true
    const meta = await sock.groupMetadata(groupId)
    const me = meta.participants.find(p => normalizeJid(p.id) === normalizeJid(sender))
    return !!(me?.admin)
  } catch { return false }
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function handleScanAll(sock, chat, message) {
  const now = Date.now()
  const last = scanAllCooldown.get(chat) || 0
  if (now - last < 60_000) {
    await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⏳ *انتظر شوي*\n*┃* كاشف الكل يشتغل مرة كل دقيقة\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
    return
  }
  scanAllCooldown.set(chat, now)
  await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔍 *جاري فحص كل الأعضاء...*\n*┃* ⏳ لا تكرر الأمر، بياخذ شوي\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
  try {
    const meta = await sock.groupMetadata(chat)
    const members = (meta.participants || []).map(p => normalizeJid(p.id)).filter(Boolean)
    let withDevices = []
    let clean = []
    for (const jid of members) {
      const res = await scanDevices(sock, jid)
      if (res.status !== 'success') continue
      const num = jid.split('@')[0]
      if (res.devices.length > 0) withDevices.push({ num, count: res.devices.length, jid })
      else clean.push({ num, jid })
      await sleep(400)
    }
    let lines = []
    lines.push(`*◇❐ ═━╾ 👑 ╼━═ ❐◇*`)
    lines.push(`*┃* 🔗 *آرثر — كاشف الكل*`)
    lines.push(`*◇❐ ═━╾ 👑 ╼━═ ❐◇*`)
    lines.push(`*┃* 👥 إجمالي الأعضاء: *${members.length}*`)
    lines.push(`*┃* 🔗 عندهم أجهزة إضافية: *${withDevices.length}*`)
    lines.push(`*┃* 📱 ما عندهم أجهزة إضافية: *${clean.length}*`)
    lines.push(`*┃*`)
    if (withDevices.length > 0) {
      lines.push(`*┃* *— اللي عندهم أجهزة —*`)
      for (const u of withDevices) lines.push(`*┃* 🔗 @${u.num} — *${u.count} جهاز*`)
      lines.push(`*┃*`)
    }
    if (clean.length > 0) {
      lines.push(`*┃* *— اللي ما عندهم —*`)
      for (const u of clean.slice(0, 20)) lines.push(`*┃* 📱 @${u.num}`)
      if (clean.length > 20) lines.push(`*┃* ... و *${clean.length - 20}* عضو آخر`)
    }
    lines.push(`*◇❐ ═━╾ 👑 ╼━═ ❐◇*`)
    lines.push(`*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`)
    const mentions = [...withDevices.map(u => u.jid), ...clean.slice(0, 20).map(u => u.jid)]
    await sock.sendMessage(chat, { text: lines.join('\n'), mentions }, { quoted: message })
  } catch (e) {
    console.error('[ARTHUR SCAN ALL]', e)
    await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ❌ *ما قدرت أفحص الكل*\n*┃* تأكد إن البوت أدمن\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
  }
}

export function installJoinMonitor(sock) {
  if (!sock?.ev) return
  if (sock.__arthurScannerInstalled) return
  sock.__arthurScannerInstalled = true

  sock.ev.on('group.join-request', async event => {
    if (!event?.id || event.action !== 'created') return
    const participant = event.participantPn || event.participant
    await sendJoinAlert(sock, event.id, participant, 'request')
  })

  sock.ev.on('group-participants.update', async event => {
    if (!event?.id || event.action !== 'add') return
    for (const participant of event.participants || []) {
      await sendJoinAlert(sock, event.id, participant, 'joined')
    }
  })

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify' || !Array.isArray(messages)) return
    for (const message of messages) {
      try {
        if (!message?.message) continue
        const earlyText = getMessageText(message.message).toLowerCase()
        const isBotMsg = message.key?.fromMe === true
        const isScannerCmd = ['كاشف', 'كاشف الكل', 'كاشف كل', 'كشف الكل', 'موافق', 'قبول', 'اقبل', 'اوافق', 'رفض'].includes(earlyText)
        // ✦ يطنش رسايل البوت، إلا إذا كانت أمر كاشف
        if (isBotMsg && !isScannerCmd) continue

        const text = getMessageText(message.message)
        const lower = text.toLowerCase()
        const chat = message.key.remoteJid
        if (!chat || chat === 'status@broadcast') continue
        const context = getContextInfo(message.message)
        const sender = message.key.participant || message.key.remoteJid

        // ─── كاشف الكل ───
        if (chat.endsWith('@g.us') && ['كاشف الكل', 'كاشف كل', 'كشف الكل'].includes(lower)) {
          if (!(await isAdminOrBoss(sock, chat, sender))) {
            await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔒 *كاشف الكل للأدمن والمطورين فقط*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
            continue
          }
          await handleScanAll(sock, chat, message)
          continue
        }

        // ─── موافق / قبول / رفض ───
        if (chat.endsWith('@g.us') && (['موافق', 'قبول', 'اقبل', 'اوافق'].includes(lower) || lower === 'رفض')) {
          const list = pending.get(chat) || []
          let targetItem = null
          const quotedId = context?.stanzaId
          if (quotedId) targetItem = list.find(p => p.msgId === quotedId)
          if (!targetItem) targetItem = list[0]
          if (!targetItem) {
            await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⚠️ *ما فيه طلب معلق الآن*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
            continue
          }
          if (Date.now() > targetItem.expiresAt) {
            clearTimeout(targetItem.timer)
            const idx = list.indexOf(targetItem); if (idx !== -1) list.splice(idx, 1)
            await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⏰ *انتهت المهلة*\n*┃* ❌ مرت 15 دقيقة، *${lower}* ما عاد يشتغل\n*┃* لازم يرسل طلب جديد\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
            continue
          }
          if (!(await isAdminOrBoss(sock, chat, sender))) {
            await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔒 *للأدمن والمطورين فقط*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
            continue
          }
          const isAccept = lower !== 'رفض'
          const action = isAccept ? 'approve' : 'reject'
          try {
            if (typeof sock.groupRequestParticipantsUpdate === 'function') {
              await sock.groupRequestParticipantsUpdate(chat, [targetItem.participant], action)
            } else {
              await sock.groupParticipantsUpdate(chat, [targetItem.participant], isAccept ? 'add' : 'remove')
            }
            clearTimeout(targetItem.timer)
            const idx = list.indexOf(targetItem); if (idx !== -1) list.splice(idx, 1)
            await sock.sendMessage(chat, {
              text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ${isAccept ? '✅ *تم قبول الطلب*' : '❌ *تم رفض الطلب*'}\n*┃* 👤 العضو: @${targetItem.participant.split('@')[0]}\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`,
              mentions: [targetItem.participant]
            }, { quoted: message })
          } catch (e) {
            console.error('[ARTHUR ACCEPT]', e)
            await sock.sendMessage(chat, { text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ❌ *ما قدرت أقبل / أرفض*\n*┃* تأكد إن البوت أدمن\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*` }, { quoted: message })
          }
          continue
        }

        // ─── كاشف واحد ───
        if (lower !== 'كاشف') continue
        let target = context?.participant
        if (!target && !chat.endsWith('@g.us')) target = chat
        if (!target) {
          await sock.sendMessage(chat, { text: '*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* رد على رسالة الشخص بكلمة *كاشف* حتى أفحصه.\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*' }, { quoted: message })
          continue
        }
        target = normalizeJid(target)
        await sock.sendMessage(chat, { text: '🔍 جاري فحص بيانات الأجهزة لدى واتساب...' }, { quoted: message })
        const result = await scanDevices(sock, target)
        const report = formatResult(result)
        const targetName = target.replace('@s.whatsapp.net', '').replace('@lid', ' (LID)')
        await sock.sendMessage(chat, {
          text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔗 *آرثر — نتيجة الكاشف*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 👤 الشخص: ${targetName}\n*┃*\n*┃* ${report.split('\n').join('\n*┃* ')}\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
        }, { quoted: message })

      } catch (error) {
        console.error('[ARTHUR SCANNER COMMAND]', error)
      }
    }
  })

  console.log('[ARTHUR SCANNER] Listener + command installed')
}