"""Construit la table nutritionnelle TheMealDB -> USDA SR Legacy (valeurs pour 100 g).

Usage : python3 -I build_nutrition.py <dossier_csv_usda> <mealdb_ingredients.json> <sortie.ts> <rapport.tsv>
"""
import csv
import json
import re
import sys

csv_dir, mealdb_path, out_ts, report_path = sys.argv[1:5]

NUTRIENTS = {'1008': 0, '1003': 1, '1004': 2, '1005': 3, '1079': 4, '2000': 5, '1093': 6}
EXCLUDED_CATEGORIES = set()

with open(f'{csv_dir}/food_category.csv', newline='', encoding='utf-8') as f:
    for row in csv.DictReader(f):
        if re.search(r'baby|fast food|restaurant|meals, entrees', row['description'], re.I):
            EXCLUDED_CATEGORIES.add(row['id'])

foods = {}
with open(f'{csv_dir}/food.csv', newline='', encoding='utf-8') as f:
    for row in csv.DictReader(f):
        foods[row['fdc_id']] = {'d': row['description'], 'cat': row['food_category_id'], 'n': [0.0] * 7, 'has_kcal': False}

with open(f'{csv_dir}/food_nutrient.csv', newline='', encoding='utf-8') as f:
    for row in csv.DictReader(f):
        idx = NUTRIENTS.get(row['nutrient_id'])
        food = foods.get(row['fdc_id'])
        if idx is None or food is None or not row['amount']:
            continue
        food['n'][idx] = float(row['amount'])
        if idx == 0:
            food['has_kcal'] = True

foods = {k: v for k, v in foods.items() if v['has_kcal']}
for food in foods.values():
    food['dl'] = food['d'].lower()
    food['words'] = re.findall(r'[a-z0-9%]+', food['dl'])
    food['main'] = food['dl'].split(',')[0]

