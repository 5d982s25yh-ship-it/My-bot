const express = require('express');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const app = express();
app.get('/', (req,res)=> res.send('Bot online!'));
app.listen(process.env.PORT || 3000, ()=> console.log('Server web attivo'));
async function start(){
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger: pino({level:'silent'}) });
  if(!sock.authState.creds.registered){
    const num = process.env.PHONE_NUMBER;
    if(num){ setTimeout(async ()=>{
      const code = await sock.requestPairingCode(num);
      console.log('=== CODICE PAIRING: ' + code + ' ===');
    }, 3000); }
  }
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u)=>{
    const { connection, lastDisconnect } = u;
    if(connection === 'close'){
      const r = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if(r) start();
    } else if(connection === 'open'){ console.log('BOT COLLEGATO!'); }
  });
  sock.ev.on('messages.upsert', async ({messages})=>{
    const m = messages[0];
    if(!m.message || m.key.fromMe) return;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
    const from = m.key.remoteJid;
    if(text === '!ping') await sock.sendMessage(from, { text: 'pong! Bot attivo ✅' });
    if(text === '!ciao') await sock.sendMessage(from, { text: 'Ciao! Sono il tuo bot!' });
  });
}
start();
