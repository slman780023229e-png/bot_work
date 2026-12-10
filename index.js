// prototype.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - Main Entry Point 🚀

import './settings.js'
import { createRequire } from 'module'
import path, { join } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { platform } from 'process'
import * as ws from 'ws'
import fs, {
  writeFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  existsSync,
  readFileSync,
  copyFileSync,
  watch,
  rmSync,
  mkdirSync,
  rename
} from 'fs'
import * as fsPromises from 'fs/promises'
import { readdir, stat, unlink } from 'fs/promises'
import yargs from 'yargs'
import { spawn, spawnSync } from 'child_process'
import lodash from 'lodash'
import { gataJadiBot } from './plugins/تنصيب.js'
import chalk from 'chalk'
import syntaxerror from 'syntax-error'
import { format } from 'util'
import pino from 'pino'
import Pino from 'pino'
import { Boom } from '@hapi/boom'
import os from 'os'
import http from 'http'
import { makeWASocket, protoType, serialize } from './core/Prototype_core.js'
import { JSONFile, Low } from 'lowdb'
import PQueue from 'p-queue'
import Datastore from '@seald-io/nedb'
import store from './core/blacklight_store.js'
import readline from 'readline'
import NodeCache from 'node-cache'
import pkg from 'google-libphonenumber'

const { PhoneNumberUtil } = pkg
const phoneUtil = PhoneNumberUtil.getInstance()

const {
  makeInMemoryStore,
  DisconnectReason,
  useMultiFileAuthState,
  MessageRetryMap,
  fetchLatestWaWebVersion,
  makeCacheableSignalKeyStore,
  jidNormalizedUser,
  delay,
  Browsers
} = await import('@whiskeysockets/baileys')

const { CONNECTING } = ws
const { chain } = lodash

// ============================================================
// PATHS & SESSION AUTH CONFIG
// ============================================================