# Synonymes : vocabulaire britannique / TheMealDB -> requête USDA
SYNONYMS = [
    (r'^(minced beef|beef mince|ground beef|mince|lean minced beef)$', 'beef ground 85% lean meat raw'),
    (r'^(minced lamb|lamb mince)$', 'lamb ground raw'),
    (r'^(minced pork|pork mince)$', 'pork ground raw'),
    (r'lasagne', 'pasta dry unenriched'),
    (r'^(spaghetti|penne|penne rigate|rigatoni|fusilli|tagliatelle|linguine|macaroni|farfalle|pasta|fettuccine|paccheri|orzo)$', 'pasta dry unenriched'),
    (r'egg noodles|noodles', 'noodles egg dry'),
    (r'rice noodles|vermicelli', 'rice noodles dry'),
    (r'creme fraiche|crème fraîche|sour cream', 'cream sour cultured'),
    (r'double cream|heavy cream|whipping cream', 'cream fluid heavy whipping'),
    (r'single cream|^cream$', 'cream fluid light'),
    (r'self.raising flour', 'wheat flour white all-purpose self-rising'),
    (r'plain flour|all purpose flour|^flour$|bread flour', 'wheat flour white all-purpose enriched'),
    (r'caster sugar|granulated sugar|^sugar$|white sugar', 'sugars granulated'),
    (r'icing sugar|powdered sugar', 'sugars powdered'),
    (r'brown sugar|muscovado|demerara', 'sugars brown'),
    (r'golden syrup', 'syrups table blends'),
    (r'treacle|molasses', 'molasses'),
    (r'courgette|zucchini', 'squash summer zucchini includes skin raw'),
    (r'aubergine|eggplant', 'eggplant raw'),
    (r'spring onion|scallion', 'onions spring or scallions raw'),
    (r'^(coriander|coriander leaves|fresh coriander|cilantro)$', 'coriander cilantro leaves raw'),
    (r'coriander seed|ground coriander', 'spices coriander seed'),
    (r'(chopped|tinned|canned|plum|crushed|diced) tomato', 'tomatoes red ripe canned packed in tomato juice'),
    (r'tomato puree|tomato paste|concentrated tomato', 'tomato products canned paste'),
    (r'passata|tomato sauce', 'tomato products canned sauce'),
    (r'cherry tomato|^tomato(e?s)?$|baby plum tomato|vine tomato|beef tomato|grape tomato', 'tomatoes red ripe raw year round average'),
    (r'mozzarella', 'cheese mozzarella whole milk'),
    (r'parmesan|parmigiano', 'cheese parmesan hard'),
    (r'cheddar', 'cheese cheddar'),
    (r'feta', 'cheese feta'),
    (r'gruy', 'cheese gruyere'),
    (r'cream cheese', 'cheese cream'),
    (r'ricotta', 'cheese ricotta whole milk'),
    (r'goats? cheese', 'cheese goat soft type'),
    (r'greek yogh?urt', 'yogurt greek plain whole milk'),
    (r'yogh?urt', 'yogurt plain whole milk'),
    (r'^(milk|whole milk|full fat milk)$', 'milk whole 3.25% milkfat'),
    (r'semi.skimmed milk', 'milk reduced fat 2% milkfat'),
    (r'unsalted butter', 'butter without salt'),
    (r'^butter$|salted butter', 'butter salted'),
    (r'olive oil', 'oil olive salad or cooking'),
    (r'vegetable oil|sunflower oil|rapeseed oil|canola oil|groundnut oil|peanut oil|^oil$', 'oil vegetable canola'),
    (r'sesame seed oil|sesame oil', 'oil sesame salad or cooking'),
    (r'coconut oil', 'oil coconut'),
    (r'coconut milk|coconut cream', 'nuts coconut milk canned'),
    (r'^eggs?$|free.range eggs?', 'egg whole raw fresh'),
    (r'egg yolks?', 'egg yolk raw fresh'),
    (r'egg whites?', 'egg white raw fresh'),
    (r'(basmati|jasmine|long grain|white|arborio|risotto|paella|sushi)? ?rice$', 'rice white long-grain regular raw enriched'),
    (r'brown rice', 'rice brown long-grain raw'),
    (r'potatoes?$|potato', 'potatoes flesh and skin raw'),
    (r'sweet potato', 'sweet potato raw unprepared'),
    (r'white wine|dry white wine', 'alcoholic beverage wine table white'),
    (r'red wine', 'alcoholic beverage wine table red'),
    (r'^beer$|stout|ale', 'alcoholic beverage beer regular all'),
    (r'^honey$', 'honey'),
    (r'^garlic( clove)?s?$|garlic cloves', 'garlic raw'),
    (r'ginger$|ginger root|fresh ginger', 'ginger root raw'),
    (r'ground ginger', 'spices ginger ground'),
    (r'^lemons?$', 'lemons raw without peel'),
    (r'lemon juice', 'lemon juice raw'),
    (r'lemon zest', 'lemon peel raw'),
    (r'^limes?$', 'limes raw'),
    (r'lime juice', 'lime juice raw'),
    (r'red onions?|^onions?$|white onions?|brown onions?|yellow onions?', 'onions raw'),
    (r'shallots?', 'shallots raw'),
    (r'^thyme$|fresh thyme|thyme sprigs?', 'thyme fresh'),
    (r'dried thyme', 'spices thyme dried'),
    (r'oregano', 'spices oregano dried'),
    (r'^basil$|basil leaves|fresh basil', 'basil fresh'),
    (r'parsley', 'parsley fresh'),
    (r'^mint$|mint leaves|fresh mint', 'spearmint fresh'),
    (r'rosemary', 'rosemary fresh'),
    (r'bay lea', 'spices bay leaf'),
    (r'cumin', 'spices cumin seed'),
    (r'paprika', 'spices paprika'),
    (r'turmeric', 'spices turmeric ground'),
    (r'garam masala|curry powder', 'spices curry powder'),
    (r'cinnamon', 'spices cinnamon ground'),
    (r'nutmeg', 'spices nutmeg ground'),
    (r'cloves$', 'spices cloves ground'),
    (r'cayenne', 'spices pepper red or cayenne'),
    (r'chilli powder|chili powder', 'spices chili powder'),
    (r'chilli flakes|red pepper flakes', 'spices pepper red or cayenne'),
    (r'(green|red)? ?chill?i(es)?$|chillies|jalapeno|bird.?s eye chill', 'peppers hot chili red raw'),
    (r'black pepper|^pepper$|ground pepper', 'spices pepper black'),
    (r'^salt$|sea salt|kosher salt|table salt', 'salt table'),
    (r'stock cube|bouillon', 'soup bouillon cubes and granules low sodium dry'),
    (r'chicken stock|chicken broth', 'soup chicken broth ready-to-serve'),
    (r'beef stock|beef broth', 'soup beef broth bouillon consomme prepared'),
    (r'vegetable stock|vegetable broth', 'soup vegetable broth ready to serve'),
    (r'^stock$|^water$', 'beverages water tap'),
    (r'soy sauce', 'soy sauce made from soy tamari'),
    (r'fish sauce', 'sauce fish ready-to-serve'),
    (r'worcestershire', 'sauce worcestershire'),
    (r'tomato ketchup|ketchup', 'catsup'),
    (r'mayonnaise', 'salad dressing mayonnaise regular'),
    (r'dijon mustard|mustard$|english mustard', 'mustard prepared yellow'),
    (r'balsamic vinegar', 'vinegar balsamic'),
    (r'vinegar', 'vinegar cider'),
    (r'^chicken$|whole chicken', 'chicken broilers or fryers meat and skin raw'),
    (r'chicken breasts?|chicken fillets?', 'chicken broiler or fryers breast skinless boneless meat only raw'),
    (r'chicken thighs?', 'chicken broilers or fryers thigh meat and skin raw'),
    (r'chicken legs?|drumsticks?', 'chicken broilers or fryers leg meat and skin raw'),
    (r'chicken wings?', 'chicken broilers or fryers wing meat and skin raw'),
    (r'^lamb$|lamb shoulder|lamb leg|leg of lamb|lamb loin|lamb chops?|lamb loin chops|lamb', 'lamb domestic composite of trimmed retail cuts separable lean and fat raw'),
    (r'^beef$|stewing beef|beef brisket|braising steak|chuck steak|beef shin', 'beef chuck for stew separable lean and fat raw'),
    (r'sirloin steak|rump steak|beef fillet|steak', 'beef top sirloin steak separable lean and fat trimmed to 1/8" fat all grades raw'),
    (r'^pork$|pork shoulder|pork belly|pork chops?|pork loin', 'pork fresh loin whole separable lean and fat raw'),
    (r'bacon|pancetta|lardons', 'pork cured bacon unprepared'),
    (r'sausages?|chorizo', 'sausage pork fresh raw'),
    (r'^ham$|parma ham|prosciutto', 'ham sliced regular'),
    (r'salmon', 'fish salmon atlantic farmed raw'),
    (r'tuna', 'fish tuna light canned in water drained solids'),
    (r'cod|haddock|white fish|hake|pollock', 'fish cod atlantic raw'),
    (r'prawns?|shrimps?|king prawns', 'crustaceans shrimp raw'),
    (r'mussels', 'mollusks mussel blue raw'),
    (r'squid', 'mollusks squid mixed species raw'),
    (r'rocket|arugula', 'arugula raw'),
    (r'mange.?tout|snow peas|sugar snap', 'peas edible-podded raw'),
    (r'^peas$|frozen peas|garden peas', 'peas green raw'),
    (r'swede|rutabaga', 'rutabagas raw'),
    (r'beetroot|beets?', 'beets raw'),
    (r'turnips?', 'turnips raw'),
    (r'celeriac', 'celeriac raw'),
    (r'celery', 'celery raw'),
    (r'carrots?', 'carrots raw'),
    (r'leeks?', 'leeks bulb and lower leaf-portion raw'),
    (r'mushrooms?|chestnut mushroom|button mushroom', 'mushrooms white raw'),
    (r'spinach', 'spinach raw'),
    (r'cabbage', 'cabbage raw'),
    (r'broccoli', 'broccoli raw'),
    (r'cauliflower', 'cauliflower raw'),
    (r'(red|green|yellow)? ?(bell )?peppers?$', 'peppers sweet red raw'),
    (r'cucumber', 'cucumber with peel raw'),
    (r'avocado', 'avocados raw all commercial varieties'),
    (r'lettuce', 'lettuce green leaf raw'),
    (r'kidney beans', 'beans kidney red mature seeds canned drained solids'),
    (r'chickpeas', 'chickpeas garbanzo beans bengal gram mature seeds canned drained rinsed'),
    (r'lentils', 'lentils raw'),
    (r'black beans', 'beans black mature seeds canned low sodium'),
    (r'breadcrumbs', 'bread crumbs dry grated plain'),
    (r'bread|baguette|ciabatta', 'bread white commercially prepared'),
    (r'tortillas?', 'tortillas ready-to-bake or -fry flour'),
    (r'baking powder', 'leavening agents baking powder double-acting sodium aluminum sulfate'),
    (r'bicarbonate of soda|baking soda', 'leavening agents baking soda'),
    (r'yeast', 'leavening agents yeast baker\'s active dry'),
    (r'dark chocolate|plain chocolate', 'chocolate dark 70-85% cacao solids'),
    (r'milk chocolate', 'candies milk chocolate'),
    (r'cocoa', 'cocoa dry powder unsweetened'),
    (r'vanilla', 'vanilla extract'),
    (r'almonds?|ground almonds', 'nuts almonds'),
    (r'walnuts?', 'nuts english walnuts'),
    (r'peanuts?', 'peanuts all types raw'),
    (r'pine nuts', 'nuts pine nuts dried'),
    (r'cashew', 'nuts cashew nuts raw'),
    (r'raisins|sultanas', 'raisins seedless'),
    (r'^apples?$|bramley|cooking apple', 'apples raw with skin'),
    (r'bananas?', 'bananas raw'),
    (r'strawberr', 'strawberries raw'),
    (r'raspberr', 'raspberries raw'),
    (r'blueberr', 'blueberries raw'),
    (r'^oranges?$', 'oranges raw all commercial varieties'),
    (r'orange juice', 'orange juice raw'),
    (r'maple syrup', 'syrups maple'),
    (r'peanut butter', 'peanut butter smooth style without salt'),
    (r'tofu', 'tofu raw firm prepared with calcium sulfate'),
    (r'oats|porridge', 'cereals oats regular and quick not fortified dry'),
    (r'gelatine', 'gelatins dry powder unsweetened'),
    (r'condensed milk', 'milk canned condensed sweetened'),
    (r'evaporated milk', 'milk canned evaporated without added vitamin a'),
    (r'puff pastry', 'puff pastry frozen ready-to-bake'),
    (r'shortcrust pastry|pastry', 'pie crust standard-type dry mix'),
    (r'whole wheat|wheat berries|bulgur', 'wheat hard red winter'),
    (r'couscous', 'couscous dry'),
    (r'quinoa', 'quinoa uncooked'),
    (r'soya milk|soy milk', 'soymilk original and vanilla unfortified'),
    (r'petit pois', 'peas green raw'),
    (r'oysters?', 'mollusks oyster eastern wild raw'),
    (r'mascarpone', 'cheese mascarpone'),
    (r'pecorino', 'cheese romano'),
    (r'sweetcorn|sweet corn|^corn$', 'corn sweet yellow raw'),
    (r'hazl?e?nuts', 'nuts hazelnuts or filberts'),
    (r'brandy|cognac|rum|vodka|whisky|whiskey', 'alcoholic beverage distilled all 80 proof'),
    (r'sherry', 'alcoholic beverage wine dessert sweet'),
    (r'redcurrants?', 'currants red and white raw'),
    (r'ground cloves?|^cloves$', 'spices cloves ground'),
    (r'cardamom|cardomom', 'spices cardamom'),
    (r'chives?', 'chives raw'),
    (r'challots', 'shallots raw'),
    (r'mirin|sake', 'alcoholic beverage rice sake'),
    (r'marzipan|almond paste', 'nuts almond paste'),
    (r'galangal', 'ginger root raw'),
    (r'braeburn|granny smith|apples?$', 'apples raw with skin'),
    (r'black.eyed peas', 'cowpeas common blackeyes crowder southern mature seeds raw'),
    (r'butter beans|lima beans', 'lima beans large mature seeds raw'),
    (r'fennel seeds?', 'spices fennel seed'),
    (r'caraway', 'spices caraway seed'),
    (r'mustard seeds?', 'spices mustard seed ground'),
    (r'sesame seeds?', 'seeds sesame seeds whole dried'),
    (r'chocolate chips', 'candies semisweet chocolate'),
    (r'bean sprouts', 'mung beans mature seeds sprouted raw'),
    (r'cornmeal|polenta', 'cornmeal degermed enriched yellow'),
    (r'tabasco|tobasco|hot sauce|hotsauce', 'sauce ready-to-serve pepper tabasco'),
    (r'coconut sugar|coco sugar', 'sugars brown'),
    (r'gouda', 'cheese gouda'),
    (r'^sage$|sage leaves', 'spices sage ground'),
    (r'fish fillets?|white fish', 'fish cod atlantic raw'),
    (r'cottage cheese', 'cheese cottage creamed large or small curd'),
    (r'monterey jack|colby', 'cheese monterey'),
    (r'brie', 'cheese brie'),
    (r'camembert', 'cheese camembert'),
    (r'emmental|swiss cheese', 'cheese swiss'),
    (r'stilton|blue cheese|gorgonzola|roquefort', 'cheese blue'),
]

