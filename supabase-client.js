(() => {
 const config=window.CLOTHYFIT_SUPABASE;
 window.clothyfitBackendReady=false;
 if(!config?.url||!config?.anonKey||config.url.includes("YOUR_PROJECT")||config.anonKey.includes("YOUR_SUPABASE"))return;
 import("https://esm.sh/@supabase/supabase-js@2").then(({createClient})=>{
  window.clothyfitSupabase=createClient(config.url,config.anonKey);
  window.clothyfitBackendReady=true;
  window.dispatchEvent(new Event("clothyfit:backend-ready"));
 }).catch(error=>console.error("ClothyFit Supabase client could not load",error));
})();
