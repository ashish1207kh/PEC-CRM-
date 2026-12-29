import {Controller,Get,Post,Patch,Body,Req,Param,UseGuards,ForbiddenException,BadRequestException,NotFoundException,ConflictException} from '@nestjs/common';
import {Role,JwtPayload} from '@campusone/shared-types';
import {JwtCookieAuthGuard} from '../common/guards/auth.guard';
import {Roles,RolesGuard} from '../common/guards/roles.guard';
import {PrismaService} from '../prisma/prisma.service';
import {randomBytes,createHash} from 'node:crypto';
import {provision} from './provision';
type Input={code:string;name:string;email:string;admin:string;color:string;logo:string};
type Actor={user:JwtPayload};
function owner(r:Actor){
 if(!process.env.CAMPUSONE_OWNER_ID||r.user.sub!==process.env.CAMPUSONE_OWNER_ID||r.user.role!==Role.PLATFORM_OWNER)throw new ForbiddenException();
}
function validate(d:Input){
 if(!d||!/^([A-Z0-9][A-Z0-9-]{1,19})$/.test(d.code)||typeof d.name!=='string'||!d.name.trim()||d.name.length>120||!/^#[a-f0-9]{6}$/i.test(d.color)||typeof d.logo!=='string'||d.logo.length>85000||(d.logo&&!/^data:image\/(png;base64,iVBORw0KGgo|webp;base64,UklGR|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+=*$/.test(d.logo)))throw new BadRequestException('Check college code, name, colour and logo (max 60 KB).')
}
@Controller('colleges')
export class CollegesController{
constructor(private db:PrismaService){}
@Get('brand/:code') async brand(@Param('code') code:string){
const [row]=await this.db.$queryRaw<unknown[]>`SELECT name,code,brand_color AS color,brand_logo AS logo FROM institutions WHERE code=${code} AND is_active=true`;
if(!row)throw new NotFoundException();return row}
@Get() @UseGuards(JwtCookieAuthGuard,RolesGuard) @Roles(Role.PLATFORM_OWNER)
list(@Req() r:Actor){owner(r);return this.db.$queryRaw`SELECT name,code,brand_color AS color,is_active AS active FROM institutions ORDER BY name`}
@Post() @UseGuards(JwtCookieAuthGuard,RolesGuard) @Roles(Role.PLATFORM_OWNER)
async create(@Req() r:Actor,@Body() d:Input){
owner(r);validate(d);
if(typeof d.email!=='string'||!/^\S+@\S+\.\S+$/.test(d.email)||d.email.length>254||typeof d.admin!=='string'||!d.admin.trim()||d.admin.length>120)throw new BadRequestException('Enter administrator details')
const token=randomBytes(24).toString('hex');
try{return await this.db.$transaction(async tx=>{
const c=await tx.institution.create({data:{name:d.name.trim(),code:d.code}});
const institutionId=c.id;
await tx.$executeRaw`SELECT set_config('app.current_institution_id',${institutionId},true)`;
await tx.$executeRaw`UPDATE institutions SET brand_color=${d.color},brand_logo=${d.logo} WHERE code=${d.code}`;
await tx.platformTenant.create({data:{institutionId}});
const roleId=await provision(tx,c);
const user=await tx.user.create({data:{institutionId,email:d.email.toLowerCase(),fullName:d.admin,role:'INSTITUTION_SUPER_ADMIN',passwordHash:'disabled',isActive:false,activationToken:'invite:'+(Date.now()+86400000)+':'+createHash('sha256').update(token).digest('hex')}});
await tx.userRoleAssignment.create({data:{institutionId,roleId,userId:user.id,isPrimary:true}});
await tx.$executeRaw`SELECT set_config('app.current_institution_id',${r.user.institutionId},true)`;
await tx.auditLog.create({data:{institutionId:r.user.institutionId,actorId:r.user.sub,action:'COLLEGE_CREATED',entity:'Institution',entityId:c.id}});
return {code:c.code,token}
},{timeout:60000})}catch(e){if((e as {code?:string}).code==='P2002')throw new ConflictException('College code already in use');throw e}
}
@Patch(':code') @UseGuards(JwtCookieAuthGuard,RolesGuard) @Roles(Role.PLATFORM_OWNER)
update(@Req() r:Actor,@Param('code') code:string,@Body() d:Input){
owner(r);validate(d);if(code!==d.code)throw new BadRequestException();
return this.db.withTenant(r.user.institutionId,async tx=>{
const c=await tx.institution.update({where:{code},data:{name:d.name.trim()}});
await tx.$executeRaw`UPDATE institutions SET brand_color=${d.color},brand_logo=${d.logo} WHERE code=${code}`;
await tx.auditLog.create({data:{institutionId:r.user.institutionId,actorId:r.user.sub,action:'COLLEGE_BRANDING_UPDATED',entity:'Institution',entityId:c.id}});
return {code}
})}
}
