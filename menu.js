// Меняйте названия, составы и цены здесь: карточки и корзина обновятся вместе.
const products = {
  classic: {category: 'shawarma', name: 'Классика', composition: 'Курица с гриля, томаты, огурец, капуста и чесночный соус.', regular: 329, large: 429, image: 'assets/classic-wide.jpg'},
  hot: {category: 'shawarma', name: 'Острая', composition: 'Курица с гриля, халапеньо, томаты, капуста и острый соус.', regular: 369, large: 469, image: 'assets/hot-wide.jpg'},
  green: {category: 'shawarma', name: 'С халуми', composition: 'Халуми на гриле, печёный перец, огурец, зелень и йогуртовый соус.', regular: 389, large: 499, image: 'assets/green-wide.jpg'},
  bbq: {category: 'shawarma', name: 'Барбекю', composition: 'Курица с гриля, маринованный огурец, хрустящий лук и соус барбекю.', regular: 379, large: 479, image: 'assets/bbq.jpg'},
  mushroom: {category: 'shawarma', name: 'С грибами', composition: 'Курица с гриля, обжаренные шампиньоны, свежая капуста и сливочно-чесночный соус.', regular: 399, large: 509, image: 'assets/mushroom.jpg'},
  fries: {category: 'snacks', name: 'Картофель фри', composition: 'Картофель, растительное масло, соль. Порция 150 г.', regular: 149, image: 'assets/fries.jpg'},
  cheeseBalls: {category: 'snacks', name: 'Сырные шарики', composition: 'Сыр, пшеничная панировка, яйцо. Порция 6 штук.', regular: 219, image: 'assets/cheese-balls.jpg'},
  onionRings: {category: 'snacks', name: 'Луковые кольца', composition: 'Лук, хрустящий кляр, пшеничная панировка и специи. Порция 150 г.', regular: 179, image: 'assets/onion-rings.jpg'},
  lemonade: {category: 'drinks', name: 'Лимонад', composition: 'Газированная вода, лимонный сок, сахар. Стакан 400 мл.', regular: 129, image: 'assets/lemonade.jpg'},
  berry: {category: 'drinks', name: 'Ягодный морс', composition: 'Клюква, брусника, вода, сахар. Стакан 400 мл.', regular: 119, image: 'assets/berry-drink.jpg'},
  orangeJuice: {category: 'drinks', name: 'Апельсиновый сок', composition: 'Сок спелых апельсинов с мякотью. Стакан 300 мл.', regular: 149, image: 'assets/orange-juice.jpg'}
};

const categories = [
  {id: 'shawarma', name: 'Шаурма'},
  {id: 'snacks', name: 'Закуски'},
  {id: 'drinks', name: 'Напитки'}
];

const extras = {
  cheese: {name: 'Сыр', price: 49},
  hotSauce: {name: 'Острый соус', price: 35},
  doubleMeat: {name: 'Двойное мясо', price: 119},
  noOnion: {name: 'Без лука', price: 0},
  // Эти добавки сохраняют ранее собранные корзины.
  jalapeno: {name: 'Халапеньо', price: 39, legacy: true},
  sauce: {name: 'Дополнительный соус', price: 35, legacy: true}
};
const sizes = {regular: 'Стандарт', large: 'Большая'};
