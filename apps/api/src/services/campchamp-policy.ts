import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { evaluateBaselineCatalogDecision, JwtPayload } from '@campusone/shared-types';
import { domains } from './campchamp-catalog';

const routes: Record<string,string> = {
  attendance:'A10',marks:'A19',fees:'F02',alerts:'W01',requests:'S13',programmes:'W08',
  library:'S02',transport:'S05',menu:'S06',placement:'S08',certificates:'A03',hostel:'S04',
  devices:'G12',complaints:'S11',campaigns:'C01',leads:'C05',followups:'C09',files:'S12',
  roles:'W06',permissions:'W12',students:'A01',departments:'W08',policies:'W06',risks:'G03',
  incidents:'G08',audit:'G07',modules:'W04',timetable:'A06',calendar:'A04',reviews:'G04',
  payments:'F03',exams:'A13',users:'W05',sessions:'W02',patches:'G09',findings:'G05',
  controls:'G01',obligations:'G01',exceptions:'G06',reports:'W12',
};

// Custom roles never broaden the active built-in workspace. If an aggregate cannot
// prove every record matches a custom restriction, leave it to the owning module.
export async function restrictSummary(tx: Prisma.TransactionClient, user: JwtPayload, topic:string) {
  const code = topic.startsWith('module-') ? topic.slice(7) : routes[topic];
  const {institutionId,sub,role} = user;
  const deny=():never=>{throw new ForbiddenException('Unavailable in this workspace')};
  if(!code)return deny();
  const now=new Date();
  const domain=domains[code[0]]?.[Number(code.slice(1))-1];
  const disabled=await tx.moduleFlag.findFirst({
    where:{institutionId,enabled:false,moduleKey:{in:[code,domain,topic]}},select:{id:true}
  });
  if(disabled)return deny();
  const active=await tx.customRoleBinding.findMany({
    where:{institutionId,userId:sub,revokedAt:null,
      AND:[{OR:[{validFrom:null},{validFrom:{lte:now}}]},{OR:[{validTo:null},{validTo:{gt:now}}]}],
      customRole:{institutionId,status:'ACTIVE'}},
    select:{scopeTargetId:true,customRole:{select:{version:true,
      grants:{where:{institutionId,moduleCode:code},select:{revision:true,canView:true,explicitDeny:true,scopeCode:true,fieldAllowlist:true}},
      conditions:{where:{institutionId,moduleCode:code},select:{revision:true,actionKey:true}},
    }}},
  });
  const baseline=evaluateBaselineCatalogDecision(role,code,'View');
  for(const binding of active){
    const policy=binding.customRole;
    if(policy.conditions.some(c=>c.revision===policy.version&&['view','all actions','*'].includes(c.actionKey.toLowerCase())))return deny();
    for(const g of policy.grants){
      if(g.revision!==policy.version)continue;
      if(g.explicitDeny||!g.canView||g.scopeCode!==baseline.scopeCode||binding.scopeTargetId||g.fieldAllowlist!=null)return deny();
    }
  }
}
