(() => {
 const localPreview=location.protocol==="file:"||location.hostname==="localhost"||location.hostname==="127.0.0.1";
 const unlock=()=>document.documentElement.classList.add("admin-unlocked");
 if(localPreview){unlock();return}
 const gate=document.createElement("section");gate.className="admin-login-gate";gate.setAttribute("role","dialog");gate.setAttribute("aria-modal","true");gate.setAttribute("aria-labelledby","adminGateTitle");gate.innerHTML='<form class="admin-login-card"><p class="eyebrow dark-eyebrow">FINALFIT / PRIVATE ACCESS</p><h1 id="adminGateTitle">Owner sign in</h1><p>Use the admin username and password configured for this Vercel deployment.</p><label>Username<input name="username" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="save-button" type="submit">Unlock admin ↗</button><p class="admin-login-message" role="status"></p></form>';
 document.body.append(gate);
 const form=gate.querySelector("form"),message=gate.querySelector(".admin-login-message");
 async function check(){try{const response=await fetch("/api/admin-auth",{credentials:"same-origin",cache:"no-store"});const result=await response.json();if(response.ok&&result.authenticated){unlock();gate.remove()}else if(response.status===503)message.textContent=result.error||"Admin credentials need to be set in Vercel first."}catch{message.textContent="Admin login needs the deployed Vercel API."}}
 form.addEventListener("submit",async event=>{event.preventDefault();const button=form.querySelector("button");button.disabled=true;message.textContent="Checking…";try{const response=await fetch("/api/admin-auth",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(form).entries()))});const result=await response.json();if(!response.ok)throw new Error(result.error||"Sign in failed.");unlock();gate.remove()}catch(error){message.textContent=error.message||"Sign in failed.";button.disabled=false}});
 document.getElementById("adminLogout")?.addEventListener("click",async()=>{await fetch("/api/admin-auth",{method:"DELETE",credentials:"same-origin"});location.reload()});
 check();
})();
