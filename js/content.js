/* Words and prices that change often. Edit this file; no need to touch the 3D code. */
(function () {
  'use strict';
  const SJ = (window.SJ = window.SJ || {});

  SJ.content = {
    currency: 'Rs',
    /* 24 hour clock, Lahore time */
    hours: { open: 8, close: 23 },
    menu: [
      { id: 'espresso', group: 'hot', name: 'Espresso', price: 450, line: 'A double shot', note: '18 g of coffee in, 36 g out. Dark chocolate and date.' },
      { id: 'cappuccino', group: 'hot', name: 'Cappuccino', price: 650, line: 'Deep foam and cocoa', note: 'Equal parts espresso, steamed milk and foam.' },
      { id: 'flat-white', group: 'hot', name: 'Flat white', price: 690, line: 'Thin, silky milk', note: 'A double shot under a thin layer of microfoam.' },
      { id: 'gur-latte', group: 'hot', name: 'Gur latte', price: 750, line: 'Jaggery and cardamom', note: 'Espresso, jaggery syrup, crushed green cardamom and milk.' },
      { id: 'kashmiri-chai', group: 'hot', name: 'Kashmiri chai', price: 620, line: 'Pink tea, pistachio', note: 'Slow cooked green tea leaves, milk and crushed nuts.' },
      { id: 'iced-latte', group: 'cold', name: 'Iced latte', price: 720, line: 'Layered over ice', note: 'Cold milk and ice with a double shot poured on top.' },
      { id: 'cold-brew', group: 'cold', name: 'Cold brew', price: 690, line: 'Steeped 16 hours', note: 'Coarse grounds in cold water overnight, served with orange.' },
      { id: 'croissant', group: 'bake', name: 'Butter croissant', price: 580, line: 'Baked each morning', note: 'Layers of butter and dough, proved overnight.' },
      { id: 'cinnamon-bun', group: 'bake', name: 'Cinnamon bun', price: 520, line: 'Soft centre, glaze', note: 'Brown sugar and cinnamon with a vanilla glaze.' },
      { id: 'cheesecake', group: 'bake', name: 'Basque cheesecake', price: 890, line: 'Burnt top, soft middle', note: 'Baked hot and fast, served by the slice.' },
    ],
    /* shown on the home page */
    favourites: ['flat-white', 'gur-latte', 'kashmiri-chai', 'cheesecake'],
    /* the printed list under the 3D menu */
    counter: [
      { title: 'Coffee and tea', items: [['Filter coffee', 520], ['Hot chocolate', 720], ['Doodh patti', 320], ['Lemon green tea', 300], ['Fresh lime soda', 380]] },
      { title: 'To eat', items: [['Eggs on toast, until noon', 690], ['Chicken tikka sandwich', 790], ['Cheese toast', 550], ['Banana bread', 450], ['Date and walnut cake', 520]] },
      { title: 'Add to your cup', items: [['Extra shot', 150], ['Oat milk', 150], ['Almond milk', 150], ['Jaggery syrup', 80], ['Crushed cardamom', 50]] },
    ],
    day: [
      { time: '8 am', title: 'First pour', text: 'The grinder warms up, croissants leave the oven and the window seat catches the early light.', photo: 'room-window-day', sky: 'morning' },
      { time: '1 pm', title: 'Quiet tables', text: 'Working hours. Soft music, a socket within reach and a pour over that lasts a long email.', photo: 'room-reading-day', sky: 'noon' },
      { time: '5 pm', title: 'Saanjh hour', text: 'The reason for the name. Pink chai, shared plates and friends who were only passing by.', photo: 'room-counter-evening', sky: 'dusk' },
      { time: '9 pm', title: 'Late pour', text: 'Decaf espresso, warm cinnamon buns and the lamps turned low until we close at eleven.', photo: 'room-window-evening', sky: 'night' },
    ],
    beans: [
      { name: 'Saanjh house blend', from: 'Brazil and Colombia', notes: 'Cocoa, caramel and a little date.', best: 'Espresso and milk drinks', roast: 'Medium roast', level: 0.62, price: 1800, photo: 'bean-medium' },
      { name: 'Ethiopia, washed', from: 'Yirgacheffe', notes: 'Lemon, jasmine and black tea.', best: 'Pour over', roast: 'Light roast', level: 0.34, price: 2400, photo: 'bean-light' },
      { name: 'Late pour decaf', from: 'Colombia, water processed', notes: 'Dark chocolate and orange peel.', best: 'Evenings, any way you like', roast: 'Medium dark', level: 0.8, price: 2100, photo: 'bean-dark' },
    ],
    faq: [
      ['Can I work from here?', 'Yes. There is Wi-Fi and a socket near most tables. When it is busy we ask people to share.'],
      ['Is there family seating?', 'The window side is kept for families after 5 pm.'],
      ['Can I bring a birthday cake?', 'Of course. Mention it when you book and we will bring plates, a knife and candles.'],
      ['Do you have milk without dairy?', 'Oat and almond milk, for Rs 150 extra in any drink.'],
      ['How can I pay?', 'Cards, mobile wallets or cash at the counter.'],
      ['Can I buy beans to take home?', 'All three coffees come in 250\u00a0g bags, whole or ground for the way you brew.'],
    ],
    brew: [
      { method: 'Pour over', coffee: '15 g', water: '250 ml', grind: 'Medium', time: '3 min' },
      { method: 'French press', coffee: '30 g', water: '500 ml', grind: 'Coarse', time: '4 min' },
      { method: 'Moka pot', coffee: '17 g', water: '150 ml', grind: 'Fine to medium', time: '5 min' },
      { method: 'Cold brew', coffee: '100 g', water: '800 ml', grind: 'Coarse', time: '16 hours' },
    ],
    words: [
      ['Washed', 'The fruit is taken off before the seeds dry. The cup is cleaner and brighter.'],
      ['Natural', 'The cherry dries whole around the seed. The cup is sweeter and fruitier.'],
      ['Single origin', 'Beans from one place, so you can taste where they grew.'],
      ['Blend', 'Beans from two or more places, mixed for balance.'],
      ['First crack', 'A popping sound in the roaster as beans swell. Light roasts stop soon after it.'],
      ['Bloom', 'The first splash of water on fresh grounds, which lets trapped gas escape.'],
    ],
    /* temperatures along the roast slider */
    roastCurve: [[0, 25], [0.2, 150], [0.4, 178], [0.56, 196], [0.64, 205], [0.73, 214], [0.85, 225], [1, 242]],
    roasts: [
      { below: 60, name: 'Green coffee', text: 'Not roasted yet. Hard, pale and grassy.' },
      { below: 150, name: 'Drying', text: 'Water cooks off. The bean is still pale and smells of cut grass.' },
      { below: 196, name: 'Browning', text: 'Sugars start to brown and the bean turns tan. It smells like fresh toast.' },
      { below: 210, name: 'Light roast', text: 'Just past first crack. Bright, fruity and floral.' },
      { below: 224, name: 'Medium roast', text: 'Caramel and cocoa with a round body. Our house roast sits here.' },
      { below: 999, name: 'Dark roast', text: 'Past second crack. Smoky and bittersweet, with oil on the surface.' },
    ],
    grinds: {
      fine: 'Fine, like table salt or smaller. For espresso, where water passes through in under half a minute.',
      medium: 'Medium, like sand. For pour over, where water takes about three minutes.',
      coarse: 'Coarse, like sea salt. For cold brew, which steeps overnight.',
    },
    spots: {
      all: 'The whole room: counter at the back, window seat on the left, books on the right.',
      counter: 'The counter. Take a stool and watch your shot pull.',
      window: 'The window seat. Cushions, a pot of chai and the afternoon light.',
      reading: 'The reading corner. Borrow a book and stay as long as the cup lasts.',
    },
  };
})();
