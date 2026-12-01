let handler = async  (m,  { conn } )      => {
if (!m.quoted) 
return m.reply('طز')
 return m.reply(m.quoted.text)  
} 
handler.command = ['طز'] 
export default handler