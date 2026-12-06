/* bashlab · Apple tema — GSAP animacije (zum kroz logo, riječi koje se pale, kartice koje se šire).
   Pokreće se poslije svakog crtanja stranice (događaj bl:render iz site.js). */
(() => {
  'use strict';
  const G = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!G || !ST || reduce) return;
  G.registerPlugin(ST); if (Split) G.registerPlugin(Split);
  G.defaults({ ease: 'power3.out' });

  let ctx = null, splits = [], ready = !document.getElementById('ldr'), introDone = false;
  const $ = s => document.querySelector(s);

  function heroIntro(){
    if (introDone || !$('.ahero')) return;
    introDone = true;
    const tl = G.timeline();
    const t = $('.ah-t');
    let chars = null;
    if (Split && t) { const sp = Split.create(t, { type: 'chars', mask: 'chars' }); splits.push(sp); chars = sp.chars; }
    tl.from('.ah-logo', { scale: .6, opacity: 0, duration: 1.1, ease: 'expo.out' }, 0)
      .from('.ah-ey', { opacity: 0, y: 14, duration: .7 }, .15);
    if (chars) tl.from(chars, { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: .04 }, .2);
    tl.from('.ah-sub', { opacity: 0, y: 26, duration: .8 }, .25)
      .from('.ah-lead', { opacity: 0, y: 20, duration: .7 }, .3)
      .from('.ahero .cta > *', { opacity: 0, y: 16, stagger: .1, duration: .7 }, .5)
      .from('.ah-hint', { opacity: 0, duration: .6 }, .9);
  }

  // riječi koje se pale: dijeli se tek kad je tekst blizu ekrana (manje posla pri učitavanju,
  // a dok ga ne skrolaš tekst je normalno čitljiv). aria:'none' → bez aria-label na <p>.
  let ios = [];
  function words(sel, start, end){
    const el = $(sel); if (!el || !Split) return;
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      ctx && ctx.add(() => {
        const sp = Split.create(el, { type: 'words', aria: 'none' }); splits.push(sp);
        G.fromTo(sp.words, { opacity: .2 }, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start, end, scrub: true } });
      });
    }, { rootMargin: '0px 0px 35% 0px' });
    io.observe(el); ios.push(io);
  }

  function setup(e){
    ios.forEach(o => o.disconnect()); ios = [];
    if (ctx) ctx.revert();
    splits.forEach(s => { try { s.revert(); } catch(_){} }); splits = [];
    const r = (e && e.detail) || {};
    ctx = G.context(() => {
      if (r.v !== 'p' && $('.ahero')) {
        // hero: stoji u mjestu, tekst nestaje, kamera zumira kroz logo
        G.timeline({ scrollTrigger: { trigger: '.ahero', start: 'top top', end: '+=110%', pin: true, scrub: 1, anticipatePin: 1 } })
          .to('.ah-hint', { opacity: 0, duration: .1 }, 0)
          .to('.ah-ey, .ah-t, .ah-sub, .ah-lead, .ahero .cta', { opacity: 0, y: -40, stagger: .03, duration: .35, ease: 'power1.in' }, 0)
          .to('.ah-logo', { scale: 80, transformOrigin: '50% 53.1%', duration: 1, ease: 'power2.in' }, .05);
        words('#manif', 'top 80%', 'bottom 45%');
        words('#aboutTxt', 'top 85%', 'bottom 60%');
        // biznis: svijetla kartica se širi
        if ($('.biz')) G.fromTo('.biz', { scale: .9, borderRadius: '3.5rem' }, { scale: 1, borderRadius: '2.25rem', ease: 'none', scrollTrigger: { trigger: '.biz', start: 'top bottom', end: 'top 35%', scrub: true } });
        // istaknuti projekat: slike blago plutaju sa skrolom
        document.querySelectorAll('.feat-shots img').forEach((img, i) => G.fromTo(img, { y: 60 + i * 30 }, { y: -40 - i * 20, ease: 'none', scrollTrigger: { trigger: '.feat', start: 'top bottom', end: 'bottom top', scrub: true } }));
        // veliki naslov kontakta
        if ($('#kontakt h2')) G.from('#kontakt h2', { scale: .85, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '#kontakt', start: 'top 75%' } });
        if (ready) heroIntro();
      } else {
        G.from('.apphead .appic', { scale: .7, opacity: 0, duration: .9, ease: 'expo.out' });
        G.from('.apphead .ah > *', { opacity: 0, y: 18, stagger: .07, duration: .7 });
      }
    });
    requestAnimationFrame(() => ST.refresh());
  }

  document.addEventListener('bl:render', setup);
  // loader je gotov → pokreni uvod
  document.addEventListener('bl:ready', () => { ready = true; heroIntro(); ST.refresh(); });
  addEventListener('load', () => ST.refresh());
})();
