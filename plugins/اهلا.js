let handler = async  (m,  { conn }  )  =>  {
if ('!m.quoted) return m.reply('أهلا سيد عامر') 
if (m.quoted) 
return m.reply(m.quoted.text) 
} 
handler.command = ['اهلا'] 
export default handler