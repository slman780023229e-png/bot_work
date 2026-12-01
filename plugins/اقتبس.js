let handler  = async (m, { conn}  ) => { 
if (!m.quoted) 
return m.reply('رد على رساله') 
return m.reply(m.quoted.text) 
} 
handler.command =  ['اقتبس'] 
export default handler