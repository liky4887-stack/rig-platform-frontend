// Read-only warehouse data for codes 013, 002, 001.
import {actorCookie,scopedRigSlots} from './rig-scoped-panels.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
async function sign(key,text){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function warehouse(request,env,reply,verify=scopedRigSlots){
 if(request.method!=='GET')return reply({error:'method_not_allowed'},405);
 const actor=actorCookie(request),c=(request.headers.get('Cookie')||'').match(/__Host-rig_role=(001|002|013)\.([0-9a-f]{64})/);
 if(!actor)return reply({error:'sign_in_required'},401);
 const code=c&&env['RIG_EMPLOYEE_CODE_'+c[1]];
 if(!code||await sign(code,actor.split('=')[1])!==c[2])return reply({error:'not_allowed'},403);
 if((await verify(request,env)).individualAccess!=='verified')return reply({error:'sign_in_required'},401);
 const head={'X-Wh-Role':c[1]};
 if(new URL(request.url).searchParams.has('probe'))return reply({ok:true},200,head);
 if(!env.RIG_WH_KEY)return reply({error:'erp_key_missing'},503);
 const list=async(type,fields,limit)=>{
  const u=(env.RIG_ERP_URL||ERP)+'/api/resource/'+encodeURIComponent(type)+'?fields='+encodeURIComponent(JSON.stringify(fields))+'&order_by=creation%20desc&limit_page_length='+limit;
  const r=await fetch(u,{headers:{Authorization:'token '+env.RIG_WH_KEY},redirect:'manual'});
  if(!r.ok)throw Error('erp '+r.status);
  return (await r.json()).data;
 };
 try{
  const [items,moves,transfers]=await Promise.all([
   list('WH Item',['item_code','name_ar','name_en','oem','discipline','uom','reorder_point'],0),
   list('WH Stock Move',['item','qty','from_location','from_status','to_location','to_status','bin','ref_doc','actor','creation'],0),
   list('WH Transfer',['name','rig','state','emergency','requested_by','creation'],500)]);
  return reply({items,moves,transfers},200,head);
 }catch{return reply({error:'erp_unavailable'},503);}
}
