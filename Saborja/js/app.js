
const $ = (s) => document.querySelector(s);
// Preços do cardápio (demonstração) e regras dos cupons
const PRICES={'Combo da Casa':32.9,'Pizza da Nonna':44.9,'Combo Sushi':39.9,'Combo Duplo':47.9,'Pizza média':39.9,'Refri + sobremesa':12.9,'Classic Burger':27.9,'Duplo Bacon':34.9,'Batata da Casa':16.9};
const COUPONS={SABOR10:{type:'percent',value:10,min:40,label:'10% de desconto'},VEMPROSABOR:{type:'fixed',value:8,min:0,label:'R$ 8,00 de desconto'}};
let checkout={code:null,sub:0,disc:0};
let restQuery='',redrawStates=null;
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Contas (demonstração): usuários e sessão ficam no localStorage do navegador
function getUsers(){try{const u=JSON.parse(localStorage.getItem('saborja_users')||'[]');return Array.isArray(u)?u:[]}catch{return []}}
function getSession(){try{return JSON.parse(localStorage.getItem('saborja_session')||'null')}catch{return null}}
async function hashPass(p,salt){
 const data=new TextEncoder().encode(salt+':'+p);
 if(window.crypto&&window.crypto.subtle){const b=await window.crypto.subtle.digest('SHA-256',data);return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
 let h=5381;for(const c of data)h=((h<<5)+h+c)>>>0;return 'x'+h;
}
async function registerUser({name,email,phone,pass}){
 const users=getUsers(),em=email.trim().toLowerCase();
 if(users.some(u=>u.email===em))return{ok:false,msg:'Este e-mail já está cadastrado. Entre na sua conta.'};
 const u={name:name.trim(),email:em,phone,hash:await hashPass(pass,em)};
 users.push(u);localStorage.setItem('saborja_users',JSON.stringify(users));
 localStorage.setItem('saborja_session',JSON.stringify({name:u.name,email:u.email}));
 return{ok:true};
}
async function loginUser(email,pass){
 const em=email.trim().toLowerCase(),u=getUsers().find(x=>x.email===em);
 if(!u||u.hash!==await hashPass(pass,em))return{ok:false,msg:'E-mail ou senha incorretos.'};
 localStorage.setItem('saborja_session',JSON.stringify({name:u.name,email:u.email}));
 return{ok:true};
}
const norm=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function calcDiscount(code,subtotal){
 const c=COUPONS[code];
 if(!c)return{ok:false,msg:'Cupom inválido. Confira o código digitado.'};
 if(subtotal<=0)return{ok:false,msg:'Adicione itens ao carrinho para usar um cupom.'};
 if(c.min&&subtotal<=c.min)return{ok:false,msg:`Este cupom vale para pedidos acima de ${money(c.min)}. Seu pedido está em ${money(subtotal)}.`};
 const d=c.type==='percent'?Math.round(subtotal*c.value)/100:Math.min(c.value,subtotal);
 return{ok:true,discount:d};
}
// Estados (UF) em que cada restaurante atende — dados de demonstração
const RESTAURANTS=[
 {id:'burguer-house',name:'Burguer House',emoji:'🍔',tag:'HAMBÚRGUER ARTESANAL',rating:'4,8',time:'30–40 min',min:15,keys:'burguer house hamburguer hamburger',states:['PR','SP','SC','RS','RJ','MG'],menu:[
  {name:'Classic Burger',desc:'Pão brioche, burger 160g, queijo e molho especial.',price:27.9},
  {name:'Duplo Bacon',desc:'Dois burgers, cheddar cremoso e bacon crocante.',price:34.9},
  {name:'Batata da Casa',desc:'Porção de batatas com páprica.',price:16.9}]},
 {id:'pizza-da-nonna',name:'Pizza da Nonna',emoji:'🍕',tag:'PIZZARIA ITALIANA',rating:'4,7',time:'35–50 min',min:25,keys:'pizza da nonna italiana pizza',states:['SP','RS','SC','PR','MG','ES'],menu:[
  {name:'Pizza Margherita',desc:'Mussarela, tomate fatiado e manjericão fresco.',price:44.9},
  {name:'Pizza Calabresa',desc:'Calabresa fatiada, cebola e azeitonas.',price:46.9},
  {name:'Pizza Quatro Queijos',desc:'Mussarela, provolone, parmesão e gorgonzola.',price:52.9},
  {name:'Pizza Portuguesa',desc:'Presunto, ovos, cebola, ervilha e mussarela.',price:49.9},
  {name:'Lasanha à Bolonhesa',desc:'Massa fresca, molho de carne e queijo gratinado.',price:38.9},
  {name:'Pão de Alho',desc:'Seis fatias com manteiga de ervas e alho.',price:14.9},
  {name:'Refrigerante 2L',desc:'Cola, guaraná ou limão.',price:12.9}]},
 {id:'sushi-zen',name:'Sushi Zen',emoji:'🍣',tag:'COMIDA JAPONESA',rating:'4,9',time:'25–40 min',min:30,keys:'sushi zen japonesa sushi',states:['SP','RJ','PR','DF','BA','PE'],menu:[
  {name:'Combo 12 Peças',desc:'Seleção do chef com sushis e sashimis.',price:39.9},
  {name:'Combo 20 Peças',desc:'Niguiris, uramakis e hot rolls para dividir.',price:62.9},
  {name:'Hot Roll (10 un)',desc:'Salmão empanado com cream cheese e molho tarê.',price:29.9},
  {name:'Temaki de Salmão',desc:'Cone de alga com salmão fresco, arroz e cebolinha.',price:27.9},
  {name:'Sashimi de Salmão',desc:'Oito fatias de salmão fresco.',price:34.9},
  {name:'Yakisoba',desc:'Macarrão salteado com legumes e carne.',price:32.9},
  {name:'Guioza (6 un)',desc:'Pastéis japoneses grelhados recheados com carne.',price:22.9}]},
 {id:'doce-momento',name:'Doce Momento',emoji:'🍰',tag:'SOBREMESAS E DOCES',rating:'4,8',time:'20–35 min',min:12,keys:'doce momento sobremesa sobremesas doces',states:['PR','SP','SC','RS','RJ','MG','GO'],menu:[
  {name:'Petit Gâteau',desc:'Bolo de chocolate com centro cremoso e sorvete de creme.',price:24.9},
  {name:'Cheesecake de Frutas Vermelhas',desc:'Base crocante, creme suave e calda de frutas vermelhas.',price:21.9},
  {name:'Brownie com Sorvete',desc:'Brownie quente com sorvete de baunilha e calda de chocolate.',price:19.9},
  {name:'Pudim de Leite',desc:'Fatia generosa com calda de caramelo.',price:12.9},
  {name:'Torta de Limão',desc:'Massa amanteigada, creme de limão e merengue.',price:18.9},
  {name:'Milkshake de Morango',desc:'400 ml com sorvete de creme e morangos.',price:17.9}]}
];
RESTAURANTS.forEach(r=>r.menu.forEach(i=>{PRICES[i.name]=i.price}));
// Favoritos (produtos e restaurantes) ficam no localStorage do navegador
const EXTRA_EMOJI={'Combo da Casa':'🍔','Pizza da Nonna':'🍕','Combo Sushi':'🍣','Combo Duplo':'🍔','Pizza média':'🍕','Refri + sobremesa':'🥤'};
const EXTRA_DESC={'Combo da Casa':'Hambúrguer artesanal + fritas + bebida','Pizza da Nonna':'Mussarela, tomate e manjericão','Combo Sushi':'12 peças selecionadas','Combo Duplo':'Dois burgers + fritas','Pizza média':'Sabores selecionados','Refri + sobremesa':'Complete seu pedido'};
function findItem(n){for(const r of RESTAURANTS){const i=r.menu.find(x=>x.name===n);if(i)return{emoji:r.emoji,desc:i.desc}}return{emoji:EXTRA_EMOJI[n]||'🍽️',desc:EXTRA_DESC[n]||''}}
function getFavs(kind){try{const a=JSON.parse(localStorage.getItem('saborja_fav_'+kind)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function setFavs(kind,a){localStorage.setItem('saborja_fav_'+kind,JSON.stringify(a))}
function toggleFav(kind,key){const a=getFavs(kind),i=a.indexOf(key);if(i>=0)a.splice(i,1);else a.push(key);setFavs(kind,a);return i<0}
function updateFavCount(){const el=$('#favCount');if(!el)return;const n=getFavs('products').length+getFavs('restaurants').length;el.textContent=n;el.hidden=!n}
function paintFav(b){const on=getFavs('products').includes(b.dataset.fav);b.textContent=on?'♥':'♡';b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',(on?'Remover dos favoritos: ':'Adicionar aos favoritos: ')+b.dataset.fav)}
function addHearts(){
 const targets=[...document.querySelectorAll('[data-add]')].filter(b=>!b.closest('#favProducts'));
 const prod=$('#addProduct');if(prod)targets.push(prod);
 targets.forEach(b=>{
  const w=document.createElement('div');w.className='item-actions';
  const h=document.createElement('button');h.type='button';h.className='fav-btn';h.dataset.fav=b.dataset.add||'Classic Burger';paintFav(h);
  b.replaceWith(w);w.append(h,b);
 });
}
const money = n => n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
function getCart(){try{return JSON.parse(localStorage.getItem('saborja_cart')||'[]')}catch{return []}}
function saveCart(c){localStorage.setItem('saborja_cart',JSON.stringify(c));updateCartCount()}
function addItem(name){let c=getCart();let item=c.find(x=>x.name===name);if(item)item.qty++;else c.push({name,qty:1,price:PRICES[name]??27.9});saveCart(c);toast(name+' adicionado ao carrinho!')}
function updateCartCount(){let n=getCart().reduce((a,x)=>a+x.qty,0);const el=$('#cartCount');if(el)el.textContent=n}
document.addEventListener('DOMContentLoaded',()=>{
 updateCartCount();
 // Cabeçalho: mostra o nome de quem está conectado
 const ses=getSession(),loginLink=document.querySelector('.top-actions a[href="login.html"]');
 if(ses&&loginLink){loginLink.textContent='Olá, '+ses.name.split(' ')[0];loginLink.href='perfil.html'}
 if($('#coName')&&ses)$('#coName').value=ses.name;
 // Minha conta
 if($('#profName')){
  if(ses){$('#profName').textContent='Olá, '+ses.name.split(' ')[0]+'!';$('#profInfo').textContent=ses.email;$('#profLink').hidden=true}
  else{$('#profName').textContent='Olá, visitante!';$('#profInfo').textContent='Entre para acompanhar seus dados e pedidos.';$('#profLink').textContent='Entrar ou criar conta →';$('#profLink').href='login.html';if($('#logoutBtn'))$('#logoutBtn').hidden=true}
 }
 // Página do restaurante — cardápio conforme ?id=
 if($('#menuList')){
  const id=new URLSearchParams(location.search).get('id');
  const r=RESTAURANTS.find(x=>x.id===id)||RESTAURANTS[0];
  document.title=`${r.name} | SaborJá`;
  $('#restEmoji').textContent=r.emoji;$('#restTag').textContent=r.tag;$('#restName').textContent=r.name;
  $('#restMeta').textContent=`★ ${r.rating} · ${r.time} · Pedido mínimo ${money(r.min)}`;
  $('#menuList').innerHTML=r.menu.map(i=>`<article><div><h3>${i.name}</h3><p>${i.desc}</p><b>${money(i.price)}</b></div><button class="btn small" data-add="${i.name}">Adicionar</button></article>`).join('');
 }
 // Favoritos: coração nos produtos e contador no cabeçalho
 updateFavCount();addHearts();
 document.addEventListener('click',e=>{
  const b=e.target.closest('.fav-btn');if(!b)return;
  const name=b.dataset.fav,on=toggleFav('products',name);
  document.querySelectorAll('.fav-btn').forEach(x=>{if(x.dataset.fav===name)paintFav(x)});
  updateFavCount();toast(on?`${name} adicionado aos favoritos`:`${name} removido dos favoritos`);
 });
 $('#menuToggle')?.addEventListener('click',()=>document.querySelector('.topbar nav')?.classList.toggle('open'));
 document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>addItem(b.dataset.add)));
 document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);toast('Cupom copiado!')}catch{toast('Código: '+b.dataset.copy)}}));
 const searchBox=$('#searchRestaurant');
 if(searchBox){
  const applySearch=()=>{
   restQuery=norm(searchBox.value);let shown=0;
   document.querySelectorAll('#restaurantList [data-name]').forEach(c=>{const ok=!restQuery||norm(c.dataset.name).includes(restQuery);c.hidden=!ok;if(ok)shown++});
   $('#emptySearch').hidden=shown>0;
   if(redrawStates)redrawStates();
  };
  searchBox.addEventListener('input',applySearch);
  const cat=new URLSearchParams(location.search).get('categoria');
  if(cat)searchBox.value=cat;
  applySearch();
 }
 document.querySelectorAll('.category').forEach(b=>b.addEventListener('click',()=>{location.href='restaurantes.html?categoria='+encodeURIComponent(b.dataset.filter)}));
 const favBtn=$('#favoriteBtn');
 if(favBtn){
  const rid=(RESTAURANTS.find(x=>x.id===new URLSearchParams(location.search).get('id'))||RESTAURANTS[0]).id;
  const paint=()=>{const on=getFavs('restaurants').includes(rid);favBtn.textContent=on?'♥ Favoritado':'♡ Favoritar';favBtn.setAttribute('aria-pressed',String(on))};
  paint();
  favBtn.addEventListener('click',()=>{const on=toggleFav('restaurants',rid);paint();updateFavCount();toast(on?'Restaurante adicionado aos favoritos':'Restaurante removido dos favoritos')});
 }
 let qty=1;$('#plus')?.addEventListener('click',()=>{$('#qty').textContent=++qty});$('#minus')?.addEventListener('click',()=>{if(qty>1)$('#qty').textContent=--qty});
 $('#addProduct')?.addEventListener('click',()=>{for(let i=0;i<qty;i++)addItem('Classic Burger')});
 if($('#cartItems')){
  const box=$('#cartItems');
  const draw=()=>{
   const c=getCart();
   box.innerHTML=c.length?c.map((x,i)=>`<div class="cart-row"><div class="cart-info"><b>${esc(x.name)}</b><small>${money(x.price)} cada</small></div><div class="quantity small"><button type="button" data-dec="${i}" aria-label="Diminuir quantidade"${x.qty<2?' disabled':''}>−</button><strong>${x.qty}</strong><button type="button" data-inc="${i}" aria-label="Aumentar quantidade">+</button></div><strong class="cart-sub">${money(x.price*x.qty)}</strong><button type="button" class="remove-btn" data-remove="${i}" aria-label="Remover ${esc(x.name)}">Remover</button></div>`).join(''):'<p class="muted">Seu carrinho está vazio. Explore os restaurantes e adicione seus pratos.</p>';
   $('#cartTotal').textContent=money(c.reduce((a,x)=>a+x.price*x.qty,0));
   $('#clearCart').hidden=!c.length;
  };
  box.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   const c=getCart(),d=b.dataset;
   if(d.remove!==undefined){const [it]=c.splice(+d.remove,1);toast(`${it.name} removido do carrinho`)}
   else if(d.inc!==undefined)c[+d.inc].qty++;
   else if(d.dec!==undefined&&c[+d.dec].qty>1)c[+d.dec].qty--;
   else return;
   saveCart(c);draw();
  });
  $('#clearCart').addEventListener('click',()=>{saveCart([]);toast('Carrinho esvaziado');draw()});
  draw();
 }
 $('#checkoutForm')?.addEventListener('submit',e=>{e.preventDefault();if(!getCart().length){toast('Seu carrinho está vazio. Adicione itens antes de confirmar.');return}const g=id=>$('#'+id).value.trim();localStorage.setItem('saborja_order',JSON.stringify({name:g('coName'),cep:g('coCep'),street:g('coStreet'),number:g('coNumber'),comp:g('coComp'),district:g('coDistrict'),city:g('coCity'),uf:g('coUf').toUpperCase(),payment:$('#payment').value,items:getCart(),subtotal:checkout.sub,coupon:checkout.code||'',discount:checkout.disc,total:checkout.sub-checkout.disc}));localStorage.removeItem('saborja_cart');location.href='pedido.html'});
 $('#loginForm')?.addEventListener('submit',async e=>{
  e.preventDefault();const msg=$('#loginMessage'),say=(t,c)=>{msg.className='muted form-msg '+c;msg.textContent=t};
  say('Entrando...','');
  const r=await loginUser($('#lgEmail').value,$('#lgPass').value);
  if(!r.ok){say(r.msg,'error');return}
  say('Login realizado! Redirecionando...','ok');
  const next=new URLSearchParams(location.search).get('next');
  setTimeout(()=>{location.href=/^[a-z-]+\.html$/.test(next||'')?next:'index.html'},700);
 });
 $('#rgPhone')?.addEventListener('input',e=>{const d=e.target.value.replace(/\D/g,'').slice(0,11);e.target.value=d.length>6?`(${d.slice(0,2)}) ${d.slice(2,d.length>10?7:6)}-${d.slice(d.length>10?7:6)}`:d.length>2?`(${d.slice(0,2)}) ${d.slice(2)}`:d});
 $('#registerForm')?.addEventListener('submit',async e=>{
  e.preventDefault();const msg=$('#registerMessage'),say=(t,c)=>{msg.className='muted form-msg '+c;msg.textContent=t};
  const name=$('#rgName').value.trim(),phone=$('#rgPhone').value.trim(),pass=$('#rgPass').value,digits=phone.replace(/\D/g,'');
  if(name.split(/\s+/).length<2){say('Informe nome e sobrenome.','error');return}
  if(digits.length<10){say('Informe o telefone com DDD.','error');return}
  if(pass!==$('#rgPass2').value){say('As senhas não coincidem.','error');return}
  const r=await registerUser({name,email:$('#rgEmail').value,phone,pass});
  if(!r.ok){say(r.msg,'error');return}
  say('Conta criada! Redirecionando...','ok');
  setTimeout(()=>{location.href='index.html'},900);
 });
 $('#logoutBtn')?.addEventListener('click',()=>{localStorage.removeItem('saborja_session');toast('Você saiu da conta.');setTimeout(()=>{location.href='index.html'},800)});
 if($('#favProducts')){
  const drawFav=()=>{
   const prods=getFavs('products'),rests=getFavs('restaurants').map(id=>RESTAURANTS.find(r=>r.id===id)).filter(Boolean);
   $('#favProducts').innerHTML=prods.length?prods.map(n=>{const it=findItem(n);return `<article class="food-card"><div class="food-emoji">${it.emoji}</div><h3>${esc(n)}</h3><p>${esc(it.desc)}</p><b>${money(PRICES[n]??27.9)}</b><div class="item-actions"><button type="button" class="outline" data-unfav="${esc(n)}">Remover</button><button type="button" class="btn small" data-add="${esc(n)}">Adicionar</button></div></article>`}).join(''):'<p class="muted empty">Você ainda não favoritou nenhum produto. Toque no ♡ ao lado de um prato para guardá-lo aqui.</p>';
   $('#favRestaurants').innerHTML=rests.length?rests.map(r=>`<article class="food-card"><div class="food-emoji">${r.emoji}</div><h3>${r.name}</h3><p>${r.tag} • ★ ${r.rating}</p><div class="item-actions"><button type="button" class="outline" data-unfavrest="${r.id}">Remover</button><a class="btn small" href="restaurante.html?id=${r.id}">Pedir agora</a></div></article>`).join(''):'<p class="muted empty">Nenhum restaurante favorito ainda. Use "♡ Favoritar" na página de um restaurante.</p>';
   $('#clearFavorites').hidden=!(prods.length||rests.length);
   updateFavCount();
  };
  $('#favProducts').addEventListener('click',e=>{
   const a=e.target.closest('[data-add]');if(a){addItem(a.dataset.add);return}
   const u=e.target.closest('[data-unfav]');if(u){toggleFav('products',u.dataset.unfav);drawFav()}
  });
  $('#favRestaurants').addEventListener('click',e=>{const u=e.target.closest('[data-unfavrest]');if(u){toggleFav('restaurants',u.dataset.unfavrest);drawFav()}});
  $('#clearFavorites').addEventListener('click',()=>{setFavs('products',[]);setFavs('restaurants',[]);drawFav();toast('Lista de favoritos limpa')});
  drawFav();
 }
 $('#helpBtn')?.addEventListener('click',()=>{let q=$('#helpSearch').value.toLowerCase();let found=[...document.querySelectorAll('#faq details')].filter(d=>d.textContent.toLowerCase().includes(q));$('#helpMessage').textContent=q?(found.length?`${found.length} resposta(s) encontrada(s).`:'Não encontramos uma resposta. Tente outras palavras.'):'Digite sua dúvida para pesquisar.';found.forEach(d=>d.open=true)});
 let stage=0;$('#nextStep')?.addEventListener('click',()=>{let steps=[...document.querySelectorAll('.step')];if(stage<steps.length-1){stage++;steps[stage].classList.add('active');$('#trackingMessage').textContent='Etapa atualizada: '+steps[stage].querySelector('b').textContent;}else $('#trackingMessage').textContent='Seu pedido foi entregue. Bom apetite!'});
 // Checkout — resumo do pedido e cupom de desconto
 if($('#orderSummary')){
  let cart=getCart(),sub=cart.reduce((a,x)=>a+x.price*x.qty,0);
  const msg=$('#couponMsg'),setMsg=(t,c)=>{msg.className='muted cep-msg '+(c||'');msg.textContent=t};
  const render=()=>{
   const disc=checkout.code?calcDiscount(checkout.code,sub).discount:0;
   checkout={code:checkout.code,sub,disc};
   $('#orderSummary').innerHTML=(cart.length?cart.map((x,i)=>`<div class="summary-row"><span>${esc(x.name)} × ${x.qty}</span><span>${money(x.price*x.qty)} <button type="button" class="link-remove" data-remove="${i}" aria-label="Remover ${esc(x.name)}">Remover</button></span></div>`).join(''):'<p class="muted">Seu carrinho está vazio. <a href="restaurantes.html"><u>Escolha um restaurante</u></a></p>')
    +`<div class="summary-row"><span>Subtotal</span><span>${money(sub)}</span></div>`
    +(checkout.code?`<div class="summary-row discount"><span>Cupom ${checkout.code}</span><span>− ${money(disc)}</span></div>`:'')
    +`<div class="summary-row total"><b>Total</b><b>${money(sub-disc)}</b></div>`;
  };
  const apply=()=>{
   const code=$('#couponInput').value.trim().toUpperCase();
   if(!code){if(checkout.code){checkout.code=null;setMsg('Cupom removido.')}else setMsg('Digite o código do cupom.','error');render();return}
   const r=calcDiscount(code,sub);
   if(!r.ok){checkout.code=null;setMsg(r.msg,'error')}
   else{checkout.code=code;setMsg(`Cupom ${code} aplicado: ${COUPONS[code].label}.`,'ok')}
   render();
  };
  $('#applyCoupon').addEventListener('click',apply);
  $('#orderSummary').addEventListener('click',e=>{
   const b=e.target.closest('[data-remove]');if(!b)return;
   const c=getCart(),[it]=c.splice(+b.dataset.remove,1);
   saveCart(c);cart=c;sub=c.reduce((a,x)=>a+x.price*x.qty,0);
   toast(`${it.name} removido do pedido`);
   if(checkout.code&&!calcDiscount(checkout.code,sub).ok){checkout.code=null;setMsg('Cupom removido: o pedido não atinge o valor mínimo.','error')}
   render();
  });
  $('#couponInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply()}});
  render();
 }
 // Pedido confirmado — resumo com o valor total
 if($('#orderRecap')){
  let o=null;try{o=JSON.parse(localStorage.getItem('saborja_order')||'null')}catch{}
  if(o&&Array.isArray(o.items)&&o.items.length){
   const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
   const subt=o.items.reduce((a,x)=>a+x.price*x.qty,0),disc=o.discount||0,total=o.total??(subt-disc);
   $('#orderRecap').innerHTML=o.items.map(x=>`<div class="summary-row"><span>${esc(x.name)} × ${x.qty}</span><span>${money(x.price*x.qty)}</span></div>`).join('')
    +`<div class="summary-row"><span>Subtotal</span><span>${money(subt)}</span></div>`
    +(o.coupon&&disc>0?`<div class="summary-row discount"><span>Cupom ${esc(o.coupon)}</span><span>− ${money(disc)}</span></div>`:'')
    +`<div class="summary-row total"><b>Total do pedido</b><b>${money(total)}</b></div>`
    +`<div class="summary-row"><span>Pagamento</span><span>${esc(o.payment||'')}</span></div>`;
   $('#orderPanel').hidden=false;
  }
 }
 // API ViaCEP — preenche o endereço no checkout
 const cepIn=$('#coCep');
 if(cepIn){
  const msg=$('#coCepMsg');let last='';
  const setMsg=(t,c)=>{msg.className='muted cep-msg '+(c||'');msg.textContent=t};
  const lookup=async()=>{
   const cep=cepIn.value.replace(/\D/g,'');
   if(cep.length!==8||cep===last)return;
   last=cep;setMsg('Buscando endereço...');
   try{
    const r=await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    const d=await r.json();
    if(d.erro){last='';setMsg('CEP não encontrado. Confira os números ou preencha o endereço manualmente.','error');return}
    $('#coStreet').value=d.logradouro||'';$('#coDistrict').value=d.bairro||'';$('#coCity').value=d.localidade||'';$('#coUf').value=d.uf||'';
    setMsg('Endereço encontrado. Informe o número.','ok');
    (d.logradouro?$('#coNumber'):$('#coStreet')).focus();
   }catch{last='';setMsg('Não foi possível consultar o CEP agora. Preencha o endereço manualmente.','error')}
  };
  cepIn.addEventListener('input',()=>{const v=cepIn.value.replace(/\D/g,'').slice(0,8);cepIn.value=v.length>5?v.slice(0,5)+'-'+v.slice(5):v;if(v.length<8)last='';lookup()});
 }
 // API IBGE — estados e restaurantes disponíveis em cada um
 if($('#stateList')){(async()=>{
  const box=$('#stateList'),sel=$('#stateFilter');
  try{
   const resp=await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome');
   if(!resp.ok)throw 0;
   const all=await resp.json();
   sel.innerHTML='<option value="">Todos os estados</option>'+all.map(x=>`<option value="${x.sigla}">${x.nome} (${x.sigla})</option>`).join('');
   const withRest=x=>RESTAURANTS.filter(r=>r.states.includes(x.sigla)&&(!restQuery||norm(r.keys).includes(restQuery)));
   const draw=()=>{
    const f=sel.value;let list=all.filter(x=>!f||x.sigla===f);if(restQuery)list=list.filter(x=>withRest(x).length);
    box.innerHTML=!list.length?'<p class="muted">Nenhum estado com esse restaurante.</p>':list.map(x=>{const rs=withRest(x);return `<article class="state-item${rs.length?'':' empty'}"><h3>${x.nome} <small>${x.sigla}</small></h3>${rs.length?`<div class="chips">${rs.map(r=>`<a href="restaurante.html?id=${r.id}">${r.emoji} ${r.name}</a>`).join('')}</div>`:'<p class="muted">Ainda não atendemos este estado.</p>'}</article>`}).join('');
    $('#statesCount').textContent=`${all.filter(x=>withRest(x).length).length} de ${all.length} estados com restaurantes`;
   };
   sel.addEventListener('change',draw);redrawStates=draw;draw();
  }catch{box.innerHTML='<p class="muted">Não foi possível carregar os estados agora. Atualize a página para tentar de novo.</p>'}
 })()}
 // API de rota — Nominatim (endereço → coordenadas) + OSRM (rota) + Leaflet (mapa)
 if($('#map')){(async()=>{
  const status=$('#routeStatus'),ORIGIN={lat:-25.4297,lon:-49.2719};
  let o=null;try{o=JSON.parse(localStorage.getItem('saborja_order')||'null')}catch{}
  if(!o||!o.street){status.textContent='Não encontramos um endereço de entrega. Finalize um pedido para ver a rota.';$('#map').hidden=true;return}
  $('#routeAddress').textContent=`${o.street}, ${o.number}${o.comp?' ('+o.comp+')':''} — ${o.district}, ${o.city}/${o.uf} · CEP ${o.cep}`;
  try{
   const map=L.map('map').setView([ORIGIN.lat,ORIGIN.lon],13);
   L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Tiles © Esri'}).addTo(map);
   L.marker([ORIGIN.lat,ORIGIN.lon]).addTo(map).bindPopup('Saída: Burguer House (endereço fictício)');
   status.textContent='Localizando o endereço de entrega...';
   const tries=[`${o.street}, ${o.number}, ${o.city}, ${o.uf}, Brasil`,`${o.street}, ${o.city}, ${o.uf}, Brasil`,`${o.cep}, Brasil`,`${o.city}, ${o.uf}, Brasil`];
   let dest=null;
   for(let i=0;i<tries.length&&!dest;i++){
    if(i)await new Promise(r=>setTimeout(r,1100));
    const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q='+encodeURIComponent(tries[i]));
    const a=await r.json();
    if(a.length)dest={lat:+a[0].lat,lon:+a[0].lon,exact:i<2};
   }
   if(!dest){status.textContent='Não foi possível localizar este endereço no mapa.';return}
   L.marker([dest.lat,dest.lon]).addTo(map).bindPopup('Endereço de entrega');
   status.textContent='Calculando a rota...';
   const rr=await fetch(`https://router.project-osrm.org/route/v1/driving/${ORIGIN.lon},${ORIGIN.lat};${dest.lon},${dest.lat}?overview=full&geometries=geojson&steps=true`);
   const rd=await rr.json();
   if(rd.code!=='Ok'||!rd.routes.length){map.fitBounds([[ORIGIN.lat,ORIGIN.lon],[dest.lat,dest.lon]],{padding:[30,30]});status.textContent='Não foi possível traçar a rota até este endereço.';return}
   const rt=rd.routes[0];
   const line=L.polyline(rt.geometry.coordinates.map(([x,y])=>[y,x]),{color:'#e94b35',weight:5}).addTo(map);
   map.fitBounds(line.getBounds(),{padding:[30,30]});
   const mins=Math.round(rt.duration/60);
   $('#routeDist').textContent=(rt.distance/1000).toFixed(1).replace('.',',')+' km';
   $('#routeTime').textContent=mins>=60?`${Math.floor(mins/60)} h ${mins%60} min`:`${mins} min`;
   $('#routeSummary').hidden=false;
   const mod={left:'à esquerda',right:'à direita',straight:'em frente','slight left':'levemente à esquerda','slight right':'levemente à direita','sharp left':'fechando à esquerda','sharp right':'fechando à direita',uturn:'para retornar'};
   const say=s=>{const m=s.maneuver,n=s.name||'via sem nome',d=s.distance>=1000?(s.distance/1000).toFixed(1).replace('.',',')+' km':Math.round(s.distance)+' m';
    if(m.type==='depart')return `Saia do restaurante e siga por ${n} (${d})`;
    if(m.type==='arrive')return 'Você chegou ao endereço de entrega';
    if(/roundabout|rotary/.test(m.type))return `Na rotatória, siga por ${n} (${d})`;
    if(m.type==='continue'||m.type==='new name')return `Continue por ${n} (${d})`;
    return `Vire ${mod[m.modifier]||''} em ${n} (${d})`};
   const ol=$('#routeSteps');
   rt.legs[0].steps.forEach(s=>{const li=document.createElement('li');li.textContent=say(s);ol.appendChild(li)});
   status.textContent=dest.exact?'Rota calculada.':'Rota calculada até a região do endereço (localização aproximada).';
  }catch{status.textContent='Não foi possível carregar o mapa e a rota agora. Tente novamente em instantes.'}
 })()}
});
