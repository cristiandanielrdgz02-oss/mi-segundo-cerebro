
/* Identidad PWA separada para producción y previews de Cloudflare Pages. */
(function(){
  const host=location.hostname.toLowerCase();
  const pagesHost='mi-segundo-cerebro-2e2.pages.dev';
  const isPreview=host!==pagesHost && host.endsWith('.'+pagesHost);
  document.addEventListener('DOMContentLoaded',()=>{
    const brand=isPreview?'MSB PRUEBA':'MSB';
    document.title=brand+' · Mi Segundo Cerebro 7.3.7';
    const header=document.getElementById('msbHeaderBrand');
    const auth=document.getElementById('msbAuthBrandTitle');
    if(header)header.textContent='Tu organizador personal · '+brand+' 7.3.7';
    if(auth)auth.textContent=brand;
  });
})();
