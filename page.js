const menu = document.querySelector('nav');
const toggle = document.querySelector('.bar button');
const links = [...menu.querySelectorAll('a')];
const sections = links.map(a => document.querySelector(a.hash));
document.documentElement.classList.add('js');
toggle.hidden = false;
function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  menu.classList.toggle('open', open);
}
toggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});
function updateNav(){
  let current = 0;
  sections.forEach((section,i) => {
    if (section.getBoundingClientRect().top <= 130) current = i;
  });
  if (window.innerHeight + scrollY >= document.documentElement.scrollHeight-2) current = links.length-1;
  links.forEach((a,i) => {
    if(i === current) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', updateNav, {passive:true});
window.addEventListener('resize', updateNav);
updateNav();

// An illustrative optimization landscape. Draw rows from back to front
// so nearer slopes hide the grid behind them.
const ctx = document.querySelector('canvas').getContext('2d');
ctx.scale(2,2);
function line(points, stroke, weight, fill) {
  ctx.beginPath();
  points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  if (fill) {ctx.fillStyle = fill;ctx.fill()}
  ctx.strokeStyle = stroke;
  ctx.lineWidth = weight;
  ctx.stroke();
}
function point(x,y,r,color) {
  ctx.fillStyle = color;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
for(let x=14;x<520;x+=18) for(let y=14;y<400;y+=18){
  const opacity = .31*Math.min(1,(1-Math.hypot((x-260)/300,(y-205)/245))*3);
  if(opacity>0) point(x,y,.8,'rgba(81,112,189,'+opacity+')');
}
for (const [x,y] of [[68,86],[464,68],[32,302],[446,338]]) {
  line([[x-4,y],[x+4,y]],'#a0b4de',1);
  line([[x,y-4],[x,y+4]],'#a0b4de',1);
}
function surface(u,v) {
  const peak = (x,y,w,d) => Math.exp(-(((u-x)/w)**2+((v-y)/d)**2));
  const h=156*peak(-.085,-.34,.4,.43)+78*peak(-.64,.42,.4,.39)
    +114*peak(.67,.14,.35,.48)-36*peak(.03,.38,.45,.45)
    +16*Math.cos(4*u-2*v+.5)*Math.sin(3*v+u);
  return [260+144*u-103*v,231+58*u+93*v-h];
}
const N=46;
let prev;
for(let j=0;j<=N;j++){
  const row=Array.from({length:2*N+1},(_,i)=>surface(i/N-1,2*j/N-1));
  if(prev) {
    const poly = row.concat([...prev].reverse());
    line(poly,'#f3f6fe',.65,'#f3f6fe');
    for(let i=0;i<row.length;i+=2)
      line([prev[i],row[i]],i%8===0?'#3159c5':'#547bd8',i%8===0?1:.73);
    line(prev,'#3964ce',.78);
  }
  line(row,'#224fc2',.95);
  prev=row;
}
// A sample route across the surface.
const route=[[-.32,.93],[-.42,.66],[-.24,.54],[-.27,.31],[-.105,.19],[-.17,.034],[-.065,-.107],[-.111,-.22],[-.085,-.34]];
const trail=[];
route.slice(1).forEach(([u,v],i)=>{
  const [a,b]=route[i];
  for(let k=0;k<=20;k++) trail.push(surface(a+(u-a)*k/20,b+(v-b)*k/20));
});
line(trail,'#fcfcfa',4);
line(trail,'#dc5928',2.2);
route.forEach(([u,v],i)=>{
  const [x,y]=surface(u,v);
  const r=i===route.length-1?5.7:3.5;
  point(x,y,r+1.4,'#fcfcfa');
  point(x,y,r,'#df5724');
});

// Keep the standard form action for browsers without JavaScript.
const contact = document.querySelector('#contact-form');
if (contact && window.XMLHttpRequest && window.FormData && window.URLSearchParams) {
  const statusLine = contact.querySelector('[role=status]');
  const send = contact.querySelector('button[type=submit]');
  const fields = [...contact.querySelectorAll('[required]')];
  let pending = null;

  function notifySender(state, text) {
    statusLine.dataset.state = state;
    statusLine.textContent = text;
  }

  contact.addEventListener('input', event => {
    event.target.setCustomValidity('');
    if (pending) {
      // A late receipt must never erase a new draft.
      pending.edited = true;
    } else {
      notifySender('', '');
    }
  });

  contact.addEventListener('submit', event => {
    event.preventDefault();
    if (pending || contact.elements.namedItem('_honey').value) return;
    for (const field of fields) {
      if (!field.value.trim()) {
        field.setCustomValidity('Please fill in this field.');
        field.reportValidity();
        return;
      }
    }

    const data = new URLSearchParams(new FormData(contact));
    for (const field of fields) data.set(field.name, field.value.trim());
    const endpoint = new URL(contact.action);
    endpoint.pathname = '/ajax' + endpoint.pathname;
    const request = new XMLHttpRequest();
    const attempt = { uploaded: false, edited: false };
    pending = attempt;
    send.disabled = true;
    notifySender('pending', 'Sending your message…');

    // Keep listening for a late reply. A slow response is not a failed send.
    const slow = setTimeout(() => {
      notifySender('pending', attempt.uploaded
        ? 'Waiting for a receipt. Please don’t send your message again.'
        : 'Still connecting. Please keep this page open.');
    }, 12000);

    function finish(state, text) {
      if (pending !== attempt) return;
      clearTimeout(slow);
      pending = null;
      send.disabled = false;
      if (state === 'success' && !attempt.edited) contact.reset();
      notifySender(state, text);
    }

    function missingReceipt() {
      if (attempt.uploaded) {
        finish('notice', 'Your message left your browser and may already be in my inbox. Please don’t resend it yet.');
      } else {
        finish('error', 'Couldn’t connect. Check your connection and try again, or email me directly.');
      }
    }

    // Upload completion alone cannot prove that the service accepted the message.
    request.upload.onload = () => {
      attempt.uploaded = true;
      notifySender('pending', 'Waiting for confirmation…');
    };
    request.onerror = request.ontimeout = request.onabort = missingReceipt;
    request.onload = () => {
      const result = request.response;
      const accepted = result?.success === true || result?.success === 'true';
      const rejected = result?.success === false || result?.success === 'false';
      const needsActivation = /activat|confirm your email/i.test(result?.message || '');
      if (request.status >= 200 && request.status < 300 && accepted && !needsActivation) {
        finish('success', attempt.edited
          ? 'Thank you. Your original message was sent. Your edits are still here.'
          : 'Thank you. Your message has been sent.');
      } else if (rejected || needsActivation ||
                 (request.status >= 400 && request.status < 500 && request.status !== 408)) {
        finish('error', 'The form service didn’t accept your message. Please email me directly.');
      } else {
        missingReceipt();
      }
    };

    try {
      request.open('POST', endpoint.href);
      request.responseType = 'json';
      request.setRequestHeader('Accept', 'application/json');
      request.send(data);
    } catch {
      missingReceipt();
    }
  });
}
