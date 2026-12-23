const http = require('http')
http.createServer((req, res) => { res.end('Bot online ✅') }).listen(process.env.PORT || 3000)
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys')
const fs = require('fs')
const Pino = require('pino')

async function saveToGithub() {
  try {
    if (!fs.existsSync('./auth_info/creds.json')) return
    const content = Buffer.from(fs.readFileSync('./auth_info/creds.json')).toString('base64')
    let sha = null
    try {
      const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`, { headers: { Authorization: `token ${process.env.GITHUB_TOKEN}` } })
      const j = await r.json()
      if (j.sha) sha = j.sha
    } catch(e) {}
    await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`, {
      method: 'PUT',
      headers: { Authorization: `token ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'save session', content, sha })
    })
    console.log('✅ Sessione salvata su GitHub')
  } catch(e) { console.log('Errore salvataggio', e.message) }
}

async function loadFromGithub() {
  try {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`, { headers: { Authorization: `token ${process.env.GITHUB_TOKEN}` } })
    const j = await r.json()
    if (j.content) {
      if (!fs.existsSync('./auth_info')) fs.mkdirSync('./auth_info', { recursive: true })
      fs.writeFileSync('./auth_info/creds.json', Buffer.from(j.content, 'base64'))
      console.log('✅ Sessione caricata da GitHub')
    }
  } catch(e) { console.log('Nessuna sessione, primo avvio') }
}

async function start() {
  await loadFromGithub()
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info')
  const sock = makeWASocket({ auth: state, logger: Pino({ level: 'silent' }) })

  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(process.env.PHONE_NUMBER)
        console.log('🔥 CODICE PAIRING: ' + code)
      } catch(e) { console.log('Errore pairing', e.message) }
    }, 3000)
  }

  sock.ev.on('creds.update', async () => {
    await saveCreds()
    await saveToGithub()
  })

  sock.ev.on('connection.update', async (u) => {
    const { connection, lastDisconnect } = u
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut
      if (shouldReconnect) start()
    }
    if (connection === 'open') console.log('✅ BOT COLLEGATO!')
  })

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if (!m.message || m.key.fromMe) return
    const text = m.message.conversation || m.message.extendedTextMessage?.text || ''
    const from = m.key.remoteJid
    if (text.toLowerCase() === 'ciao') {
      await sock.sendMessage(from, { text: 'Ciao! Bot online ✅' })
    }
  })
}
start()
