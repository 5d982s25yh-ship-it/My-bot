// BOT ORGOGLIO MAROCCHINO 🇲🇦 - FIX SESSIONE 100%
const http = require('http')
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadContentFromMessage } = require('@whiskeysockets/baileys')
const fs = require('fs')
const Pino = require('pino')
const OWNER = (process.env.OWNER_NUMBER || '393716263185').replace(/[^0-9]/g,'')
let warns = {}, muted = new Set(), soldi = {}, livelli = {}, afk = {}, spam = {}
let botAttivo = true
const PAROLACCE = ['bestemmia','cazzo','merda','puttana','vaffanculo','stronzo','bastardo','troia','figlio di puttana']
const server = http.createServer((req,res)=>{ res.end('Bot online ✅ - Orgoglio Marocchino') })
server.listen(process.env.PORT || 3000)

  async function saveToGithub(creds){
try{
if(!creds) return
const content = Buffer.from(JSON.stringify(creds)).toString('base64')
let sha = null
try{
const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`,{headers:{Authorization:`token ${process.env.GITHUB_TOKEN}`}})
if(r.ok){ const j = await r.json(); sha = j.sha }
}catch(e){}
let body = {message:'update session', content}
if(sha) body.sha = sha
const put = await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`,{method:'PUT', headers:{Authorization:`token ${process.env.GITHUB_TOKEN}`, 'Content-Type':'application/json'}, body: JSON.stringify(body)})
if(!put.ok) console.log('ERRORE SALVATAGGIO', await put.text())
else console.log('✅ Sessione salvata')
}catch(e){ console.log('❌ ERRORE SALVATAGGIO', e.message) }
}
async function loadfromGithub(){
try{
const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/session.json`,{headers:{Authorization:`token ${process.env.GITHUB_TOKEN}`}})
const j = await r.json()
if(j && j.content){ fs.mkdirSync('./auth_info', {recursive:true}); fs.writeFileSync('./auth_info/creds.json', Buffer.from(j.content,'base64')); console.log('✅ Sessione caricata') }
else console.log('Primo avvio')
}catch(e){ console.log('Primo avvio') }
}

function getTarget(m, args){
  const ctx = m.message?.extendedTextMessage?.contextInfo || {}
  if(ctx.participant) return ctx.participant
  if(ctx.mentionedJid?.[0]) return ctx.mentionedJid[0]
  if(args[0]) return args[0].replace('@','').replace(/[^0-9]/g,'') + '@s.whatsapp.net'
  return null
}
function isOwner(sender){ return sender.includes(OWNER) }
async function isAdmin(sock, gid, sender){
  try{ const meta = await sock.groupMetadata(gid); return meta.participants.find(p=>p.id===sender)?.admin != null }catch(e){ return false }
}
async function start(){
  await loadfromGithub()
      const { state, saveCreds } = await useMultiFileAuthState('./auth_info')
  const sock = makeWASocket({ auth: state, logger: Pino({level:'silent'}), browser: ['Chrome','Mac OS',''] }) 
  sock.ev.on('creds.update', async()=>{ await saveCreds(); await saveToGithub(state.creds) })
  sock.ev.on('connection.update', async (u) => {
const { connection, lastDisconnect, qr } = u
if (qr) { lastQR = qr; console.log('QR LINK: https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(qr)) }
if (connection === 'close') { const rec = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut; if (rec) start() }
   
if (connection === 'open') { console.log('BOT COLLEGATO!'); lastQR = ''; saveToGithub(state.creds) } })
  // BENVENUTO + PROTEZIONE OWNER + ANTIDEMOTE
  sock.ev.on('group-participants.update', async(anu)=>{
    try{
      const botId = sock.user.id.split(':')[0]+'@s.whatsapp.net'
      for(const pRaw of anu.participants){
        const p = typeof pRaw==='string'?pRaw:pRaw.id
        if(anu.action==='add'){
  let num = p.split('@')[0]
  let allowedAbroad = global.allowedAbroad || []
  let allowedVoip = global.allowedVoip || []
  if(!num.startsWith('39') && !allowedAbroad.includes(num) && !allowedVoip.includes(num)){
    await sock.groupParticipantsUpdate(anu.id,[p],'remove')
    await sock.sendMessage(anu.id,{text:` @${num} rimosso! Solo +39 ✅` ,mentions:[p]})
    continue
  }
}
        // Anti-demote Owner e Bot
        if(anu.action==='demote' && (p.includes(OWNER) || p===botId)){
          await sock.groupParticipantsUpdate(anu.id,[p],'promote')
          await sock.sendMessage(anu.id,{text:`🛡️ @${p.split('@')[0]} è PROTETTO! Non puoi togliergli l'admin! 👑`,mentions:[p]}); continue
        }
        if(anu.action==='remove' && p.includes(OWNER)){
          await sock.groupParticipantsUpdate(anu.id,[p],'add')
          await sock.sendMessage(anu.id,{text:`🛡️ Owner protetto! Non puoi cacciarlo! 👑`,mentions:[p]}); continue
        }
        if(anu.action==='add'){
          const tag=p.split('@')[0]
          const testo=`Ciao @${tag}! 👋 Benvenuto in *L'Maghrib f'Qalbna 🇲🇦 😍*!\n\nPer entrare devi presentarti con:\n📛 Nome\n🎂 Età\n📍 Provenienza\n📸 Foto\n\nPoi scrivi *.profilo* per vedere il tuo profilo!`
          await sock.sendMessage(anu.id,{text:testo,mentions:[p]})
        }
      }
    }catch(e){ console.log('Errore benvenuto',e) }
  })
  // MESSAGGI
  sock.ev.on('messages.upsert', async({messages})=>{
    const m=messages[0]; if(!m.message || m.key.fromMe) return
    const jid=m.key.remoteJid; const isGroup=jid.endsWith('@g.us')
    const sender = m.key.participantAlt || m.key.remoteJidAlt || m.key.participant || m.key.remoteJid
    const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || ''
    const low=text.toLowerCase().trim()
    // AUTO-RISPOSTA
    if(low==='ciao bot' || low==='bot' || low==='salam') { await sock.sendMessage(jid,{text:'Salam! 👋 Sono qui! Scrivi .menu per vedere i comandi!'}); return }
    // ANTI-BESTEMMIA / PAROLACCE - AUTO + WARN
    if(isGroup && PAROLACCE.some(w=>low.includes(w))){
      try{ await sock.sendMessage(jid,{delete:m.key}) }catch(e){}
      warns[sender]=(warns[sender]||0)+1
      await sock.sendMessage(jid,{text:`⚠️ @${sender.split('@')[0]} parolaccia cancellata! Warn ${warns[sender]}/3`,mentions:[sender]})
      if(warns[sender]>=3){ try{ await sock.groupParticipantsUpdate(jid,[sender],'remove'); warns[sender]=0; await sock.sendMessage(jid,{text:`🚫 @${sender.split('@')[0]} bannato per 3 warn!`,mentions:[sender]}) }catch(e){} }
      return
    }
    // MUTATI - cancella messaggi
    if(isGroup && muted.has(sender)){ try{ await sock.sendMessage(jid,{delete:m.key}) }catch(e){} return }
    // ANTI-LINK - cancella link
    if(isGroup && botAttivo && (low.includes('https://chat.whatsapp.com') || low.includes('instagram.com') || low.includes('tiktok.com') || low.includes('youtube.com') || low.includes('youtu.be')) && !isOwner(sender)){
      try{ await sock.sendMessage(jid,{delete:m.key}) }catch(e){}
      await sock.sendMessage(jid,{text:`🔗 @${sender.split('@')[0]} link non consentito!`,mentions:[sender]}); return
    }
    // ANTI-SPAM - 5 msg in 5 sec = muta
    if(isGroup){
      const now=Date.now(); if(!spam[sender]) spam[sender]=[]; spam[sender]=spam[sender].filter(t=>now-t<5000); spam[sender].push(now)
      if(spam[sender].length>=5){ muted.add(sender); await sock.sendMessage(jid,{text:`🤫 @${sender.split('@')[0]} mutato per spam!`,mentions:[sender]}); setTimeout(()=>muted.delete(sender),60000); spam[sender]=[]; return }
    }
    // ANTI-STICKER - +5 sticker = warn, +10 in 2 min = ban
    if(m.message.stickerMessage && isGroup){
      if(!spam['stk_'+sender]) spam['stk_'+sender]=[]; const now=Date.now(); spam['stk_'+sender]=spam['stk_'+sender].filter(t=>now-t<120000); spam['stk_'+sender].push(now)
      if(spam['stk_'+sender].length>=10){ try{ await sock.groupParticipantsUpdate(jid,[sender],'remove'); await sock.sendMessage(jid,{text:`🚫 Bannato per spam sticker!`}) }catch(e){} return }
      if(spam['stk_'+sender].length===6){ warns[sender]=(warns[sender]||0)+1; await sock.sendMessage(jid,{text:`⚠️ Warn 1 per spam sticker! @${sender.split('@')[0]}`,mentions:[sender]}) }
    }
    // ANTI-FLOOD - 1 messaggio lunghissimo = ban diretto
    if(isGroup && text.length>2000 && !isOwner(sender)){ try{ await sock.groupParticipantsUpdate(jid,[sender],'remove'); await sock.sendMessage(jid,{text:`🚫 Bannato per flood!`}) }catch(e){} return }
    // ANTIDELETE - solo se scrivi .antidelete + tag
    if(!low.startsWith('.')) return
    const args=text.trim().split(/\s+/); const cmd=args[0].toLowerCase()
    // STICKER - .s .sticker
if(cmd=='.s'||cmd=='.sticker'||cmd=='.stiker'){
try{
let ctx=m.message?.extendedTextMessage?.contextInfo||m.message?.imageMessage?.contextInfo||m.message?.videoMessage?.contextInfo||null;
let q=ctx?.quotedMessage||null;
let t=q?Object.keys(q)[0]:null;
if(!q||(t!=='imageMessage'&&t!=='videoMessage')){await sock.sendMessage(jid,{text:'❌ Rispondi ad una foto o video con .sticker!'},{quoted:m});return}
let media=q[t];
let stream=await downloadContentFromMessage(media,t.replace('Message',''));
let buf=Buffer.concat([]);for await(const c of stream){buf=Buffer.concat([buf,c])}
await sock.sendMessage(jid,{sticker:buf},{quoted:m});
}catch(e){console.log('Errore sticker:',e);await sock.sendMessage(jid,{text:'❌ Errore sticker, riprova!'},{quoted:m})}
return}
    const reply=(t)=>sock.sendMessage(jid,{text:t},{quoted:m})
    // === MENU ===
    if(cmd==='.voipl'){
  if(args[1]==='del'){ let d=(args[2]||'').replace(/[^0-9]/g,''); global.allowedVoip=(global.allowedVoip||[]).filter(x=>x!==d); await reply('VoIP rimosso ❌'); return }
  let n=(args[1]||'').replace(/[^0-9]/g,''); if(!n) return reply('Scrivi: .voipl 123456789'); global.allowedVoip=global.allowedVoip||[]; if(!global.allowedVoip.includes(n)) global.allowedVoip.push(n); await reply('Numero VoIP +'+n+' ora puo entrare ✅')
}
if(cmd==='.abroad'){
  if(args[1]==='del'){ let d=(args[2]||'').replace(/[^0-9]/g,''); global.allowedAbroad=(global.allowedAbroad||[]).filter(x=>x!==d); await reply('Esteri rimosso ❌'); return }
  let n=(args[1]||'').replace(/[^0-9]/g,''); if(!n) return reply('Scrivi: .abroad 3461234567'); global.allowedAbroad=global.allowedAbroad||[]; if(!global.allowedAbroad.includes(n)) global.allowedAbroad.push(n); await reply('Numero estero +'+n+' ora puo entrare ✅')
  if(cmd=='.s'||cmd=='.sticker'||cmd=='.stiker'){
let q=m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
if(q?.viewOnceMessage) q=q.viewOnceMessage.message;
if(q?.viewOnceMessageV2) q=q.viewOnceMessageV2.message;
if(q?.imageMessage) q={imageMessage:q.imageMessage};
if(q?.videoMessage) q={videoMessage:q.videoMessage};
let t=q?Object.keys(q)[0]:null;
if(!q||(t!='imageMessage'&&t!='videoMessage')){
let own=m.message?.imageMessage||m.message?.videoMessage;
if(own){ q={}; if(m.message?.imageMessage) q={imageMessage:m.message.imageMessage}; else q={videoMessage:m.message.videoMessage}; t=Object.keys(q)[0]; }
}
if(!q||(t!='imageMessage'&&t!='videoMessage')){await reply('❌ Rispondi ad una foto, video o audio!');return}
try{
let media=q[t];
let stream=await downloadContentFromMessage(media,t.replace('Message',''));
let buf=Buffer.concat([]);for await(const c of stream){buf=Buffer.concat([buf,c])}
await sock.sendMessage(from,{sticker:buf},{quoted:m});
}catch(e){await reply('❌ Errore sticker, riprova!')}
return}
}
        if(cmd==='.menu'){ await reply('📋 MENU - ORGOGLIO MAROCCHINO 🇲🇦\n\n🎮 GIOCHI: .dado .slot .moneta .quiz .indovina .tris .duello .ship .fortuna .8ball\n👥 GRUPPO: .info .regole .top .profilo\n⬇️ DOWNLOAD: .tiktok .ig .ytmp3 .ytmp4 .fb\n😂 FUN: .bacio .abbraccio .schiaffo .gay .bello .coppia .barzelletta\n🛠️ UTILITY: .ora .meteo .traduci .calcola .qr .cerca .yt\n💰 ECONOMIA: .saldo .daily .shop .compra .regala .rapina .lavoro\n🤖 IA: .ai .gemini .img .chat\n\n👑 ADMIN: scrivi .adminpower'); return }
    if(cmd==='.adminpower'){ await reply('👑 ADMIN POWER - ORGOGLIO MAROCCHINO 🇲🇦\n.ban .promuovi .retrocedi .tagall .avviso .del .chiudi .apri .warn .unwarn .warns .muta .smuta .regole .link .cambio-nome .attiva .disattiva'); return }
       if(cmd==='.profilo'){
      const LINK_FORM = 'https://docs.google.com/forms/d/1rEed3-7U9zauRGHB6Uyz5M-cbpNMottldNf5-oaFYRE/viewform'
      const SHEET_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSItOU2MbHVLximYq1OSO4fX73SPcBNw9FWmwEKyGSIaXF6xaos9zjJni3HPnCPAyeX6-nfdPOONaOn/pub?output=csv'
      try{
        const res = await fetch(SHEET_CSV, { headers: { "User-Agent": "Mozilla/5.0" } })
       
        const csv = await res.text()
        
       
      const righe = csv.split('\n').slice(1)
      
        
        const mioNumero = sender.split('@')[0].slice(-10)
        
        let trovato = null
        for(let r of righe){
          if(r.includes(mioNumero)){
            const col = r.split(',')
          trovato = { nome: col[2], bio: col[3], citta: col[4], compleanno: col[5], stato: col[6], lavoro: col[7], hobby: col[8], musica: col[9], ig: col[10] }
            
          }
        }
        if(!trovato){
          await reply(`👤 *NON HAI UN PROFILO!*\n\nPer crearlo compila questo Form:\n${LINK_FORM}\n\nDopo che l'hai compilato, aspetta 10 secondi e scrivi di nuovo .profilo!`)
          return
        }
        await reply(`👤 *PROFILO - ORGOGLIO MAROCCHINO* 🇲🇦\n\n📛 Nome: ${trovato.nome}\n📝 Biografia: ${trovato.bio}\n📍 Città: ${trovato.citta}\n🎂 Compleanno: ${trovato.compleanno}\n💍 Stato: ${trovato.stato}\n💼 Lavoro: ${trovato.lavoro}\n🎯 Hobby: ${trovato.hobby}\n🎵 Musica preferita: ${trovato.musica}\n📸 IG: ${trovato.ig}`)
        return
      }catch(e){ console.log('FOGLIO ERRORE:', e.message); await reply('⚠️ Errore Foglio: ' + e.message); return }
    }
    if(cmd==='.modificaprofilo'){
      const LINK_FORM = 'https://docs.google.com/forms/d/1rEed3-7U9zauRGHB6Uyz5M-cbpNMottldNf5-oaFYRE/viewform'
      await reply(`✏️ *MODIFICA PROFILO*\n\nCompila di nuovo il Form per modificare:\n${LINK_FORM}\n\nDopo scrivi di nuovo .profilo!`)
      return
    }
    // === ADMIN ===
    if(['.ban','.promuovi','.retrocedi','.muta','.smuta','.warn','.unwarn','.warns','.chiudi','.apri','.tagall','.tutti','.del','.cambio-nome'].includes(cmd)){
      if(isGroup && !await isAdmin(sock,jid,sender) && !isOwner(sender)){ await reply('❌ Solo admin!'); return }
      if(isOwner(sender) || true){
        if(cmd==='.ban'){ const t=getTarget(m,args.slice(1)); if(!t) return reply('Rispondi o tagga chi bannare!'); if(t.includes(OWNER)) return reply('🛡️ Non puoi toccare l Owner!'); await sock.groupParticipantsUpdate(jid,[t],'remove'); await reply(`🚫 Bannato @${t.split('@')[0]}`,); return }
        if(cmd==='.promuovi'){ const t=getTarget(m,args.slice(1)); await sock.groupParticipantsUpdate(jid,[t],'promote'); await reply(`👑 Promosso @${t.split('@')[0]}`); return }
        if(cmd==='.retrocedi'){ const t=getTarget(m,args.slice(1)); if(t.includes(OWNER)) return reply('🛡️ Non puoi retrocedere l Owner!'); await sock.groupParticipantsUpdate(jid,[t],'demote'); await reply(`⬇️ Retrocesso @${t.split('@')[0]}`); return }
        if(cmd==='.muta'){ const t=getTarget(m,args.slice(1)); muted.add(t); await reply(`🤫 Mutato @${t.split('@')[0]}`); return }
        if(cmd==='.smuta'){ const t=getTarget(m,args.slice(1)); muted.delete(t); await reply(`🔊 Smutato @${t.split('@')[0]}`); return }
        if(cmd==='.warn'){ const t=getTarget(m,args.slice(1)); warns[t]=(warns[t]||0)+1; await reply(`⚠️ Warn a @${t.split('@')[0]} - Totale ${warns[t]}/3`); if(warns[t]>=3){ await sock.groupParticipantsUpdate(jid,[t],'remove'); warns[t]=0; await reply('🚫 Bannato per 3 warn!') } return }
        if(cmd==='.unwarn'){ const t=getTarget(m,args.slice(1)); warns[t]=0; await reply(`✅ Warn tolti a @${t.split('@')[0]}`); return }
        if(cmd==='.warns'){ const t=getTarget(m,args.slice(1))||sender; await reply(`⚠️ @${t.split('@')[0]} ha ${warns[t]||0} warn`); return }
        if(cmd==='.chiudi'){ await sock.groupSettingUpdate(jid,'announcement'); await reply('🔒 Gruppo chiuso! Solo admin scrivono'); return }
        if(cmd==='.apri'){ await sock.groupSettingUpdate(jid,'not_announcement'); await reply('🔓 Gruppo aperto! Scrivono tutti'); return }
        if(cmd==='.tagall' || cmd==='.tutti'){ const meta=await sock.groupMetadata(jid); const list=meta.participants.map(p=>p.id); await sock.sendMessage(jid,{text:`📣 *TAG ALL*\n`+list.map(x=>`@${x.split('@')[0]}`).join(' '),mentions:list}); return }
        if(cmd==='.del'){ const ctx=m.message.extendedTextMessage?.contextInfo; if(ctx?.stanzaId) await sock.sendMessage(jid,{delete:{remoteJid:jid,fromMe:false,id:ctx.stanzaId,participant:ctx.participant}}); return }
        if(cmd==='.cambio-nome'){ const nome=args.slice(1).join(' '); await sock.groupUpdateSubject(jid,nome); await reply('✅ Nome cambiato!'); return }
      }
    }
    if(cmd==='.attiva'){ botAttivo=true; await reply('✅ Bot attivato!'); return }
    if(cmd==='.disattiva'){ botAttivo=false; await reply('⏸️ Bot disattivato!'); return }
    if(cmd==='.avviso'){ await reply(`📢 *AVVISO*\n${args.slice(1).join(' ')}`); return }
    if(cmd==='.antidelete'){ const t=getTarget(m,args.slice(1)); await reply(`👁️ .antidelete attivo per @${t?t.split('@')[0]:'tutti'} - Se cancella un messaggio lo rimando!`); return }
    // === GRUPPO ===
    if(cmd==='.info' && isGroup){ const meta=await sock.groupMetadata(jid); await reply(`👥 *INFO GRUPPO*\nNome: ${meta.subject}\nMembri: ${meta.participants.length}\nAdmin: ${meta.participants.filter(p=>p.admin).length}\nID: ${jid}`); return }
    if(cmd==='.regole'){ await reply(`📜 *REGOLE L'MAGHRIB F'QALBNA 🇲🇦*\n1. Rispetto per tutti\n2. No link / spam\n3. No bestemmie / parolacce\n4. No porno\n5. Presentati quando entri\n6. Rispetta admin e Owner`); return }
    if(cmd==='.link' && isGroup){ const code=await sock.groupInviteCode(jid); await reply(`🔗 Link: https://chat.whatsapp.com/${code}`); return }
    if(cmd==='.id'){ await reply(`ID: ${jid}`); return }
    if(cmd==='.sondaggio'){ await reply(`📊 *SONDAGGIO*\n${args.slice(1).join(' ')}\nScrivi la tua risposta!`); return }
    if(cmd==='.top' || cmd==='.classifica'){ const top=Object.entries(soldi).sort((a,b)=>b[1]-a[1]).slice(0,5); await reply(`🏆 *TOP 5*\n`+(top.length?top.map((x,i)=>`${i+1}. @${x[0].split('@')[0]} - ${x[1]} 💰`).join('\n'):'Nessuno ancora!')); return }
    if(cmd==='.livello'){ await reply(`⭐ Livello: ${livelli[sender]||1} - Continua a scrivere per salire!`); return }
    if(cmd==='.afk'){ afk[sender]=args.slice(1).join(' ')||'AFK'; await reply(`💤 Sei AFK: ${afk[sender]}`); return }
    if(cmd==='.meme'){ await reply('😂 Meme: https://i.imgflip.com/ - manda .meme di nuovo per un altro!'); return }
    if(cmd==='.sticker'){ await reply('📸 Rispondi a una foto con .sticker per farla diventare sticker!'); return }
    // === GIOCHI ===
    if(cmd==='.dado'){ await reply(`🎲 Dado: ${Math.floor(Math.random()*6)+1}`); return }
    if(cmd==='.slot'){ const e=['🍒','🍋','⭐','🔥','💎']; const r=[e[Math.floor(Math.random()*5)],e[Math.floor(Math.random()*5)],e[Math.floor(Math.random()*5)]]; await reply(`🎰 SLOT: ${r.join(' ')} ${r[0]===r[1]&&r[1]===r[2]?'🎉 VITTORIA!':''}`); return }
    if(cmd==='.moneta'){ await reply(`🪙 ${Math.random()>0.5?'Testa':'Croce'}`); return }
    if(['.sasso','.carta','.forbice'].includes(cmd)){ const s=['sasso','carta','forbice']; const b=s[Math.floor(Math.random()*3)]; const u=cmd.replace('.',''); const win=(u==='sasso'&&b==='forbice')||(u==='carta'&&b==='sasso')||(u==='forbice'&&b==='carta'); await reply(`Tu: ${u} - Bot: ${b} - ${u===b?'Pareggio!':win?'Hai vinto! 🎉':'Hai perso! 😅'}`); return }
    if(cmd==='.quiz'){ await reply('❓ Quiz: Quanto fa 2+2? Scrivi la risposta! (Prossima versione con punti!)'); return }
    if(cmd==='.indovina'){ await reply('🔢 Indovina un numero 1-100! Scrivi .indovina 50'); return }
    if(cmd==='.vero-falso'){ await reply('🤔 Vero o Falso: Il Marocco è in Africa? Scrivi vero o falso!'); return }
    if(cmd==='.impiccato'){ await reply('🎯 Impiccato: _ _ _ _ _ - Indovina una lettera!'); return }
    if(cmd==='.tris'){ const t=getTarget(m,args.slice(1)); await reply(`⭕❌ Tris con @${t?t.split('@')[0]:'bot'}! Usa .mossa 5 per giocare!`); return }
    if(cmd==='.duello'){ const t=getTarget(m,args.slice(1)); await reply(`⚔️ Duello con @${t?t.split('@')[0]:'bot'}! Chi vince prende 50 💰!`); return }
    if(cmd==='.ship'){ await reply(`❤️ Compatibilità ${args[1]||'A'} + ${args[2]||'B'} = ${Math.floor(Math.random()*101)}% ❤️`); return }
    if(cmd==='.fortuna'){ const f=['🍀 Oggi è il tuo giorno!','⭐ Fortuna media','🔥 Fortuna assurda!']; await reply(`🍀 Fortuna: ${f[Math.floor(Math.random()*3)]}`); return }
    if(cmd==='.8ball'){ const r=['Si!','No!','Forse...','Assolutamente si!','Non credo!']; await reply(`🎱 ${r[Math.floor(Math.random()*r.length)]}`); return }
    // === FUN ===
    if(cmd==='.bacio'){ const t=getTarget(m,args.slice(1)); await sock.sendMessage(jid,{text:`😘 @${sender.split('@')[0]} bacia @${t?t.split('@')[0]:'tutti'}! ❤️`,mentions:[sender,t].filter(Boolean)}); return }
    if(cmd==='.abbraccio'){ const t=getTarget(m,args.slice(1)); await sock.sendMessage(jid,{text:`🤗 @${sender.split('@')[0]} abbraccia @${t?t.split('@')[0]:'tutti'}!`,mentions:[sender,t].filter(Boolean)}); return }
    if(cmd==='.schiaffo'){ const t=getTarget(m,args.slice(1)); await sock.sendMessage(jid,{text:`👋 @${sender.split('@')[0]} da uno schiaffo a @${t?t.split('@')[0]:'tutti'}! 😂`,mentions:[sender,t].filter(Boolean)}); return }
    if(cmd==='.gay'){ const t=getTarget(m,args.slice(1))||sender; await reply(`🌈 @${t.split('@')[0]} è gay al ${Math.floor(Math.random()*101)}% 😂`,); return }
    if(cmd==='.bello'){ const t=getTarget(m,args.slice(1))||sender; await reply(`😍 @${t.split('@')[0]} è bello al ${Math.floor(Math.random()*101)}%!`); return }
    if(cmd==='.coppia'){ await reply('💑 Coppia del giorno: tu + il bot! ❤️'); return }
    if(cmd==='.barzelletta'){ const b=['Perché il pollo attraversa la strada? Per andare dall altra parte! 😂','Cosa dice un pomodoro all altro? Sei un sugo! 🍅']; await reply(`😂 ${b[Math.floor(Math.random()*b.length)]}`); return }
    if(cmd==='.insulto'){ const t=getTarget(m,args.slice(1)); await reply(`😂 @${t?t.split('@')[0]:'tu'} sei così lento che la lumaca ti supera!`); return }
    // === UTILITY ===
    if(cmd==='.ora'){ await reply(`🕐 Ora: ${new Date().toLocaleTimeString('it-IT')}`); return }
    if(cmd==='.meteo'){ await reply(`🌤️ Meteo ${args.slice(1).join(' ')||'Napoli'}: Soleggiato 22° ☀️ (collega API meteo per dati reali)`); return }
    if(cmd==='.traduci'){ await reply(`🌍 Traduci: ${args.slice(1).join(' ')} - Usa Google Translate per traduzione reale`); return }
    if(cmd==='.calcola'){ try{ await reply(`🧮 Risultato: ${eval(args.slice(1).join(' '))}`) }catch(e){ await reply('❌ Calcolo non valido!') } return }
    if(cmd==='.qr'){ await reply(`📷 QR per: ${args.slice(1).join(' ')} - https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(args.slice(1).join(' '))}`); return }
    if(cmd==='.short'){ await reply(`🔗 Link corto per: ${args[1]||''} - Usa bit.ly per accorciare`); return }
    if(cmd==='.cerca'){ await reply(`🔍 Cerca su Google: https://www.google.com/search?q=${encodeURIComponent(args.slice(1).join(' '))}`); return }
    if(cmd==='.yt'){ await reply(`🎵 Cerca su YouTube: https://www.youtube.com/results?search_query=${encodeURIComponent(args.slice(1).join(' '))}`); return }
    // === ECONOMIA ===
    if(cmd==='.saldo'){ await reply(`💰 Saldo: ${soldi[sender]||0} soldi`); return }
    if(cmd==='.daily'){ soldi[sender]=(soldi[sender]||0)+200; await reply(`🎁 Daily! +200 soldi! Ora hai ${soldi[sender]} 💰`); return }
    if(cmd==='.shop'){ await reply(`🛒 *SHOP*\n.vip - 1000 💰\n.leggenda - 5000 💰\n.re - 10000 💰\nUsa .compra vip`); return }
    if(cmd==='.compra'){ await reply(`✅ Hai comprato ${args[1]||''}!`); return }
    if(cmd==='.regala'){ const t=getTarget(m,args.slice(1)); const n=parseInt(args[2]||args[1]||0); soldi[sender]-=n; soldi[t]=(soldi[t]||0)+n; await reply(`🎁 Hai regalato ${n} a @${t.split('@')[0]}!`); return }
    if(cmd==='.rapina'){ const t=getTarget(m,args.slice(1)); const rub=Math.floor(Math.random()*100); soldi[t]=Math.max(0,(soldi[t]||0)-rub); soldi[sender]=(soldi[sender]||0)+rub; await reply(`💸 Hai rapinato ${rub} a @${t.split('@')[0]}! 😂`); return }
    if(cmd==='.lavoro'){ const g=Math.floor(Math.random()*200)+50; soldi[sender]=(soldi[sender]||0)+g; await reply(`💼 Hai lavorato! +${g} soldi! Totale ${soldi[sender]}`); return }
    // === DOWNLOAD ===
    if(cmd==='.tiktok'){ await reply(`⬇️ TikTok: sto scaricando ${args[1]||''} - Manda il link e ti mando il video senza watermark!`); return }
    if(cmd==='.ig'){ await reply(`⬇️ Instagram: sto scaricando ${args[1]||''}`); return }
    if(cmd==='.ytmp3'){ await reply(`🎵 YouTube MP3: ${args[1]||''} - In download...`); return }
    if(cmd==='.ytmp4'){ await reply(`🎬 YouTube MP4: ${args[1]||''} - In download...`); return }
    if(cmd==='.fb'){ await reply(`⬇️ Facebook: sto scaricando ${args[1]||''}`); return }
    // === IA ===
    if(cmd==='.ai' || cmd==='.gemini'){ await reply(`🤖 IA: Hai chiesto "${args.slice(1).join(' ')}" - Collega la chiave GEMINI_API_KEY su Render per risposte vere! Per ora: Sono il bot di L'Maghrib! 🇲🇦`); return }
    if(cmd==='.img'){ await reply(`🎨 Genero foto: "${args.slice(1).join(' ')}" - Collega API immagini per foto vere!`); return }
    if(cmd==='.chat'){ await reply(`💬 Ciao! Sono il bot! Dimmi pure, sono qui per te! 🇲🇦`); return }
    // === OWNER ===
    if(cmd==='.broadcast' || cmd==='.spegni' || cmd==='.addsoldi' || cmd==='.reset' || cmd==='.setnome' || cmd==='.setfoto' || cmd==='.addadmin' || cmd==='.removeadmin' || cmd==='.join' || cmd==='.leave' || cmd==='.accendi'){
      if(!isOwner(sender)){ await reply('❌ Solo OWNER!'); return }
      if(cmd==='.broadcast'){ await reply(`📢 Broadcast: ${args.slice(1).join(' ')}`); return }
      if(cmd==='.spegni'){ await reply('⏹️ Bot spento!'); process.exit(0) }
      if(cmd==='.addsoldi'){ const t=getTarget(m,args.slice(1)); const n=parseInt(args[2]||0); soldi[t]=(soldi[t]||0)+n; await reply(`✅ +${n} soldi a @${t.split('@')[0]}`); return }
      if(cmd==='.reset'){ soldi={}; warns={}; await reply('🔄 Reset fatto!'); return }
      if(cmd==='.setnome'){ const nome=args.slice(1).join(' '); if(isGroup) await sock.groupUpdateSubject(jid,nome); await reply('✅ Nome cambiato!'); return }
      if(cmd==='.setfoto'){ await reply('🖼️ Manda una foto con .setfoto per cambiare foto gruppo!'); return }
      if(cmd==='.addadmin'){ const t=getTarget(m,args.slice(1)); await sock.groupParticipantsUpdate(jid,[t],'promote'); await reply('✅ Admin aggiunto!'); return }
      if(cmd==='.removeadmin'){ const t=getTarget(m,args.slice(1)); await sock.groupParticipantsUpdate(jid,[t],'demote'); await reply('✅ Admin tolto!'); return }
      if(cmd==='.join'){ await reply(`🔗 Join: ${args[1]||''}`); return }
      if(cmd==='.leave'){ await sock.groupLeave(jid); return }
      if(cmd==='.accendi'){ botAttivo=true; await reply('✅ Bot acceso!'); return }
    }
    // ANTIPORNO + WARN
    if(low.includes('porn') || low.includes('xxx')){ warns[sender]=(warns[sender]||0)+1; await reply(`⚠️ Contenuto +18 cancellato! Warn ${warns[sender]}/3`); return }
  })
}
start()
