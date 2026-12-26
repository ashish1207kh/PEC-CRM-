const ts=require('typescript'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../src/campchamp');
const mod={};
const js=ts.transpileModule(fs.readFileSync(dir+'/answer.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
new Function('exports','require',js)(mod,require('node:module').createRequire(dir+'/answer.ts'));
const pages=routes=>routes.split(' ').map(route=>({route,title:route,friendlyHint:'Hint'}));
const pub=pages('/login /activate /forgot-password /admissions /contact /library /transport /hostel');
const student=pages('/student/attendance /student/fees /student/results /student/services /tickets /profile /help');
const faculty=pages('/faculty/attendance /faculty/marks /faculty/ai-review /faculty/timetable /help');
for(const [list,q,r] of [
 [pub,'I forgot my password','/forgot-password'],[pub,'how can I apply for admission','/admissions'],[pub,'first time account','/activate'],[pub,'where is the college address','/contact'],[pub,'show marks','/contact'],
 [student,'what is my attendance percentage','/student/attendance'],[student,'download my receipt','/student/fees'],[student,'where are my exam results','/student/results'],[student,'how to check my marks','/student/results'],[student,'where do i see my fees','/student/fees'],[student,'raise a ticket','/tickets'],[student,'how to assign roles','/tickets'],[student,'where can i find the library','/student/services'],[student,'weather tomorrow','/tickets'],
 [faculty,'how do I upload marks','/faculty/marks'],[faculty,'where is my time table','/faculty/timetable'],[faculty,'take attendance','/faculty/attendance'],[faculty,'how do i scan a marksheet','/faculty/ai-review']
]){
 const ans=mod.reply(q,list,list!==pub);
 if(ans.page?.route!==r){console.log('FAIL',q,ans.page?.route,r);process.exitCode=1}
}
if(!process.exitCode)console.log('18 CampChamp checks passed')
