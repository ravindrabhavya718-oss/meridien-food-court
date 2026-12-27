'use strict';
const $ = (s, root=document)=>root.querySelector(s);
const $$ = (s, root=document)=>Array.from(root.querySelectorAll(s));
const esc = x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const rupee = n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const uid = ()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
const seed = [
{id:'biryani',name:'Chicken Dum Biryani',category:'Biryani',veg:false,price:249,description:'Fragrant basmati rice, tender chicken and aromatic spices.',photo:0},
{id:'tandoori',name:'Tandoori Chicken',category:'Tandoori',veg:false,price:299,description:'Smoky, spice-marinated chicken served with onion and lime.',photo:1},
{id:'noodles',name:'Hakka Noodles',category:'Chinese',veg:true,price:179,description:'Wok-tossed noodles with crisp vegetables and savory seasoning.',photo:2},
{id:'paneer',name:'Paneer Butter Masala',category:'Indian',veg:true,price:219,description:'Soft paneer in a rich, creamy tomato gravy.',photo:3},
{id:'feast',name:'Indian Family Feast',category:'Indian',veg:false,price:649,description:'A sample sharing platter with assorted Indian favourites.',photo:4},
{id:'gulab',name:'Gulab Jamun',category:'Desserts',veg:true,price:89,description:'Warm golden dumplings soaked in fragrant sugar syrup.',photo:5}
];
const cats=['All dishes','Biryani','Tandoori','Chinese','Indian','Desserts','Vegetarian','Non-vegetarian'];
const itemCats=['Biryani','Tandoori','Chinese','Indian','Desserts','Starters','Beverages'];
const storageKey='meridien-demo-v1';
let state={menu:seed.map(x=>({...x})),cart:{},orders:[],bookings:[],tables:8};
let persistence=true;
try{const parsed=JSON.parse(localStorage.getItem(storageKey)||'null');if(parsed&&Array.isArray(parsed.menu)&&Array.isArray(parsed.bookings)&&Array.isArray(parsed.orders)){state={...state,...parsed};}}catch(e){persistence=false;}
const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(e){persistence=false;notify('Browser storage is unavailable; demo changes may not persist.');}};
const rawTable=new URLSearchParams(location.search).get('table');
const table=(/^\d{1,2}$/.test(rawTable||'')&&+rawTable>=1&&+rawTable<=30)?+rawTable:null;
let category='All dishes',adminTab='Overview',editId=null,qrCanvas=null,verifiedAdmin=false,toastTimer;
const notify=msg=>{const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),2700);};
const currentItems=()=>Object.entries(state.cart).map(([id,quantity])=>({item:state.menu.find(x=>x.id===id),quantity:Number(quantity)})).filter(x=>x.item&&x.quantity>0);
const sum=()=>currentItems().reduce((a,x)=>a+x.item.price*x.quantity,0);
const updateCount=()=>$('#cart-count').textContent=currentItems().reduce((a,x)=>a+x.quantity,0);
function showDialog(id){$$('dialog[open]').forEach(d=>d.close());const d=$(id);d.showModal();}
function renderMenu(){
 const allCats=[...new Set([...cats,...state.menu.map(x=>x.category)])];
 $('#filters').innerHTML=allCats.map(x=>'<button class="filter '+(category===x?'active':'')+'" data-filter="'+esc(x)+'" aria-pressed="'+(category===x)+'">'+esc(x)+'</button>').join('');
 let query=$('#search-menu').value.trim().toLowerCase();
 let visible=state.menu.filter(x=>(category==='All dishes'||(category==='Vegetarian'?x.veg:category==='Non-vegetarian'?!x.veg:x.category===category))&&(!query||[x.name,x.category,x.description].join(' ').toLowerCase().includes(query)));
 $('#food-grid').innerHTML=visible.length?visible.map(x=>'<article class="food-card"><div class="food-photo food-'+Number(x.photo)+'" role="img" aria-label="Illustrative food photograph"></div><div class="food-details"><div class="food-meta"><span class="veg-mark '+(x.veg?'veg':'nonveg')+'"></span>'+ (x.veg?'Veg':'Non-veg')+' · '+esc(x.category)+'</div><h3 class="food-title">'+esc(x.name)+'</h3><p class="food-description">'+esc(x.description)+'</p><div class="food-bottom"><div class="price">'+rupee(x.price)+' <small>demo</small></div><button class="add-button" data-add="'+esc(x.id)+'" aria-label="Add '+esc(x.name)+' to cart">+ Add</button></div></div></article>').join(''):'<div class="empty">No dishes match your search. Try another category.</div>';
 updateCount();
}
function setQuantity(id,delta){if(!state.menu.some(x=>x.id===id))return;let n=Math.max(0,Math.min(99,(Number(state.cart[id])||0)+delta));if(n)state.cart[id]=n;else delete state.cart[id];save();updateCount();}
function renderCart(){
 const items=currentItems();
 if(!items.length){$('#cart-body').innerHTML='<div class="empty">Your cart is empty.<br>Explore our sample menu to add dishes.</div><button class="button primary" data-action="back-menu">Explore menu</button>';return;}
 $('#cart-body').innerHTML=items.map(({item,quantity})=>'<div class="cart-line"><div><strong>'+esc(item.name)+'</strong><br><span>'+rupee(item.price)+' each · demo</span></div><div class="quantity"><button data-qty="-1" data-id="'+esc(item.id)+'" aria-label="Decrease '+esc(item.name)+' quantity">−</button><strong>'+quantity+'</strong><button data-qty="1" data-id="'+esc(item.id)+'" aria-label="Increase '+esc(item.name)+' quantity">+</button></div></div>').join('')+'<div class="cart-total"><span>Sample total</span><span>'+rupee(sum())+'</span></div><div class="notice">Demo mode: no payment, no actual order and no real delivery. Use fictional details to test.</div><form class="checkout" id="checkout-form"><label>Customer name<input name="name" required placeholder="Test customer" maxlength="70"></label><label>Phone number<input name="phone" required type="tel" pattern="[0-9+ ()-]{10,16}" placeholder="Sample phone number"></label><label>Order type<select name="type"><option>Takeaway</option><option '+(table?'selected':'')+'>Dine-in</option></select></label><label id="order-table-label">Table<select name="table">'+tableOptions(table,true)+'</select></label><button type="submit" class="button primary full">Preview WhatsApp demo order →</button></form>';
 const type=$('[name=type]',$('#checkout-form'));const toggle=()=>$('#order-table-label').hidden=type.value!=='Dine-in';type.addEventListener('change',toggle);toggle();
}
function tableOptions(selected,allowNone=false){let out=allowNone?'<option value="">Not selected</option>':'';for(let i=1;i<=state.tables;i++)out+='<option value="'+i+'" '+(i===Number(selected)?'selected':'')+'>Table '+i+'</option>';return out;}
function demoOrder(form){
 const f=new FormData(form),order={id:uid(),name:f.get('name').trim(),phone:f.get('phone').trim(),type:f.get('type'),table:f.get('type')==='Dine-in'?f.get('table'):'',items:currentItems().map(({item,quantity})=>({name:item.name,quantity,price:item.price})),total:sum(),status:'Demo saved',created:new Date().toISOString()};
 if(!order.name||!order.items.length)return;
 const msg='DEMO ONLY — NOT A REAL ORDER\nRaghu’s Meridien Food Court\n\n'+order.items.map(x=>x.quantity+' × '+x.name+' — '+rupee(x.price*x.quantity)).join('\n')+'\n\nSample total: '+rupee(order.total)+'\nType: '+order.type+(order.table?' · Table '+order.table:'')+'\nCustomer: '+order.name+'\nPhone: '+order.phone+'\n\nThis is a website demo. Please do not prepare food.';
 state.orders.unshift(order);state.cart={};save();updateCount();
 $('#cart-body').innerHTML='<h3>Demo order saved!</h3><p>Sample order '+esc(order.id)+' saved only on this browser. Nothing has been sent to the restaurant.</p><pre class="message-preview" id="order-preview">'+esc(msg)+'</pre><button id="copy-order" class="button primary">Copy WhatsApp message</button><p class="notice">This will open WhatsApp with a clearly labelled test message. It will not send automatically. Only use it if the restaurant has agreed to a test.</p><button id="whatsapp-test" class="button outline">Open WhatsApp test ↗</button><button class="button outline" data-action="back-menu">Continue browsing</button>';
 $('#copy-order').onclick=async()=>{try{await navigator.clipboard.writeText(msg);notify('Demo message copied');}catch{const p=$('#order-preview');const range=document.createRange();range.selectNodeContents(p);getSelection().removeAllRanges();getSelection().addRange(range);notify('Message selected. Use Copy.');}};
 $('#whatsapp-test').onclick=()=>{if(confirm('Open a DEMO message in the restaurant WhatsApp chat? Nothing will be sent automatically.'))window.open('https://wa.me/919381201898?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');};
}
function localDay(){const now=new Date();return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function bookingTables(){const b=$('#booking-tables');const old=b.value;b.innerHTML=tableOptions(old||table||1);}
function booking(form){
 const f=new FormData(form),name=f.get('name').trim(),phone=f.get('phone').trim(),date=f.get('date'),time=f.get('time'),t=Number(f.get('table')),guests=Number(f.get('guests'));
 const status=$('#booking-message');status.style.color='';
 if(!name||!phone){status.textContent='Enter a name and sample phone number.';return;}
 if(new Date(date+'T'+time)<=new Date()){status.textContent='Please choose a future date and time.';return;}
 const when=new Date(date+'T'+time).getTime();
 if(state.bookings.some(x=>x.status!=='Cancelled'&&Number(x.table)===t&&Math.abs(new Date(x.date+'T'+x.time).getTime()-when)<90*60000)){status.textContent='That demo table is already reserved within 90 minutes. Try another time or table.';return;}
 state.bookings.unshift({id:uid(),name,phone,date,time,table:t,guests,status:'Demo saved',created:new Date().toISOString()});save();status.style.color='#397245';status.textContent='Demo booking saved! Table '+t+' · '+date+' at '+time+' · '+guests+' guest(s). No real reservation was made.';form.reset();bookingTables();notify('Demo reservation saved');
}
function qrDefault(){if(location.protocol==='http:'||location.protocol==='https:'){const url=new URL(location.href);url.search='';url.hash='';return url.toString();}return '';}
function openQR(){showDialog('#qr-dialog');$('#qr-base').value=qrDefault();$('#qr-table').innerHTML=tableOptions(table||1);$('#qr-warning').textContent='Table count is illustrative; final printed codes need the actual published website URL.';generateQR();}
function generateQR(){
 const preview=$('#qr-preview'),status=$('#qr-message'),download=$('#download-qr'),open=$('#qr-open');
 qrCanvas=null;download.disabled=true;open.removeAttribute('href');open.setAttribute('aria-disabled','true');preview.innerHTML='';status.textContent='';
 try{
  const url=new URL($('#qr-base').value);
  if(!['https:','http:'].includes(url.protocol))throw Error('Enter a valid published website URL.');
  url.searchParams.set('table',$('#qr-table').value);url.hash='menu';
  const qr=new LocalQRCode(-1,QRLevel.M);qr.addData(url.toString());qr.make();const count=qr.getModuleCount(),scale=8,canvas=document.createElement('canvas');canvas.width=canvas.height=(count+8)*scale;canvas.setAttribute('aria-label','QR code for table '+$('#qr-table').value);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#111111';for(let r=0;r<count;r++)for(let c=0;c<count;c++)if(qr.isDark(r,c))ctx.fillRect((c+4)*scale,(r+4)*scale,scale,scale);
  preview.append(canvas);qrCanvas=canvas;download.disabled=false;open.href=url.toString();open.removeAttribute('aria-disabled');status.textContent=url.toString();
  if(['localhost','127.0.0.1','0.0.0.0'].includes(url.hostname))$('#qr-warning').textContent='Local preview URL: QR codes need a public GitHub Pages link before printing.';
  else $('#qr-warning').textContent='Table count is illustrative. Verify the published link on a phone before printing.';
 }catch(e){preview.textContent='Enter a public website URL to generate a QR code.';status.textContent='A valid HTTP(S) URL is required.';}
}
function tabs(){return '<div class="admin-tabs">'+['Overview','Menu','Orders','Bookings','Tables'].map(x=>'<button class="button outline '+(adminTab===x?'active':'')+'" data-tab="'+x+'">'+x+'</button>').join('')+'<button class="button outline" data-action="qr">QR codes ↗</button><button class="button outline" data-action="lock">Exit admin</button></div>';}
function renderAdmin(){
 if(!verifiedAdmin){$('#admin-body').innerHTML='<div class="notice">Demo dashboard only. Information is saved in this browser, not shared across devices. Do not enter real customer information. This is not secure production authentication.</div><form id="admin-login" class="checkout"><label>Demo access code<input name="password" type="password" placeholder="Enter demo access code" required></label><p>Use demo code: <strong>demo2026</strong></p><button type="submit" class="button primary">Open demo dashboard</button><p class="form-message" id="admin-login-message"></p></form>';return;}
 const top='<div class="notice">Demo data only · local to this browser. No production authentication or backend.</div>'+tabs();
 let body='';
 if(adminTab==='Overview'){body='<div class="stats"><div class="stat"><strong>'+state.menu.length+'</strong><span>Menu items</span></div><div class="stat"><strong>'+state.orders.length+'</strong><span>Demo orders</span></div><div class="stat"><strong>'+state.bookings.length+'</strong><span>Demo bookings</span></div></div><h3>Demo activity</h3><p>Manage sample dishes, orders and reservations using the tabs above.</p><div class="admin-row"><div><strong>Restaurant contact</strong><small>+91 93812 01898 · meridien_food_court</small></div><a href="#contact" class="small-button" data-close>View contact</a></div><button class="button outline" data-action="reset-demo">Reset all demo data</button>';}
 if(adminTab==='Menu'){
  const x=state.menu.find(y=>y.id===editId)||{name:'',category:'Indian',veg:true,price:'',description:'',photo:3};
  body='<form id="menu-editor" class="admin-form"><h3>'+(editId?'Edit sample dish':'Add sample dish')+'</h3><div class="field-grid"><label>Dish name<input name="name" value="'+esc(x.name)+'" required maxlength="70"></label><label>Sample price (₹)<input name="price" type="number" min="1" max="99999" value="'+esc(x.price)+'" required></label><label>Category<select name="category">'+itemCats.map(c=>'<option '+(c===x.category?'selected':'')+'>'+c+'</option>').join('')+'</select></label><label>Diet<select name="veg"><option value="true" '+(x.veg?'selected':'')+'>Vegetarian</option><option value="false" '+(!x.veg?'selected':'')+'>Non-vegetarian</option></select></label><label>Illustrative photo<select name="photo">'+['Biryani','Tandoori chicken','Noodles','Paneer','Family feast','Gulab jamun'].map((c,i)=>'<option value="'+i+'" '+(i===x.photo?'selected':'')+'>'+c+'</option>').join('')+'</select></label><label>Description<input name="description" value="'+esc(x.description)+'" maxlength="150" required></label></div><div class="modal-actions"><button type="submit" class="button primary">Save dish</button>'+(editId?'<button type="button" data-action="cancel-edit" class="button outline">Cancel</button>':'')+'</div></form><div class="admin-list">'+state.menu.map(y=>'<div class="admin-row"><div><strong>'+esc(y.name)+'</strong><small>'+esc(y.category)+' · '+rupee(y.price)+' · sample</small></div><div class="row-buttons"><button class="small-button" data-edit="'+esc(y.id)+'">Edit</button><button class="small-button" data-delete="'+esc(y.id)+'">Delete</button></div></div>').join('')+'</div>';
 }
 if(adminTab==='Orders'){body='<div class="admin-list">'+(state.orders.length?state.orders.map(o=>'<div class="admin-row"><div><strong>'+esc(o.name)+' · '+rupee(o.total)+'</strong><small>'+esc(o.type)+(o.table?' · Table '+esc(o.table):'')+' · '+esc(o.status)+'</small><small>'+o.items.map(i=>esc(i.quantity)+' × '+esc(i.name)).join(', ')+'</small><small>'+esc(o.phone)+'</small></div><div class="row-buttons"><button class="small-button" data-order-id="'+esc(o.id)+'" data-order-status="Completed">Complete</button><button class="small-button" data-order-id="'+esc(o.id)+'" data-order-status="Cancelled">Cancel</button></div></div>').join(''):'<div class="empty">No demo orders yet. Try checking out from the menu.</div>')+'</div>';}
 if(adminTab==='Bookings'){body='<div class="admin-list">'+(state.bookings.length?state.bookings.map(o=>'<div class="admin-row"><div><strong>'+esc(o.name)+' · Table '+esc(o.table)+'</strong><small>'+esc(o.date)+' '+esc(o.time)+' · '+esc(o.guests)+' guests · '+esc(o.status)+'</small><small>'+esc(o.phone)+'</small></div><div class="row-buttons"><button class="small-button" data-book-id="'+esc(o.id)+'" data-book-status="Confirmed">Confirm demo</button><button class="small-button" data-book-id="'+esc(o.id)+'" data-book-status="Cancelled">Cancel</button></div></div>').join(''):'<div class="empty">No demo reservations yet.</div>')+'</div>';}
 if(adminTab==='Tables'){body='<form id="table-settings" class="checkout"><label>Number of demo tables<input name="count" type="number" min="1" max="30" required value="'+state.tables+'"></label><button class="button primary">Save table count</button></form><div class="admin-list">'+Array.from({length:state.tables},(_,i)=>{const active=state.bookings.filter(b=>b.status!=='Cancelled'&&Number(b.table)===i+1&&new Date(b.date+'T'+b.time)>new Date()).length;return '<div class="admin-row"><div><strong>Table '+(i+1)+'</strong><small>'+active+' upcoming demo booking(s)</small></div><button class="small-button" data-table-qr="'+(i+1)+'">View QR</button></div>';}).join('')+'</div>';}
 $('#admin-body').innerHTML=top+body;
}
function action(a){switch(a){case'cart':renderCart();showDialog('#cart-dialog');break;case'back-menu':$('#cart-dialog').close();$('#menu').scrollIntoView();break;case'qr':openQR();break;case'admin':renderAdmin();showDialog('#admin-dialog');break;case'lock':verifiedAdmin=false;editId=null;renderAdmin();break;case'cancel-edit':editId=null;renderAdmin();break;case'reset-demo':if(confirm('Clear all sample orders, bookings, cart and menu edits from this browser?')){state={menu:seed.map(x=>({...x})),cart:{},orders:[],bookings:[],tables:8};save();bookingTables();renderMenu();renderAdmin();notify('Demo data reset');}break;}}
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a');if(!b)return;
 if(b.hasAttribute('data-close')){const d=b.closest('dialog');if(d)d.close();return;}
 if(b.dataset.action){action(b.dataset.action);return;}
 if(b.dataset.filter){category=b.dataset.filter;renderMenu();return;}
 if(b.dataset.add){setQuantity(b.dataset.add,1);const name=state.menu.find(x=>x.id===b.dataset.add)?.name;notify(name+' added to cart');return;}
 if(b.dataset.qty){setQuantity(b.dataset.id,Number(b.dataset.qty));const f=$('#checkout-form');const vals=f?Object.fromEntries(new FormData(f)):{};renderCart();if($('#checkout-form')){for(const [k,v] of Object.entries(vals)){let el=$('[name="'+k+'"]',$('#checkout-form'));if(el)el.value=v;} $('[name=type]',$('#checkout-form')).dispatchEvent(new Event('change'));}return;}
 if(b.dataset.tab){adminTab=b.dataset.tab;editId=null;renderAdmin();return;}
 if(b.dataset.edit){editId=b.dataset.edit;renderAdmin();return;}
 if(b.dataset.delete&&confirm('Delete this sample dish?')){state.menu=state.menu.filter(x=>x.id!==b.dataset.delete);delete state.cart[b.dataset.delete];if(editId===b.dataset.delete)editId=null;save();renderMenu();renderAdmin();return;}
 if(b.dataset.orderId){const o=state.orders.find(x=>x.id===b.dataset.orderId);if(o)o.status=b.dataset.orderStatus;save();renderAdmin();return;}
 if(b.dataset.bookId){const o=state.bookings.find(x=>x.id===b.dataset.bookId);if(o)o.status=b.dataset.bookStatus;save();renderAdmin();return;}
 if(b.dataset.tableQr){openQR();$('#qr-table').value=b.dataset.tableQr;generateQR();return;}
});
document.addEventListener('submit',e=>{
 const f=e.target;if(!(f instanceof HTMLFormElement))return;e.preventDefault();
 if(f.id==='checkout-form'){demoOrder(f);return;}
 if(f.id==='booking-form'){booking(f);return;}
 if(f.id==='admin-login'){if(new FormData(f).get('password')==='demo2026'){verifiedAdmin=true;adminTab='Overview';renderAdmin();}else $('#admin-login-message').textContent='Invalid demo code. Use demo2026.';return;}
 if(f.id==='menu-editor'){const data=new FormData(f);const x={id:editId||uid(),name:data.get('name').trim(),category:data.get('category'),price:Number(data.get('price')),veg:data.get('veg')==='true',description:data.get('description').trim(),photo:Number(data.get('photo'))};if(!x.name||!x.description||!Number.isFinite(x.price)||x.price<=0)return;const old=state.menu.findIndex(y=>y.id===editId);if(old>=0)state.menu[old]=x;else state.menu.push(x);editId=null;save();renderMenu();renderAdmin();notify('Sample dish saved');return;}
 if(f.id==='table-settings'){const n=Number(new FormData(f).get('count'));if(n<1||n>30||!Number.isInteger(n))return;if(state.bookings.some(x=>x.status!=='Cancelled'&&Number(x.table)>n&&new Date(x.date+'T'+x.time)>new Date())){notify('Cancel upcoming bookings on removed tables first.');return;}state.tables=n;save();bookingTables();renderAdmin();notify('Table count updated');}
});
$('#mobile-toggle').addEventListener('click',()=>{const nav=$('#navigation'),show=nav.classList.toggle('open');$('#mobile-toggle').setAttribute('aria-expanded',show);});
$$('#navigation a').forEach(a=>a.addEventListener('click',()=>{$('#navigation').classList.remove('open');$('#mobile-toggle').setAttribute('aria-expanded','false');}));
$('#search-menu').addEventListener('input',renderMenu);
$('#qr-base').addEventListener('input',generateQR);$('#qr-table').addEventListener('change',generateQR);
$('#download-qr').onclick=()=>{if(!qrCanvas)return;const a=document.createElement('a');a.href=qrCanvas.toDataURL('image/png');a.download='meridien-table-'+$('#qr-table').value+'.png';a.click();};
$$('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});d.addEventListener('close',()=>{document.body.style.overflow=$('dialog[open]')?'hidden':'';});});
const originalShow=showDialog;showDialog=(id)=>{originalShow(id);document.body.style.overflow='hidden';};
$('#booking-form [name=date]').min=localDay();bookingTables();
if(table){const t=$('#table-notice');t.hidden=false;t.textContent='Table '+table+' · Scan-to-menu demo. Add dishes to try the ordering flow.';if(location.hash!=='#menu')setTimeout(()=>$('#menu').scrollIntoView(),200);}
if(!persistence)notify('Browser storage unavailable. Demo changes may not persist.');
renderMenu();
