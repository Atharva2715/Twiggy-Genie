import { normalizeAllergen } from './commerce.js';

const guide = [
  { keys:['biryani'], about:'Biryani is a fragrant rice dish cooked with spices and a vegetable, paneer, or meat layer.', pair:'Raita, a cucumber salad, or a cooling mint chutney.' },
  { keys:['dosa'], about:'Dosa is a thin, crisp South Indian crepe, usually made from fermented rice and lentil batter.', pair:'Sambar and coconut chutney.', recipe:'Ferment a rice and urad dal batter overnight, spread it thinly on a hot greased pan, and cook until crisp. Add a potato filling for masala dosa.' },
  { keys:['idli'], about:'Idli are soft steamed cakes made from fermented rice and urad dal batter.', pair:'Sambar and coconut chutney.', recipe:'Soak rice and urad dal separately, grind to a smooth batter, ferment overnight, then steam in greased idli moulds until set.' },
  { keys:['sambar'], about:'Sambar is a tangy South Indian lentil and vegetable stew seasoned with spices.', pair:'Idli, dosa, or steamed rice.' },
  { keys:['vada'], about:'Medu vada are crisp, savoury lentil fritters, traditionally made with urad dal.', pair:'Sambar and coconut chutney.' },
  { keys:['upma'], about:'Rava upma is a savoury semolina dish often cooked with vegetables and tempered spices.', pair:'Coconut chutney or a squeeze of lime.' },
  { keys:['paneer'], about:'Paneer is a fresh, mild Indian cheese made by curdling milk. It holds its shape in curries and on a grill.', pair:'Roti, naan, or jeera rice.' },
  { keys:['paneer butter masala'], about:'Paneer butter masala is a rich tomato-based curry with paneer, butter, and often cream.', pair:'Naan or jeera rice.', recipe:'Cook a tomato and onion masala with ginger, garlic and spices. Blend until smooth, simmer with paneer, then finish with butter and a little cream.' },
  { keys:['dal makhani','dal'], about:'Dal makhani is a slow-simmered black lentil dish, often enriched with butter and cream.', pair:'Rice, roti, or a simple salad.' },
  { keys:['chole'], about:'Chole is a spiced chickpea curry, commonly served with bhature, a fluffy fried bread.', pair:'Bhature, rice, or sliced onions and lime.' },
  { keys:['paratha'], about:'Paratha is a pan-cooked layered flatbread, sometimes stuffed with potato or other fillings.', pair:'Yogurt, pickle, or a vegetable curry.' },
  { keys:['thali'], about:'A thali is a meal served as a selection of small dishes, often including rice, bread, dal and vegetables.', pair:'It is usually a complete meal on its own.' },
  { keys:['pav bhaji'], about:'Pav bhaji is a spiced, mashed vegetable curry served with soft toasted bread rolls.', pair:'Chopped onion and lime.', recipe:'Simmer mixed vegetables until soft, mash with a tomato and onion masala and pav bhaji spices, then serve with toasted pav and lime.' },
  { keys:['vada pav'], about:'Vada pav is a Mumbai-style snack of a spiced potato fritter in a bread roll with chutneys.', pair:'Green chutney or a fried green chilli.' },
  { keys:['pani puri'], about:'Pani puri are crisp hollow shells filled with potato or chickpeas and tangy, spiced water.', pair:'Tamarind chutney and mint water.' },
  { keys:['bhel puri','chaat'], about:'Bhel puri is a crunchy, tangy snack with puffed rice, vegetables and chutneys.', pair:'Serve fresh with extra lime.' },
  { keys:['samosa'], about:'A samosa is a crisp pastry filled with a savoury filling, often spiced potato and peas.', pair:'Tamarind or mint chutney.' },
  { keys:['hakka noodles','noodles'], about:'Hakka noodles are stir-fried noodles with vegetables and seasonings, popular in Indo-Chinese cooking.', pair:'Vegetable Manchurian or a crisp cucumber salad.' },
  { keys:['manchurian'], about:'Vegetable Manchurian is an Indo-Chinese dish of fried vegetable balls, served dry or in a savoury sauce.', pair:'Hakka noodles or fried rice.' },
  { keys:['fried rice'], about:'Fried rice is cooked rice stir-fried with vegetables, seasonings and sometimes egg or meat.', pair:'Manchurian or a vegetable stir-fry.', recipe:'Chill cooked rice promptly. Stir-fry vegetables in a hot pan, add the rice and seasonings, and heat until steaming hot throughout.' },
  { keys:['lemon rice'], about:'Lemon rice is a bright South Indian rice dish seasoned with lemon, turmeric and a spiced tempering.', pair:'Yogurt or a vegetable poriyal.' },
  { keys:['quinoa'], about:'Quinoa is a small seed cooked like a grain. A quinoa salad often combines it with vegetables and a dressing.', pair:'Roasted vegetables or a lemon dressing.' },
  { keys:['butter chicken'], about:'Butter chicken is a mild, creamy tomato-based chicken curry with aromatic spices.', pair:'Naan, roti, or basmati rice.' },
  { keys:['chettinad'], about:'Chettinad chicken is a richly spiced Tamil-style chicken curry, often made with toasted spices.', pair:'Steamed rice, dosa, or parotta.' },
  { keys:['fish fry'], about:'Fish fry is fish seasoned with spices and pan-fried or deep-fried until crisp.', pair:'Rice, a squeeze of lime, and a vegetable side.' },
  { keys:['rasmalai'], about:'Rasmalai is a chilled dessert of soft chenna patties in sweetened, often cardamom-flavoured milk.', pair:'It is usually served chilled on its own.' },
  { keys:['gulab jamun'], about:'Gulab jamun are soft fried milk-based dumplings soaked in fragrant sugar syrup.', pair:'Serve warm or at room temperature, sometimes with kulfi.' },
  { keys:['brownie'], about:'A brownie is a rich baked chocolate square, ranging from fudgy to cake-like.', pair:'Fresh fruit or a scoop of ice cream.' },
  { keys:['custard'], about:'Fruit custard combines a creamy custard with chopped fruit, often served chilled.', pair:'Serve chilled on its own.' },
  { keys:['vegan'], about:'Vegan food excludes animal products, including dairy and eggs. Vegetarian food may include dairy and, depending on the convention, eggs.' },
  { keys:['jain'], about:'Jain cooking often avoids root vegetables such as onion, garlic and potato, as well as meat and eggs. Practices vary, so check the ingredients with the restaurant.' },
  { keys:['umami'], about:'Umami is a savoury taste found in foods such as mushrooms, tomatoes and aged cheese.' },
  { keys:['gluten'], about:'Gluten is a protein group found in wheat, barley and rye. Rice is naturally gluten-free, but sauces and preparation can introduce gluten.' },
  { keys:['protein'], about:'Useful protein sources include lentils, chickpeas, soy, paneer, eggs, fish and chicken. The best choice depends on your diet and allergies.' }
];

