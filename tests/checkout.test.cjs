// Runs production functions and handlers in a VM. DOM validation and navigation
// are stubs; native form validation, layout and persistence are checked in-browser.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const repo = path.join(__dirname, '..');
const root = fs.existsSync(path.join(repo, 'dist', 'app.js')) ? path.join(repo, 'dist') : repo;
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
const between = (start, end) => {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'Production test seam exists: ' + start);
  return source.slice(a, b);
};

function site() {
  const context = vm.createContext({URL, encodeURIComponent});
  const run = text => vm.runInContext(text, context);
  run(menu);
  run(`
    const has=(map,key)=>Object.hasOwn(map,key);
    const money=amount=>amount.toLocaleString('ru-RU')+' ₽';
    const storageKey='zhar-cart-v1', lastOrderKey='zhar-last-order-v1';
    let cart=[], lastOrder=[], currentProduct='classic', toastTimer;
    const elements=new Map();
    const byId=id=>{
      if(!elements.has(id)) elements.set(id,{textContent:'',disabled:false,focused:false,focus(){this.focused=true}});
      return elements.get(id);
    };
    const field=(value='')=>({value,required:true,disabled:false,error:'',setCustomValidity(message){this.error=message}});
    const customerName=field('Тестовый покупатель'), deliveryAddress=field('Тестовая улица, 12');
    let comment='';
    elements.set('order-comment',{get value(){return comment}});
    const checkout={handlers:{},elements:{receipt:{value:'pickup'}},
      addEventListener(event,handler){this.handlers[event]=handler},
      reportValidity(){return [customerName,deliveryAddress].every(f=>f.disabled||!f.error&&(!f.required||f.value.length>0))}};
    deliveryAddress.required=false; deliveryAddress.disabled=true;
    let saves=0, rendered=0, navigations=[], storage=new Map(), storageFails=false, approved=true;
    const saveCart=()=>{saves++; storage.set(storageKey,JSON.stringify(cart)); rendered++};
    const localStorage={setItem(key,value){if(storageFails)throw Error('Storage unavailable');storage.set(key,value)}};
    const window={confirm:()=>approved,location:{assign(url){navigations.push(url)}}};
    const form={handlers:{},size:'regular',extras:[],addEventListener(event,fn){this.handlers[event]=fn}};
    class FormData {constructor(form){this.form=form}get(key){return this.form[key]}getAll(key){return key==='extra'?this.form.extras:[]}}
    let closed=0;
    const customizer={close(){closed++}};
    const clearTimeout=()=>{}, setTimeout=()=>1;
    let repeatClick;
    elements.set('repeat-order',{disabled:true,addEventListener(event,handler){repeatClick=handler}});
  `);
  run(source.match(/const telegramOrders = .*;/)[0]);
  run(between('function readCart(', '\ntry {'));
  run(between("const repeatButton = byId('repeat-order');", 'function unitPrice('));
  run(between('function unitPrice(', 'function selection('));
  run(between('function selection(', 'function saveCart('));
  run(between("form.addEventListener('submit'", '\nfor (const button of ['));
  run(between('function orderText(', 'function updateReceiptFields('));
  run(between("checkout.addEventListener('submit'", "byId('copy-order').addEventListener"));
  return {
    run,
    json: text => JSON.parse(run('JSON.stringify(' + text + ')')),
    cart: items => run('cart=readCart(' + JSON.stringify(JSON.stringify(items)) + ')'),
    add(product, extras=[], size='regular', count=1) {
      run(`currentProduct=${JSON.stringify(product)}; form.extras=${JSON.stringify(extras)}; form.size=${JSON.stringify(size)};`);
      for (let i=0;i<count;i++) run('form.handlers.submit({preventDefault(){}})');
    },
    submit: () => run('checkout.handlers.submit({preventDefault(){}})'),
  };
}
const line = (product, extras=[], quantity=1, size='regular') => ({product, extras, quantity, size});

test('malformed storage resets safely; known legacy extras survive', () => {
  const s=site();
  const bad=['{','null','{}','[null]',JSON.stringify([line('missing')]),JSON.stringify([line('classic',[],0)]),
    JSON.stringify([line('classic',[],100)]),JSON.stringify([line('classic',[],1.5)]),
    JSON.stringify([line('classic',[],'20')]),JSON.stringify([line('classic',['unknown'])]),
    JSON.stringify([line('orangeJuice',[],1,'large')]),JSON.stringify([line('fries',['cheese'])])];
  for(const value of bad) assert.deepEqual(s.json('readCart('+JSON.stringify(value)+')'),[]);
  s.cart([line('classic',['jalapeno','cheese','cheese'])]);
  assert.deepEqual(s.json('cart[0].extras'),['cheese','jalapeno']);
});

