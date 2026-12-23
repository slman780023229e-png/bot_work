// plugins/كاشف.js
// ✧ ARTHUR BOT — Device Scanner + Join Request + كاشف الكل (نسخة مصلحة)
// Baileys 7.0.0-rc14

const cooldown = new Map()
const COOLDOWN = 30_000
const pending = new Map()
const EXPIRE_MS = 15 * 60 * 1000 // 15 دقيقة
const scanAllCooldown = new Map()

const sleep = ms => new Promise(r => setTimeout(r, ms))

function extractJid(input) {
  if (!input) return ''
  if (typeof input === 'string') return input
  return input.jid || input.id || input.phoneNumber || input.lid || ''
}

function normalizeJid(jid) {
  const raw = extractJid(jid)
  if (!raw || typeof raw !== 'string') return ''
  return raw.trim().replace(/:\d+@/, '@')
}

function digitsOnly(jid) {
  return normalizeJid(jid).split('@')[0].replace(/\D/g, '')
}

function unwrapMessage(message) {
  let msg = message
  while (msg) {
    const next =
      msg.ephemeralMessage?.message ||
      msg.viewOnceMessage?.message ||
      msg.viewOnceMessageV2?.message ||
      msg.documentWithCaptionMessage?.message
    if (!next) break
    msg = next
  }
  return msg || {}
}

function getMessageText(message) {
  const msg = unwrapMessage(message)
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    msg.documentMessage?.caption ||
    ''
  ).trim()
}

function getContextInfo(message) {
  const msg = unwrapMessage(message)
  return (
    msg.extendedTextMessage?.contextInfo ||
    msg.imageMessage?.contextInfo ||
    msg.videoMessage?.contextInfo ||
    msg.documentMessage?.contextInfo ||
    msg.buttonsResponseMessage?.contextInfo ||
    msg.templateButtonReplyMessage?.contextInfo ||
    null
  )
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
  if (!jid || (!jid.endsWith('@s.whatsapp.net') && !jid.endsWith('@lid'))) {
    return { status: 'unknown', devices: [] }
  }
  if (typeof sock.getUSyncDevices !== 'function') {
    return { status: 'unsupported', devices: [] }
  }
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
  if (result.devices.length > 0) {
    return `🔗 *تم العثور على أجهزة إضافية*\n📱 عدد الأجهزة الإضافية: *${result.devices.length}*`
  }
  return '📱 *لم يتم العثور على أجهزة إضافية.*'
}

function removePending(groupId, participant) {
  const list = pending.get(groupId)
  if (!list) return
  const targetDigits = digitsOnly(participant)
  for (let i = list.length - 1; i >= 0; i--) {
    if (digitsOnly(list[i].participant) === targetDigits) {
      clearTimeout(list[i].timer)
      list.splice(i, 1)
    }
  }
  if (list.length === 0) pending.delete(groupId)
}