export function foodAdvice(state, text, call) {
  const t = text.toLowerCase().trim();
  const suggestion = /\b(suggest(?:ions)?|recommend(?:ations?)?|ideas|what should i eat|what can i eat|what would you eat|help me choose)\b/.test(t) ||
    /\b(sweet cravings|something sweet|something (?:in|for) (?:sweet|dessert|desert))\b/.test(t);
  if (/^(order|add|buy|get me)\b/.test(t)) return null;
  if (!suggestion && /^(order|add|buy|get me|i want|i’d like|i would like)\b/.test(t)) return null;
  const question = /^(what|how|is|are|do you|does|can i|tell me|describe|explain|difference|why|which|can you (tell|explain))\b/.test(t);
  if (!suggestion && !question) return null;
  if (suggestion) {
    const budget = Number(t.match(/\b(?:under|below|within|up to|budget(?: of)?)\s*₹?\s*(\d+)/)?.[1] || state.profile.budget);
    const maxEta = Number(t.match(/\b(\d+)\s*(?:minutes?|mins?)\b/)?.[1] || 0);
    const spicy = /\bspicy\b/.test(t) && !/\b(less spicy|not spicy)\b/.test(t);
    const mild = /\b(mild|light|less spicy|not spicy)\b/.test(t);
    const veg = /\b(veg|vegetarian|jain)\b/.test(t);
    const jain = /\bjain\b/.test(t);
    const meal = /\b(breakfast|lunch|dinner|meal)\b/.test(t);
    const sweet = /\b(sweet|sweets|dessert|desserts|desert)\b/.test(t);
    const excluded = ['peanut','dairy','egg','soy','gluten','shellfish','tree_nut'].filter(a =>
      new RegExp('\\b' + a.replace('_',' ') + 's?\\b').test(t) && /\b(no|without|avoid|allergic|free)\b/.test(t));
    const cuisine = /\b(sweet|sweets|dessert|desserts|desert)\b/.test(t) ? 'Desserts' :
      ['South Indian','North Indian','Chinese','Biryani','Healthy','Seafood','Street Food','Desserts']
        .find(c => t.includes(c.toLowerCase()));
    const rs = call('search_restaurants', { max_price:budget, ...(maxEta ? { max_eta:maxEta } : {}),
      ...(spicy ? { spice_min:4 } : {}), ...(cuisine ? { cuisine } : {}) }).restaurants;
    const choices = [];
    for (const r of rs) {
      const menu = call('get_menu', { restaurant_id:r.id });
      for (const d of menu.dishes) {
        if (d.price > budget || (maxEta && d.eta > maxEta) || (spicy && d.spice_level < 4) ||
            (veg && d.veg_type !== 'veg') || (jain && !d.jain_friendly) ||
            (meal && !sweet && /\b(rasmalai|gulab jamun|brownie|custard|chikki)\b/i.test(d.name)) ||
            d.allergens.some(a => excluded.includes(normalizeAllergen(a)))) continue;
        const lightStyle = /\b(salad|khichdi|idli|upma|sprouts|lemon rice|sambar)\b/i.test(d.name);
        choices.push({ ...d, restaurant:r.name, score:d.rating + r.rating*0.2 - d.eta*0.008 +
          (mild ? (5-d.spice_level)*0.22 + (lightStyle ? 1.5 : 0) : 0) });
      }
    }
    choices.sort((a,b) => b.score-a.score);
    const seen = new Set(), picks = choices.filter(d => {
      const key = d.name.toLowerCase().replace(/\s*\(.*\)$/, '');
      if (seen.has(key)) return false; seen.add(key); return true;
    }).slice(0,3);
    if (!picks.length) return { message:'I couldn’t find a matching meal within those preferences. Would you like to adjust the budget or delivery time?', suggestions:[] };
    state.foodContext = picks[0].name;
    return { message:'Here are a few options that fit your profile and budget. Choose one to explore its menu, or tell me what you’d like to order.',
      suggestions:picks.map(({id,name,price,eta,restaurant,restaurant_id}) => ({id,name,price,eta,restaurant,restaurant_id})) };
  }
  let hits = guide.filter(g => g.keys.some(k => new RegExp('\\b' + k + '\\b','i').test(t)));
  // Prefer a specific dish over its shorter parent term.
  if (hits.some(g => g.keys[0] === 'paneer butter masala')) hits = hits.filter(g => g.keys[0] !== 'paneer');
  if (hits.some(g => g.keys[0] === 'vada pav')) hits = hits.filter(g => g.keys[0] !== 'vada');
  if (hits.some(g => g.keys[0] === 'hakka noodles')) hits = hits.filter(g => g.keys[0] !== 'noodles');
  if (!hits.length && /\b(it|this|that)\b/.test(t) && state.foodContext)
    hits = guide.filter(g => g.keys.some(k => state.foodContext.toLowerCase().includes(k)));
  if (!hits.length) return { message:'I can explain dishes, suggest pairings, share simple recipes, or find meals from the menu. Which food or ingredient would you like to know about?' };
  state.foodContext = hits[0].keys[0];
  if (/\b(vegan|vegetarian|jain)\b/.test(t) && /^(is|are|does|can)\b/.test(t))
    return { message:hits[0].about + ' Dietary suitability depends on the recipe. Check the restaurant’s ingredient and diet information before ordering.' };
  const pairing = /\b(pair|pairs|with|serve|serving|goes|go well|side)\b/.test(t);
  const recipe = /\b(make|cook|recipe|prepare)\b/.test(t);
  if (recipe) return { message:hits[0].recipe || hits[0].about + ' I don’t have a tested recipe for this dish yet. Would you like a similar dish with a recipe?' };
  if (pairing) return { message:hits[0].keys[0].replace(/\b\w/g, c => c.toUpperCase()) + ' pairs well with ' + hits[0].pair };
  if (/\b(allergen|allergy|allergic|safe|peanuts?|dairy|gluten)\b/.test(t) && !hits.some(g => ['gluten'].includes(g.keys[0])))
    return { message:hits[0].about + ' Ingredients vary by restaurant. Check the dish’s listed allergens and confirm preparation with the restaurant if you have an allergy.' };
  if (/\b(spicy|spice|hot|mild)\b/.test(t)) {
    const name = hits[0].keys[0];
    const rs = call('search_restaurants', {}).restaurants;
    const levels = rs.flatMap(r => call('get_menu', { restaurant_id:r.id }).dishes)
      .filter(d => d.name.toLowerCase().includes(name)).map(d => d.spice_level);
    return { message:hits[0].about + (levels.length ? ' Catalogue spice levels range from ' + Math.min(...levels) + ' to ' + Math.max(...levels) + ' out of 5 in your city.' : ' Spice varies by recipe and restaurant.') };
  }
  return { message:hits.slice(0,3).map(g => g.about).join('\n\n') };
}
