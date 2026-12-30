(() => {
 window.clothyfitBackendReady=false;
 window.clothyfitBackendStatus={state:"connecting",message:"Connecting to the store database…"};
 const start=async()=>{
  let config=window.CLOTHYFIT_SUPABASE;
  if(!config?.url||!config?.publishableKey){
   const response=await fetch("/api/supabase-config",{cache:"no-store"});
   if(!response.ok)throw new Error("Supabase environment variables are missing in Vercel.");
   config=await response.json();
  }
  if(!config?.url||!config?.publishableKey)throw new Error("Supabase URL or publishable key is missing.");
  const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2");
  const client=createClient(config.url,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error}=await client.from("products").select("id").limit(1);
  if(error)throw new Error(error.message||"Supabase products table is unavailable.");
  window.clothyfitSupabase=client;
  try{
   const {data, error:settingsError}=await client.from("store_settings").select("key,value");
   if(!settingsError&&Array.isArray(data)){
    let changed=false;
    for(const row of data){
     if(!(row.key==="clothyfitAnnouncement"||row.key==="clothyfitCategories"||row.key==="clothyfitContact"||row.key==="clothyfitRto"||/^clothyfitProduct:[a-z0-9-]{1,80}$/i.test(row.key)))continue;
     const next=typeof row.value==="string"?row.value:JSON.stringify(row.value);
     if(localStorage.getItem(row.key)!==next){localStorage.setItem(row.key,next);changed=true;}
    }
    if(changed&&!sessionStorage.getItem("clothyfit_remote_settings_loaded")){sessionStorage.setItem("clothyfit_remote_settings_loaded","1");location.reload();return;}
   }
  }catch(error){console.warn("ClothyFit remote store settings were not loaded",error)}
  window.clothyfitBackendReady=true;
  window.clothyfitBackendStatus={state:"connected",message:"Supabase is connected."};
  window.dispatchEvent(new Event("clothyfit:backend-ready"));
 };
 start().catch(error=>{
  window.clothyfitBackendStatus={state:"error",message:error.message||"Supabase connection failed."};
  window.dispatchEvent(new Event("clothyfit:backend-error"));
  console.error("ClothyFit Supabase connection is unavailable",error);
 });
 const rawSet=Storage.prototype.setItem;
 window.clothyfitCloud={
  async hydrateAdmin(){
   const response=await fetch("/api/admin-store",{credentials:"same-origin",cache:"no-store"});
   if(!response.ok)throw new Error((await response.json()).error||"Could not load saved store settings.");
   const {settings=[]}=await response.json();let changed=false;
   for(const row of settings){const next=typeof row.value==="string"?row.value:JSON.stringify(row.value);if(localStorage.getItem(row.key)!==next){rawSet.call(localStorage,row.key,next);changed=true;}}
   return changed;
  },
  activateAdminSync(){
   if(window.clothyfitAdminSyncActive)return;window.clothyfitAdminSyncActive=true;
   Storage.prototype.setItem=function(key,value){rawSet.call(this,key,value);if(this!==localStorage||!(/^(clothyfitAnnouncement|clothyfitCategories|clothyfitContact|clothyfitRto|clothyfitProduct:[a-z0-9-]{1,80})$/i.test(String(key))))return;let parsed;try{parsed=JSON.parse(value)}catch{return}fetch("/api/admin-store",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({key,value:parsed})}).then(async response=>{if(!response.ok)throw new Error((await response.json()).error||"Database sync failed.")}).catch(error=>{window.dispatchEvent(new CustomEvent("clothyfit:sync-error",{detail:{key,error:error.message}}));console.error("ClothyFit setting sync failed",error)});};
  }
 };
})();
