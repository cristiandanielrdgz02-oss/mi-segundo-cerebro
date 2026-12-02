
/* Elegir el manifiesto correcto antes de que Chrome procese el enlace PWA. */
(function(){
 const host=location.hostname.toLowerCase();
 const base='mi-segundo-cerebro-2e2.pages.dev';
 const preview=host!==base && host.endsWith('.'+base);
 document.write('<link rel="manifest" href="'+(preview?'/manifest-test.webmanifest?v=7.3.7':'/manifest.webmanifest?v=7.3.7')+'">');
})();
