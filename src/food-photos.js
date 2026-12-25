// Catalogue names can include serving-size suffixes. Match only corresponding dishes.
const matches = [
  [/chicken.*biryani/i, 'chicken-biryani'], [/veg.*biryani/i, 'veg-biryani'],
  [/egg.*biryani/i, 'egg-biryani'], [/jeera rice/i, 'jeera-rice'], [/medu vada/i, 'medu-vada'],
  [/paneer butter masala/i, 'paneer-butter-masala'], [/butter chicken/i, 'butter-chicken'],
  [/dosa/i, 'masala-dosa'], [/idli.*sambar/i, 'idli-sambar'], [/hakka noodles/i, 'hakka-noodles'],
  [/manchurian/i, 'manchurian'], [/dal makhani/i, 'dal-makhani'], [/chole bhature/i, 'chole-bhature'],
  [/lemon rice/i, 'lemon-rice'], [/pav bhaji/i, 'pav-bhaji'], [/pani puri/i, 'pani-puri'],
  [/vada pav/i, 'vada-pav'], [/samosa/i, 'samosa'], [/rasmalai/i, 'rasmalai'],
  [/gulab jamun/i, 'gulab-jamun'], [/egg fried rice/i, 'egg-fried-rice'], [/quinoa salad/i, 'quinoa-salad'],
  [/paneer tikka/i, 'paneer-tikka'], [/chocolate brownie/i, 'brownie'], [/fish fry/i, 'fish-fry'],
  [/chettinad chicken/i, 'chicken-curry']
];
export function withPhoto(dish) {
  const slug = matches.find(([pattern]) => pattern.test(dish.name))?.[1];
  return { ...dish, photo: slug ? '/photos/' + slug + '.jpg' : null };
}
