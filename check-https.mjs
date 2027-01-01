import {connect} from 'node:tls'
const host = 'ai.engroveaudio.com'
const client = connect({host,servername:host,port:443,rejectUnauthorized:true},()=>{
  console.log('Verified TLS certificate and hostname for',host,'using',client.getProtocol())
  client.end()
})
client.setTimeout(12000,()=>client.destroy(new Error('TLS check timed out')))
client.on('error',e=>{ console.error(e.message); process.exitCode=1 })