global.__filename = function filename(pathURL = import.meta.url, rmPrefix = platform !== 'win32') {
  return rmPrefix ? (/file:\/\/\//.test(pathURL) ? fileURLToPath(pathURL) : pathURL) : pathToFileURL(pathURL).toString()
}
global.__dirname = function dirname(pathURL) {
  return path.dirname(global.__filename(pathURL, true))
}
global.__require = function require(dir = import.meta.url) {
  return createRequire(dir)
}

global.timestamp = { start: new Date() }
const __filename = fileURLToPath(import.meta.url)
const __dirname = global.__dirname(import.meta.url)
global.opts = new Object(yargs(process.argv.slice(2)).exitProcess(false).parse())

const PORT = process.env.PORT || process.env.SERVER_PORT || 3000

const sessionDir = path.join(__dirname, 'ملف_الاتصال')
const dataDir = path.join(__dirname, 'data')
const MAX_SESSION_FILES = 5000

global.creds = 'creds.json'
global.authFile = 'ArthurSession'
global.authFileJB = 'ArthurSubBot'
global.rutaBot = join(__dirname, global.authFile)
global.rutaJadiBot = join(__dirname, global.authFileJB)
const respaldoDir = join(__dirname, 'BackupSession')
const credsFile = join(global.rutaBot, global.creds)
const backupFile = join(respaldoDir, global.creds)

// ============================================================
// DEVELOPER NUMBER SYNC & LOG HELPERS
// ============================================================

try {
  const targetFile = '.plugins/المطور.js'
  const myNumber = '+20 10 02435496'
  const rawNumber = myNumber.replace(/[\s+]/g, '')
  if (fs.existsSync(targetFile)) {
    let content = fs.readFileSync(targetFile, 'utf8')
    if (!content.includes(rawNumber) && !content.includes(myNumber)) {
      content = content.replace(/\+?20\s?\d{2}\s?\d{7,8}/g, myNumber)
      content = content.replace(/waid=\d+/g, `waid=${rawNumber}`)
      fs.writeFileSync(targetFile, content)
    }
  }
} catch (e) {}

async function flushLogs() {
  await Promise.resolve()
  await new Promise((r) => setTimeout(r, 0))
}
async function logCritical(msg) {
  process.stdout.write(String(msg) + '\n')
  await flushLogs()
}
async function logInfo(msg) {
  console.log(msg)
  await flushLogs()
}
async function logWarn(msg) {
  console.warn(msg)
  await flushLogs()
}
async function logError(msg) {
  console.error(msg)
  await flushLogs()
}

if (typeof global.atob !== 'function') {
  global.atob = (b64) => Buffer.from(b64, 'base64').toString('binary')
}

protoType()
serialize()

// ============================================================
// DATABASE (NEDB + GLOBAL.DB)
// ============================================================

const dbPath = path.join(__dirname, 'database')
if (!fs.existsSync(dbPath)) fs.mkdirSync(dbPath, { recursive: true })

const collections = {
  users: new Datastore({ filename: path.join(dbPath, 'users.db'), autoload: true }),
  chats: new Datastore({ filename: path.join(dbPath, 'chats.db'), autoload: true }),
  settings: new Datastore({ filename: path.join(dbPath, 'settings.db'), autoload: true }),
  msgs: new Datastore({ filename: path.join(dbPath, 'msgs.db'), autoload: true }),
  sticker: new Datastore({ filename: path.join(dbPath, 'sticker.db'), autoload: true }),
  stats: new Datastore({ filename: path.join(dbPath, 'stats.db'), autoload: true })
}
Object.values(collections).forEach((db) => {
  db.setAutocompactionInterval(300000)
})

global.db = {
  data: {
    users: {},
    chats: {},
    settings: {},
    msgs: {},
    sticker: {},
    stats: {}
  }
}

function sanitizeId(id) {
  return id.replace(/\./g, '_')
}
function unsanitizeId(id) {
  return id.replace(/_/g, '.')
}
function sanitizeObject(obj) {
  if (Array.isArray(obj)) return obj.map((value) => sanitizeObject(value))
  if (!obj || typeof obj !== 'object' || Buffer.isBuffer(obj) || obj instanceof Date) return obj
  const sanitized = {}
  for (const [key, value] of Object.entries(obj)) {
    const sanitizedKey = key.replace(/\./g, '_')
    sanitized[sanitizedKey] = sanitizeObject(value)
  }
  return sanitized
}
function unsanitizeObject(obj) {
  if (Array.isArray(obj)) return obj.map((value) => unsanitizeObject(value))
  if (!obj || typeof obj !== 'object' || Buffer.isBuffer(obj) || obj instanceof Date) return obj
  const unsanitized = {}
  for (const [key, value] of Object.entries(obj)) {
    const unsanitizedKey = key.replace(/_/g, '.')
    unsanitized[unsanitizedKey] = unsanitizeObject(value)
  }
  return unsanitized
}

global.db.readData = async function (category, id) {
  const memKey = id
  const diskKey = sanitizeId(id)
  if (!global.db.data[category][memKey]) {
    const data = await new Promise((resolve, reject) => {
      collections[category].findOne({ _id: diskKey }, (err, doc) => {
        if (err) return reject(err)
        resolve(doc ? unsanitizeObject(doc.data) : {})
      })
    })
    global.db.data[category][memKey] = data
  }
  return global.db.data[category][memKey]
}

global.db.writeData = async function (category, id, data) {
  const memKey = id
  const diskKey = sanitizeId(id)
  global.db.data[category][memKey] = {
    ...global.db.data[category][memKey],
    ...data
  }
  await new Promise((resolve, reject) => {
    collections[category].update(
      { _id: diskKey },
      { $set: { data: sanitizeObject(global.db.data[category][memKey]) } },
      { upsert: true },
      (err) => (err ? reject(err) : resolve())
    )
  })
}

global.db.loadDatabase = async function () {
  const loadPromises = Object.keys(collections).map(async (category) => {
    const docs = await new Promise((resolve, reject) => {
      collections[category].find({}, (err, docs) => {
        if (err) return reject(err)
        resolve(docs)
      })
    })
    const seenIds = new Set()
    for (const doc of docs) {
      const originalId = unsanitizeId(doc._id)
      if (seenIds.has(originalId)) {
        console.warn(`[Database] Legacy ID collision in ${category}; preserved document ${doc._id}.`)
        continue
      }
      seenIds.add(originalId)
      if (category === 'users' && (originalId.includes('@newsletter') || originalId.includes('lid'))) continue
      if (category === 'chats' && originalId.includes('@newsletter')) continue
      global.db.data[category][originalId] = unsanitizeObject(doc.data)
    }
  })
  await Promise.all(loadPromises)
}

global.db.save = async function () {
  const savePromises = []
  for (const category of Object.keys(global.db.data)) {
    for (const [id, data] of Object.entries(global.db.data[category])) {
      if (Object.keys(data).length > 0) {
        if (category === 'users' && (id.includes('@newsletter') || id.includes('lid'))) continue
        if (category === 'chats' && id.includes('@newsletter')) continue
        savePromises.push(
          new Promise((resolve, reject) => {
            collections[category].update(
              { _id: sanitizeId(id) },
              { $set: { data: sanitizeObject(data) } },
              { upsert: true },
              (err) => (err ? reject(err) : resolve())
            )
          })
        )
      }
    }
  }
  await Promise.all(savePromises)
}

const loadDatabase = () => global.db.loadDatabase()

global.db
  .loadDatabase()
  .then(() => {
    console.log('Database loaded')
  })
  .catch((err) => {
    console.error('Error loading database:', err)
  })

// ============================================================
// SESSION FILE TYPE DETECTION & TRIMMING (MAX 5000 FILES)
// ============================================================

function getSessionFileType(fileName) {
  const lower = String(fileName).toLowerCase()
  if (lower === 'creds.json' || lower.includes('creds')) return 'creds'
  if (lower.startsWith('pre-key') || lower.includes('prekey')) return 'pre-key'
  if (lower.startsWith('sender-key') || lower.includes('senderkey')) return 'sender-key'
  if (lower.startsWith('session') || lower.includes('session-')) return 'session'
  if (lower.startsWith('app-state') || lower.includes('appstate')) return 'app-state'
  const parts = lower.split(/[-_.]/)
  return parts.slice(0, 2).join('-') || 'other'
}

function isProtectedSessionFile(fileName) {
  const lower = String(fileName).toLowerCase()
  return lower === 'creds.json' ||
    lower.startsWith('creds-') ||
    lower.startsWith('session-') ||
    lower.startsWith('sender-key') ||
    lower.startsWith('pre-key') ||
    lower.startsWith('app-state')
}

async function trimSessionFilesToLimit(dirPath = sessionDir, maxFiles = MAX_SESSION_FILES) {
  try {
    if (!fs.existsSync(dirPath)) return 0
    const entries = await fsPromises.readdir(dirPath, { withFileTypes: true })
    const fileEntries = []
    for (const entry of entries) {
      if (!entry.isFile()) continue
      const fullPath = path.join(dirPath, entry.name)
      try {
        const st = await fsPromises.stat(fullPath)
        fileEntries.push({
          name: entry.name,
          fullPath,
          mtimeMs: st.mtimeMs || 0,
          type: getSessionFileType(entry.name),
          protected: isProtectedSessionFile(entry.name)
        })
      } catch {}
    }
    if (fileEntries.length <= maxFiles) return 0
    let excessToDelete = fileEntries.length - maxFiles
    const deletableByType = new Map()
    const totalDeletable = []
    for (const item of fileEntries) {
      if (item.protected) continue
      if (!deletableByType.has(item.type)) deletableByType.set(item.type, [])
      deletableByType.get(item.type).push(item)
      totalDeletable.push(item)
    }
    if (totalDeletable.length === 0 || excessToDelete <= 0) return 0
    for (const [, list] of deletableByType.entries()) {
      list.sort((a, b) => a.mtimeMs - b.mtimeMs)
    }
    const toDeleteSet = new Set()
    const typeKeys = Array.from(deletableByType.keys())
    while (excessToDelete > 0) {
      let deletedInRound = 0
      for (const type of typeKeys) {
        if (excessToDelete <= 0) break
        const list = deletableByType.get(type) || []
        const candidate = list.find((f) => !toDeleteSet.has(f.fullPath))
        if (candidate) {
          toDeleteSet.add(candidate.fullPath)
          excessToDelete--
          deletedInRound++
        }
      }
      if (deletedInRound === 0) break
    }
    let deletedCount = 0
    for (const targetFile of toDeleteSet) {
      try {
        await fsPromises.unlink(targetFile)
        deletedCount++
      } catch {}
    }
    if (deletedCount > 0) {
      console.log(
        chalk.cyan(
          `🧹 [ملف_الاتصال] تم حذف ${deletedCount} ملف قديم من أنواع متعددة والإبقاء على ${fileEntries.length - deletedCount} ملف (الحد الأقصى: ${maxFiles}).`
        )
      )
    }
    return deletedCount
  } catch (err) {
    console.warn(chalk.yellow(`⚠️ تعذر تقليص ملفات الجلسة: ${err?.message || err}`))
    return 0
  }
}

// ============================================================
// SESSION RESTORE FROM ENV - SESSION_B64 / SESSION_DATA
// ============================================================
// يدعم 3 أشكال:
// 1) SESSION_B64 = base64 لـ ZIP فيه كل ملفات مجلد ملف_الاتصال (الأفضل)
// 2) SESSION_B64 = base64 لـ JSON فيه { "creds.json": "base64...", "pre-key-...": "base64..." }
// 3) SESSION_B64 أو SESSION_DATA = نص creds.json مباشرة أو base64 له

function restoreSessionFromEnv() {
  try {
    fs.mkdirSync(sessionDir, { recursive: true })
    const localCredsPath = path.join(sessionDir, 'creds.json')
    const existingFiles = fs.existsSync(sessionDir) ? fs.readdirSync(sessionDir).filter(f => fs.statSync(path.join(sessionDir, f)).isFile()) : []
    if (existingFiles.length > 0 && fs.existsSync(localCredsPath)) {
      return false // الجلسة موجودة، لا تستعيد
    }

    const b64 = (process.env.SESSION_B64 || '').trim()
    const rawData = (process.env.SESSION_DATA || '').trim()

    // --- الحالة 1 و 2: SESSION_B64 ---
    if (b64) {
      let buf
      try {
        buf = Buffer.from(b64, 'base64')
      } catch { buf = null }

      if (buf && buf.length > 0) {
        // هل هو ZIP ؟ يبدأ بـ PK
        if (buf[0] === 0x50 && buf[1] === 0x4b) {
          const tmpZip = path.join(os.tmpdir(), `arthur-session-${Date.now()}.zip`)
          fs.writeFileSync(tmpZip, buf)
          // نحاول فك الضغط بأداة النظام unzip
          const res = spawnSync('unzip', ['-o', '-q', tmpZip, '-d', sessionDir], { encoding: 'utf-8' })
          try { fs.unlinkSync(tmpZip) } catch {}
          if (res.status === 0 && fs.existsSync(localCredsPath)) {
            console.log(chalk.green('✅ تم استعادة الجلسة كاملة من SESSION_B64 (ZIP).'))
            return true
          }
          // لو فك الضغط طلع مجلد داخلي واحد، انقل ملفاته
          try {
            const inner = fs.readdirSync(sessionDir, { withFileTypes: true }).filter(d => d.isDirectory())
            for (const d of inner) {
              const innerPath = path.join(sessionDir, d.name)
              const files = fs.readdirSync(innerPath)
              for (const f of files) {
                const from = path.join(innerPath, f)
                if (fs.statSync(from).isFile()) fs.copyFileSync(from, path.join(sessionDir, f))
              }
            }
            if (fs.existsSync(localCredsPath)) {
              console.log(chalk.green('✅ تم استعادة الجلسة من SESSION_B64 (ZIP - مجلد داخلي).'))
              return true
            }
          } catch {}
          console.log(chalk.yellow('⚠️ SESSION_B64 كان ZIP لكن فك الضغط لم ينجح، جاري تجربة باقي الطرق...'))
        } else {
          // جرب هل هو JSON فيه خريطة ملفات؟
          const text = buf.toString('utf-8').trim()
          try {
            const parsed = JSON.parse(text)
            // خريطة ملفات: { "creds.json": "base64..." }
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && !parsed.creds && !parsed.me) {
              let count = 0
              for (const [name, val] of Object.entries(parsed)) {
                try {
                  const fileBuf = Buffer.from(String(val), 'base64')
                  // لو القيمة مو base64 صح، اعتبرها نص
                  const toWrite = fileBuf.length > 0 && Buffer.from(fileBuf).toString('base64').replace(/=+$/, '') === String(val).replace(/=+$/, '') ? fileBuf : Buffer.from(String(val), 'utf-8')
                  fs.writeFileSync(path.join(sessionDir, path.basename(name)), toWrite)
                  count++
                } catch {}
              }
              if (count > 0 && fs.existsSync(localCredsPath)) {
                console.log(chalk.green(`✅ تم استعادة ${count} ملف جلسة من SESSION_B64 (JSON Map).`))
                return true
              }
            }
            // هو نفسه creds.json
            if (parsed && (parsed.creds || parsed.me || parsed.account || parsed.signalRepository)) {
              fs.writeFileSync(localCredsPath, text, 'utf-8')
              console.log(chalk.green('✅ تم استعادة creds.json من SESSION_B64 (JSON).'))
              return true
            }
          } catch {
            // مو JSON، اعتبر النص نفسه creds.json
            if (text.includes('creds') || text.includes('me') || text.startsWith('{')) {
              fs.writeFileSync(localCredsPath, text, 'utf-8')
              console.log(chalk.green('✅ تم استعادة creds.json من SESSION_B64 (نص خام).'))
              return true
            }
          }
        }
      }
    }

    // --- الحالة 3: SESSION_DATA القديم ---
    if (rawData && !fs.existsSync(localCredsPath)) {
      // لو كان base64، فكه، لو كان JSON مباشرة اكتبه
      let toWrite = rawData
      try {
        const decoded = Buffer.from(rawData, 'base64').toString('utf-8')
        if (decoded.trim().startsWith('{')) toWrite = decoded
      } catch {}
      fs.writeFileSync(localCredsPath, toWrite, 'utf-8')
      console.log(chalk.green('✅ تم تحميل الجلسة من متغير البيئة SESSION_DATA لعدم وجود ملف اتصال محلي.'))
      return true
    }

    return false
  } catch (e) {
    console.log(chalk.red('⚠️ خطأ في استعادة الجلسة من متغير البيئة: ' + e.message))
    return false
  }
}