test('20 identical portions merge into one line, save and total 6580', () => {
  const s=site(); s.add('classic',[],'regular',20);
  assert.equal(s.run('cart.length'),1); assert.equal(s.run('cart[0].quantity'),20);
  assert.equal(s.run('total()'),6580);
  s.run('cart=readCart(storage.get(storageKey))');
  assert.equal(s.run('cart[0].quantity'),20);
  assert.match(s.run('orderText()'),/× 20 — 6[\s\u00a0]580 ₽/);
});

test('different extras form separate lines; extra order does not create duplicates; cap 99', () => {
  const s=site(); s.add('classic',['cheese']); s.add('classic',['noOnion']);
  s.add('classic',['noOnion','cheese']); s.add('classic',['cheese','noOnion']);
  assert.equal(s.run('cart.length'),3); assert.equal(s.run('cart[2].quantity'),2);
  s.add('classic',['cheese'],'regular',100); assert.equal(s.run('cart[0].quantity'),99);
});

test('three independent orders have correct additions, size, quantities and totals', () => {
  const cases=[
    {items:[line('classic',['cheese','noOnion']),line('onionRings'),line('orangeJuice')],total:706},
    {items:[line('hot',['hotSauce','doubleMeat'],2,'large'),line('fries'),line('berry',[],2)],total:1633},
    {items:[line('mushroom',['cheese'],3),line('green',['hotSauce'],1,'large'),line('lemonade',[],2)],total:2136}
  ];
  for(const item of cases){const s=site();s.cart(item.items);assert.equal(s.run('total()'),item.total)}
});

test('full order and explicit URI encoding preserve a long comment and special characters', () => {
  const s=site();s.cart([line('classic',['cheese','noOnion']),line('onionRings'),line('orangeJuice')]);
  const beginning='«Без спешки», "остро" 🥙 & # + 100%\n';
  const comment=beginning+'я'.repeat(400-beginning.length);
  s.run('comment='+JSON.stringify(comment));
  s.run("checkout.elements.receipt.value='delivery';deliveryAddress.disabled=false;deliveryAddress.required=true");
  const original=s.run('orderText()');
  for(const text of ['Сыр','Без лука','Луковые кольца','Апельсиновый сок','706 ₽','Имя: Тестовый покупатель','Получение: Доставка','Адрес: Тестовая улица, 12',comment]) assert.ok(original.includes(text),text);
  s.submit();const url=new URL(s.run('navigations[0]'));
  assert.equal(url.origin+url.pathname,'https://t.me/rinatbajtullin87');
  assert.equal(url.searchParams.get('text'),original);
  assert.equal(s.run('navigations[0]'),'https://t.me/rinatbajtullin87?text='+encodeURIComponent(original));
  assert.equal(s.json('lastOrder').length,3); assert.ok(s.run('storage.has(lastOrderKey)'));
});

test('empty cart, blank/whitespace name and blank/whitespace delivery address never navigate', () => {
  const s=site();s.submit();assert.equal(s.run('navigations.length'),0);
  s.cart([line('classic')]);
  for(const value of ['', '   ']){
    s.run('customerName.value='+JSON.stringify(value));s.submit();assert.equal(s.run('navigations.length'),0);
  }
  s.run("customerName.value='Тест';checkout.elements.receipt.value='delivery';deliveryAddress.required=true;deliveryAddress.disabled=false");
  for(const value of ['', '   ']){
    s.run('deliveryAddress.value='+JSON.stringify(value));s.submit();assert.equal(s.run('navigations.length'),0);
  }
});

test('pickup omits old delivery address; storage failure does not prevent handoff', () => {
  const s=site();s.cart([line('classic')]);s.run('storageFails=true');s.submit();
  assert.equal(s.run('navigations.length'),1);assert.ok(!s.run('orderText()').includes('Адрес:'));
  assert.equal(s.run('lastOrder.length'),1);
});

test('overlong text is blocked with a copy fallback', () => {
  const s=site();s.cart(Array.from({length:100},()=>line('classic',['cheese','hotSauce','doubleMeat','noOnion'],99,'large')));
  assert.ok(s.run('orderText().length')>4000);s.submit();
  assert.equal(s.run('navigations.length'),0);assert.match(s.run("byId('copy-status').textContent"),/Скопируйте/);
  assert.equal(s.run("byId('copy-order').focused"),true);
});

test('repeat order uses current prices; cancelling replacement preserves cart', () => {
  const s=site();s.cart([line('classic',['cheese'])]);s.submit();
  s.run('cart=[];products.classic.regular=400;repeatClick()');assert.equal(s.run('total()'),449);
  s.cart([line('fries')]);s.run('approved=false;repeatClick()');assert.equal(s.run('total()'),149);
});

test('all eleven product images exist and price definitions stay in menu.js', () => {
  const s=site();const products=s.json('Object.values(products)');
  assert.equal(products.length,11);
  for(const item of products){assert.ok(item.composition);assert.ok(item.regular>0);assert.ok(fs.existsSync(path.join(root,item.image)))}
  assert.match(source,/encodeURIComponent\(order\)/);
});