PROCESSED = re.compile(r'dried|dehydrated|powder|sun-dried|freeze|babyfood|infant|frozen|flakes|crisps|chips|candied|sweetened|imitation|cooked|boiled|fried|roasted|baked|canned|juice|stewed|braised|microwaved')
NOISE = re.compile(r'\b(chopped|minced|diced|sliced|grated|fresh|freshly|finely|large|small|medium|balls?|whole|boneless|skinless|peeled|tinned|skinned|organic|free range|plain|ground)\b')


def stem(word):
    return re.sub(r'(ies)$', 'y', re.sub(r'(oes|es|s)$', lambda m: 'o' if m.group(1) == 'oes' else '', word)) if len(word) > 3 else word


GENERIC = {'sauce', 'seed', 'seasoning', 'paste', 'powder', 'mix', 'sugar', 'milk', 'cheese', 'leave', 'leaf',
           'juice', 'water', 'sheet', 'slice', 'chip', 'vegetable', 'oil', 'spice', 'flake', 'stock', 'syrup',
           'cream', 'wine', 'vinegar', 'pepper', 'bean', 'pea', 'muffin', 'roll', 'bread', 'dressing', 'jam'}

BRAND = re.compile(r'\b[A-Z]{3,}\b')


def first_word(main):
    m = re.match(r'^([a-z]+)(?=$|[ ,(])', main.strip())
    return m.group(1) if m else ''