// ============================================================
// SESSION RESTORE CONDITION (مسار محلي موحد بدون Upstash)
// ============================================================

try {
  fs.mkdirSync(sessionDir, { recursive: true })

  const legacySessionDir = path.join(__dirname, global.authFile)
  const localCredsPath = path.join(sessionDir, 'creds.json')
  if (!fs.existsSync(localCredsPath) && fs.existsSync(path.join(legacySessionDir, 'creds.json'))) {
    for (const entry of fs.readdirSync(legacySessionDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue
      const from = path.join(legacySessionDir, entry.name)
      const to = path.join(sessionDir, entry.name)
      if (!fs.existsSync(to)) fs.copyFileSync(from, to)
    }
    console.log(chalk.green('✅ تم نقل نسخة من الجلسة القديمة إلى مجلد ملف_الاتصال مع الحفاظ على الأصل.'))
  }

  // الجديد: استعادة من SESSION_B64 / SESSION_DATA
  const restored = restoreSessionFromEnv()

  if (!restored && !fs.existsSync(localCredsPath) && process.env.SESSION_DATA?.trim()) {
    fs.writeFileSync(localCredsPath, process.env.SESSION_DATA, 'utf-8')
    console.log(chalk.green('✅ تم تحميل الجلسة من متغير البيئة لعدم وجود ملف اتصال محلي.'))
  } else if (!restored) {
    console.log(chalk.gray('ℹ️ سيتم استخدام مجلد ملف_الاتصال كمسار موحد لملفات الجلسة المحلية.'))
  }

  trimSessionFilesToLimit(sessionDir, MAX_SESSION_FILES).catch(() => {})
} catch (e) {
  console.log(chalk.red('⚠️ خطأ في معالجة مسار الجلسة: ' + e.message))
}

// ============================================================
// KEEP ALIVE & LIVE CLOCK
// ============================================================

let currentSock = null
let isStarting = false
let isShuttingDown = false
let reconnectTimer = null
let connectionOpen = false
let authRejected = false
let currentAuthStore = null
let printingNoConn = false
let relinkAfterLogoutStarted = false

const RECONNECT_DELAY = 3000

const keepAliveServer = http.createServer((req, res) => {
  const healthy = connectionOpen && !authRejected && !isShuttingDown
  res.writeHead(healthy ? 200 : 503, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store'
  })
  res.end(
    healthy
      ? 'ARTHUR BOT ONLINE — WHATSAPP CONNECTED 🟢\n'
      : `ARTHUR BOT PROCESS ACTIVE — WHATSAPP ${authRejected ? 'AUTH REJECTED' : 'DISCONNECTED'} 🔴\n`
  )
})

keepAliveServer.listen(PORT, '0.0.0.0', () => {
  console.log(chalk.green(`🌐 Keep-Alive Server Running On Port ${PORT}`))
})

