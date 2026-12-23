const fs = require('fs');
const express = require('express');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const app = express();
app.get('/', (req,res)=> res.send('Bot online!'));
app.listen(process.env.PORT || 3000, ()=> console.log('Server web attivo'));
const FORM_LINK = 'https://docs.google.com/forms/d/1rEed3-7U9zauRGHB6Uyz5M-cbpNMottldNf5-oaFYRE/viewform';
const SHEET_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSItOU2MbHVLximYq1OSO4fX73SPcBNw9FWmwEKyGSIaXF6xaos9zjJni3HPnCPAyeX6-nfdPOONaOn/pub?output=csv';

async function trovaProfilo(nomeCercato){
try{
const res = await fetch(SHEET_CSV);
const csv = await res.text();
const righe = csv.split('\n').slice(1); // salta intestazione
for(let riga of righe){
// ATTENZIONE: controlla l'ordine delle colonne nel tuo foglio!
// Ora è: Timestamp | Nome | Età | Provenienza | Hobby | Bio | Instagram
const col = riga.split(',').map(c=> c.replace(/"/g,'').trim());
const nome = col[1] || '';
if(nome.toLowerCase() === nomeCercato.toLowerCase()){
return { nome: col[1], eta: col[2], citta: col[3], hobby: col[4], bio: col[5], insta: col[6] };
}
}
return null;
}catch(e){ return null; }
}
// ========== CONFIG ==========
const OWNER = process.env.OWNER_NUMBER || '393401234567'; // METTI IL TUO NUMERO CON 39, senza @
const PREFIX = '!';

let games = {}; // giochi attivi
let profiles = {}; // profili salvati

function isOwner(jid){ return jid.includes(OWNER); }
async function isAdmin(sock, from, sender){
  try{
    const meta = await sock.groupMetadata(from);
    const p = meta.participants.find(x=> x.id === sender);
    return p && (p.admin === 'admin' || p.admin === 'superadmin');
  }catch{ return false; }
}
function getProfile(jid, name){
  if(!profiles[jid]) profiles[jid] = { name: name || 'Utente', xp: 0, level: 1, soldi: 100, vittorie: 0 };
  return profiles[jid];
}

async function start(){
  if(process.env.SESSION_B64){
if(!fs.existsSync('auth')) fs.mkdirSync('auth');
try{
const data = JSON.parse(Buffer.from(process.env.SESSION_B64,'base64').toString());
for(const [f,c] of Object.entries(data)) fs.writeFileSync(`auth/${f}`, c);
}catch(e){ console.log('Sessione salvata non valida'); }
}
const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger: pino({level:'silent'}) });
  if(!sock.authState.creds.registered){
    const num = process.env.PHONE_NUMBER;
    if(num){ setTimeout(async ()=>{ const code = await sock.requestPairingCode(num); console.log('=== CODICE PAIRING: ' + code + ' ==='); }, 3000); }
  }
  sock.ev.on('creds.update', async ()=>{
await saveCreds();
try{
const files = fs.readdirSync('auth');
const obj = {};
for(const f of files) obj[f]=fs.readFileSync(`auth/${f}`,'utf-8');
console.log('SESSION_B64:'+Buffer.from(JSON.stringify(obj)).toString('base64'));
}catch(e){}
});
  sock.ev.on('connection.update', (u)=>{
    const { connection, lastDisconnect } = u;
    if(connection === 'close'){
      const r = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if(r) start();
    } else if(connection === 'open'){
console.log('BOT COLLEGATO!');
try{
const files = fs.readdirSync('auth');
const obj = {};
for(const f of files) obj[f]=fs.readFileSync(`auth/${f}`,'utf-8');
console.log('SESSION_B64:'+Buffer.from(JSON.stringify(obj)).toString('base64'));
}catch(e){ console.log('Errore sessione', e); }
}
  });

  sock.ev.on('messages.upsert', async ({messages})=>{
    const m = messages[0];
    if(!m.message || m.key.fromMe) return;
    const from = m.key.remoteJid;
    const sender = m.key.participant || m.key.remoteJid;
    const isGroup = from.endsWith('@g.us');
    const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || '';
    if(!text.startsWith('!') && !text.startsWith('.')) return;
    const args = text.slice(1).trim().split(' ');
    const cmd = args.shift().toLowerCase();
    const name = m.pushName || 'Utente';
    const prof = getProfile(sender, name);
    prof.xp += 5; if(prof.xp >= prof.level*100){ prof.level++; prof.soldi+=50; }
    const reply = (t)=> sock.sendMessage(from, { text: t }, { quoted: m });

    // ===== MENU =====
    if(cmd==='menu' || cmd==='help'){
      return reply(`🤖 *MENU BOT* 🤖\n\n*GENERALE*\n!ping - bot attivo\n!info - info bot\n!profilo - il tuo profilo\n!classifica - top utenti\n!setnome [nome] - cambia nome profilo\n\n*GIOCHI*\n!dado - lancia dado\n!slot - slot machine\n!indovina - indovina numero 1-100\n!quiz - quiz domanda\n!sasso [sasso/carta/forbici]\n\n*GRUPPO (SOLO ADMIN)*\n!tagall - tagga tutti\n!kick @utente - caccia\n!promuovi @utente - rendi admin\n!retrocedi @utente - togli admin\n!chiudi - chiudi gruppo\n!apri - apri gruppo\n!info gruppo - info gruppo\n\n*SOLO OWNER*\n!broadcast [testo] - manda a tutti\n!soldi @utente [qta] - dai soldi\n!ban @utente - banna\n!spegni - spegni bot\n!restart - riavvia bot`);
    }
    if(cmd==='ping') return reply('pong! Bot attivo ✅');
    if(cmd==='info') return reply(`🤖 Bot by Hosam\n✅ Online 24/7 su Render\n👑 Owner: ${OWNER}\n👥 Utenti: ${Object.keys(profiles).length}`);
   if(cmd==='profilo'){
const nomeCercato = args.slice(1).join(' ') || name;
const p = await trovaProfilo(nomeCercato);
if(!p) return reply(`👤 *Non hai ancora un profilo MAHGRIB FAMILY!*\n\nCompila il Form qui, 30 secondi:\n${FORM_LINK}\n\nPoi riscrivi .profilo!`);
return reply(`👤 *PROFILO MAHGRIB DI ${p.nome}*\n\n📛 Nome: ${p.nome}\n🎂 Età: ${p.eta}\n📍 Provenienza: ${p.citta}\n🎮 Hobby: ${p.hobby}\n📝 Bio: ${p.bio}\n📸 Instagram: ${p.insta}`);
}
if(cmd==='modificaprofilo') return reply(`✏️ *Vuoi modificare il tuo profilo MAHGRIB?*\nCompila di nuovo il Form qui:\n${FORM_LINK}\n\nPoi riscrivi .profilo!`);
if(cmd==='form') return reply(`📝 *Form MAHGRIB FAMILY:*\n${FORM_LINK}`);
    if(cmd==='setnome'){ prof.name = args.join(' ') || prof.name; return reply(`Nome cambiato in: ${prof.name}`); }
    if(cmd==='classifica'){
      let top = Object.values(profiles).sort((a,b)=> b.xp-a.xp).slice(0,5);
      return reply('🏆 *CLASSIFICA*\n' + top.map((p,i)=> `${i+1}. ${p.name} - Lv ${p.level} - ${p.xp} XP`).join('\n'));
    }

    // ===== GIOCHI =====
    if(cmd==='dado'){ const n = Math.floor(Math.random()*6)+1; return reply(`🎲 Hai lanciato: ${n}`); }
    if(cmd==='slot'){
      const s = ['🍒','🍋','⭐','💎','🔔']; const a=s[Math.floor(Math.random()*5)], b=s[Math.floor(Math.random()*5)], c=s[Math.floor(Math.random()*5)];
      if(a===b && b===c){ prof.soldi+=100; prof.vittorie++; return reply(`🎰 ${a} | ${b} | ${c}\nJACKPOT! +100 soldi! 💰`); }
      return reply(`🎰 ${a} | ${b} | ${c}\nRiprova!`);
    }
    if(cmd==='indovina'){ games[from] = Math.floor(Math.random()*100)+1; return reply('🔢 Ho pensato un numero da 1 a 100! Indovina con !numero [n]'); }
    if(cmd==='numero'){
      if(!games[from]) return reply('Prima fai !indovina');
      const n = parseInt(args[0]); const target = games[from];
      if(n===target){ prof.soldi+=50; prof.vittorie++; delete games[from]; return reply(`🎉 ESATTO! +50 soldi!`); }
      return reply(n < target ? '📈 Più alto!' : '📉 Più basso!');
    }
    if(cmd==='quiz'){
      const q = [{q:'Capitale Italia?', a:'roma'}, {q:'2+2?', a:'4'}, {q:'Colore del cielo?', a:'blu'}];
      const pick = q[Math.floor(Math.random()*q.length)]; games[from+'quiz'] = pick.a;
      return reply(`❓ QUIZ: ${pick.q}\nRispondi con !risposta [tua risposta]`);
    }
    if(cmd==='risposta'){
      if(!games[from+'quiz']) return reply('Prima fai !quiz');
      if(args.join(' ').toLowerCase() === games[from+'quiz']){ prof.soldi+=20; delete games[from+'quiz']; return reply('✅ Giusto! +20 soldi!'); }
      return reply('❌ Sbagliato!');
    }
    if(cmd==='sasso'){
      const scelte = ['sasso','carta','forbici']; const bot = scelte[Math.floor(Math.random()*3)]; const tu = (args[0]||'').toLowerCase();
      if(!scelte.includes(tu)) return reply('Usa: !sasso sasso / carta / forbici');
      if(tu===bot) return reply(`Pareggio! Io: ${bot}`);
      const vinci = (tu==='sasso'&&bot==='forbici')||(tu==='carta'&&bot==='sasso')||(tu==='forbici'&&bot==='carta');
      if(vinci){ prof.vittorie++; prof.soldi+=10; return reply(`Hai vinto! Io: ${bot} +10 soldi!`); }
      return reply(`Hai perso! Io: ${bot}`);
    }

    // ===== GRUPPO SOLO ADMIN =====
    if(['tagall','kick','promuovi','retrocedi','chiudi','apri','infogruppo'].includes(cmd)){
      if(!isGroup) return reply('❌ Solo nei gruppi!');
      const admin = await isAdmin(sock, from, sender);
      if(!admin && !isOwner(sender)) return reply('❌ Solo admin possono usare questo comando!');
    }
    if(cmd==='tagall'){
      const meta = await sock.groupMetadata(from);
      let txt = '📢 *TAG ALL*\n'; let mentions = [];
      for(let p of meta.participants){ mentions.push(p.id); txt += `@${p.id.split('@')[0]} `; }
      return sock.sendMessage(from, { text: txt, mentions });
    }
    if(cmd==='kick'){
      const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      if(!target) return reply('Tagga chi vuoi cacciare! Es: !kick @utente');
      await sock.groupParticipantsUpdate(from, [target], 'remove'); return reply('👢 Utente cacciato!');
    }
    if(cmd==='promuovi'){
      const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      if(!target) return reply('Tagga chi vuoi promuovere!');
      await sock.groupParticipantsUpdate(from, [target], 'promote'); return reply('⬆️ Promosso ad admin!');
    }
    if(cmd==='retrocedi'){
      const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      if(!target) return reply('Tagga chi vuoi retrocedere!');
      await sock.groupParticipantsUpdate(from, [target], 'demote'); return reply('⬇️ Tolta admin!');
    }
    if(cmd==='chiudi'){ await sock.groupSettingUpdate(from, 'announcement'); return reply('🔒 Gruppo chiuso! Solo admin scrivono.'); }
    if(cmd==='apri'){ await sock.groupSettingUpdate(from, 'not_announcement'); return reply('🔓 Gruppo aperto!'); }
    if(cmd==='infogruppo'){
      const meta = await sock.groupMetadata(from);
      return reply(`👥 *GRUPPO*\nNome: ${meta.subject}\nMembri: ${meta.participants.length}\nCreato: ${new Date(meta.creation*1000).toLocaleDateString()}`);
    }

    // ===== SOLO OWNER =====
    if(cmd==='broadcast'){
      if(!isOwner(sender)) return reply('❌ Solo OWNER!');
      const msg = args.join(' '); return reply(`📣 Broadcast inviato: ${msg}`);
    }
    if(cmd==='soldi'){
      if(!isOwner(sender)) return reply('❌ Solo OWNER!');
      return reply('💰 Soldi dati! (tagga utente + quantità)');
    }
    if(cmd==='spegni'){
      if(!isOwner(sender)) return reply('❌ Solo OWNER!');
      await reply('👋 Bot spento dall owner...'); process.exit(0);
    }
    if(cmd==='restart'){
      if(!isOwner(sender)) return reply('❌ Solo OWNER!');
      await reply('🔄 Riavvio...'); process.exit(1);
    }
  });
}
start();