function addPending(sock, groupId, participant) {
  const jid = normalizeJid(participant)
  if (!pending.has(groupId)) pending.set(groupId, [])
  removePending(groupId, jid)

  const list = pending.get(groupId)
  const item = {
    participant: jid,
    expiresAt: Date.now() + EXPIRE_MS,
    timer: null,
    msgId: ''
  }

  item.timer = setTimeout(async () => {
    removePending(groupId, jid)
    try {
      await sock.sendMessage(groupId, {
        text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⏰ *انتهت المهلة*\n*┃* 👤 العضو: @${digitsOnly(jid)}\n*┃* ❌ لم يتم الرد خلال 15 دقيقة\n*┃* اكتب *موافق* الآن ما بيشتغل، لازم يرسل طلب جديد\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`,
        mentions: [jid]
      })
    } catch {}
  }, EXPIRE_MS)

  list.push(item)
  return item
}

async function sendJoinAlert(sock, groupId, participant, type) {
  const jid = normalizeJid(participant)
  if (!jid) return
  const key = `${groupId}:${digitsOnly(jid)}:${type}`
  if (wasSentRecently(key)) return

  const result = await scanDevices(sock, jid)
  const report = formatResult(result)
  const number = jid.endsWith('@lid') ? `${digitsOnly(jid)} (LID)` : digitsOnly(jid)
  const title = type === 'request' ? 'طلب انضمام جديد' : 'انضمام عضو جديد'

  let pendingItem = null
  if (type === 'request') pendingItem = addPending(sock, groupId, jid)

  const bodyLines = report.split('\n').join('\n*┃* ')
  const message =
    type === 'request'
      ? `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔗 *آرثر — كاشف الأجهزة*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📌 الحالة: *${title}*\n*┃* 👤 العضو: @${digitsOnly(jid)}\n*┃*\n*┃* ${bodyLines}\n*┃*\n*┃* ✅ رد بـ *موافق* أو *قبول* للقبول\n*┃* ❌ رد بـ *رفض* للرفض\n*┃* ⏰ المهلة: *15 دقيقة فقط*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
      : `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔗 *آرثر — كاشف الأجهزة*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📌 الحالة: *${title}*\n*┃* 👤 العضو: @${number}\n*┃*\n*┃* ${bodyLines}\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`

  const sent = await sock.sendMessage(groupId, { text: message, mentions: [jid] })
  if (pendingItem && sent?.key?.id) pendingItem.msgId = sent.key.id
}

async function isAdminOrBoss(sock, groupId, sender) {
  if (!sender) return false
  const senderDigits = digitsOnly(sender)
  const botDigits = digitsOnly(sock.user?.jid || sock.user?.id || '')
  if (senderDigits && botDigits && senderDigits === botDigits) return true

  try {
    const bosses = [...(global.settings?.boss || []), ...(global.owner || [])]
      .map(x => digitsOnly(x))
      .filter(Boolean)
    if (senderDigits && bosses.includes(senderDigits)) return true

    const meta = await sock.groupMetadata(groupId)
    const me = (meta.participants || []).find(p => {
      const pJid = normalizeJid(p.id)
      const pPhone = normalizeJid(p.phoneNumber)
      const pLid = normalizeJid(p.lid)
      return (
        (pJid && pJid === normalizeJid(sender)) ||
        (pPhone && digitsOnly(pPhone) === senderDigits) ||
        (pLid && normalizeJid(pLid) === normalizeJid(sender)) ||
        (senderDigits && digitsOnly(pJid) === senderDigits)
      )
    })
    return Boolean(me?.admin)
  } catch {
    return false
  }
}

async function handleScanAll(sock, chat, message) {
  const now = Date.now()
  const last = scanAllCooldown.get(chat) || 0
  if (now - last < 60_000) {
    await sock.sendMessage(
      chat,
      {
        text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⏳ *انتظر شوي*\n*┃* كاشف الكل يشتغل مرة كل دقيقة\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
      },
      { quoted: message }
    )
    return
  }
  scanAllCooldown.set(chat, now)

  await sock.sendMessage(
    chat,
    {
      text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔍 *جاري فحص كل الأعضاء...*\n*┃* ⏳ لا تكرر الأمر، بياخذ شوي\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
    },
    { quoted: message }
  )

  try {
    const meta = await sock.groupMetadata(chat)
    const rawMembers = meta.participants || []
    const members = rawMembers.map(p => normalizeJid(p.phoneNumber || p.id || p.lid)).filter(Boolean)

    const withDevices = []
    const clean = []
    let skipped = 0

    for (const jid of members) {
      const res = await scanDevices(sock, jid)
      if (res.status !== 'success') {
        skipped++
        continue
      }
      const num = digitsOnly(jid)
      if (res.devices.length > 0) withDevices.push({ num, count: res.devices.length, jid })
      else clean.push({ num, jid })
      await sleep(500)
    }

    const lines = [
      `*◇❐ ═━╾ 👑 ╼━═ ❐◇*`,
      `*┃* 🔗 *آرثر — كاشف الكل*`,
      `*◇❐ ═━╾ 👑 ╼━═ ❐◇*`,
      `*┃* 👥 إجمالي الأعضاء: *${members.length}*`,
      `*┃* 🔗 عندهم أجهزة إضافية: *${withDevices.length}*`,
      `*┃* 📱 ما عندهم أجهزة إضافية: *${clean.length}*`
    ]
    if (skipped > 0) lines.push(`*┃* ⚠️ تعذر فحص: *${skipped}*`)
    lines.push(`*┃*`)

    if (withDevices.length > 0) {
      lines.push(`*┃* *— اللي عندهم أجهزة —*`)
      for (const u of withDevices) lines.push(`*┃* 🔗 @${u.num} — *${u.count} جهاز*`)
      lines.push(`*┃*`)
    }

    if (clean.length > 0) {
      lines.push(`*┃* *— اللي ما عندهم —*`)
      for (const u of clean.slice(0, 15)) lines.push(`*┃* 📱 @${u.num}`)
      if (clean.length > 15) lines.push(`*┃* ... و *${clean.length - 15}* عضو آخر`)
    }

    lines.push(`*◇❐ ═━╾ 👑 ╼━═ ❐◇*`, `*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`)

    const mentions = [...withDevices.map(u => u.jid), ...clean.slice(0, 15).map(u => u.jid)]
    await sock.sendMessage(chat, { text: lines.join('\n'), mentions }, { quoted: message })
  } catch (e) {
    console.error('[ARTHUR SCAN ALL]', e)
    await sock.sendMessage(
      chat,
      {
        text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ❌ *ما قدرت أفحص الكل*\n*┃* تأكد إن البوت أدمن\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
      },
      { quoted: message }
    )
  }
}

const installedSocks = new WeakSet()

export function installJoinMonitor(sock) {
  if (!sock?.ev) return
  if (installedSocks.has(sock)) return
  installedSocks.add(sock)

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

        const text = getMessageText(message.message)
        const lower = text.toLowerCase()
        const isBotMsg = message.key?.fromMe === true
        const isDecisionCmd = ['موافق', 'قبول', 'اقبل', 'اوافق', 'رفض'].includes(lower)
        if (isBotMsg && !isDecisionCmd) continue

        const chat = message.key.remoteJid
        if (!chat || chat === 'status@broadcast') continue

        const context = getContextInfo(message.message)
        const sender = message.key.participant || message.key.remoteJid

        // ─── كاشف الكل ───
        if (chat.endsWith('@g.us') && ['كاشف الكل', 'كاشف كل', 'كشف الكل'].includes(lower)) {
          if (!(await isAdminOrBoss(sock, chat, sender))) {
            await sock.sendMessage(
              chat,
              {
                text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔒 *كاشف الكل للأدمن والمطورين فقط*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
              },
              { quoted: message }
            )
            continue
          }
          await handleScanAll(sock, chat, message)
          continue
        }

        // ─── موافق / قبول / رفض ───
        if (chat.endsWith('@g.us') && isDecisionCmd) {
          const list = pending.get(chat) || []
          const quotedId = context?.stanzaId
          let targetItem = quotedId ? list.find(p => p.msgId === quotedId) : list[0]

          if (!targetItem) {
            await sock.sendMessage(
              chat,
              {
                text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⚠️ *ما فيه طلب معلق الآن*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
              },
              { quoted: message }
            )
            continue
          }

          if (Date.now() > targetItem.expiresAt) {
            removePending(chat, targetItem.participant)
            await sock.sendMessage(
              chat,
              {
                text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ⏰ *انتهت المهلة*\n*┃* ❌ مرت 15 دقيقة، *${lower}* ما عاد يشتغل\n*┃* لازم يرسل طلب جديد\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
              },
              { quoted: message }
            )
            continue
          }

          if (!isBotMsg && !(await isAdminOrBoss(sock, chat, sender))) {
            await sock.sendMessage(
              chat,
              {
                text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔒 *للأدمن والمطورين فقط*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
              },
              { quoted: message }
            )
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
            removePending(chat, targetItem.participant)
            await sock.sendMessage(
              chat,
              {
                text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ${isAccept ? '✅ *تم قبول الطلب*' : '❌ *تم رفض الطلب*'}\n*┃* 👤 العضو: @${digitsOnly(targetItem.participant)}\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`,
                mentions: [targetItem.participant]
              },
              { quoted: message }
            )
          } catch (e) {
            console.error('[ARTHUR ACCEPT]', e)
            await sock.sendMessage(
              chat,
              {
                text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* ❌ *ما قدرت أقبل / أرفض*\n*┃* تأكد إن البوت أدمن\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
              },
              { quoted: message }
            )
          }
          continue
        }

        // ─── كاشف واحد ───
        if (lower !== 'كاشف') continue
        let target = context?.participant
        if (!target && !chat.endsWith('@g.us')) target = chat
        if (!target) {
          await sock.sendMessage(
            chat,
            {
              text: '*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* رد على رسالة الشخص بكلمة *كاشف* حتى أفحصه.\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*'
            },
            { quoted: message }
          )
          continue
        }

        target = normalizeJid(target)
        await sock.sendMessage(chat, { text: '🔍 جاري فحص بيانات الأجهزة لدى واتساب...' }, { quoted: message })
        const result = await scanDevices(sock, target)
        const report = formatResult(result)
        const targetName = target.endsWith('@lid') ? `${digitsOnly(target)} (LID)` : digitsOnly(target)

        await sock.sendMessage(
          chat,
          {
            text: `*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 🔗 *آرثر — نتيجة الكاشف*\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 👤 الشخص: ${targetName}\n*┃*\n*┃* ${report.split('\n').join('\n*┃* ')}\n*◇❐ ═━╾ 👑 ╼━═ ❐◇*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`
          },
          { quoted: message }
        )
      } catch (error) {
        console.error('[ARTHUR SCANNER COMMAND]', error)
      }
    }
  })

  console.log('[ARTHUR SCANNER] Listener + command installed')
}