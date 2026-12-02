
(function(){
 let waitingWorker=null, installPrompt=null;
 const notice=document.getElementById('msbPwaNotice');
 const msg=document.getElementById('msbPwaMessage');
 const action=document.getElementById('msbPwaAction');
 const close=document.getElementById('msbPwaClose');
 function show(text,label,fn){msg.textContent=text;action.textContent=label;action.onclick=fn;notice.style.display='flex';}
 close.onclick=()=>notice.style.display='none';
 if('serviceWorker' in navigator && location.protocol!=='file:'){
   window.addEventListener('load',async()=>{
     try{
       const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});
       let refreshed=false;
       const applyUpdate=()=>{
         const worker=reg.waiting;
         if(!worker || document.visibilityState!=='visible')return;
         waitingWorker=worker;
         // La actualización requiere una acción explícita: no interrumpir
         // grabaciones, OCR, sincronización ni formularios activos.
         show('Hay una actualización de MSB lista. Guarda tus cambios y pulsa actualizar cuando quieras recargar.','Actualizar ahora',()=>{
           if(reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});
           notice.style.display='none';
         });
       };
       if(reg.waiting){waitingWorker=reg.waiting;applyUpdate();}
       reg.addEventListener('updatefound',()=>{
         const worker=reg.installing;
         if(worker)worker.addEventListener('statechange',()=>{
           if(worker.state==='installed' && navigator.serviceWorker.controller){
             waitingWorker=worker;
             applyUpdate();
           }
         });
       });
       document.addEventListener('visibilitychange',()=>{
         if(document.visibilityState==='visible'){
           if(reg.waiting)applyUpdate();
           reg.update().catch(()=>{});
         }
       });
       // Do not wait for the browser's default 24-hour update check.
       reg.update().catch(()=>{});
       setInterval(()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{});},5*60*1000);
       navigator.serviceWorker.addEventListener('controllerchange',()=>{
         if(!refreshed){refreshed=true;location.reload();}
       });     }catch(e){console.warn('No se pudo registrar el service worker',e);}
   });
 }
 window.addEventListener('beforeinstallprompt',e=>{
   const isPhone=/Android|iPhone|iPod/i.test(navigator.userAgent) && !/iPad/i.test(navigator.userAgent);
   if(!isPhone)return; // En computadoras no mostramos la opción de instalación.
   e.preventDefault();installPrompt=e;
   show('Podés instalar Mi Segundo Cerebro en tu teléfono.','Instalar',async()=>{
     if(!installPrompt)return;
     installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;notice.style.display='none';
   });
 });
})();

// Bienvenida: mostrar solo una vez por cuenta; no repetir tras recargar o volver a entrar.
(function initMSBGuide(){
 const welcome=document.getElementById('msbWelcome'),help=document.getElementById('msbHelp');
 if(!welcome||!help)return;
 const closeWelcome=()=>{welcome.classList.remove('open');};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('deleteAccountDialog')?.classList.remove('open')});
 document.getElementById('msbWelcomeSkip')?.addEventListener('click',closeWelcome);
 document.getElementById('msbWelcomeStart')?.addEventListener('click',closeWelcome);
 document.getElementById('msbHelpFab')?.addEventListener('click',()=>help.classList.add('open'));
 document.getElementById('msbHelpClose')?.addEventListener('click',()=>help.classList.remove('open'));
 document.getElementById('msbReplayWelcome')?.addEventListener('click',()=>{help.classList.remove('open');welcome.classList.add('open')});
 [welcome,help].forEach(el=>el.addEventListener('click',e=>{if(e.target===el)el.classList.remove('open')}));
 window.msbMaybeShowWelcome=()=>{
   if(!document.body.classList.contains('authenticated')||!cloudUser?.id)return;
   const accountKey='msb_welcome_seen_v3_'+cloudUser.id;
   try{
     const seen=localStorage.getItem(accountKey)||localStorage.getItem('msb_welcome_account_'+cloudUser.id)||'';
     if(!seen){
       localStorage.setItem(accountKey,'1');
       localStorage.setItem('msb_welcome_account_'+cloudUser.id,'1');
       welcome.classList.add('open');
     } else {
       localStorage.setItem(accountKey,'1');
     }
   }catch{}
 };
})();
