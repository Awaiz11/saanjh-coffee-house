/* Words and prices that change often. Edit this file; no need to touch the 3D code. */
(function () {
  'use strict';
  const SJ = (window.SJ = window.SJ || {});

  SJ.content = {
    currency: 'Rs',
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