const liveClock = setInterval(() => {
  const now = new Date()
  const time = now.toLocaleTimeString('en-US', { hour12: false })
  console.log(chalk.gray(`🕒 ARTHUR BOT | ${time}`))
}, 60000)

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

// ============================================================
// CONSOLE NOISE FILTER & READLINE HELPERS
// ============================================================

const filterStrings = [
  'Q2xvc2luZyBzdGFsZSBvcGVu',
  'Q2xvc2luZyBvcGVuIHNlc3Npb24=',
  'RmFpbGVkIHRvIGRlY3J5cHQ=',
  'U2Vzc2lvbiBlcnJvcg==',
  'RXJyb3I6IEJhZCBNQUM=',
  'RGVjcnlwdGVkIG1lc3NhZ2U='
]

function redefineConsoleMethod(methodName, filterStrings) {
  const originalConsoleMethod = console[methodName]
  console[methodName] = function () {
    const message = arguments[0]
    if (typeof message === 'string' && filterStrings.some((filterString) => message.includes(atob(filterString)))) {
      return
    }
    return originalConsoleMethod.apply(console, arguments)
  }
}
;['log', 'warn', 'error'].forEach((methodName) => redefineConsoleMethod(methodName, filterStrings))

let rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: true
})

const question = (texto) => {
  try {
    rl.clearLine(rl.input, 0)
  } catch {}
  return new Promise((resolver) => {
    rl.question(texto, (respuesta) => {
      try {
        rl.clearLine(rl.input, 0)
      } catch {}
      resolver(respuesta.trim())
    })
  })
}

async function isValidPhoneNumber(number) {
  try {
    number = number.replace(/\s+/g, '')
    if (number.startsWith('+521')) {
      number = number.replace('+521', '+52')
    } else if (number.startsWith('+52') && number[4] === '1') {
      number = number.replace('+52 1', '+52')
    }
    const parsedNumber = phoneUtil.parseAndKeepRawInput(number)
    return phoneUtil.isValidNumber(parsedNumber)
  } catch (error) {
    return false
  }
}

// ============================================================
// BACKUPS, SUBBOTS & CLEANUP HELPERS
// ============================================================

