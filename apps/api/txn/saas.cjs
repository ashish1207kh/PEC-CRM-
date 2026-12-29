const assert=require('node:assert/strict')
async function call(path,body,token,status=body?201:200,method=body?'POST':'GET'){
const r=await fetch('http://127.0.0.1:3001/api/v1/'+path,{method,headers:{'content-type':'application/json','x-client-type':'mobile',authorization:'Bearer '+token},body:JSON.stringify(body)})
const data=await r.json()
assert.equal(r.status,status,path+' '+r.status+' '+(r.ok?'unexpected success':data.message))
return data}
;(async()=>{
const password='Aa9'+process.env.QA_PASS,email='testadmin@example.invalid'
const owner=(await call('auth/login',{institutionCode:'QATEST',email:'platform_owner@example.invalid',password:process.env.QA_PASS})).accessToken
const ids=new Set()
for(const code of ['RED01','BLUE01']){
const d={name:'College '+code,admin:'Test Admin',email,code,color:code==='RED01'?'#981A1E':'#102030',logo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='}
const {token}=await call('colleges',d,owner)
await call('colleges',d,owner,409)
assert.equal((await call('colleges/brand/'+code)).color,d.color)
assert.equal((await call('colleges/brand/'+code)).logo,d.logo)
const activate={institutionCode:code,email,activationToken:token,newPassword:password,dpdpConsent:true,isMinor:false,guardianName:''}
await call('auth/activate',activate)
await call('auth/activate',activate,null,400)
const a=await call('auth/login',{institutionCode:code,email,password})
const me=await call('auth/me',undefined,a.accessToken)
const {PrismaClient}=require("@prisma/client");const db=new PrismaClient();try{await db.$transaction(async tx=>{await tx.$executeRaw`SELECT set_config('app.current_institution_id',${me.institutionId},true)`;const users=await tx.user.findMany({where:{email}});assert.equal(users.length,1);assert.equal(users[0].institutionId,me.institutionId);assert.equal(await tx.roleDefinition.count(),29);assert.equal(await tx.roleDefinition.count({where:{code:"PLATFORM_OWNER"}}),0)})}finally{await db.$disconnect()}
assert.equal(me.institutionCode,code);ids.add(me.institutionId)
await call('colleges',undefined,a.accessToken,403)
await call('colleges/'+code,{...d,name:'Updated '+code},owner,200,'PATCH')
assert.equal((await call('colleges/brand/'+code)).name,'Updated '+code)
console.log(code,'passed')
}
assert.equal(ids.size,2)
})()
