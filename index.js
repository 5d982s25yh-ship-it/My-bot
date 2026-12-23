const http = require('http')
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys')
const fs = require('fs')
const Pino = require('pino')
let lastQR = ''

const server = http.createServer((req, res) => {
  if (req.url === '/qr') {
    if (!lastQR) return res.end('Aspetta, QR in arrivo... aggiorna pagina')
    res.setHeader('Content-Type', 'text/html')
    return res.end(`<h1>Scansiona con Android</h1><img src="https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(lastQR)}"><br><button onclick="location.reload()">Aggiorna QR</button>`)
  }
  res.end('Bot online ✅ - Vai su /qr per il QR')
})
server.listen(process.env.PORT || 3000)

async function saveToGithub() {
  try {
    if (!fs.existsSync('./auth_info/creds.json')) return
    const content = Buffer.from(fs.readFileSync('./auth_info/creds.json')).toString('base64')
    let sha = null
    try {
      const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`, { headers: { Authorization: `token ${process.env.GITHUB_TOKEN}` } })
      const j = await r.json(); if (j.sha) sha = j.sha
    } catch(e) {}
    await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`, {
      method: 'PUT',
      headers: { Authorization: `token ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'save session', content, sha })
    })
    console.log('✅ Sessione salvata su GitHub')
  } catch(e) {}
}
async function loadFromGithub() {
  try {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`, { headers: { Authorization: `token ${process.env.GITHUB_TOKEN}` } })
    const j = await r.json()
    if (j.content) {
      if (!fs.existsSync('./auth_info')) fs.mkdirSync('./auth_info', { recursive: true })
      fs.writeFileSync('./auth_info/creds.json', Buffer.from(j.content, 'base64'))
      console.log('✅ Sessione caricata')
    }
  } catch(e) { console.log('Primo avvio') }
}
async function start() {
  await loadFromGithub()
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info')
  const sock = makeWASocket({ auth: state, logger: Pino({ level: 'silent' }) })
  sock.ev.on('creds.update', async () => { await saveCreds(); await saveToGithub() })
  sock.ev.on('connection.update', async (u) => {
    const { connection, lastDisconnect, qr } = u
   if (qr) { lastQR = qr; console.log('🔥 QR LINK: https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(qr)) }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut
      if (shouldReconnect) start()
    }
    if (connection === 'open') { console.log('✅ BOT COLLEGATO!'); lastQR = '' }
  })
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if (!m.message || m.key.fromMe) return
    const text = m.message.conversation || m.message.extendedTextMessage?.text || ''
    if (text.toLowerCase() === 'ciao') await sock.sendMessage(m.key.remoteJid, { text: 'Ciao! Bot online ✅' })
  })
}
start()