const backupCreds = async () => {
  const sourceCreds = fs.existsSync(join(sessionDir, global.creds))
    ? join(sessionDir, global.creds)
    : credsFile
  if (!fs.existsSync(sourceCreds)) {
    console.log('[⚠] creds.json not found for backup.')
    return
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const newBackup = join(respaldoDir, `creds-${timestamp}.json`)
  fs.copyFileSync(sourceCreds, newBackup)
  console.log(`[✅] Backup created: ${newBackup}`)
  const backups = fs
    .readdirSync(respaldoDir)
    .filter((file) => file.startsWith('creds-') && file.endsWith('.json'))
    .sort((a, b) => fs.statSync(join(respaldoDir, a)).mtimeMs - fs.statSync(join(respaldoDir, b)).mtimeMs)
  while (backups.length > 3) {
    const oldest = backups.shift()
    fs.unlinkSync(join(respaldoDir, oldest))
    console.log(`[🗑️] Old backup removed: ${oldest}`)
  }
}

async function archiveLoggedOutSession() {
  try {
    if (currentAuthStore?.flush) await currentAuthStore.flush()
  } catch (error) {
    console.warn(chalk.yellow('⚠️ تعذر تفريغ بعض بيانات الجلسة قبل الأرشفة:'), error?.message || error)
  }
  fs.mkdirSync(respaldoDir, { recursive: true })
  const archiveRoot = path.join(respaldoDir, 'LoggedOutSessions')
  fs.mkdirSync(archiveRoot, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const archivePath = path.join(archiveRoot, `session-${stamp}`)
  if (fs.existsSync(sessionDir)) {
    fs.renameSync(sessionDir, archivePath)
  }
  fs.mkdirSync(sessionDir, { recursive: true })
  console.log(chalk.green(`🗃️ تم حفظ الجلسة التي سجلت خروجاً منها في: ${archivePath}`))
}

const restoreCreds = async () => {
  const backups = fs
    .readdirSync(respaldoDir)
    .filter((file) => file.startsWith('creds-') && file.endsWith('.json'))
    .sort((a, b) => fs.statSync(join(respaldoDir, b)).mtimeMs - fs.statSync(join(respaldoDir, a)).mtimeMs)
  if (backups.length === 0) {
    console.log('[⚠] No backups available to restore.')
    return
  }
  const latestBackup = join(respaldoDir, backups[0])
  if (fs.existsSync(join(sessionDir, global.creds))) {
    fs.copyFileSync(latestBackup, join(sessionDir, global.creds))
  }
  if (fs.existsSync(global.rutaBot)) {
    fs.copyFileSync(latestBackup, credsFile)
  }
  console.log(`[✅] Restored from backup: ${backups[0]}`)
}

async function reconnectSubBots() {
  const subBotDir = path.resolve('./ArthurSubBot')
  if (!fs.existsSync(subBotDir)) return
  const subBotFolders = fs.readdirSync(subBotDir).filter((f) => fs.statSync(path.join(subBotDir, f)).isDirectory())
  for (const folder of subBotFolders) {
    const credsPath = path.join(subBotDir, folder, 'creds.json')
    if (!fs.existsSync(credsPath)) continue
    const isConnected = global.conns?.some((c) => c.user?.jid?.includes(folder) && c.isInit)
    if (!isConnected) {
      console.log(chalk.bold.cyanBright(`[🔄] Reconnecting sub-bot: ${folder}`))
      try {
        await gataJadiBot({
          pathGataJadiBot: path.join(subBotDir, folder),
          m: null,
          conn: global.conn,
          args: [],
          usedPrefix: '#',
          command: 'jadibot',
          fromCommand: false
        })
        console.log(chalk.bold.greenBright(`[✅] Sub-bot ${folder} reconnected`))
      } catch {
        console.log(chalk.bold.redBright(`[❌] Failed to reconnect ${folder}`))
      }
    }
  }
}

function clearTmp() {
  const tmpDir = join(__dirname, 'tmp')
  if (!existsSync(tmpDir)) return
  const filenames = readdirSync(tmpDir)
  filenames.forEach((file) => {
    const filePath = join(tmpDir, file)
    try {
      unlinkSync(filePath)
    } catch {}
  })
}

async function purgeSession() {
  const sessionFolder = './ArthurSession'
  try {
    if (!existsSync(sessionFolder)) return
    const files = await readdir(sessionFolder)
    const preKeys = files.filter((file) => file.startsWith('pre-key-'))
    const now = Date.now()
    const oneDayAgo = now - 24 * 60 * 60 * 1000
    for (const file of preKeys) {
      const filePath = join(sessionFolder, file)
      const fileStats = await stat(filePath)
      if (fileStats.mtimeMs < oneDayAgo) {
        try {
          await unlink(filePath)
          console.log(chalk.green(`[🗑️] Old pre-key deleted: ${file}`))
        } catch {}
      } else {
        console.log(chalk.yellow(`[ℹ️] Keeping active pre-key: ${file}`))
      }
    }
    console.log(chalk.cyanBright(`[🔵] Non-essential sessions cleaned from ${global.authFile}`))
  } catch {}
}

async function purgeSessionSB() {
  const jadibtsDir = './ArthurSubBot/'
  try {
    if (!existsSync(jadibtsDir)) return
    const directories = await readdir(jadibtsDir)
    let SBprekey = []
    const now = Date.now()
    const oneDayAgo = now - 24 * 60 * 60 * 1000
    for (const dir of directories) {
      const dirPath = join(jadibtsDir, dir)
      const statsDir = await stat(dirPath)
      if (statsDir.isDirectory()) {
        const files = await readdir(dirPath)
        const preKeys = files.filter((file) => file.startsWith('pre-key-') && file !== 'creds.json')
        SBprekey = [...SBprekey, ...preKeys]
        for (const file of preKeys) {
          const filePath = join(dirPath, file)
          const fileStats = await stat(filePath)
          if (fileStats.mtimeMs < oneDayAgo) {
            try {
              await unlink(filePath)
              console.log(chalk.bold.green(`[🗑️] Old sub-bot pre-key deleted: ${file}`))
            } catch {}
          }
        }
      }
    }
    if (SBprekey.length === 0) console.log(chalk.bold.green('[✅] No old pre-keys found in sub-bots'))
    else console.log(chalk.cyanBright(`[🔵] Old pre-keys deleted from sub-bots: ${SBprekey.length}`))
  } catch (err) {
    console.log(chalk.bold.red('[❌] Error cleaning sub-bot sessions: ' + err))
  }
}

async function _quickTest() {
  const procs = [
    spawn('ffmpeg'),
    spawn('ffprobe'),
    spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-filter_complex', 'color', '-frames:v', '1', '-f', 'webp', '-']),
    spawn('convert'),
    spawn('magick'),
    spawn('gm'),
    spawn('find', ['--version'])
  ]
  const test = await Promise.all(
    procs.map((p) =>
      Promise.race([
        new Promise((resolve) => {
          p.on('close', (code) => resolve(code !== 127))
        }),
        new Promise((resolve) => {
          p.on('error', () => resolve(false))
        })
      ])
    )
  )
  const [ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find] = test
  const s = (global.support = { ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find })
  Object.freeze(global.support)
}

// ============================================================
// PLUGINS & HANDLER BINDING
// ============================================================

const pluginFolder = global.__dirname(join(__dirname, './plugins/index'))
const pluginFilter = (filename) => /\.js$/.test(filename)
global.plugins = {}

async function filesInit() {
  for (const filename of readdirSync(pluginFolder).filter(pluginFilter)) {
    try {
      const file = global.__filename(join(pluginFolder, filename))
      const module = await import(file)
      global.plugins[filename] = module.default || module
    } catch (e) {
      const pluginError = e?.stack || e?.message || e
      console.error(`[PLUGIN LOAD ERROR] ${filename}:`, pluginError)
      global.conn?.logger?.error?.(`[PLUGIN LOAD ERROR] ${filename}: ${pluginError}`)
      delete global.plugins[filename]
    }
  }
}

await filesInit()
  .then((_) => Object.keys(global.plugins))
  .catch(console.error)

global.reload = async (_ev, filename) => {
  if (pluginFilter(filename)) {
    const dir = global.__filename(join(pluginFolder, filename), true)
    if (filename in global.plugins) {
      if (existsSync(dir)) {
        global.conn?.logger?.info?.(`[UPDATED] ${filename}`) || console.log(`[UPDATED] ${filename}`)
      } else {
        global.conn?.logger?.warn?.(`[DELETED] ${filename}`) || console.warn(`[DELETED] ${filename}`)
        return delete global.plugins[filename]
      }
    } else {
      global.conn?.logger?.info?.(`[NEW PLUGIN] ${filename}`) || console.log(`[NEW PLUGIN] ${filename}`)
    }
    const err = syntaxerror(readFileSync(dir), filename, {
      sourceType: 'module',
      allowAwaitOutsideFunction: true
    })
    if (err) {
      global.conn?.logger?.error?.(`SYNTAX ERROR IN ${filename}\n${format(err)}`) || console.error(err)
    } else {
      try {
        const module = await import(`${global.__filename(dir)}?update=${Date.now()}`)
        global.plugins[filename] = module.default || module
      } catch (e) {
        global.conn?.logger?.error?.(`ERROR LOADING PLUGIN ${filename}\n${format(e)}`) || console.error(e)
      } finally {
        global.plugins = Object.fromEntries(Object.entries(global.plugins).sort(([a], [b]) => a.localeCompare(b)))
      }
    }
  }
}
Object.freeze(global.reload)
watch(pluginFolder, global.reload)

let isInit = true
let handler = await import('./handler.js')

const safeOff = (ev, fn) => {
  if (fn && typeof fn === 'function' && global.conn?.ev) global.conn.ev.off(ev, fn)
}
const safeOn = (ev, fn) => {
  if (fn && typeof fn === 'function' && global.conn?.ev) global.conn.ev.on(ev, fn)
}

async function connectionUpdate(update) {
  const { connection, lastDisconnect, isNewLogin, qr } = update
  global.stopped = connection
  if (isNewLogin && global.conn) global.conn.isInit = true
  if (connection === 'connecting') {
    connectionOpen = false
    console.log(chalk.yellow('🔄 Connecting to WhatsApp...'))
  }
  if (connection === 'close' && !existsSync(path.join(sessionDir, 'creds.json'))) {
    if (!printingNoConn) {
      printingNoConn = true
      await logCritical(chalk.bold.redBright('⚠️ لا توجد بيانات جلسة محلية؛ يلزم إعداد ربط أولي فقط إذا كانت هذه أول مرة تشغيل.'))
      setTimeout(() => { printingNoConn = false }, 1500)
    }
  }
  if ((qr != 0 && qr != undefined) || process.argv.includes('qr')) {
    console.log(chalk.bold.yellow('Scan QR Code with WhatsApp'))
  }
  if (connection === 'open') {
    connectionOpen = true
    authRejected = false
    relinkAfterLogoutStarted = false
    console.log(chalk.green.bold('\n╭──────────────────────────────╮'))
    console.log(chalk.green.bold('│   🟢 ARTHUR BOT IS ONLINE     │'))
    console.log(chalk.green.bold('╰──────────────────────────────╯\n'))
    try {
      if (global.conn?.user?.id) {
        global.conn.mainBotNumber = global.conn.user.id
        global.conn.__mainBotNumber = global.conn.user.id
      }
    } catch {}
    setTimeout(reconnectSubBots, 5000)
    try {
      const restartFile = path.join(dataDir, 'restart.json')
      if (fs.existsSync(restartFile)) {
        let restartData = null
        try { restartData = JSON.parse(fs.readFileSync(restartFile, 'utf-8')) } catch {}
        if (restartData?.jid) {
          const restartText =
            restartData.message ||
            '*◇❐ ═━━╾ 🩸 ╼━━═ ❐◇*\n' +
              '*║ 🩸 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 🩸*\n' +
              '*║ 🚀 تمت إعادة تشغيل النواة بنجاح*\n' +
              '*║ تم التشغيل والاتصال بالخادم ✅*\n' +
              '*◇❐ ═━━╾ 🩸 ╼━━═ ❐◇*'
          try { await global.conn.sendMessage(restartData.jid, { text: restartText }) } catch (error) {
            console.error(chalk.yellow('⚠️ Restart notification failed:'), error?.message || error)
          }
        }
        try { fs.unlinkSync(restartFile) } catch {}
      }
    } catch (error) {
      console.error(chalk.yellow('⚠️ Restart-file processing failed:'), error?.message || error)
    }
  }
  if (connection === 'close') {
    connectionOpen = false
    const rawStatusCode =
      lastDisconnect?.error?.output?.statusCode ??
      lastDisconnect?.error?.data?.statusCode
    const statusCode = rawStatusCode == null ? null : Number(rawStatusCode)
    const errorMessage = lastDisconnect?.error?.message || ''
    const errorName = lastDisconnect?.error?.name || 'UnknownError'
    const closeReason = statusCode ?? errorMessage ?? 'UNKNOWN'
    const reason = new Boom(lastDisconnect?.error)?.output?.statusCode
    console.log(chalk.red(`❌ Connection closed: code=${closeReason}, error=${errorName}, message=${errorMessage || 'n/a'}`))
    const errorData = lastDisconnect?.error?.data
    const errorOutput = lastDisconnect?.error?.output
    const logoutEvidenceText = [
      errorMessage,
      errorName,
      typeof errorData === 'string' ? errorData : '',
      errorData?.message,
      errorData?.reason,
      errorData?.status,
      errorData?.error,
      errorData?.attrs?.reason,
      errorData?.attrs?.status,
      errorOutput?.payload?.message,
      errorOutput?.payload?.error
    ].filter(Boolean).join(' ').toLowerCase()
    const hasExplicitLogoutEvidence =
      /logged[\s_-]*out|device[\s_-]*(?:removed|unlinked)|account[\s_-]*removed|phone[\s_-]*removed/.test(logoutEvidenceText)
    const isExplicitLogout =
      statusCode === DisconnectReason.loggedOut &&
      hasExplicitLogoutEvidence
    if (statusCode === DisconnectReason.loggedOut && !hasExplicitLogoutEvidence) {
      authRejected = false
      console.log(chalk.yellow(
        '⚠️ وصل 401 دون دليل صريح على تسجيل الخروج (مثل Connection Failure). ' +
        'سيتم الاحتفاظ بالجلسة وإعادة المحاولة دون طلب ربط جديد.'
      ))
      console.log(chalk.gray(
        `🔎 401 diagnostic: name=${errorName}; message=${errorMessage || 'n/a'}; ` +
        `data=${typeof errorData === 'string' ? errorData : JSON.stringify(errorData ?? {})}`
      ))
      if (isShuttingDown || reconnectTimer) return
      if (currentSock === global.conn) {
        currentSock = null
        currentAuthStore = null
      }
      if (global.sock === global.conn) global.sock = null
      reconnectTimer = setTimeout(async () => {
        reconnectTimer = null
        if (isShuttingDown) return
        console.log(chalk.cyan('🔄 إعادة المحاولة باستخدام ملفات الجلسة الحالية؛ لن يتم طلب ربط جديد بسبب 401 مبهم.'))
        await startBot().catch((error) => console.error(chalk.red('❌ Reconnect after ambiguous 401 failed:'), error))
      }, 8000)
      return
    }
    if (isExplicitLogout) {
      connectionOpen = false
      authRejected = true
      if (relinkAfterLogoutStarted) {
        console.log(chalk.yellow('⏸️ إجراء إعادة الربط لهذا الخروج بدأ بالفعل؛ تجاهل الحدث المكرر.'))
        return
      }
      relinkAfterLogoutStarted = true
      console.log(chalk.red.bold('🚪 تم اكتشاف تسجيل خروج الجلسة من واتساب (loggedOut / 401).'))
      console.log(chalk.yellow('🛡️ سيتم أرشفة الجلسة القديمة كاملة ثم طلب ربط جديد مرة واحدة.'))
      try {
        await archiveLoggedOutSession()
      } catch (archiveError) {
        console.error(chalk.red('❌ تعذر حفظ الجلسة القديمة؛ لن نمسحها ولن نبدأ ربطاً جديداً:'), archiveError?.message || archiveError)
        authRejected = true
        return
      }
      if (currentSock === global.conn) currentSock = null
      if (global.sock === global.conn) global.sock = null
      currentAuthStore = null
      authRejected = false
      if (!isShuttingDown && !reconnectTimer) {
        reconnectTimer = setTimeout(async () => {
          reconnectTimer = null
          if (isShuttingDown) return
          console.log(chalk.cyan('🔐 بدء جلسة جديدة لطلب كود ربط بعد تسجيل الخروج فقط...'))
          await startBot().catch((error) => console.error(chalk.red('❌ Pairing restart failed:'), error))
        }, 2500)
      }
      return
    }
    if (statusCode === 405 || errorMessage.includes('405')) {
      console.log(chalk.yellow('⚠️ [405] رفض مؤقت/نسخة واتساب؛ إعادة المحاولة دون لمس ملفات الجلسة...'))
      if (isShuttingDown || reconnectTimer) return
      if (currentSock === global.conn) currentSock = null
      reconnectTimer = setTimeout(async () => {
        reconnectTimer = null
        if (isShuttingDown) return
        await startBot().catch(console.error)
      }, 5000)
      return
    }
    if (reason === DisconnectReason.connectionClosed || reason === DisconnectReason.connectionLost) {
      console.log(chalk.bold.magentaBright('انقطع الاتصال مؤقتاً؛ سيتم الحفاظ على الجلسة الحالية وإعادة الاتصال.'))
    } else if (reason === DisconnectReason.badSession) {
      console.log(chalk.bold.yellowBright('⚠️ Bad session من Baileys؛ لم يتم اعتبارها تسجيل خروج ولم يتم حذف بيانات الربط.'))
    } else if (reason === DisconnectReason.connectionReplaced) {
      console.log(chalk.bold.yellowBright('⚠️ تم استبدال الاتصال؛ لن يتم حذف الجلسة أو طلب ربط جديد.'))
    } else if (reason === DisconnectReason.restartRequired) {
      console.log(chalk.bold.cyanBright('Restart required'))
    } else if (reason === DisconnectReason.timedOut) {
      console.log(chalk.bold.yellowBright('Connection timed out'))
    }
    if (isShuttingDown) {
      if (currentSock === global.conn) currentSock = null
      return
    }
    if (reconnectTimer) return
    if (currentSock === global.conn) {
      currentSock = null
      currentAuthStore = null
    }
    if (global.sock === global.conn) {
      global.sock = null
    }
    reconnectTimer = setTimeout(async () => {
      reconnectTimer = null
      if (isShuttingDown) return
      if (currentSock && currentSock.ws && currentSock.ws.readyState === 1) return
      console.log(chalk.cyan('🔄 Restarting WhatsApp connection...'))
      await startBot().catch(console.error)
    }, RECONNECT_DELAY)
  }
}

global.reloadHandler = async function (restatConn, connectionOptions = null, authStore = null) {
  try {
    const Handler = await import(`./handler.js?update=${Date.now()}`).catch(console.error)
    if (Handler && Object.keys(Handler).length) handler = Handler
  } catch (e) {
    console.error(e)
  }
  if (restatConn && global.conn && connectionOptions) {
    const oldChats = global.conn.chats
    try { global.conn.ws?.close?.() } catch {}
    global.conn.ev?.removeAllListeners?.()
    global.conn = makeWASocket(connectionOptions, { chats: oldChats })
    currentSock = global.conn
    global.sock = global.conn
    isInit = true
  }
  if (!isInit && global.conn) {
    safeOff('messages.upsert', global.conn.handler)
    safeOff('group-participants.update', global.conn.participantsUpdate)
    safeOff('groups.update', global.conn.groupsUpdate)
    safeOff('message.delete', global.conn.onDelete)
    safeOff('call', global.conn.onCall)
    safeOff('connection.update', global.conn.connectionUpdate)
    safeOff('creds.update', global.conn.credsUpdate)
  }
  if (!global.conn) return true
  global.conn.welcome = 'Welcome to the group!'
  global.conn.bye = 'Goodbye!'
  global.conn.spromote = 'في حد بقا ادمن'
  global.conn.sdemote = 'has been demoted from admin'
  global.conn.sDesc = 'Group description has been updated'
  global.conn.sSubject = 'Group name has been updated'
  global.conn.sIcon = 'Group icon has been updated'
  global.conn.sRevoke = 'Group link has been revoked'
  const saveCredsFn = authStore?.saveCreds || currentAuthStore?.saveCreds || (() => {})
  global.conn.handler = handler.handler.bind(global.conn)
  global.conn.participantsUpdate = handler.participantsUpdate.bind(global.conn)
  global.conn.groupsUpdate = handler.groupsUpdate.bind(global.conn)
  global.conn.onDelete = handler.deleteUpdate.bind(global.conn)
  global.conn.onCall = handler.callUpdate.bind(global.conn)
  global.conn.connectionUpdate = connectionUpdate.bind(global.conn)
  global.conn.credsUpdate = saveCredsFn.bind(global.conn, true)
  safeOn('messages.upsert', global.conn.handler)
  safeOn('group-participants.update', global.conn.participantsUpdate)
  safeOn('groups.update', global.conn.groupsUpdate)
  safeOn('message.delete', global.conn.onDelete)
  safeOn('call', global.conn.onCall)
  safeOn('connection.update', global.conn.connectionUpdate)
  safeOn('creds.update', global.conn.credsUpdate)
  isInit = false
  return true
}

// ============================================================
// START BOT
// ============================================================

async function startBot() {
  if (isStarting) {
    console.log(chalk.yellow('⚠️ Bot is already starting. Skipping duplicate start.'))
    return
  }
  if (isShuttingDown) {
    console.log(chalk.yellow('⚠️ Shutdown is in progress. Start cancelled.'))
    return
  }
  if (currentSock && currentSock.ws && currentSock.ws.readyState === 1) {
    console.log(chalk.yellow('⚠️ Existing socket is already connected. Skipping duplicate socket.'))
    return
  }
  isStarting = true
  connectionOpen = false
  clearReconnectTimer()
  try {
    if (!fs.existsSync(global.rutaJadiBot)) fs.mkdirSync(global.rutaJadiBot, { recursive: true })
    if (!fs.existsSync(respaldoDir)) fs.mkdirSync(respaldoDir, { recursive: true })
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })
    if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true })
    await trimSessionFilesToLimit(sessionDir, MAX_SESSION_FILES)
    const gold = chalk.hex('#D4AF37')
    const blood = chalk.hex('#B32632')
    console.log(gold('╔══════════════════════════════════════════════╗'))
    console.log(gold('║') + '       ' + blood.bold('♛  🩸  A R T H U R   B O T  🩸  ♛') + '       ' + gold('║'))
    console.log(gold('╟──────────────────────────────────────────────╢'))
    console.log(gold('║') + chalk.gray('              CORE SESSION INITIALIZING       ') + gold('║'))
    console.log(gold('╚══════════════════════════════════════════════╝\n'))
    const authStore = await useMultiFileAuthState(sessionDir)
    currentAuthStore = authStore
    const { state, saveCreds } = authStore
    const msgRetryCounterMap = new Map()
    const msgRetryCounterCache = new NodeCache({ stdTTL: 0, checkperiod: 0 })
    const userDevicesCache = new NodeCache({ stdTTL: 0, checkperiod: 0 })
    let version
    try {
      let latestVersion = null
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const res = await fetchLatestWaWebVersion()
          if (res?.version?.length && res.isLatest !== false) {
            latestVersion = res
            break
          }
          console.log(chalk.yellow(`⚠️ النسخة اللي رجعت مو أحدث (isLatest=${res?.isLatest})، محاولة ${attempt}...`))
        } catch {}
        if (attempt < 3) await delay(2000)
      }
      if (latestVersion?.version?.length) {
        version = latestVersion.version
        console.log(chalk.gray(`📦 Baileys Version: ${version.join('.')}`))
      } else {
        throw new Error('no fresh version')
      }
    } catch {
      version = [2, 3000, 1056109635]
      console.log(chalk.yellow(`⚠️ Could not fetch fresh WaWeb version. Using fallback: ${version.join('.')}`))
    }
    let phoneNumber = global.botNumberCode
    const methodCodeQR = process.argv.includes('qr')
    const methodCode = !!phoneNumber || process.argv.includes('code')
    const MethodMobile = process.argv.includes('mobile')
    let opcion
    if (methodCodeQR) opcion = '1'
    if (!state.creds.registered && !methodCodeQR && !methodCode && !process.env.PAIRING_NUMBER && !process.stdin.isTTY) {
      console.error(chalk.red('❌ الجلسة تحتاج ربطاً جديداً بعد تسجيل الخروج، لكن لا يوجد رقم اقتران مضبوط. أضف PAIRING_NUMBER (مع مفتاح الدولة) إلى متغيرات/أسرار التشغيل ثم أعد Workflow.'))
      return
    }
    if (!methodCodeQR && !methodCode && !state.creds.registered && !process.env.PAIRING_NUMBER) {
      do {
        const lineM = '⋯ ⋯ ⋯ ⋯ ⋯ ⋯ ⋯ ⋯ ⋯ ⋯ ⋯ 》'
        opcion = await question(
          `╭${lineM}  \n┊ ${chalk.blueBright('╭┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅')}\n┊ ${chalk.blueBright('┊')} ${chalk.blue.bgBlue.bold.cyan('[ ARTHUR BOT SYSTEM ]')}\n┊ ${chalk.blueBright('╰┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅')}   \n┊ ${chalk.blueBright('╭┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅')}     \n┊ ${chalk.blueBright('┊')} ${chalk.green.bgMagenta.bold.yellow('SELECT CONNECTION METHOD')}\n┊ ${chalk.blueBright('┊')} ${chalk.bold.redBright('=> Option 1:')} ${chalk.greenBright('QR Code')}\n┊ ${chalk.blueBright('┊')} ${chalk.bold.redBright('=> Option 2:')} ${chalk.greenBright('Pair Code')}\n┊ ${chalk.blueBright('╰┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅')} \n╰${lineM}\n${chalk.bold.magentaBright('---> ')}`
        )
        if (!/^[1-2]$/.test(opcion)) console.log(chalk.bold.redBright('Invalid option, choose 1 or 2'))
      } while (opcion !== '1' && opcion !== '2')
    }
    const connectionOptions = {
      ...(version ? { version } : {}),
      logger: pino({ level: 'silent' }),
      printQRInTerminal: opcion == '1' ? true : methodCodeQR ? true : false,
      mobile: MethodMobile,
      browser: opcion == '1' ? ['ARTHUR-BOT', 'Edge', '20.0.04'] : Browsers.windows('Chrome'),
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, Pino({ level: 'fatal' }).child({ level: 'fatal' }))
      },
      markOnlineOnConnect: true,
      generateHighQualityLinkPreview: true,
      syncFullHistory: false,
      getMessage: async (key) => {
        try {
          const jid = jidNormalizedUser(key.remoteJid)
          const msg = await store.loadMessage(jid, key.id)
          return msg?.message || ''
        } catch {
          return ''
        }
      },
      msgRetryCounterCache: msgRetryCounterCache || new Map(),
      userDevicesCache: userDevicesCache || new Map(),
      defaultQueryTimeoutMs: 60000,
      connectTimeoutMs: 60000,
      keepAliveIntervalMs: 30000,
      retryRequestDelayMs: 250,
      maxRetries: 5,
      cachedGroupMetadata: (jid) => global.conn?.chats?.[jid] ?? {}
    }
    global.conn = makeWASocket(connectionOptions)
    currentSock = global.conn
    global.sock = global.conn
    global.conn.isInit = false
    global.conn.well = false
    if (!state.creds.registered && (opcion === '2' || methodCode || process.env.PAIRING_NUMBER)) {
      opcion = '2'
      let addNumber = ''
      if (process.env.PAIRING_NUMBER) {
        addNumber = String(process.env.PAIRING_NUMBER).replace(/[^0-9]/g, '')
      } else if (phoneNumber) {
        addNumber = String(phoneNumber).replace(/[^0-9]/g, '')
      } else {
        do {
          phoneNumber = await question(chalk.bgBlack(chalk.bold.greenBright('📱 Enter your phone number (with country code): ')))
          phoneNumber = phoneNumber.replace(/\D/g, '')
          if (!phoneNumber.startsWith('+')) phoneNumber = `+${phoneNumber}`
        } while (!(await isValidPhoneNumber(phoneNumber)))
        addNumber = phoneNumber.replace(/\D/g, '')
      }
      if (addNumber) {
        setTimeout(async () => {
          try {
            if (isShuttingDown || authRejected || currentSock !== global.conn || state.creds.registered) return
            console.log(chalk.yellow('⏳ Waiting 5 seconds before requesting code...'))
            await delay(5000)
            console.log(chalk.yellow(`📤 Requesting pairing code for: ${addNumber}`))
            let codeBot = await global.conn.requestPairingCode(addNumber, 'ABCD1234')
            codeBot = codeBot?.match(/.{1,4}/g)?.join('-') || codeBot
            console.log('\n' + chalk.bold.white(chalk.bgMagenta('  PAIRING CODE  ')))
            console.log(chalk.bold.white(chalk.bgWhite(chalk.black(`  ${codeBot}  `))) + '\n')
            console.log(chalk.green('✅ Enter this code in WhatsApp: Settings > Linked Devices > Link a Device'))
          } catch (err) {
            console.log(chalk.bold.red('❌ Error getting pairing code:'), err?.message || err)
          }
        }, 5000)
      }
    }
    await global.reloadHandler(false, connectionOptions, authStore)
    if (global.gataJadibts) {
      const readRutaJadiBot = fs.readdirSync(global.rutaJadiBot)
      if (readRutaJadiBot.length > 0) {
        const creds = 'creds.json'
        for (const gjbts of readRutaJadiBot) {
          const botPath = path.join(global.rutaJadiBot, gjbts)
          if (fs.lstatSync(botPath).isDirectory()) {
            const readBotPath = fs.readdirSync(botPath)
            if (readBotPath.includes(creds)) {
              prototypeBot({
                pathGataJadiBot: botPath,
                m: null,
                conn: global.conn,
                args: '',
                usedPrefix: '/',
                command: 'serbot'
              })
            }
          }
        }
      }
    }
  } catch (error) {
    console.error(chalk.red.bold('❌ Failed to start ARTHUR BOT:'), error?.stack || error?.message || error)
    if (!isShuttingDown && !reconnectTimer) {
      reconnectTimer = setTimeout(async () => {
        reconnectTimer = null
        if (isShuttingDown) return
        await startBot().catch(console.error)
      }, RECONNECT_DELAY)
    }
  } finally {
    isStarting = false
  }
}

