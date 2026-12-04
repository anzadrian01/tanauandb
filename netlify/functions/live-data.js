
const {createSign}=require('node:crypto');
const XLSX=require('xlsx');
const FOLDERS={inspection:'1s4JAgDcxR26hI8AAWHlm6lqyoQsbgfrg',map:'19eIf30QRlbpmvEnz4_zFF71SeHEhawCh',reports:'1GT2dPEmepesLBcihpmPzPC9uQBtikS34'};
let cached=null,until=0;
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function token(){
 const raw=process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
 if(!raw)throw new Error('Google service account not configured');
 const svc=JSON.parse(raw);
 const now=Math.floor(Date.now()/1000);
 const h=enc({alg:'RS256',typ:'JWT'});
 const p=enc({iss:svc.client_email,scope:'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
 const sig=createSign('RSA-SHA256').update(`${h}.${p}`).sign(svc.private_key,'base64url');
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:`${h}.${p}.${sig}`})});
 const j=await r.json();if(!r.ok)throw Error('Google authentication failed: '+(j.error_description||j.error||r.status));return j.access_token;
}
async function google(token,url,asBinary=false){
 const r=await fetch(url,{headers:{Authorization:`Bearer ${token}`}});if(!r.ok){const t=await r.text();throw Error(`Google API ${r.status}: ${t.slice(0,220)}`)}return asBinary?Buffer.from(await r.arrayBuffer()):r.json();
}
async function folderFiles(t,folder){
 let files=[],next='';
 do{let params=new URLSearchParams({q:`'${folder}' in parents and trashed = false`,fields:'nextPageToken,files(id,name,mimeType,modifiedTime,webViewLink)',pageSize:'1000',orderBy:'name',supportsAllDrives:'true',includeItemsFromAllDrives:'true'});if(next)params.set('pageToken',next);const j=await google(t,`https://www.googleapis.com/drive/v3/files?${params}`);files.push(...(j.files||[]));next=j.nextPageToken||''}while(next);
 return files;
}
const headerNorm=v=>String(v??'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
function asObjects(rows){
 const h=rows.findIndex(r=>r.some(v=>headerNorm(v)==='BUSINESSNAME'));
 if(h<0)return [];const head=rows[h].map(headerNorm);
 return rows.slice(h+1).filter(r=>r.some(v=>String(v??'').trim())).map(r=>{let obj={};head.forEach((k,i)=>{if(k)obj[k]=String(r[i]??'').trim()});return obj}).filter(o=>o.BUSINESSNAME);
}
function spreadsheetInspection(rows){
 let h=rows.findIndex(r=>r.some(v=>headerNorm(v)==='INSPECTOR')&&r.some(v=>headerNorm(v)==='INSPECTIONTYPE'));
 if(h<0)throw Error('Inspector and inspection type headers not found');
 const hd=rows[h].map(headerNorm),at=n=>hd.indexOf(headerNorm(n));
 const insp=[],first=[],final=[];for(const r of rows.slice(h+1)){
  if(!r.some(x=>String(x??'').trim()))continue;
  const inspector=r[at('INSPECTOR')],type=r[at('INSPECTION TYPE')],date=r[at('INSPECTION DATE')];
  if(/^\d+$/.test(String(r[0]??'').replace(/,/g,'').trim())&&inspector&&type&&date)insp.push([String(date),String(inspector),String(type)]);
  // Notice counts are sourced only from their dedicated workbooks below.
 }
 return insp;
}
function noticeRows(rows,type){
 let h=rows.findIndex(r=>r.some(v=>headerNorm(v)==='ASSIGNINSPECTOR')&&r.some(v=>headerNorm(v).includes(type==='first'?'1STNOTICE':'FINALNOTICE')));
 // fallback robust header recognition for the exported notice workbooks
 if(h<0)h=rows.findIndex(r=>r.some(v=>headerNorm(v)==='ASSIGNINSPECTOR'));
 if(h<0)throw Error('Notice inspector header not found');
 const hd=rows[h].map(headerNorm),dateIndex=hd.findIndex(v=>v.includes(type==='first'?'1STNOTICE':'FINALNOTICE')&&v.includes('DATE'));
 let nameIndex=hd.findIndex((v,i)=>v==='ASSIGNINSPECTOR'&&i>dateIndex);
 if(nameIndex<0)nameIndex=hd.findIndex(v=>v==='ASSIGNINSPECTOR');
 if(dateIndex<0||nameIndex<0)throw Error('Notice date/inspector headers missing');
 return rows.slice(h+1).filter(r=>/^\d+$/.test(String(r[0]??'').replace(/,/g,'').trim())&&r[dateIndex]&&r[nameIndex]).map(r=>[String(r[dateIndex]),String(r[nameIndex])]);
}
function xlsxRows(b){const wb=XLSX.read(b,{type:'buffer',raw:false,cellDates:false});const s=wb.Sheets[wb.SheetNames[0]];return XLSX.utils.sheet_to_json(s,{header:1,defval:'',raw:false});}
async function load(){
 const t=await token();
 const [inspectionFiles,mapFiles,reportFiles]=await Promise.all([folderFiles(t,FOLDERS.inspection),folderFiles(t,FOLDERS.map),folderFiles(t,FOLDERS.reports)]);
 const find=n=>inspectionFiles.find(f=>f.name.toLowerCase()===n);
 const required=['inspection.xlsx','1st notice.xlsx','final notice.xlsx'];
 for(const f of required)if(!find(f))throw Error('Missing '+f+' in Inspection Encoded folder');
 const workbook=await Promise.all(required.map(async n=>xlsxRows(await google(t,`https://www.googleapis.com/drive/v3/files/${find(n).id}?alt=media`,true))));
 const snapshot={inspection:spreadsheetInspection(workbook[0]),first:noticeRows(workbook[1],'first'),final:noticeRows(workbook[2],'final')};
 const allMap=[];
 for(const f of mapFiles.filter(f=>f.mimeType==='application/vnd.google-apps.spreadsheet'||f.mimeType==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')){
  try{
   let rows=[];
   if(f.mimeType==='application/vnd.google-apps.spreadsheet'){
    const meta=await google(t,`https://sheets.googleapis.com/v4/spreadsheets/${f.id}?fields=sheets(properties(title))`);
    const title=meta.sheets?.[0]?.properties?.title;if(!title)continue;
    const range=encodeURIComponent(`'${title.replace(/'/g,"''")}'!A1:Z20000`);
    const data=await google(t,`https://sheets.googleapis.com/v4/spreadsheets/${f.id}/values/${range}`);
    rows=data.values||[];
   }else rows=xlsxRows(await google(t,`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`,true));
   const records=asObjects(rows).map(r=>({...r,SOURCENAME:f.name,SOURCEPRIORITY:f.name.toLowerCase()==='field data'?0:1}));
   allMap.push(...records);
  }catch(err){throw Error(`Map source ${f.name}: ${err.message}`)}
 }
 // Preserve original field data priority for exact matching, without deleting repeat inspections.
 allMap.sort((a,b)=>a.SOURCEPRIORITY-b.SOURCEPRIORITY);
 const reports=reportFiles.filter(f=>f.mimeType==='application/pdf').map(f=>({id:f.id,name:f.name,modifiedTime:f.modifiedTime,link:f.webViewLink||`https://drive.google.com/file/d/${f.id}/view`}));
 return {snapshot,mapRecords:allMap,reports,refreshedAt:new Date().toISOString(),sourceFiles:required,mapSourceCount:mapFiles.length};
}
exports.handler=async()=>{try{
  if(!process.env.GOOGLE_SERVICE_ACCOUNT_JSON)return {statusCode:503,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify({error:'not_configured',message:'Add GOOGLE_SERVICE_ACCOUNT_JSON in Netlify environment variables and share the three folders with its client_email.'})};
  if(cached&&Date.now()<until)return {statusCode:200,headers:{'content-type':'application/json','cache-control':'private, max-age=60'},body:JSON.stringify(cached)};
  const v=await load();cached=v;until=Date.now()+5*60*1000;
  return {statusCode:200,headers:{'content-type':'application/json','cache-control':'private, max-age=60'},body:JSON.stringify(v)};
 }catch(e){return {statusCode:502,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify({error:'source_unavailable',message:e.message})}}
};