def candidates(tokens, allow_brands=False):
    stems = [stem(t) for t in tokens if len(t) > 1]
    out = []
    for fid, food in foods.items():
        if not allow_brands and BRAND.search(food['d']):
            continue
        if food['cat'] in EXCLUDED_CATEGORIES:
            continue
        words = [stem(w) for w in food['words']]
        if all(any(w == s or (len(s) >= 5 and w.startswith(s) and len(w) - len(s) <= 2) for w in words) for s in stems):
            out.append((fid, food))
    return out


def score(query, food):
    d = food['dl']
    s = 0.0
    q_tokens = [stem(t) for t in re.findall(r'[a-z]+', query)]
    main_words = [stem(w) for w in re.findall(r'[a-z]+', food['main'])]
    if q_tokens and any(w.startswith(q_tokens[0]) for w in main_words):
        s += 5
    if re.search(r'\braw\b', d) and not re.search(r'cooked|canned|paste|broth|dry|dried', query):
        s += 3
    if PROCESSED.search(d) and not PROCESSED.search(query):
        s -= 6
    if food['cat'] in EXCLUDED_CATEGORIES:
        s -= 10
    # Produits de marque (mots en MAJUSCULES) : à éviter
    if re.search(r'\b[A-Z]{3,}\b', food['d']):
        s -= 8
    # Termes de la requête présents => bonus ; description plus courte => mieux
    s += sum(1 for t in q_tokens if t in d) * 0.5
    s -= len(d) * 0.02
    return s


