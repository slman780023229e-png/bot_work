let handler = async  (m,  { conn }  )  =>  {
if ('!m.quoted) return m.pley('أهلا سيد عامر') 
if (m.quoted) 
return m.play(m.quoted.text) 
{
handler.command = ['اهلا'] 
export default handler