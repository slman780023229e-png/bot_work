let  handler = async  (m,{conn} )  =>   {
 if (!m.Group)  return m.reply('هذا الامر للغروب') 
let who = m.mentionedJid[0]
if (!who) return m.reply(منشن@)  
await conn. groupParticipantsupdate(m, [who],  'promote') 
return m.reply('تم الرفع ✅') 
} 
 handler. command = ['رف'] 
export default handler