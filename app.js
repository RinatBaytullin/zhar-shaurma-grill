const money = amount => amount.toLocaleString('ru-RU') + ' ₽';
const byId = id => document.getElementById(id);
const has = (map, key) => Object.hasOwn(map, key);
const storageKey = 'zhar-cart-v1';
const lastOrderKey = 'zhar-last-order-v1';
const customizer = byId('customizer');
const cartDialog = byId('cart');
const form = byId('product-form');
const checkout = byId('cart-footer');
const customerName = byId('customer-name');
const deliveryAddress = byId('delivery-address');
const telegramOrders = 'https://t.me/rinatbajtullin87';
let currentProduct;
let toastTimer;
let cart = [];
let lastOrder = [];

function readCart(value) {
  try {
    const saved = JSON.parse(value);
    if (!Array.isArray(saved) || !saved.every(item => {
      if (!item || !has(products, item.product) || !has(sizes, item.size)) return false;
      const product = products[item.product];
      return Number.isFinite(product[item.size]) && Array.isArray(item.extras)
        && item.extras.every(key => has(extras, key))
        && (product.category === 'shawarma' || item.extras.length === 0)
        && Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.quantity <= 99;
    })) return [];
    return saved.map(item => ({
      product: item.product, size: item.size,
      extras: [...new Set(item.extras)].sort(), quantity: item.quantity
    }));
  } catch {
    return [];
  }
}

try {
  cart = readCart(localStorage.getItem(storageKey));
  lastOrder = readCart(localStorage.getItem(lastOrderKey));
} catch {
  // The current cart remains available if reading order history fails.
}

const repeatButton = byId('repeat-order');
function updateRepeatOrder() {
  repeatButton.disabled = !lastOrder.length;
  byId('repeat-note').textContent = lastOrder.length
    ? 'Восстановит состав последнего заказа, подготовленного для Telegram. Цены — текущие.'
    : 'Первый заказ сохранится здесь после нажатия «Заказать в Telegram».';
}

repeatButton.addEventListener('click', () => {
  if (!lastOrder.length) return;
  if (cart.length && !window.confirm('Заменить текущую корзину прошлым заказом?')) return;
  cart = readCart(JSON.stringify(lastOrder));
  saveCart();
  byId('copy-status').textContent = 'Прошлый заказ восстановлен. Проверьте сумму и данные получения.';
});

function unitPrice(item) {
  return products[item.product][item.size] + item.extras.reduce((sum, key) => sum + extras[key].price, 0);
}

function description(item) {
  return [products[item.product].category === 'shawarma' ? sizes[item.size] : '',
    ...item.extras.map(key => extras[key].name)].filter(Boolean).join(' · ');
}

function total() {
  return cart.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0);
}

function selection() {
  const data = new FormData(form);
  return {product: currentProduct, size: data.get('size') || 'regular', extras: data.getAll('extra').sort()};
}

function updatePrice() {
  byId('custom-total').textContent = money(unitPrice(selection()));
}

function saveCart() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cart));
  } catch {
    // Keep the in-memory cart available.
  }
  renderCart();
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function renderCart() {
  const items = byId('cart-items');
  const previous = document.activeElement?.dataset;
  items.replaceChildren();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  byId('cart-count').textContent = count;
  byId('mobile-cart-count').textContent = count;
  byId('mobile-cart-total').textContent = money(total());
  byId('cart-footer').hidden = !cart.length;
  byId('cart-total').textContent = money(total());
  byId('copy-status').textContent = '';
  byId('copy-fallback').hidden = true;
  if (!cart.length) items.append(element('p', 'Корзина пока пуста. Чтобы отправить заказ, добавьте хотя бы одно блюдо из меню.', 'empty'));

  cart.forEach((item, index) => {
    const row = element('div', '', 'cart-item');
    const info = element('div');
    const name = products[item.product].name;
    info.append(element('strong', name), element('p', description(item)), element('p', money(unitPrice(item) * item.quantity)));
    const quantity = element('div', '', 'qty');
    for (const [delta, label, action] of [[-1, '−', 'Уменьшить'], [1, '+', 'Увеличить']]) {
      const button = element('button', label);
      button.type = 'button';
      button.dataset.index = index;
      button.dataset.delta = delta;
      button.setAttribute('aria-label', action + ' количество: ' + name);
      button.disabled = delta > 0 && item.quantity >= 99;
      if (delta > 0) quantity.append(element('span', String(item.quantity)));
      quantity.append(button);
    }
    const remove = element('button', 'Удалить', 'remove-item');
    remove.type = 'button';
    remove.dataset.index = index;
    remove.dataset.remove = 'true';
    remove.setAttribute('aria-label', 'Удалить: ' + name);
    info.append(remove);
    row.append(info, quantity);
    items.append(row);
  });

  if (cartDialog.open && previous?.index !== undefined) {
    const index = Math.min(Number(previous.index), cart.length - 1);
    const buttons = [...items.querySelectorAll('button')];
    const next = buttons.find(button => Number(button.dataset.index) === index && button.dataset.delta === previous.delta && !button.disabled);
    (next || buttons.find(button => Number(button.dataset.index) === index && !button.disabled) || cartDialog.querySelector('[data-close]')).focus();
  }
}

