import {describe,expect,it} from 'vitest';
import {CATALOG_MODULES,evaluateBaselineCatalogDecision,Role,JwtPayload} from '@campusone/shared-types';
import {snapshot} from '../src/services/campchamp-snapshot';
import {Prisma} from '@prisma/client';
import {RbacService} from '../src/rbac/rbac.service';
const actor=(role:Role)=>({role,sub:'member',institutionId:'campus'}) as JwtPayload;
function fixture(scope:string,allow=true,disabled=false){
 const calls:{model:string;where:Record<string,unknown>}[]=[];
 const tx=new Proxy({}, {get:(_,model:string)=>new Proxy({}, {get:(_,op:string)=>async({where}:{where:Record<string,unknown>})=>{
   calls.push({model,where});
   if(op==='count')return 5;
   if(model==='moduleFlag')return disabled?[{departmentId:null}]:[];
   if(model==='userScopeAssignment')return ['DEPARTMENT','PROGRAMME'].includes(scope)?[{scope,targetId:'unit'}]:[];
   if(model==='user')return {role:Role.STUDENT,secondaryRoles:[],mfaEnabled:true};
   if(model==='studentParent')return ['a','b'].map(id=>({student:{id,sectionId:'class',fullName:id}}));
   if(model==='feeInvoice')return [{amountPaise:100,paidPaise:10,status:'PARTIAL'}];
   if(model==='admissionEnquiry')return [{stage:'NEW',_count:3}];
   return [{id:'a',sectionId:'class',subjectId:'physics',batchId:'batch'}];
 }})}) as Prisma.TransactionClient;
 const rbac={evaluatePermission:async()=>({allowed:allow,explicitRuleExists:true,scopes:['INSTITUTION']})} as unknown as RbacService;
 return {tx,rbac,calls};
}
describe('module summaries with simulated current grants',()=>{
 for(const role of Object.values(Role))it(role+' checks all 80 catalogue decisions',async()=>{
 expect(CATALOG_MODULES).toHaveLength(80);
 for(const {code} of CATALOG_MODULES){
 const rule=evaluateBaselineCatalogDecision(role,code,'View');
 const {tx,rbac,calls}=fixture(rule.scopeValidator);
 const run=snapshot(tx,actor(role),code,rbac,rule.scopeCode==='L'?'a':undefined);
 if(!rule.allowed){await expect(run).rejects.toThrow('Unavailable');expect(calls).toEqual([]);continue}
 const reply=await run;
 expect(reply.text,code).toBeTruthy();
 expect(calls.length,code).toBeGreaterThan(2);
 for(const call of calls)expect(call.where.institutionId,code).toBe('campus');
 const revoked=fixture(rule.scopeValidator,false);
 await expect(snapshot(revoked.tx,actor(role),code,revoked.rbac)).rejects.toThrow('Unavailable');
 expect(revoked.calls).toEqual([]);
 }
 });
 it('limits a parent to verified linked students',async()=>{
 const {tx,rbac,calls}=fixture('LINKED_INDIVIDUAL');
 expect((await snapshot(tx,actor(Role.PARENT),'F02',rbac)).choices).toHaveLength(2);
 expect(calls.find(c=>c.model==='studentParent')?.where.verified).toBe(true);
 await expect(snapshot(tx,actor(Role.PARENT),'F02',rbac,'c')).rejects.toThrow('Unavailable');
 expect(calls.some(c=>c.model==='feeInvoice')).toBe(false);
 });
 it('requires active assignments for the lead pipeline',async()=>{
 const {tx,rbac,calls}=fixture('ASSIGNED_LEAD');
 await snapshot(tx,actor(Role.ADMISSION_COUNSELLOR),'C07',rbac);
 expect(calls.at(-1)?.where).toMatchObject({counsellorId:'member',assignments:{some:{active:true,unassignedAt:null,counsellorUserId:'member'}}});
 });
 it('honours disabled modules before loading records',async()=>{
 const {tx,rbac,calls}=fixture('INDIVIDUAL',true,true);
 await expect(snapshot(tx,actor(Role.STUDENT),'A19',rbac)).rejects.toThrow('Unavailable');
 expect(calls.length).toBe(1);
 });
});
import {restrictSummary} from '../src/services/campchamp-policy';
it('withholds both shortcut and module when a custom role restricts the result',async()=>{
 const tx={moduleFlag:{findFirst:async()=>null},customRoleBinding:{findMany:async()=>[
 {customRole:{version:2,grants:[{revision:2,explicitDeny:true}],conditions:[]}}
 ]}} as unknown as Prisma.TransactionClient;
 for(const key of ['marks','module-A19']) await expect(restrictSummary(tx,actor(Role.STUDENT),key)).rejects.toThrow('Unavailable');
});