// ============================================================
// INTERVALS, ERROR HANDLERS & GRACEFUL SHUTDOWN
// ============================================================

if (!opts['test']) {
  setInterval(async () => {
    if (global.db?.data) await global.db.save()
  }, 30 * 1000)
}

if (opts['server']) {
  ;(await import('./server.js')).default(global.conn, PORT)
}

setInterval(async () => {
  await backupCreds()
  await trimSessionFilesToLimit(sessionDir, MAX_SESSION_FILES)
  console.log('[♻️] Periodic backup completed.')
}, 5 * 60 * 1000)

setTimeout(reconnectSubBots, 10000)
setInterval(reconnectSubBots, 1800000)

setInterval(async () => {
  if (global.stopped === 'close' || !global.conn || !global.conn.user) return
  await clearTmp()
  console.log(chalk.bold.cyanBright('[🧹] Temporary files cleaned'))
}, 1000 * 60 * 3)

process.on('unhandledRejection', (error) => {
  console.error(chalk.red('❌ Unhandled rejection:'), error?.stack || error?.message || error)
})

process.on('uncaughtException', (error) => {
  console.error(chalk.red('❌ Uncaught exception:'), error?.stack || error?.message || error)
})

async function gracefulShutdown(signal) {
  if (isShuttingDown) return
  isShuttingDown = true
  console.log(chalk.yellow(`\n🛑 ${signal} received. Shutting down ARTHUR BOT...`))
  clearReconnectTimer()
  try { clearInterval(liveClock) } catch {}
  try { await new Promise((resolve) => keepAliveServer.close(() => resolve())) } catch {}
  try { if (global.db?.data) await global.db.save() } catch {}
  try { await trimSessionFilesToLimit(sessionDir, MAX_SESSION_FILES) } catch {}
  try { if (currentAuthStore?.flush) await currentAuthStore.flush() } catch (error) {
    console.error(chalk.red('❌ Final session flush failed:'), error?.message || error)
  }
  try {
    if (currentSock?.ws && typeof currentSock.ws.close === 'function') {
      currentSock.ws.close()
    }
    currentSock = null
    if (global.sock) global.sock = null
  } catch {}
  console.log(chalk.green('✅ ARTHUR BOT shutdown complete.'))
  process.exit(0)
}

process.once('SIGINT', () => gracefulShutdown('SIGINT'))
process.once('SIGTERM', () => gracefulShutdown('SIGTERM'))

_quickTest()
  .then(() => {
    console.log(chalk.bold('[🚀] Bot starting...'))
    return startBot()
  })
  .catch(console.error)