for (const [key, extra] of Object.entries(extras)) {
  if (extra.legacy) continue;
  const label = element('label', '', 'extra');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.name = 'extra';
  input.value = key;
  label.append(input, element('span', extra.name), element('strong', extra.price ? '+' + money(extra.price) : 'Бесплатно'));
  byId('extras').append(label);
}

const menuContainer = byId('menu-products');
for (const category of categories) {
  const section = element('section', '', 'menu-category');
  const heading = element('h3', category.name);
  heading.id = 'category-' + category.id;
  section.setAttribute('aria-labelledby', heading.id);
  const grid = element('div', '', 'products');
  for (const [key, product] of Object.entries(products)) {
    if (product.category !== category.id) continue;
    const card = element('article', '', 'product');
    if (product.image) {
      const photo = element('div', '', 'product-photo');
      const image = document.createElement('img');
      image.src = product.image;
      image.alt = product.name;
      image.loading = 'lazy';
      photo.append(image);
      card.append(photo);
    }
    const body = element('div', '', 'product-body');
    const actions = element('div', '', 'product-actions');
    const button = element('button', 'Выбрать', 'button primary');
    button.type = 'button';
    button.dataset.product = key;
    actions.append(element('strong', (product.large ? 'от ' : '') + money(product.regular)), button);
    body.append(element('h4', product.name), element('p', product.composition), actions);
    card.append(body);
    grid.append(card);
  }
  section.append(heading, grid);
  menuContainer.append(section);
}

menuContainer.addEventListener('click', event => {
  const button = event.target.closest('button[data-product]');
  if (!button) return;
  currentProduct = button.dataset.product;
  form.reset();
  const product = products[currentProduct];
  const isShawarma = product.category === 'shawarma';
  byId('custom-title').textContent = product.name;
  byId('size-options').hidden = !isShawarma;
  byId('size-options').disabled = !isShawarma;
  byId('extra-options').hidden = !isShawarma;
  byId('extra-options').disabled = !isShawarma;
  byId('regular-price').textContent = money(product.regular);
  byId('large-price').textContent = product.large ? money(product.large) : '';
  updatePrice();
  customizer.showModal();
});

form.addEventListener('change', updatePrice);
form.addEventListener('submit', event => {
  event.preventDefault();
  const item = selection();
  const match = cart.find(line => line.product === item.product && line.size === item.size
    && line.extras.join() === item.extras.join());
  if (!match) cart.push({...item, quantity: 1});
  else if (match.quantity < 99) match.quantity++;
  saveCart();
  customizer.close();
  byId('toast').textContent = match?.quantity === 99 ? 'В корзине 99 порций этой позиции' : 'Добавлено в корзину';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { byId('toast').textContent = ''; }, 2300);
});

for (const button of [byId('open-cart'), byId('mobile-open-cart')]) {
  button.addEventListener('click', () => cartDialog.showModal());
}
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  let outside = false;
  dialog.addEventListener('pointerdown', event => { outside = event.target === dialog; });
  dialog.addEventListener('click', event => {
    if (outside && event.target === dialog) dialog.close();
    outside = false;
  });
});

