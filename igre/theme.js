// #Bash igre – tema se postavlja odmah (prije iscrtavanja), da nema "bljeska" zelene boje
(function(){try{var d=document.documentElement,g=function(k){var v=localStorage.getItem('nljc_'+k);return v?JSON.parse(v):null};
 var t=g('theme'),b=g('bg');if(t&&/^[a-z]{2,10}$/.test(t))d.setAttribute('data-theme',t);if(b&&/^[a-z]{2,10}$/.test(b))d.setAttribute('data-bg',b)}catch(e){}})();
