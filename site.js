(()=>{
  'use strict';

  const $=(selector,scope=document)=>scope.querySelector(selector);
  const $$=(selector,scope=document)=>[...scope.querySelectorAll(selector)];
  const prefersReducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header=$('.site-header');
  const toggle=$('.menu-toggle');
  const panel=$('.mobile-panel');
  const progress=$('.scroll-progress');

  // A progressive enhancement: content remains visible if JavaScript or motion APIs are unavailable.
  if(!prefersReducedMotion && 'IntersectionObserver' in window){
    document.documentElement.classList.add('motion-enabled');
  }

  // Scroll state and a low-cost reading progress indicator.
  function updateScrollState(){
    const y=window.scrollY||0;
    header?.classList.toggle('scrolled',y>24);
    if(progress){
      const max=document.documentElement.scrollHeight-window.innerHeight;
      const ratio=max>0?Math.min(1,Math.max(0,y/max)):0;
      progress.style.transform=`scaleX(${ratio})`;
    }
  }
  window.addEventListener('scroll',updateScrollState,{passive:true});
  window.addEventListener('resize',updateScrollState,{passive:true});
  updateScrollState();

  // Responsive navigation: announce state, restore focus and keep keyboard users inside the open menu.
  function setMenu(open,restoreFocus=false){
    if(!panel||!toggle)return;
    panel.classList.toggle('open',open);
    panel.inert=!open;
    panel.setAttribute('aria-hidden',String(!open));
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    document.body.classList.toggle('menu-open',open);
    if(open){
      const first=$('a[href]',panel);
      first?.focus();
    }else if(restoreFocus){
      toggle.focus();
    }
  }
  toggle?.addEventListener('click',()=>setMenu(!panel?.classList.contains('open')));
  $$('.mobile-panel a').forEach(link=>link.addEventListener('click',()=>setMenu(false)));

  // Add motion to key content on every page, rather than only the few elements that were tagged by hand.
  const revealSelectors=[
    '.page-hero-copy','.page-hero-photo','.section-head','.feature-copy','.feature-photo',
    '.destination-copy','.destination-image','.booking-layout > *','.contact-layout > *',
    '.map-panel','.policy-nav','.policy-content > section','.closing-cta .shell',
    '.footer-grid > *','.error-page > *','.hero-booking','.section > .shell > .section-head',
    '.contact-details','.contact-card'
  ];
  revealSelectors.forEach(selector=>$$ (selector).forEach(el=>el.classList.add('reveal')));

  // Stagger repeated cards subtly; cap the delay so long galleries do not feel slow.
  const staggerGroups=['.room-cards','.values-grid','.facility-grid','.room-rate-list','#galleryGrid'];
  staggerGroups.forEach(selector=>{
    $$(selector).forEach(group=>{
      [...group.children].forEach((item,index)=>{
        item.classList.add('reveal');
        item.style.setProperty('--stagger-delay',`${Math.min(index*65,390)}ms`);
      });
    });
  });

  // Image masks are enabled only when the observer is available and motion is allowed.
  const movingImages=[
    '.home-hero-bg img','.page-hero-photo img','.story-main','.story-inset',
    '.room-card-image img','.feature-photo img','.photo-mosaic img',
    '.destination-image img','.room-rate-photo img'
  ];
  if(document.documentElement.classList.contains('motion-enabled')){
    movingImages.forEach(selector=>$$ (selector).forEach(img=>img.classList.add('image-motion')));
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add(entry.target.matches('img')?'image-in-view':'in-view');
          observer.unobserve(entry.target);
        }
      });
    },{threshold:.1,rootMargin:'0px 0px -5% 0px'});
    $$('.reveal,.image-motion').forEach(el=>observer.observe(el));
  }else{
    $$('.reveal').forEach(el=>el.classList.add('in-view'));
  }

  // Booking estimator: keep values aligned with the published room-rate table.
  const rates={
    Single:{'Room only':10000,'B&B':14000,'Half board':15000},
    Double:{'Room only':12000,'B&B':16500,'Half board':19000},
    Triple:{'Room only':15000,'B&B':20000,'Half board':24000}
  };
  const formatMoney=value=>'Rs. '+Number(value).toLocaleString('en-LK');
  const room=$('#bRoom'),meal=$('#bMeal'),checkIn=$('#bCheckin'),checkOut=$('#bCheckout');
  const toISODate=date=>{
    const d=new Date(date.getTime()-date.getTimezoneOffset()*60000);
    return d.toISOString().slice(0,10);
  };
  const plusOneDay=value=>{
    if(!value)return '';
    const d=new Date(`${value}T00:00:00`);
    d.setDate(d.getDate()+1);
    return toISODate(d);
  };
  function updateEstimate(){
    if(!room||!meal)return;
    const nightlyRate=rates[room.value]?.[meal.value]||0;
    const nights=checkIn?.value&&checkOut?.value
      ?Math.round((new Date(`${checkOut.value}T00:00:00`)-new Date(`${checkIn.value}T00:00:00`))/86400000)
      :0;
    const values={
      sRoom:`${room.value} room`,
      sMeal:meal.value,
      sRate:formatMoney(nightlyRate),
      sNights:nights>0?String(nights):'—',
      sTotal:nights>0?formatMoney(nightlyRate*nights):'—'
    };
    Object.entries(values).forEach(([id,value])=>{const node=$(`#${id}`);if(node)node.textContent=value;});
  }
  if(room&&meal){
    const requestedRoom=new URLSearchParams(window.location.search).get('room');
    if(requestedRoom&&rates[requestedRoom])room.value=requestedRoom;
    const today=toISODate(new Date());
    if(checkIn)checkIn.min=today;
    if(checkOut)checkOut.min=checkIn?.value?plusOneDay(checkIn.value):plusOneDay(today);
    checkIn?.addEventListener('change',()=>{
      if(checkOut){
        checkOut.min=plusOneDay(checkIn.value||today);
        if(checkOut.value&&checkOut.value<checkOut.min)checkOut.value='';
      }
      updateEstimate();
    });
    [room,meal,checkOut].forEach(control=>control?.addEventListener('change',updateEstimate));
    updateEstimate();
  }

  // Gallery filters animate out/in and remain usable when filters are changed quickly.
  const grid=$('#galleryGrid');
  const galleryItems=$$('.gallery-item',grid||document);
  const filters=$$('.filters [data-filter]');
  const viewButtons=$$('.view-switch [data-view]');
  const liveCount=$('#galleryLiveCount');
  let activeFilter='All';
  let activeIndex=0;
  let visibleItems=[];
  function refreshGallery(){
    galleryItems.forEach(item=>{
      window.clearTimeout(item._hideTimer);
      const matches=activeFilter==='All'||item.dataset.category===activeFilter;
      if(matches){
        item.hidden=false;
        item.classList.remove('filter-out');
        item.classList.remove('filter-in');
        void item.offsetWidth;
        item.classList.add('filter-in');
      }else{
        item.classList.remove('filter-in');
        item.classList.add('filter-out');
        item._hideTimer=window.setTimeout(()=>{
          item.hidden=true;
          item.classList.remove('filter-out');
        },220);
      }
    });
    visibleItems=galleryItems.filter(item=>activeFilter==='All'||item.dataset.category===activeFilter);
    filters.forEach(button=>{
      const active=button.dataset.filter===activeFilter;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    if(liveCount)liveCount.textContent=`Showing ${visibleItems.length} photographs`;
  }
  filters.forEach(button=>button.addEventListener('click',()=>{
    activeFilter=button.dataset.filter||'All';
    refreshGallery();
  }));
  viewButtons.forEach(button=>button.addEventListener('click',()=>{
    if(!grid)return;
    const list=button.dataset.view==='list';
    grid.classList.toggle('list',list);
    viewButtons.forEach(other=>{
      const active=other===button;
      other.classList.toggle('active',active);
      other.setAttribute('aria-pressed',String(active));
    });
  }));
  refreshGallery();

  // Accessible photo viewer: keyboard navigation, focus trap and focus restoration.
  const lightbox=$('#lightbox'),lightboxImage=$('#lightboxImage'),lightboxCaption=$('#lightboxCaption');
  let lastGalleryTrigger=null;
  function showPhoto(index){
    if(!lightbox||!visibleItems.length)return;
    activeIndex=(index+visibleItems.length)%visibleItems.length;
    const item=visibleItems[activeIndex],image=$('img',item);
    if(!image)return;
    lightbox.inert=false;
    lightboxImage.src=image.src;
    lightboxImage.alt=image.alt;
    if(image.getAttribute('width'))lightboxImage.setAttribute('width',image.getAttribute('width'));
    if(image.getAttribute('height'))lightboxImage.setAttribute('height',image.getAttribute('height'));
    lightboxCaption.textContent=item.dataset.title||image.alt;
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden','false');
    document.body.classList.add('lightbox-open');
    // Flush the visibility change before moving keyboard focus into the viewer.
    void lightbox.offsetWidth;
    $('#lightboxClose')?.focus();
  }
  function closePhoto(){
    if(!lightbox)return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden','true');
    lightbox.inert=true;
    document.body.classList.remove('lightbox-open');
    if(lightboxImage)lightboxImage.removeAttribute('src');
    lastGalleryTrigger?.focus?.();
  }
  galleryItems.forEach(item=>item.addEventListener('click',()=>{
    lastGalleryTrigger=item;
    showPhoto(visibleItems.indexOf(item));
  }));
  $('#lightboxClose')?.addEventListener('click',closePhoto);
  $('#lightboxPrev')?.addEventListener('click',()=>showPhoto(activeIndex-1));
  $('#lightboxNext')?.addEventListener('click',()=>showPhoto(activeIndex+1));
  lightbox?.addEventListener('click',event=>{if(event.target===lightbox)closePhoto();});

  // Form UX: inline validation, check-out after check-in, and useful fallback when offline.
  $$('form.js-ajax').forEach(form=>{
    const status=$('.form-status',form);
    const submit=$('button[type="submit"]',form);
    const say=(message,kind='')=>{
      if(!status)return;
      status.textContent=message;
      status.className=`form-status ${kind}`.trim();
    };
    form.addEventListener('input',event=>event.target.removeAttribute?.('aria-invalid'));
    form.addEventListener('change',event=>event.target.removeAttribute?.('aria-invalid'));
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const start=form.elements.checkin?.value;
      const end=form.elements.checkout?.value;
      if(start&&end&&new Date(end)<=new Date(start)){
        form.elements.checkout.setAttribute('aria-invalid','true');
        form.elements.checkout.focus();
        say('Check-out must be at least one day after check-in.','err');
        return;
      }
      const firstInvalid=[...form.elements].find(control=>control.willValidate&&!control.checkValidity());
      if(firstInvalid){
        firstInvalid.setAttribute('aria-invalid','true');
        firstInvalid.focus();
        say('Please check the required fields and try again.','err');
        return;
      }
      if(form.elements._gotcha?.value)return;
      if(!navigator.onLine){
        say('You appear to be offline. Call +94 77 765 9300 or contact us on WhatsApp.','err');
        return;
      }
      if(submit)submit.disabled=true;
      say('Sending your enquiry…');
      try{
        const response=await fetch(form.action,{
          method:'POST',body:new FormData(form),headers:{Accept:'application/json'}
        });
        if(!response.ok)throw new Error(`Form endpoint returned ${response.status}`);
        form.reset();
        if(room&&meal){
          const requestedRoom=new URLSearchParams(window.location.search).get('room');
          if(requestedRoom&&rates[requestedRoom])room.value=requestedRoom;
          if(checkIn)checkIn.min=toISODate(new Date());
          if(checkOut)checkOut.min=checkIn?.value?plusOneDay(checkIn.value):plusOneDay(toISODate(new Date()));
          updateEstimate();
        }
        say('Thank you. Your enquiry has been sent. The hotel will be in touch.','ok');
      }catch(error){
        say('We could not send this just now. Please call +94 77 765 9300 or use WhatsApp.','err');
      }finally{
        if(submit)submit.disabled=false;
      }
    });
  });

  // One keyboard manager keeps menu and photo viewer accessible without conflicting handlers.
  window.addEventListener('keydown',event=>{
    if(panel?.classList.contains('open')){
      if(event.key==='Escape'){
        setMenu(false,true);
        return;
      }
      if(event.key==='Tab'){
        const focusable=$$('a[href],button:not([disabled])',panel).filter(el=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden');
        const first=focusable[0],last=focusable[focusable.length-1];
        if(first&&last&&!panel.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first).focus();}
        else if(first&&last&&event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(first&&last&&!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    }
    if(lightbox?.classList.contains('open')){
      if(event.key==='Escape'){closePhoto();return;}
      if(event.key==='ArrowLeft'){showPhoto(activeIndex-1);return;}
      if(event.key==='ArrowRight'){showPhoto(activeIndex+1);return;}
      if(event.key==='Tab'){
        const focusable=$$('button:not([disabled])',lightbox).filter(el=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden');
        const first=focusable[0],last=focusable[focusable.length-1];
        if(first&&last&&!lightbox.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first).focus();}
        else if(first&&last&&event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(first&&last&&!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    }
  });
})();