byId('cart-items').addEventListener('click', event => {
  const button = event.target.closest('button[data-index]');
  if (!button) return;
  const index = Number(button.dataset.index);
  if (button.dataset.remove) {
    cart.splice(index, 1);
    saveCart();
    return;
  }
  cart[index].quantity += Number(button.dataset.delta);
  if (!cart[index].quantity) cart.splice(index, 1);
  saveCart();
});

function orderText() {
  const delivery = checkout.elements.receipt.value === 'delivery';
  const lines = cart.map(item => {
    const details = description(item);
    return products[item.product].name + (details ? ' (' + details + ')' : '') + ' × '
      + item.quantity + ' — ' + money(unitPrice(item) * item.quantity);
  });
  const details = [];
  if (customerName.value.trim()) details.push('Имя: ' + customerName.value.trim());
  details.push('Получение: ' + (delivery ? 'Доставка' : 'Самовывоз'));
  if (delivery && deliveryAddress.value.trim()) details.push('Адрес: ' + deliveryAddress.value.trim());
  const comment = byId('order-comment').value.trim();
  if (comment) details.push('Комментарий: ' + comment);
  return ['ЖАР — заказ', ...lines, 'Итого за блюда: ' + money(total()), '', ...details].join('\n');
}

function updateReceiptFields() {
  const delivery = checkout.elements.receipt.value === 'delivery';
  byId('delivery-field').hidden = !delivery;
  byId('delivery-note').hidden = !delivery;
  deliveryAddress.disabled = !delivery;
  deliveryAddress.required = delivery;
}

checkout.addEventListener('change', updateReceiptFields);
for (const field of [customerName, deliveryAddress]) {
  field.addEventListener('input', () => field.setCustomValidity(''));
}
updateReceiptFields();

checkout.addEventListener('submit', event => {
  event.preventDefault();
  if (!cart.length) return;
  customerName.setCustomValidity(customerName.value.trim() ? '' : 'Введите имя.');
  deliveryAddress.setCustomValidity(deliveryAddress.required && !deliveryAddress.value.trim()
    ? 'Укажите адрес доставки.' : '');
  if (!checkout.reportValidity()) return;

  const order = orderText();
  if (order.length > 4000) {
    byId('copy-status').textContent = 'Заказ слишком длинный. Скопируйте его и отправьте в Telegram несколькими сообщениями.';
    byId('copy-order').focus();
    return;
  }
  const chat = telegramOrders + '?text=' + encodeURIComponent(order);
  lastOrder = readCart(JSON.stringify(cart));
  try {
    localStorage.setItem(lastOrderKey, JSON.stringify(lastOrder));
  } catch {
    // History stays available for this session when storage is unavailable.
  }
  updateRepeatOrder();
  window.location.assign(chat);
});

byId('copy-order').addEventListener('click', async () => {
  const order = orderText();
  try {
    await navigator.clipboard.writeText(order);
    byId('copy-status').textContent = 'Состав заказа скопирован.';
  } catch {
    byId('copy-fallback').hidden = false;
    const field = byId('order-text');
    field.value = order;
    field.select();
    byId('copy-status').textContent = 'Скопируйте выделенный текст.';
  }
});

renderCart();
updateRepeatOrder();

const mobileMenu = byId('mobile-menu');
if (mobileMenu) {
  mobileMenu.querySelector('nav').addEventListener('click', event => {
    if (event.target.closest('a')) mobileMenu.open = false;
  });
  document.addEventListener('click', event => {
    if (mobileMenu.open && !mobileMenu.contains(event.target)) mobileMenu.open = false;
  });
  mobileMenu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileMenu.open) return;
    mobileMenu.open = false;
    mobileMenu.querySelector('summary').focus();
  });
}

