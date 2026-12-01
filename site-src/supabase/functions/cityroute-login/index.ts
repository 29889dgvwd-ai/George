const BASE=Deno.env.get('SUPABASE_URL')!;
const SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PUBLIC='sb_publishable_r_x6pqCRxyiVw19YMSjWNA_wgCHCI9a';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey,content-type,authorization','Access-Control-Allow-Methods':'POST,OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
async function api(path:string,body:unknown,admin=false){
 return fetch(BASE+path,{method:'POST',headers:{apikey:admin?SERVICE:PUBLIC,...(admin?{Authorization:'Bearer '+SERVICE}:{}),'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
}
async function allow(bucket:string,maximum:number,seconds:number){
 const r=await api('/rest/v1/rpc/cityroute_auth_allow',{bucket,maximum,seconds},true);
 if(!r.ok)throw Error('Limit check unavailable');return await r.json()===true;
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply({message:'Method not allowed'},405);
 if(req.headers.get('apikey')!==PUBLIC)return reply({message:'Invalid API key'},401);
 try{
 const raw=await req.text();if(raw.length>4096)return reply({message:'Слишком длинный запрос'},400);
 const data=JSON.parse(raw),login=String(data.login||'').normalize('NFKC').trim(),password=data.password;
 if(!login||[...login].length>64||/[\u0000-\u001f\u007f]/u.test(login)||typeof password!=='string'||password.length<8||password.length>120||!['signin','signup','signup_email'].includes(data.action))return reply({message:'Логин: 1–64 символа. Пароль: 8–120 символов.'},400);
 const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(login.toLowerCase())))].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(!await allow('login:'+hash,15,600)||!await allow('global',500,600))return reply({message:'Слишком много попыток. Попробуй через 10 минут.'},429);
 const isEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login);
 if(data.action==='signup_email'&&!isEmail)return reply({message:'Введи корректную электронную почту.'},400);
 const email=(data.action==='signup_email'||(data.action==='signin'&&isEmail))?login.toLowerCase():hash+'@login.cityroute.invalid';
 if(data.action==='signup'||data.action==='signup_email'){
 if(!await allow('signup-global',30,3600))return reply({message:'Регистрация временно ограничена. Попробуй позднее.'},429);
 const created=await api('/auth/v1/admin/users',{email,password,email_confirm:true,user_metadata:{login}},true);
 if(!created.ok)return reply({message:'Не удалось создать аккаунт: почта уже занята или пароль слишком простой. Если аккаунт уже есть, нажми «Войти».'},400);
 }
 let result=await api('/auth/v1/token?grant_type=password',{email,password});
 // Preserve existing accounts registered with a real email.
 if(!result.ok&&data.action==='signin'&&login.includes('@'))result=await api('/auth/v1/token?grant_type=password',{email:hash+'@login.cityroute.invalid',password});
 if(!result.ok)return reply({message:'Неверный логин или пароль.'},400);
 return reply(await result.json());
 }catch{return reply({message:'Сервис входа временно недоступен.'},503);}
});