def match(name):
    lower = name.strip().lower()
    query = None
    for pattern, syn in SYNONYMS:
        if re.search(pattern, lower):
            query = syn
            break
    tokens = re.findall(r'[a-z0-9%]+', query) if query else re.findall(r'[a-z]+', NOISE.sub(' ', lower))
    if not tokens:
        tokens = re.findall(r'[a-z]+', lower)
    # Essai complet, puis on retire progressivement les premiers mots (adjectifs)
    if query:
        # Requête USDA : le nom principal est en tête, on retire les précisions de la fin
        attempts = [tokens[:i] for i in range(len(tokens), 0, -1)]
    else:
        # Nom TheMealDB : le nom principal est à la fin, on retire les adjectifs du début
        attempts = [tokens[i:] for i in range(len(tokens))]
    for attempt in attempts:
        found = candidates(attempt)
        # Le nom principal de l'aliment USDA doit correspondre à un mot de la recherche
        stems = [stem(t) for t in attempt]
        # Repli sur un seul mot générique (« sauce », « seeds »…) : trop imprécis
        if not query and (attempt != tokens or len(attempt) == 1) and stem(attempt[-1]) in GENERIC:
            continue
        strict = [item for item in found if stem(first_word(item[1]['main'])) in stems]
        found = strict or (found if query else [])
        if found:
            q = ' '.join(attempt)
            best = max(found, key=lambda item: score(q, item[1]))
            return best[1], q, bool(query)
    return None, ' '.join(tokens), bool(query)


ingredients = sorted({m['strIngredient'].strip() for m in json.load(open(mealdb_path))['meals'] if m['strIngredient']})
table = {}
with open(report_path, 'w', encoding='utf-8') as report:
    for name in ingredients:
        food, query, synonym = match(name)
        if food is None:
            report.write(f'{name}\t-\tAUCUNE\n')
            continue
        values = [round(v, 2) for v in food['n']]
        table[name.lower()] = [food['d'], values]
        report.write(f'{name}\t{"S" if synonym else "A"}\t{food["d"]}\t{values[0]}\n')

with open(out_ts, 'w', encoding='utf-8') as out:
    out.write('// Fichier généré à partir de USDA FoodData Central (SR Legacy, domaine public).\n')
    out.write('// Valeurs pour 100 g : [kcal, protéines g, lipides g, glucides g, fibres g, sucres g, sodium mg]\n')
    out.write('// Ne pas modifier à la main.\n\n')
    out.write('export const NUTRITION_TABLE: Record<string, [string, number[]]> = ')
    out.write(json.dumps(table, ensure_ascii=False, separators=(',', ':')))
    out.write(';\n')

print('ingrédients:', len(ingredients), '| associés:', len(table))