if (!document.documentElement.hasAttribute('data-assembly-preview')) {
const process = byId('process');
const sticky = process.querySelector('.process-sticky');
const canvas = byId('assembly-canvas');
const context = canvas.getContext('2d');
const copy = byId('hero-copy');
const stageLabel = byId('stage-label');
const stageTitle = byId('stage-title');
const stageAccent = byId('stage-accent');
const stageDescription = byId('stage-description');
const stepLabels = [...process.querySelectorAll('.steps li')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const stages = [
  ['ШАУРМА С ГРИЛЯ', 'Шаурма.', 'С пылу с жару.', 'Начинаем с тонкого лаваша, который подрумянится на гриле.'],
  ['НАЧИНКА', 'Сочная', 'начинка.', 'Выкладываем курицу с гриля, свежие томаты и хрустящие овощи.'],
  ['СОУС', 'Щедро', 'с соусом.', 'Добавляем фирменный соус, чтобы каждый укус был сочным.'],
  ['ГРИЛЬ', 'Золотистый', 'лаваш.', 'Заворачиваем лаваш вокруг начинки и подрумяниваем шаурму на гриле.']
];
let activeStage = 0;
copy.addEventListener('animationend', () => copy.classList.remove('reveal'));
const frames = new Map();
const first = 4;
const foldStart = 80;
const foldEnd = 151;
const last = 168;
const foldScrollStart = .62;
const foldScrollEnd = .90;
let requested = first;
let shown = 0;
let scheduled = false;
let started = false;

function loadFrame(number) {
  if (frames.has(number)) return;
  const image = new Image();
  frames.set(number, image);
  image.src = 'assets/assembly/' + String(number).padStart(3, '0') + '.webp' + (number >= foldStart ? '?v=fold' : '');
  image.decode().then(scheduleFrame, () => frames.delete(number));
}

function nearestFrame(target) {
  for (let gap = 0; gap < last; gap++) {
    for (const number of gap ? [target - gap, target + gap] : [target]) {
      const image = frames.get(number);
      if (image?.complete && image.naturalWidth) return number;
    }
  }
  return 0;
}

function updateFrame() {
  scheduled = false;
  const scrollDistance = Math.max(1, process.offsetHeight - sticky.offsetHeight);
  const position = (parseFloat(getComputedStyle(sticky).top) - process.getBoundingClientRect().top) / scrollDistance;
  const progress = motion.matches ? 1 : Math.max(0, Math.min(1, position));
  if (progress < foldScrollStart) {
    requested = first + Math.round(progress / foldScrollStart * (foldStart - first));
  } else if (progress < foldScrollEnd) {
    requested = foldStart + Math.round((progress - foldScrollStart) / (foldScrollEnd - foldScrollStart) * (foldEnd - foldStart));
  } else {
    requested = foldEnd + Math.round((progress - foldScrollEnd) / (1 - foldScrollEnd) * (last - foldEnd));
  }
  if (started || motion.matches) loadFrame(requested);
  const closest = nearestFrame(requested);
  if (closest && context && closest !== shown) {
    context.drawImage(frames.get(closest), 0, 0, canvas.width, canvas.height);
    canvas.parentElement.classList.add('ready');
    shown = closest;
  }
  const stage = progress < .17 ? 0 : progress < .48 ? 1 : progress < foldScrollStart ? 2 : 3;
  byId('progress').style.transform = 'scaleX(' + progress + ')';
  if (stage === activeStage) return;
  activeStage = stage;
  const [label, title, accent, description] = stages[stage];
  stageLabel.textContent = label;
  stageTitle.textContent = title;
  stageAccent.textContent = accent;
  stageDescription.textContent = description;
  if (!motion.matches) {
    copy.classList.remove('reveal');
    void copy.offsetWidth;
    copy.classList.add('reveal');
  }
  stepLabels.forEach((item, index) => {
    item.classList.toggle('active', index === stage);
    if (index === stage) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
}

function scheduleFrame() {
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(updateFrame);
  }
}

const observer = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  started = true;
  if (!motion.matches) {
    for (let frame = 1; frame <= last; frame += 5) loadFrame(frame);
    for (let frame = 1; frame <= last; frame++) loadFrame(frame);
  }
  scheduleFrame();
  observer.disconnect();
}, {rootMargin: '55% 0px'});
observer.observe(process);
window.addEventListener('scroll', scheduleFrame, {passive: true});
window.addEventListener('resize', scheduleFrame);
motion.addEventListener('change', scheduleFrame);
scheduleFrame();
}
