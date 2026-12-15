const line = (text) => ({ text })
const cant = 'can’t'
const cap = (text) => `${text[0].toUpperCase()}${text.slice(1)}`
const others = (list, index, count) =>
  Array.from({ length: count }, (_, step) => list[(index + 1 + step * 3) % list.length])

const play = {
  retry: line('Let’s look again.'),
  yes: line('Yes!'),
  outro: line('You did it!'),
  reward: line('You earned a trophy!'),
  medal: line('You earned a medal!'),
  sticker: line('You earned a star! Let’s play again.'),
  rest: line('Well done! Take a little rest.')
}

const names = { swimmer: 'big boy' }
const called = (id) => names[id] ?? id

const cantRows = [
  ['swim', 'hen', 'swimmer', 'swim'],
  ['walk', 'snake', 'dog', 'walk'],
  ['fly', 'snake', 'bird', 'fly'],
  ['bark', 'bird', 'dog', 'bark'],
  ['climb a tree', 'elephant', 'monkey', 'climb'],
  ['ride a cycle', 'cat', 'boy', 'ride'],
  ['sing', 'fish', 'bird', 'sing'],
  ['go to school', 'monkey', 'girl', 'school'],
  ['roar', 'monkey', 'lion', 'roar'],
  ['fly', 'penguin', 'bird', 'fly'],
  ['walk', 'fish', 'duck', 'walk'],
  ['run fast', 'snail', 'horse', 'run'],
  ['climb a tree', 'fish', 'cat', 'climb'],
  ['write', 'baby', 'girl', 'write'],
  ['talk', 'dog', 'boy', 'talk']
]

const canAndCant = {
  player: 'pick',
  contrast: cant,
  lines: {
    ...play,
    intro: line('Let’s read together.'),
    quiz: line('Now, show me.'),
    skip: line('Let’s try another.')
  },
  steps: cantRows.map(([verb, cannot, can, act], index) => ({
    text: `Who ${cant} ${verb}?`,
    choices: index % 2 ? [can, cannot] : [cannot, can],
    answer: cannot,
    actor: can,
    act,
    praise: line(`Yes! The ${called(cannot)} ${cant} ${verb}.`),
    teach: line(`The ${called(cannot)} ${cant} ${verb}. The ${called(can)} can ${verb}.`)
  }))
}

const verbs = [
  ['running', 'running'],
  ['walking', 'walking'],
  ['swimming', 'swimming'],
  ['dancing', 'dancing'],
  ['cooking', 'cooking'],
  ['sleeping', 'sleeping'],
  ['writing', 'writing'],
  ['singing', 'singing'],
  ['painting', 'painting'],
  ['climbing', 'climbing'],
  ['cycling', 'riding'],
  ['clapping', 'clapping'],
  ['hugging', 'hugging'],
  ['juggling', 'juggling'],
  ['surfing', 'surfing']
]
const doer = {
  walking: 'The girl is',
  dancing: 'The girl is',
  hugging: 'The boy and the girl are',
  clapping: 'The hands are'
}
const actionWords = {
  player: 'shark',
  lines: { ...play, intro: line('The shark is hungry. Feed it the right fish.') },
  steps: verbs.map(([word, art]) => ({
    text: `Feed me ${word}!`,
    word,
    art: [art],
    praise: line(`Yup! ${cap(word)}!`),
    sentence: line(`${doer[word] ?? 'The boy is'} ${word}.`)
  }))
}

const moods = [
  ['happy', 'happy'],
  ['sad', 'sad'],
  ['angry', 'angry'],
  ['scared', 'scared'],
  ['surprised', 'surprised'],
  ['crying', 'crying'],
  ['laughing', 'laughing'],
  ['nervous', 'nervous'],
  ['thinking', 'thinking'],
  ['proud', 'proud'],
  ['sick', 'sick'],
  ['excited', 'excited'],
  ['calm', 'calm'],
  ['tired', 'tired'],
  ['shy', 'peek']
]
const feelings = {
  player: 'balloons',
  lines: { ...play, intro: line('Pop the balloon with the right face.') },
  steps: moods.map(([word, art]) => ({
    text: `Pop the ${word} face!`,
    word,
    art: [art],
    praise: line(`Pop! That face is ${word}.`),
    sentence: line(`This face is ${word}.`)
  }))
}

const things = [
  ['hot', 'fire', 'The fire is hot.'],
  ['cold', 'ice', 'The ice is cold.', ['wet']],
  ['soft', 'teddy', 'The teddy is soft.'],
  ['wet', 'umbrella', 'The umbrella is wet.'],
  ['sharp', 'scissors', 'The scissors are sharp.'],
  ['sweet', 'candy', 'The toffee is sweet.', ['tiny']],
  ['sour', 'lemon', 'The lemon is sour.'],
  ['loud', 'loud', 'The speaker is loud.'],
  ['fast', 'rocket', 'The rocket is fast.', ['tall', 'big']],
  ['slow', 'snail', 'The snail is slow.'],
  ['tiny', 'ant', 'The ant is tiny.'],
  ['shiny', 'glowing-star', 'The star is shiny.'],
  ['big', 'elephant', 'The elephant is big.'],
  ['tall', 'giraffe', 'The giraffe is tall.', ['long', 'big']],
  ['hard', 'rock', 'The rock is hard.'],
  ['tall', 'tree', 'The tree is tall.', ['big']],
  ['soft', 'pillow', 'The pillow is soft.'],
  ['happy', 'happy', 'The boy is happy.'],
  ['cold', 'ice-cream', 'The ice cream is cold.'],
  ['clean', 'wash-done', 'Their hands are clean.', ['wet', 'happy']],
  ['empty', 'basket', 'The basket is empty.'],
  ['long', 'road', 'The road is long.'],
  ['short', 'short-pencil', 'The pencil is short.'],
  ['sad', 'sad', 'The boy is sad.'],
  ['hot', 'hot-tea', 'The tea is hot.', ['sweet']],
  ['wet', 'wet-towel', 'The towel is wet.', ['soft']],
  ['dirty', 'dirty-clothes', 'The clothes are dirty.'],
  ['broken', 'broken-plate', 'The plate is broken.', ['empty']]
]
const thingWords = [...new Set(things.map(([word]) => word))]
const describingWords = {
  player: 'bubbles',
  lines: { ...play, intro: line('Look at the picture. Pop the word that fits.') },
  steps: things.map(([word, art, sentence, alsoTrue = []], index) => ({
    text: 'Which word fits the picture?',
    art: [art],
    choices: [
      word,
      ...others(
        thingWords.filter((other) => other !== word && !alsoTrue.includes(other)),
        index,
        2
      )
    ],
    answer: word,
    sentence: line(sentence)
  }))
}

const pairs = [
  ['hot', 'cold', 'hot', 'cold'],
  ['big', 'small', 'elephant', 'mouse'],
  ['fast', 'slow', 'rocket', 'snail'],
  ['open', 'closed', 'door-open', 'door'],
  ['day', 'night', 'sun', 'moon'],
  ['full', 'empty', 'full', 'empty'],
  ['old', 'young', 'old-man', 'baby'],
  ['up', 'down', 'up', 'down'],
  ['sweet', 'sour', 'candy', 'lemon'],
  ['healthy', 'sick', 'strong', 'sick'],
  ['tall', 'short', 'giraffe', 'turtle'],
  ['heavy', 'light', 'rock', 'feather'],
  ['happy', 'sad', 'happy', 'sad'],
  ['hard', 'soft', 'rock', 'teddy'],
  ['awake', 'asleep', 'running', 'sleeping']
]
const opposites = {
  player: 'match',
  lines: {
    ...play,
    intro: line('Turn two cards. Find the opposites.'),
    quiz: line('Find the opposites.')
  },
  steps: pairs.map(([first, second, one, two]) => ({
    text: `${cap(first)} and ${second}.`,
    first,
    second,
    art: [one, two],
    praise: line(`${cap(first)} and ${second} are opposites!`)
  }))
}

const contractions = [
  ['do', 'not', 'don’t', 'Don’t touch the fire.', ['stop-hand', 'fire']],
  ['I', 'am', 'I’m', 'I’m jumping.', ['cartwheel']],
  ['can', 'not', 'can’t', 'The duck can’t climb.', ['duck', 'ladder']],
  ['is', 'not', 'isn’t', 'He isn’t awake.', ['sleeping']],
  ['we', 'are', 'we’re', 'We’re running.', ['running', 'runner-girl']],
  ['will', 'not', 'won’t', 'He won’t eat broccoli.', ['broccoli']],
  ['they', 'are', 'they’re', 'They’re playing.', ['football', 'basketball']],
  ['it', 'is', 'it’s', 'It’s raining.', ['rain']],
  ['he', 'is', 'he’s', 'He’s eating.', ['spaghetti']],
  ['she', 'is', 'she’s', 'She’s dancing.', ['dancing']],
  ['you', 'are', 'you’re', 'You’re my friend.', ['hugging']],
  ['did', 'not', 'didn’t', 'I didn’t eat the cake.', ['cake']],
  ['I', 'will', 'I’ll', 'I’ll go to school.', ['school']],
  ['are', 'not', 'aren’t', 'They aren’t sleeping.', ['dancing', 'running']],
  ['that', 'is', 'that’s', 'That’s my ball.', ['football']]
]
const shortWords = {
  player: 'squish',
  lines: { ...play, intro: line('Squish two words into one short word.') },
  steps: contractions.map(([first, second, word, sentence, art], index) => ({
    text: `Squish ${first} ${second} into one word.`,
    first,
    second,
    art,
    choices: [word, ...others(contractions, index, 2).map((item) => item[2])],
    answer: word,
    sentence: line(sentence)
  }))
}

const comparisons = [
  ['Who is taller?', 'giraffe', 'giraffe', 'boy', 'boy', 'The giraffe is taller than the boy.'],
  [
    'Which ball is bigger?',
    'football',
    'football',
    'tennis ball',
    'tennis-ball',
    'The football is bigger than the tennis ball.'
  ],
  ['Who is smaller?', 'ant', 'ant', 'cat', 'cat', 'The ant is smaller than the cat.'],
  [
    'Who is faster?',
    'leopard',
    'leopard',
    'turtle',
    'turtle',
    'The leopard is faster than the turtle.'
  ],
  ['Who is slower?', 'snail', 'snail', 'rabbit', 'rabbit', 'The snail is slower than the rabbit.'],
  ['Which is heavier?', 'rock', 'rock', 'leaf', 'leaf', 'The rock is heavier than the leaf.'],
  [
    'Which is lighter?',
    'feather',
    'feather',
    'books',
    'books',
    'The feather is lighter than the books.'
  ],
  ['Which is hotter?', 'fire', 'fire', 'ice', 'ice', 'The fire is hotter than the ice.'],
  [
    'Which is colder?',
    'ice cream',
    'ice-cream',
    'coffee',
    'coffee',
    'The ice cream is colder than the coffee.'
  ],
  [
    'Who is bigger?',
    'elephant',
    'elephant',
    'mouse',
    'mouse',
    'The elephant is bigger than the mouse.'
  ],
  ['Which is longer?', 'snake', 'snake', 'ant', 'ant', 'The snake is longer than the ant.'],
  [
    'Who is heavier?',
    'elephant',
    'elephant',
    'rabbit',
    'rabbit',
    'The elephant is heavier than the rabbit.'
  ],
  ['Who is faster?', 'horse', 'horse', 'snail', 'snail', 'The horse is faster than the snail.'],
  ['Which is taller?', 'tree', 'tree', 'flower', 'flower', 'The tree is taller than the flower.'],
  ['Which is softer?', 'teddy', 'teddy', 'rock', 'rock', 'The teddy is softer than the rock.']
]
const biggerSmaller = {
  player: 'compare',
  lines: { ...play, intro: line('Look at both. Tap the one that fits.') },
  steps: comparisons.map(([text, answer, answerArt, other, otherArt, sentence], index) => ({
    text,
    choices: index % 2 ? [other, answer] : [answer, other],
    art: index % 2 ? [otherArt, answerArt] : [answerArt, otherArt],
    answer,
    sentence: line(sentence)
  }))
}

const places = [
  ['cat', 'box', 'in', ['on', 'under']],
  ['cat', 'box', 'on', ['in', 'beside']],
  ['cat', 'box', 'under', ['on', 'beside']],
  ['dog', 'house', 'beside', ['on', 'behind']],
  ['dog', 'house', 'behind', ['beside', 'on']],
  ['duck', 'chair', 'on', ['under', 'beside']],
  ['mouse', 'chair', 'under', ['on', 'beside']],
  ['ball', 'box', 'in', ['beside', 'on']],
  ['bird', 'tree', 'in', ['under', 'beside']],
  ['rabbit', 'tree', 'in front of', ['behind', 'on']],
  ['cat', 'chair', 'on', ['under', 'beside']],
  ['duck', 'box', 'beside', ['in', 'on']],
  ['dog', 'box', 'in', ['on', 'beside']],
  ['rabbit', 'chair', 'under', ['on', 'beside']],
  ['bird', 'house', 'on', ['behind', 'beside']]
]
const placeArt = { ball: 'football', box: 'box' }
const whereIsIt = {
  player: 'place',
  lines: { ...play, intro: line('Listen, then put it in the right spot.') },
  steps: places.map(([thing, spot, answer, wrong]) => ({
    text: `Put the ${thing} ${answer} the ${spot}.`,
    art: [placeArt[thing] ?? thing, placeArt[spot] ?? spot],
    choices: [answer, ...wrong],
    answer,
    sentence: line(`The ${thing} is ${answer} the ${spot}.`)
  }))
}

const fill = (text, word) => text.replace('…', text.startsWith('…') ? cap(word) : word)
const train = (intro, choices, gaps) => ({
  player: 'train',
  lines: { ...play, intro: line(intro) },
  steps: gaps.map(([text, answer, art]) => ({
    text,
    art: [art],
    choices,
    answer,
    sentence: line(fill(text, answer))
  }))
})
const aOrAn = train(
  'Load a or an on the train.',
  ['a', 'an'],
  [
    ['I see … dog.', 'a', 'dog'],
    ['I have … apple.', 'an', 'apple'],
    ['This is … elephant.', 'an', 'elephant'],
    ['I see … owl.', 'an', 'owl'],
    ['I want … ice cream.', 'an', 'ice-cream'],
    ['This is … cat.', 'a', 'cat'],
    ['I see … ant.', 'an', 'ant'],
    ['This is … umbrella.', 'an', 'umbrella'],
    ['I have … ball.', 'a', 'football'],
    ['This is … octopus.', 'an', 'octopus'],
    ['I want … banana.', 'a', 'banana'],
    ['I have … pen.', 'a', 'pen'],
    ['This is … rocket.', 'a', 'rocket'],
    ['I see … horse.', 'a', 'horse'],
    ['This is … ice cube.', 'an', 'ice']
  ]
)
const aOrThe = train(
  'Load a or the on the train.',
  ['a', 'the'],
  [
    ['I see … dog.', 'a', 'dog'],
    ['… dog is barking.', 'the', 'dog'],
    ['I want … cookie.', 'a', 'cookie'],
    ['… cookie is big.', 'the', 'cookie'],
    ['Open … door.', 'the', 'door'],
    ['… sun is hot.', 'the', 'sun'],
    ['I saw … shooting star.', 'a', 'shooting-star'],
    ['Throw … ball.', 'the', 'basketball'],
    ['I see … horse.', 'a', 'horse'],
    ['… moon is bright.', 'the', 'moon'],
    ['I want … cake.', 'a', 'cake'],
    ['… cake is sweet.', 'the', 'cake'],
    ['I see … turtle.', 'a', 'turtle'],
    ['… turtle is slow.', 'the', 'turtle'],
    ['I have … cycle.', 'a', 'bike']
  ]
)

const questions = [
  ['book', 'closed-book', true],
  ['pen', 'pen', true],
  ['table', 'chair', false, 'No. This is a chair.'],
  ['nose', 'nose', true],
  ['cat', 'fish', false, 'No. This is a fish.'],
  ['shirt', 't-shirt', true],
  ['ball', 'cricket-bat', false, 'No. This is a bat.'],
  ['house', 'house', true],
  ['mountain', 'mountain', true],
  ['spoon', 'knife', false, 'No. This is a knife.'],
  ['horse', 'horse', true],
  ['duck', 'duck', true],
  ['frog', 'rabbit', false, 'No. This is a rabbit.'],
  ['apple', 'apple', true],
  ['car', 'car', true],
  ['fish', 'bird', false, 'No. This is a bird.'],
  ['cup', 'plate', false, 'No. This is a plate.'],
  ['shoe', 'hat', false, 'No. This is a hat.'],
  ['cow', 'pig', false, 'No. This is a pig.'],
  ['bed', 'sofa', false, 'No. This is a sofa.']
]
const article = (word) => (/^[aeiou]/.test(word) ? 'an' : 'a')
const askStep = ([thing, art, answer, no]) => ({
  text: `Is this a ${thing}?`,
  art: [art],
  answer,
  sentence: line(answer ? `Yes. This is ${article(thing)} ${thing}.` : no)
})
const askGame = (rows, intro, extra = {}) => ({
  player: 'yesno',
  lines: { ...play, intro: line(intro) },
  steps: rows.map(askStep),
  ...extra
})
const sayNo = askGame(
  questions.filter((row) => !row[2]),
  'Look and listen. Is it the right picture?',
  { tag: 'Say no' }
)
const sayYes = askGame(
  questions.filter((row) => row[2]),
  'Look and listen. Is it the right picture?',
  { tag: 'Say yes' }
)
const askMe = askGame(questions, 'Look and listen. Say yes or no.', { rounds: 15 })

const reasons = [
  [
    'Why is she holding an umbrella?',
    ['umbrella', 'rain'],
    'it is raining',
    'it is her birthday',
    'She is holding an umbrella because it is raining.'
  ],
  [
    'Why is he covering his ears?',
    ['covering-ears', 'firecracker'],
    'the cracker is loud',
    'he is hungry',
    'He is covering his ears because the cracker is loud.'
  ],
  [
    'Why do we brush our teeth?',
    ['toothbrush'],
    'to keep them clean',
    'to make them sleepy',
    'We brush our teeth to keep them clean.'
  ],
  [
    'Why do we take a bath?',
    ['bath', 'soap'],
    'to keep our body clean',
    'to go to school',
    'We take a bath to keep our body clean.'
  ],
  [
    'Why is he saving money?',
    ['money', 'toy-car'],
    'to buy a toy car',
    'to wash his hands',
    'He is saving money to buy a toy car.'
  ],
  [
    'Why is she giving a present?',
    ['gift', 'cake'],
    'it is a birthday',
    'it is raining',
    'She is giving a present because it is a birthday.'
  ],
  [
    'Why does he have a plaster?',
    ['bandage'],
    'he hurt his knee',
    'he is happy',
    'He has a plaster because he hurt his knee.'
  ],
  [
    'Why is she combing her hair?',
    ['comb', 'girl'],
    'to make it neat',
    'to make it wet',
    'She is combing her hair to make it neat.'
  ],
  [
    'Why is he sleeping?',
    ['sleeping'],
    'he is tired',
    'he is running',
    'He is sleeping because he is tired.'
  ],
  [
    'Why do we wash our hands?',
    ['soap', 'droplet'],
    'to clean the germs',
    'to make them dirty',
    'We wash our hands to clean the germs.'
  ],
  [
    'Why do we water the plant?',
    ['plant', 'droplet'],
    'so it can grow',
    'so it can walk',
    'We water the plant so it can grow.'
  ],
  [
    'Why do we use a dustbin?',
    ['wastebasket'],
    'to keep the place clean',
    'to play a game',
    'We use a dustbin to keep the place clean.'
  ],
  ['Why do we go to school?', ['school'], 'to learn', 'to sleep', 'We go to school to learn.'],
  ['Why do we use a chair?', ['chair'], 'to sit', 'to cook', 'We use a chair to sit.'],
  ['Why do we eat food?', ['spaghetti'], 'to grow strong', 'to fly', 'We eat food to grow strong.']
]
const why = {
  player: 'why',
  lines: { ...play, intro: line('Be a detective. Find the reason.') },
  steps: reasons.map(([text, art, answer, other, sentence], index) => ({
    text,
    art,
    choices: index % 2 ? [other, answer] : [answer, other],
    answer,
    sentence: line(sentence)
  }))
}

const uses = [
  ['Which one do we eat with?', 'spoon', 'spoon', 'comb', 'comb', 'We eat with a spoon.'],
  ['Which one do we drink from?', 'cup', 'cup', 'shoes', 'shoe', 'We drink from a cup.'],
  [
    'Which one do we brush our teeth with?',
    'toothbrush',
    'toothbrush',
    'spoon',
    'spoon',
    'We brush our teeth with a toothbrush.'
  ],
  [
    'Which one do we comb our hair with?',
    'comb',
    'comb',
    'plate',
    'plate',
    'We comb our hair with a comb.'
  ],
  [
    'Which one do we wear on our feet?',
    'shoes',
    'shoe',
    'hat',
    'hat',
    'We wear shoes on our feet.'
  ],
  [
    'Which one do we wear on our head?',
    'hat',
    'hat',
    'socks',
    'socks',
    'We wear a hat on our head.'
  ],
  ['Which one do we write with?', 'pencil', 'pencil', 'cup', 'cup', 'We write with a pencil.'],
  [
    'Which one do we cut paper with?',
    'scissors',
    'scissors',
    'spoon',
    'spoon',
    'We cut paper with scissors.'
  ],
  ['Which one do we sleep on?', 'bed', 'bed', 'chair', 'chair', 'We sleep on a bed.'],
  ['Which one do we sit on?', 'chair', 'chair', 'book', 'book', 'We sit on a chair.'],
  [
    'Which one do we wash our hands with?',
    'soap',
    'soap',
    'crayon',
    'crayon',
    'We wash our hands with soap.'
  ],
  ['Which one do we colour with?', 'crayon', 'crayon', 'key', 'key', 'We colour with a crayon.'],
  [
    'Which one do we use when it rains?',
    'umbrella',
    'umbrella',
    'scissors',
    'scissors',
    'We use an umbrella when it rains.'
  ],
  [
    'Which one do we eat food from?',
    'plate',
    'plate',
    'shoes',
    'shoe',
    'We eat food from a plate.'
  ],
  [
    'Which one do we carry our books in?',
    'bag',
    'bag',
    'cup',
    'cup',
    'We carry our books in a bag.'
  ],
  [
    'Which one do we open the door with?',
    'key',
    'key',
    'pencil',
    'pencil',
    'We open the door with a key.'
  ],
  [
    'Which one do we wear when it is cold?',
    'coat',
    'coat',
    'shorts',
    'shorts',
    'We wear a coat when it is cold.'
  ],
  [
    'Which one do we wipe our hands with?',
    'tissue',
    'tissue',
    'plate',
    'plate',
    'We wipe our hands with a tissue.'
  ]
]
const objectsByUse = {
  player: 'choose',
  lines: { ...play, intro: line('Listen to the question. Tap the right one.') },
  steps: uses.map(([text, answer, answerArt, other, otherArt, sentence], index) => ({
    text,
    choices: index % 2 ? [other, answer] : [answer, other],
    art: index % 2 ? [otherArt, answerArt] : [answerArt, otherArt],
    answer,
    sentence: line(sentence)
  }))
}

const pick3 = ([word, art]) => ({ word, art: art ?? word })
const choose = (intro, rows) => ({
  player: 'choose',
  lines: { ...play, intro: line(intro) },
  steps: rows.map(([text, options, sentence], index) => {
    const items = options.map(pick3)
    const turn = index % items.length
    const order = [...items.slice(turn), ...items.slice(0, turn)]
    return {
      text,
      choices: order.map((item) => item.word),
      art: order.map((item) => item.art),
      answer: items[0].word,
      sentence: line(sentence)
    }
  })
})
const cardKeys = {
  'dry soil': ['soil', 'dry'],
  blunt: ['not sharp'],
  kicking: ['playing football'],
  'red bag': ['bag', 'red']
}

const chooseCards = (game) =>
  cards(
    game.steps.map((step) =>
      card(
        step.sentence.text,
        [step.art[step.choices.indexOf(step.answer)]],
        cardKeys[step.answer] ?? [step.answer]
      )
    )
  )

const whereQuestions = choose('Listen to the question. Tap the right place.', [
  ['Where do we sleep?', [['bed'], ['chair'], ['door']], 'We sleep on a bed.'],
  ['Where do we sit?', [['chair'], ['bed'], ['door']], 'We sit on a chair.'],
  ['Where do fish live?', [['water'], ['tree'], ['house']], 'Fish live in water.'],
  [
    'Where do we cook food?',
    [['kitchen'], ['garden'], ['bedroom', 'bed']],
    'We cook food in the kitchen.'
  ],
  ['Where do birds live?', [['nest'], ['basket'], ['box']], 'Birds live in a nest.'],
  [
    'Where do we take a bath?',
    [['bathroom', 'bath'], ['living room', 'sofa'], ['kitchen']],
    'We take a bath in the bathroom.'
  ],
  ['Where do we see stars?', [['sky', 'night-sky'], ['bed'], ['box']], 'We see stars in the sky.'],
  ['Where do we wash our hands?', [['sink'], ['bed'], ['door']], 'We wash our hands at the sink.'],
  ['Where do cars go?', [['road'], ['water'], ['sofa']], 'Cars go on the road.'],
  [
    'Where do trains go?',
    [['railway track', 'railway'], ['garden'], ['kitchen']],
    'Trains go on the railway track.'
  ],
  ['Where do we go to learn?', [['school'], ['hospital']], 'We go to school to learn.'],
  [
    'Where do we play on swings?',
    [['playground'], ['shop']],
    'We play on swings in the playground.'
  ],
  [
    'Where do we go when we are sick?',
    [['hospital'], ['school']],
    'We go to the hospital when we are sick.'
  ],
  ['Where do we buy vegetables?', [['market'], ['beach']], 'We buy vegetables at the market.'],
  ['Where do we swim?', [['swimming pool', 'swimming'], ['shop']], 'We swim in the swimming pool.'],
  ['Where do we watch a movie?', [['cinema'], ['hospital']], 'We watch a movie at the cinema.']
])

const whoDoes = choose('Listen. Who does it? Tap the right one.', [
  ['Who flies?', [['bird'], ['dog'], ['cat']], 'A bird flies.'],
  ['Who can climb a tree?', [['monkey'], ['fish'], ['cow']], 'A monkey can climb a tree.'],
  ['Who roars?', [['lion'], ['sheep'], ['rabbit']], 'A lion roars.'],
  ['Who barks?', [['dog'], ['bird'], ['cow']], 'A dog barks.'],
  ['Who hops?', [['rabbit'], ['snake'], ['horse']], 'A rabbit hops.'],
  ['Who crawls?', [['baby'], ['bird'], ['elephant']], 'A baby crawls.'],
  ['Who can run very fast?', [['leopard'], ['turtle'], ['pig']], 'A leopard can run very fast.'],
  [
    'Who stays under water all day?',
    [['fish'], ['monkey'], ['cat']],
    'A fish stays under water all day.'
  ],
  ['Who quacks?', [['duck'], ['lion'], ['cow']], 'A duck quacks.'],
  ['Who has a long neck?', [['giraffe'], ['pig'], ['mouse']], 'A giraffe has a long neck.'],
  ['Who has a trunk?', [['elephant'], ['rabbit'], ['duck']], 'An elephant has a trunk.'],
  ['Who moves very slowly?', [['snail'], ['horse'], ['rabbit']], 'A snail moves very slowly.'],
  ['Who gives us milk?', [['cow'], ['lion'], ['snake']], 'A cow gives us milk.'],
  ['Who says moo?', [['cow'], ['dog'], ['duck']], 'A cow says moo.'],
  ['Who hisses?', [['snake'], ['dog'], ['horse']], 'A snake hisses.'],
  ['Who says baa?', [['sheep'], ['cat'], ['lion']], 'A sheep says baa.']
])

const story = (...pages) => ({
  player: 'story',
  lines: { outro: line('The end. Great reading!') },
  steps: pages.map(([text, art]) => ({ text, art: [art] }))
})

const plural = {
  football: 'balls',
  'ice-cream': 'ice creams',
  fish: 'fish',
  teddy: 'teddies',
  butterfly: 'butterflies',
  sandwich: 'sandwiches'
}
const singular = { football: 'ball', 'ice-cream': 'ice cream', bike: 'cycle' }
const thisOrThese = {
  player: 'bubbles',
  lines: { ...play, intro: line('Is it one, or many? Pop this or these.') },
  steps: [
    ['football', 1],
    ['duck', 3],
    ['apple', 1],
    ['car', 3],
    ['cat', 1],
    ['football', 3],
    ['duck', 1],
    ['apple', 3],
    ['car', 1],
    ['fish', 3],
    ['banana', 1],
    ['star', 3],
    ['balloon', 1],
    ['cookie', 3],
    ['bird', 1],
    ['cat', 3],
    ['orange', 1],
    ['orange', 3],
    ['carrot', 1],
    ['carrot', 3],
    ['pencil', 1],
    ['pencil', 3],
    ['flower', 1],
    ['flower', 3],
    ['girl', 1],
    ['girl', 3],
    ['spoon', 1],
    ['spoon', 3],
    ['teddy', 1],
    ['teddy', 3],
    ['shirt', 1],
    ['shirt', 3],
    ['butterfly', 1],
    ['butterfly', 3],
    ['drum', 1],
    ['drum', 3],
    ['sandwich', 1],
    ['sandwich', 3],
    ['balloon', 3],
    ['bird', 3]
  ].map(([art, count]) => {
    const one = singular[art] ?? art
    const many = plural[art] ?? `${one}s`
    const answer = count === 1 ? 'this' : 'these'
    return {
      text: 'This or these?',
      art: Array.from({ length: count }, () => art),
      choices: ['this', 'these'],
      answer,
      sentence: line(count === 1 ? `This is ${article(one)} ${one}.` : `These are ${many}.`)
    }
  })
}

const pronoun = (intro, choices, rows) => ({
  player: 'bubbles',
  lines: { ...play, intro: line(intro) },
  steps: rows.map(([answer, art, doing]) => ({
    text: `Who is ${doing}?`,
    art,
    choices,
    answer,
    sentence: line(`${cap(answer)} ${answer === 'they' ? 'are' : 'is'} ${doing}.`)
  }))
})
const heOrShe = pronoun(
  'Is it a boy or a girl? Pop he or she.',
  ['he', 'she'],
  [
    ['he', ['running'], 'running'],
    ['she', ['girl-reading'], 'reading'],
    ['he', ['eating'], 'eating'],
    ['she', ['girl-jumping'], 'jumping'],
    ['he', ['sleeping'], 'sleeping'],
    ['she', ['girl-waving'], 'waving'],
    ['she', ['girl-dancing'], 'dancing'],
    ['he', ['writing'], 'writing'],
    ['she', ['runner-girl'], 'running'],
    ['he', ['cooking'], 'cooking'],
    ['she', ['girl-eating'], 'eating'],
    ['he', ['singing'], 'singing'],
    ['she', ['girl-sleeping'], 'sleeping'],
    ['he', ['riding'], 'cycling'],
    ['she', ['girl-painting'], 'painting']
  ]
)
const they = pronoun(
  'One child or many? Pop he, she or they.',
  ['he', 'she', 'they'],
  [
    ['they', ['running', 'runner-girl'], 'running'],
    ['he', ['eating'], 'eating'],
    ['they', ['reading', 'girl-reading'], 'reading'],
    ['she', ['girl-jumping'], 'jumping'],
    ['they', ['jumping', 'girl-jumping'], 'jumping'],
    ['they', ['sleeping', 'girl-sleeping'], 'sleeping'],
    ['he', ['waving'], 'waving'],
    ['they', ['waving', 'girl-waving', 'waving'], 'waving'],
    ['she', ['girl-dancing'], 'dancing'],
    ['they', ['eating', 'girl-eating'], 'eating'],
    ['he', ['writing'], 'writing'],
    ['they', ['singing', 'girl-singing'], 'singing'],
    ['she', ['girl-painting'], 'painting'],
    ['they', ['painting', 'girl-painting'], 'painting'],
    ['he', ['riding'], 'cycling']
  ]
)

const cards = (steps) => ({
  player: 'cards',
  lines: { ...play, intro: line('Look at each card and listen.') },
  steps
})
const card = (text, art, keys = [], extra = {}) => ({ text, art, keys, ...extra })

const canAndCantCards = cards(
  cantRows.map(([verb, cannot, can]) =>
    card(
      `The ${called(can)} can ${verb}. The ${called(cannot)} ${cant} ${verb}.`,
      [can, cannot],
      ['can', cant],
      { colours: ['green', 'red'] }
    )
  )
)

const actionWordsCards = cards(
  verbs.map(([word, art]) => card(`${doer[word] ?? 'The boy is'} ${word}.`, [art], [word]))
)

const feelingsCards = cards(
  moods.map(([word, art]) => card(`This face is ${word}.`, [art], [word]))
)

const describingCards = cards(things.map(([word, art, sentence]) => card(sentence, [art], [word])))

const oppositeSizes = { big: [1.3, 0.6], tall: [1.3, 0.65] }
const oppositesCards = cards(
  pairs.map(([first, second, one, two]) =>
    card(`${cap(first)} and ${second} are opposites.`, [one, two], [first, second], {
      colours: ['blue', 'orange'],
      ...(oppositeSizes[first] ? { sizes: oppositeSizes[first] } : {})
    })
  )
)

const shortCards = cards(
  contractions.map(([first, second, word, sentence, art]) =>
    card(`${cap(word)} means ${first} ${second}. ${sentence}`, art, [word])
  )
)

const sizeOf = {
  taller: [1.3, 0.65],
  bigger: [1.3, 0.6],
  longer: [1.3, 0.6],
  smaller: [0.55, 1.2],
  heavier: [1.3, 0.65],
  lighter: [0.7, 1.2]
}
const biggerCards = cards(
  comparisons.map(([, , answerArt, , otherArt, sentence]) => {
    const word = sentence.match(/(\w+) than/)[1]
    return card(
      sentence,
      [answerArt, otherArt],
      [word],
      sizeOf[word] ? { sizes: sizeOf[word] } : {}
    )
  })
)

const placeCards = cards(
  places.map(([thing, spot, answer]) => {
    const text = `The ${thing} is ${answer} the ${spot}.`
    if (thing === 'cat' && spot === 'box' && answer === 'in') {
      return card(text, ['cat-in-box'], [answer])
    }
    const place = spot === 'box' && answer !== 'in' ? 'box-closed' : (placeArt[spot] ?? spot)
    return card(text, [placeArt[thing] ?? thing, place], answer.split(' '), { layout: answer })
  })
)

const articleColour = { a: 'blue', an: 'orange', the: 'green' }
const articleCards = (game) =>
  cards(
    game.steps.map((step) =>
      card(step.sentence.text, step.art, [step.answer], { colours: [articleColour[step.answer]] })
    )
  )

const askCards = cards(
  questions.map(([thing, art, answer, no]) => {
    const name = answer ? thing : no.match(/This is an? (.+)\./)[1]
    return card(`This is ${article(name)} ${name}.`, [art], [name])
  })
)

const PEOPLE = ['girl', 'boy', 'sleeping', 'running', 'walking', 'dancing', 'covering-ears']
const whyCards = cards(
  reasons.map(([, art, , , sentence]) => {
    const person = sentence.startsWith('She ') ? 'girl' : sentence.startsWith('He ') ? 'boy' : null
    const withPerson =
      person && !art.some((name) => PEOPLE.includes(name)) ? [person, ...art].slice(0, 3) : art
    const words = sentence.replace(/[.]/g, '').split(' ')
    const to = words.lastIndexOf('to')
    const key = words.includes('because')
      ? 'because'
      : words.includes('so')
        ? 'so'
        : `to ${words[to + 1]}`
    return card(sentence, withPerson, [key])
  })
)

const thisTheseCards = cards(
  thisOrThese.steps.map((step) =>
    card(step.sentence.text, step.art, [step.answer], {
      colours: [step.answer === 'these' ? 'orange' : 'blue']
    })
  )
)

const usesCards = cards(
  uses.map(([, answer, art, , , sentence]) => card(sentence, [art], [answer]))
)

const pronounColour = { he: 'blue', she: 'pink', they: 'orange' }
const pronounCards = (game) =>
  cards(
    game.steps.map((step) =>
      card(step.sentence.text, step.art, [step.answer], {
        colours: [pronounColour[step.answer]]
      })
    )
  )

const COLOUR_OF = {
  apple: 'red',
  balloon: 'red',
  crayon: 'red',
  banana: 'yellow',
  lemon: 'yellow',
  frog: 'green',
  leaf: 'green',
  broccoli: 'green',
  'blue-heart': 'blue',
  car: 'blue',
  't-shirt': 'blue',
  blowfish: 'orange',
  basketball: 'orange',
  pig: 'pink',
  'ice-cream': 'pink',
  bear: 'brown',
  elephant: 'grey'
}
const thingName = {
  'blue-heart': 'heart',
  't-shirt': 'shirt',
  'ice-cream': 'ice cream',
  blowfish: 'fish',
  basketball: 'ball'
}
const colourName = (art) => thingName[art] ?? art
const coloursCards = cards(
  [
    'apple',
    'banana',
    'frog',
    'blue-heart',
    'blowfish',
    'pig',
    'bear',
    'elephant',
    'balloon',
    'lemon',
    'leaf',
    'car',
    'basketball',
    'ice-cream',
    'crayon'
  ].map((art) =>
    card(`This ${colourName(art)} is ${COLOUR_OF[art]}.`, [art], [COLOUR_OF[art]], {
      colours: [COLOUR_OF[art]]
    })
  )
)
const colourRounds = [
  [0, 'apple', 'banana'],
  [1, 'frog', 'car'],
  [0, 'lemon', 'pig'],
  [1, 'basketball', 'leaf'],
  [0, 'ice-cream', 'balloon'],
  [1, 'blue-heart', 'blowfish', 'crayon'],
  [0, 'broccoli', 'banana', 'pig'],
  [2, 'lemon', 't-shirt', 'apple'],
  [1, 'frog', 'ice-cream', 'basketball'],
  [2, 'balloon', 'banana', 'car'],
  [1, 'apple', 'lemon', 'frog', 'car', 'blowfish', 'pig'],
  [3, 'leaf', 'ice-cream', 'blue-heart', 'crayon', 'banana', 'basketball'],
  [4, 'pig', 'car', 'balloon', 'lemon', 'blowfish', 'broccoli'],
  [0, 'ice-cream', 'frog', 'basketball', 'apple', 't-shirt', 'banana'],
  [5, 'blue-heart', 'crayon', 'lemon', 'pig', 'blowfish', 'leaf']
]
const findColour = {
  player: 'choose',
  ordered: true,
  labels: false,
  tag: 'Find the colour',
  lines: { ...play, intro: line('Listen to the colour. Tap the right one.') },
  steps: colourRounds.map(([answer, ...art]) => ({
    text: `Find the ${COLOUR_OF[art[answer]]} one.`,
    choices: art.map((name) => COLOUR_OF[name]),
    art,
    answer: COLOUR_OF[art[answer]],
    praise: line(`Yes! The ${colourName(art[answer])} is ${COLOUR_OF[art[answer]]}.`)
  }))
}

const parts = (slug, title, flash, game, gameName, status = 'published', after = null) => [
  [`${slug}-cards`, `${title}, part 1: flashcards`, after ? { ...flash, after } : flash, status],
  [slug, `${title}, part 2: ${gameName}`, { ...game, after: `${slug}-cards` }, status]
]

const thisIs = (name, art, many = false) =>
  card(many ? `These are ${name}.` : `This is ${article(name)} ${name}.`, [art ?? name], [name])
const vocabCards = (rows) => cards(rows.map(([name, art, many]) => thisIs(name, art, many)))
const popGame = (intro, rows, ask, praise) => ({
  player: 'balloons',
  lines: { ...play, intro: line(intro) },
  steps: rows.map(([word, art]) => ({
    text: ask(word),
    word,
    art: [art ?? word],
    praise: line(praise(word))
  }))
})
const nameGame = (intro, rows, say) => ({
  player: 'bubbles',
  lines: { ...play, intro: line(intro) },
  steps: rows.map(([word, art], index) => ({
    text: 'What is this?',
    art: [art ?? word],
    choices: [word, ...others(rows, index, 2).map((row) => row[0])],
    answer: word,
    sentence: line(say(word))
  }))
})
const findGame = (intro, rows, ask, say) =>
  choose(
    intro,
    rows.map(([word, art], index) => [
      ask(word),
      [
        [word, art ?? word],
        ...others(rows, index, 2).map(([other, otherArt]) => [other, otherArt ?? other])
      ],
      say(word)
    ])
  )

const bodyParts = [
  ['head'],
  ['eyes', 'eye', true],
  ['ears', 'ear', true],
  ['nose'],
  ['mouth'],
  ['lips', 'lip', true],
  ['neck'],
  ['shoulder'],
  ['chest'],
  ['stomach'],
  ['arm'],
  ['hand'],
  ['fingers', 'fingers', true],
  ['thumb'],
  ['nails', 'nails', true],
  ['wrist'],
  ['legs', 'legs', true],
  ['knee'],
  ['foot'],
  ['eyebrows', 'eyebrows', true],
  ['eyelashes', 'eyelashes', true]
]
const bodyCards = cards(
  bodyParts.map(([name, art, many]) =>
    card(many ? `These are my ${name}.` : `This is my ${name}.`, [art ?? name], [name])
  )
)
const bodyGame = popGame(
  'Listen. Pop the right body part.',
  bodyParts,
  (word) => `Pop the ${word}!`,
  (word) => `Pop! ${cap(word)}.`
)

const clothes = [
  ['shirt'],
  ['T-shirt', 't-shirt'],
  ['pants', 'pants', true],
  ['jeans', 'jeans', true],
  ['shorts', 'shorts', true],
  ['skirt'],
  ['frock'],
  ['jacket'],
  ['sweater'],
  ['raincoat'],
  ['socks', 'socks', true],
  ['uniform'],
  ['cap'],
  ['scarf'],
  ['gloves', 'gloves', true]
]
const clothesCards = vocabCards(clothes)
const clothesGame = nameGame('Look at the picture. Pop its name.', clothes, (word) =>
  /s$/.test(word) ? `These are ${word}.` : `This is ${article(word)} ${word}.`
)

const foods = [
  ['dosa'],
  ['idli'],
  ['vada'],
  ['chapati'],
  ['rice'],
  ['sambar'],
  ['upma'],
  ['chicken curry', 'chicken-curry'],
  ['curd rice', 'curd-rice'],
  ['poori'],
  ['pani poori', 'pani-poori'],
  ['pav bhaji', 'pav-bhaji'],
  ['gulab jamun', 'gulab-jamun'],
  ['jalebi'],
  ['paneer curry', 'paneer-curry'],
  ['biryani']
]
const foodCards = cards(foods.map(([name, art]) => card(`This is ${name}.`, [art ?? name], [name])))
const foodGame = findGame(
  'Listen. Tap the right food.',
  foods,
  (word) => `Which one is ${word}?`,
  (word) => `This is ${word}.`
)

const kitchenThings = [
  ['spoon'],
  ['fork'],
  ['knife'],
  ['plate'],
  ['bowl'],
  ['cup'],
  ['gas stove', 'gas-stove'],
  ['gas cylinder', 'gas-cylinder'],
  ['pressure cooker', 'pressure-cooker'],
  ['frying pan', 'frying-pan'],
  ['mixie', 'mixie'],
  ['fridge'],
  ['strainer'],
  ['peeler'],
  ['grater'],
  ['cutting board', 'cutting-board'],
  ['sponge']
]
const kitchenCards = vocabCards(kitchenThings)
const kitchenGame = popGame(
  'Listen. Pop the right kitchen thing.',
  kitchenThings,
  (word) => `Pop the ${word}!`,
  (word) => `Pop! The ${word}.`
)

const schoolThings = [
  ['school bag', 'school-bag'],
  ['pencil'],
  ['eraser'],
  ['sharpener'],
  ['ruler'],
  ['pen'],
  ['crayons', 'crayons', true],
  ['colour pencils', 'colour-pencils', true],
  ['pencil box', 'pencil-box'],
  ['notebook'],
  ['glue stick', 'glue-stick'],
  ['scissors', 'scissors', true],
  ['lunch box', 'lunch-box'],
  ['uniform'],
  ['blackboard']
]
const schoolCards = vocabCards(schoolThings)
const schoolGame = nameGame('Look at the picture. Pop its name.', schoolThings, (word) =>
  /s$/.test(word) ? `These are ${word}.` : `This is ${article(word)} ${word}.`
)

const vehicles = [
  ['car', 'car', 'road'],
  ['bus', 'bus', 'road'],
  ['cycle', 'bike', 'road'],
  ['jeep', 'jeep', 'road'],
  ['van', 'van', 'road'],
  ['truck', 'truck', 'road'],
  ['ambulance', 'ambulance', 'road'],
  ['auto rickshaw', 'auto-rickshaw', 'road'],
  ['scooter', 'scooter', 'road'],
  ['aeroplane', 'aeroplane', 'sky'],
  ['hot air balloon', 'hot-air-balloon', 'sky'],
  ['rocket', 'rocket', 'sky'],
  ['helicopter', 'helicopter', 'sky'],
  ['boat', 'boat', 'water'],
  ['ship', 'ship', 'water'],
  ['submarine', 'submarine', 'water'],
  ['train', 'train', 'tracks']
]
const goesOn = {
  road: 'on the road',
  sky: 'in the sky',
  water: 'on the water',
  tracks: 'on the tracks'
}
const placeArtOf = { road: 'road', sky: 'cloud', water: 'water', tracks: 'railway' }
const goes = (name, where) =>
  `The ${name} goes ${name === 'submarine' ? 'under the water' : goesOn[where]}.`
const vehicleCards = cards(
  vehicles.map(([name, art, where]) => card(goes(name, where), [art], [name]))
)
const vehicleChoices = choose(
  'Look at the picture. Where does it go?',
  vehicles.map(([name, , where], index) => {
    const others = Object.keys(placeArtOf).filter((place) => place !== where)
    return [
      `Where does the ${name} go?`,
      [where, others[index % 3], others[(index + 1) % 3]].map((place) => [
        place,
        placeArtOf[place]
      ]),
      goes(name, where)
    ]
  })
)
const vehicleGame = {
  ...vehicleChoices,
  steps: vehicleChoices.steps.map((step, index) => ({ ...step, show: vehicles[index][1] }))
}

const sports = [
  ['cricket', 'cricket-game', 'outside'],
  ['football', 'football-game', 'outside'],
  ['badminton', 'badminton', 'outside'],
  ['volleyball', 'volleyball', 'outside'],
  ['tug of war', 'tug-of-war', 'outside'],
  ['skipping', 'skipping', 'outside'],
  ['skating', 'skating', 'outside'],
  ['cycling', 'girl-cycling', 'outside'],
  ['running race', 'running-race', 'outside'],
  ['chess', 'chess', 'inside'],
  ['carrom', 'carrom', 'inside'],
  ['ludo', 'ludo', 'inside'],
  ['snakes and ladders', 'snakes-and-ladders', 'inside'],
  ['puzzle', 'puzzle', 'inside'],
  ['building blocks', 'building-blocks', 'inside'],
  ['table tennis', 'table-tennis', 'inside'],
  ['musical chairs', 'musical-chairs', 'inside']
]
const sportsCards = cards(
  sports.map(([name, art, where]) => card(`We play ${name} ${where}.`, [art], [name, where]))
)
const sportsGame = choose(
  'Listen. Tap the right game.',
  sports.map(([name, art, where], index) => {
    const wrong = sports.filter((row) => row[2] !== where)
    const pickTwo = [wrong[index % wrong.length], wrong[(index + 4) % wrong.length]]
    return [
      `Which game do we play ${where}?`,
      [[name, art], ...pickTwo.map(([other, otherArt]) => [other, otherArt])],
      `We play ${name} ${where}.`
    ]
  })
)

const whichQuestions = choose('Listen to the question. Tap the right one.', [
  ['Which season is the coldest?', [['winter'], ['summer']], 'Winter is the coldest season.'],
  ['Which one is heavier?', [['stone', 'rock'], ['feather']], 'The stone is heavier.'],
  ['Which one goes on the water?', [['ship'], ['car']], 'The ship goes on the water.'],
  ['Which animal gives us milk?', [['cow'], ['dog']], 'The cow gives us milk.'],
  ['Which body part do we smell with?', [['nose'], ['eyes', 'eye']], 'We smell with our nose.'],
  [
    'Which one do we wear when it rains?',
    [['raincoat'], ['sweater']],
    'We wear a raincoat when it rains.'
  ],
  ['Which animal is faster?', [['cheetah'], ['tortoise']], 'The cheetah is faster.'],
  ['Which animal has a long neck?', [['giraffe'], ['hippo']], 'The giraffe has a long neck.'],
  ['Which one do we cut paper with?', [['scissors'], ['stapler']], 'We cut paper with scissors.'],
  [
    'Which animal carries its baby in a pouch?',
    [['kangaroo'], ['cat']],
    'The kangaroo carries its baby in a pouch.'
  ],
  ['Which room do we cook in?', [['kitchen'], ['bedroom']], 'We cook in the kitchen.'],
  ['Which body part do we walk with?', [['legs'], ['hands', 'hand']], 'We walk with our legs.'],
  [
    'Which one goes on a railway track?',
    [['train'], ['bus']],
    'The train goes on a railway track.'
  ],
  ['Which animal lives in water?', [['fish'], ['horse']], 'The fish lives in water.'],
  ['Which food is sweet?', [['ice cream', 'ice-cream'], ['pizza']], 'Ice cream is sweet.']
])

const notRows = [
  ['banana', 'apple'],
  ['ball', 'book', 'football'],
  ['car', 'bike'],
  ['dog', 'cat'],
  ['cup', 'plate'],
  ['shoe', 'hat'],
  ['fish', 'bird'],
  ['bed', 'chair'],
  ['pen', 'pencil'],
  ['duck', 'hen'],
  ['sun', 'moon'],
  ['cow', 'pig'],
  ['house', 'school'],
  ['spoon', 'knife'],
  ['tree', 'flower']
]
const whichIsNot = choose(
  'Listen carefully. Tap the one that is not.',
  notRows.map(([named, other, namedArt]) => [
    `Which is not ${article(named)} ${named}?`,
    [[other], [named, namedArt ?? named]],
    `The ${other} is not ${article(named)} ${named}.`
  ])
)
const whichIsNotCards = cards(
  notRows.map(([named, other]) =>
    card(
      `This is not ${article(named)} ${named}. This is ${article(other)} ${other}.`,
      [other],
      ['not']
    )
  )
)

const whenQuestions = choose('Listen to the question. Tap the right picture.', [
  [
    'When do you switch on the fan?',
    [['hot'], ['hungry'], ['sleepy']],
    'I switch on the fan when I feel hot.'
  ],
  [
    'When do you use an umbrella?',
    [['rain'], ['eating'], ['sleeping']],
    'I use an umbrella when it rains.'
  ],
  [
    'When do you brush your teeth?',
    [
      ['morning', 'sunrise'],
      ['playing', 'football-game'],
      ['night', 'night-sky']
    ],
    'I brush my teeth in the morning.'
  ],
  [
    'When do you wear a sweater?',
    [['cold'], ['hot'], ['swimming']],
    'I wear a sweater when it is cold.'
  ],
  [
    'When do you drink water?',
    [['thirsty'], ['sleepy'], ['angry']],
    'I drink water when I am thirsty.'
  ],
  [
    'When do you go to the doctor?',
    [['sick'], ['hungry'], ['happy']],
    'I go to the doctor when I am sick.'
  ],
  [
    'When do you switch on the light?',
    [['dark', 'night-sky'], ['sunny', 'sun'], ['eating']],
    'I switch on the light when it is dark.'
  ],
  [
    'When do you carry your school bag?',
    [['school'], ['sleeping'], ['bath']],
    'I carry my school bag when I go to school.'
  ],
  [
    'When do you say thank you?',
    [['help', 'helping'], ['angry'], ['sleeping']],
    'I say thank you when someone helps me.'
  ],
  [
    'When do you go to the railway station?',
    [['train'], ['swimming'], ['hospital']],
    'I go to the railway station when I travel by train.'
  ],
  [
    'When do you water the plants?',
    [['dry soil', 'dry-plant'], ['hungry'], ['sleeping']],
    'I water the plants when the soil is dry.'
  ],
  [
    'When do you use an eraser?',
    [['mistake', 'eraser'], ['hungry'], ['cold']],
    'I use an eraser when I make a mistake.'
  ],
  [
    'When do you sharpen your pencil?',
    [['blunt', 'blunt-pencil'], ['sleepy'], ['thirsty']],
    'I sharpen my pencil when the tip is not sharp.'
  ],
  [
    'When do you use a hanky?',
    [['sneeze', 'sneezing'], ['eating'], ['shoe']],
    'I use a hanky when I sneeze.'
  ],
  [
    'When do you wear a helmet?',
    [['scooter', 'helmet'], ['eating'], ['tv']],
    'I wear a helmet when I ride a scooter.'
  ]
])

const ifQuestions = choose('Listen. How will you feel? Tap the face.', [
  ['If you get hurt, how will you feel?', [['sad'], ['happy']], 'If I get hurt, I will feel sad.'],
  [
    'If someone gives you a surprise, how will you feel?',
    [['happy'], ['angry']],
    'If someone gives me a surprise, I will feel happy.'
  ],
  [
    'If you lose your favourite toy, how will you feel?',
    [['sad'], ['excited']],
    'If I lose my favourite toy, I will feel sad.'
  ],
  [
    'If you win a game, how will you feel?',
    [['excited'], ['sad']],
    'If I win a game, I will feel excited.'
  ],
  [
    'If a big dog barks at you, how will you feel?',
    [['scared'], ['happy']],
    'If a big dog barks at me, I will feel scared.'
  ],
  [
    'If your friend shares a toy with you, how will you feel?',
    [['happy'], ['angry']],
    'If my friend shares a toy with me, I will feel happy.'
  ],
  [
    'If someone breaks your toy, how will you feel?',
    [['angry'], ['excited']],
    'If someone breaks my toy, I will feel angry.'
  ],
  [
    'If you are alone in a dark room, how will you feel?',
    [['scared'], ['happy']],
    'If I am alone in a dark room, I will feel scared.'
  ],
  [
    'If you meet your best friend, how will you feel?',
    [['excited'], ['sad']],
    'If I meet my best friend, I will feel excited.'
  ],
  [
    'If Mama says no park today, how will you feel?',
    [['sad'], ['happy']],
    'If Mama says no park today, I will feel sad.'
  ],
  [
    'If your teacher says good job, how will you feel?',
    [['proud'], ['scared']],
    'If my teacher says good job, I will feel proud.'
  ],
  [
    'If you get a new toy, how will you feel?',
    [['happy'], ['sad']],
    'If I get a new toy, I will feel happy.'
  ],
  [
    'If someone takes your toffee, how will you feel?',
    [['angry'], ['happy']],
    'If someone takes my toffee, I will feel angry.'
  ],
  [
    'If you hear a loud cracker, how will you feel?',
    [['scared'], ['proud']],
    'If I hear a loud cracker, I will feel scared.'
  ],
  [
    'If you go to a birthday party, how will you feel?',
    [['excited'], ['angry']],
    'If I go to a birthday party, I will feel excited.'
  ]
])
const ifCards = cards(
  ifQuestions.steps.map((step) =>
    card(step.sentence.text, [step.art[step.choices.indexOf(step.answer)]], [step.answer])
  )
)

const hereThings = [
  ['pencil'],
  ['ball', 'football'],
  ['bag'],
  ['book'],
  ['bird'],
  ['flower'],
  ['apple'],
  ['cat'],
  ['bottle'],
  ['teddy']
]
const hereCards = cards(
  hereThings.flatMap(([name, art]) => [
    card(`The ${name} is here.`, [art ?? name, 'boy'], ['here'], {
      layout: 'near',
      colours: ['green']
    }),
    card(`The ${name} is there.`, [art ?? name, 'boy'], ['there'], {
      layout: 'far',
      colours: ['orange']
    })
  ])
)
const hereGame = {
  player: 'place',
  lines: { ...play, intro: line('Listen, then put it here or there.') },
  steps: [...hereThings, ...hereThings.slice(0, 5)].map(([name, art], index) => {
    const answer = index % 2 ? 'there' : 'here'
    return {
      text: `Put the ${name} ${answer}.`,
      art: [art ?? name, 'boy'],
      choices: [answer, answer === 'here' ? 'there' : 'here'],
      answer,
      sentence: line(`The ${name} is ${answer}.`)
    }
  })
}

const nearFar = [
  ['butterfly', 'flower'],
  ['boy', 'girl'],
  ['boy', 'tree'],
  ['shoe', 'bag'],
  ['pencil', 'book'],
  ['monkey', 'banana'],
  ['cat', 'fish bowl', 'cat', 'fish-bowl'],
  ['doll', 'chair'],
  ['rabbit', 'carrot'],
  ['dog', 'house']
]
const nearFarCards = cards(
  nearFar.flatMap(([thing, spot, thingArt, spotArt]) => [
    card(`The ${thing} is near the ${spot}.`, [thingArt ?? thing, spotArt ?? spot], ['near'], {
      layout: 'near',
      colours: ['green']
    }),
    card(`The ${thing} is far from the ${spot}.`, [thingArt ?? thing, spotArt ?? spot], ['far'], {
      layout: 'far',
      colours: ['orange']
    })
  ])
)
const nearFarGame = {
  player: 'place',
  lines: { ...play, intro: line('Listen, then put it near or far.') },
  steps: [...nearFar, ...nearFar.slice(0, 5)].map(([thing, spot, thingArt, spotArt], index) => {
    const answer = index % 2 ? 'far' : 'near'
    return {
      text:
        answer === 'near'
          ? `Put the ${thing} near the ${spot}.`
          : `Put the ${thing} far from the ${spot}.`,
      art: [thingArt ?? thing, spotArt ?? spot],
      choices: [answer, answer === 'near' ? 'far' : 'near'],
      answer,
      sentence: line(
        answer === 'near'
          ? `The ${thing} is near the ${spot}.`
          : `The ${thing} is far from the ${spot}.`
      )
    }
  })
}

const morePairs = [
  ['sharp', 'blunt', 'sharp-pencil', 'blunt-pencil', 'pencil'],
  ['long', 'short', 'long-pencil', 'short-pencil', 'pencil'],
  ['long', 'short', 'long-hair', 'short-hair', 'hair'],
  ['long', 'short', 'long-rope', 'short-rope', 'rope'],
  ['long', 'short', 'long-train', 'short-train', 'train'],
  ['light', 'heavy', 'paper', 'brick'],
  ['light', 'heavy', 'leaf', 'dumbbell'],
  ['light', 'heavy', 'feather', 'rock'],
  ['many', 'few', 'many-apples', 'few-apples', 'apples'],
  ['many', 'few', 'many-crayons', 'few-crayons', 'crayons'],
  ['many', 'few', 'many-pencils', 'few-pencils', 'pencils'],
  ['more', 'less', 'more-water', 'less-water', 'water']
]
const thingSay = {
  paper: 'paper',
  brick: 'brick',
  leaf: 'leaf',
  dumbbell: 'dumbbell',
  feather: 'feather',
  rock: 'stone'
}
const pairSentence = (word, art, same) => {
  if (same === 'apples' || same === 'crayons' || same === 'pencils')
    return `There are ${word} ${same}.`
  if (same === 'water') return `There is ${word} water.`
  if (same) return `This ${same} is ${word}.`
  return `The ${thingSay[art]} is ${word}.`
}
const moreOppositesCards = cards(
  morePairs.map(([first, second, one, two, same]) =>
    card(
      `${pairSentence(first, one, same)} ${pairSentence(second, two, same)}`,
      [one, two],
      [first, second],
      {
        colours: ['blue', 'orange']
      }
    )
  )
)
const moreOpposites = {
  player: 'bubbles',
  rounds: 15,
  lines: { ...play, intro: line('Look at the picture. Pop the word that fits.') },
  steps: morePairs.flatMap(([first, second, one, two, same]) => [
    {
      text: 'Which word fits the picture?',
      art: [one],
      choices: [first, second],
      answer: first,
      sentence: line(pairSentence(first, one, same))
    },
    {
      text: 'Which word fits the picture?',
      art: [two],
      choices: [second, first],
      answer: second,
      sentence: line(pairSentence(second, two, same))
    }
  ])
}

const pronounScenes = [
  ['me', 'Give it to me.', 'give-to-me'],
  ['you', 'I see you.', 'i-see-you'],
  ['him', 'Call him.', 'call-him'],
  ['her', 'Help her.', 'help-her'],
  ['it', 'Take it.', 'take-it'],
  ['us', 'Come with us.', 'come-with-us'],
  ['them', 'Look at them.', 'look-at-them']
]
const objectRows = [
  ['him', 'Call him.', 'boy'],
  ['her', 'Help her.', 'girl'],
  ['them', 'Look at them.', 'children'],
  ['it', 'Take it.', 'teddy'],
  ['him', 'Wave to him.', 'boy'],
  ['her', 'Give the ball to her.', 'girl'],
  ['them', 'Play with them.', 'children'],
  ['it', 'Kick it.', 'football'],
  ['him', 'Clap for him.', 'boy'],
  ['her', 'Say hello to her.', 'girl'],
  ['them', 'Sit with them.', 'children'],
  ['it', 'Pick it up.', 'book'],
  ['her', 'Hug her.', 'girl'],
  ['him', 'Smile at him.', 'boy'],
  ['them', 'Share with them.', 'children']
]
const objectPronounCards = cards([
  ...pronounScenes.map(([word, text, art]) => card(text, [art], [word])),
  ...objectRows.slice(4, 12).map(([word, text, art]) => card(text, [art], [word]))
])
const objectPronouns = {
  player: 'choose',
  labels: false,
  lines: { ...play, intro: line('Listen. Tap the right picture.') },
  steps: objectRows.map(([word, text, art], index) => {
    const pool = [
      'boy',
      'girl',
      'children',
      art === 'teddy' || art === 'football' || art === 'book' ? art : 'teddy'
    ]
    const options = [art, ...pool.filter((name) => name !== art)].slice(0, 3)
    const turn = index % options.length
    const order = [...options.slice(turn), ...options.slice(0, turn)]
    return {
      text,
      choices: order,
      art: order,
      answer: art,
      sentence: line(`${text} ${cap(word)}.`)
    }
  })
}

const ownership = [
  ['mine', 'It is mine.', ['boy-holding-plane']],
  ['yours', 'It is yours.', ['plane-yours']],
  ['his', 'It is his ball.', ['boy', 'football']],
  ['hers', 'The book is hers.', ['girl', 'book']],
  ['his', 'The cycle is his.', ['boy', 'bike']],
  ['hers', 'The bag is hers.', ['girl', 'bag']],
  ['ours', 'The plane is ours.', ['plane-ours']],
  ['theirs', 'The cake is theirs.', ['children', 'cake']],
  ['his', 'The teddy is his.', ['boy', 'teddy']],
  ['hers', 'The flower is hers.', ['girl', 'flower']],
  ['theirs', 'The ball is theirs.', ['children', 'football']],
  ['his', 'The hat is his.', ['boy', 'hat']],
  ['hers', 'The cup is hers.', ['girl', 'cup']],
  ['theirs', 'The kite is theirs.', ['children', 'kite']],
  ['mine', 'This toy car is mine.', ['boy-holding-car']]
]
const ownershipCards = cards(ownership.map(([word, text, art]) => card(text, art, [word])))
const ownershipGame = {
  player: 'bubbles',
  lines: { ...play, intro: line('Look at the picture. Whose is it? Pop the word.') },
  steps: ownership.map(([word, text, art]) => ({
    text: 'Whose is it?',
    art,
    choices: [
      word,
      ...['his', 'hers', 'theirs', 'mine'].filter((other) => other !== word).slice(0, 2)
    ],
    answer: word,
    sentence: line(text)
  }))
}

const selfRows = [
  ['myself', 'I can dress myself.', 'dress-myself'],
  ['myself', 'I look at myself in the mirror.', 'mirror-myself'],
  ['herself', 'She is brushing her hair herself.', 'girl-combing'],
  ['himself', 'He is eating by himself.', 'eating'],
  ['herself', 'She is drawing by herself.', 'girl-painting'],
  ['himself', 'He is drying himself with a towel.', 'boy-towel'],
  ['themselves', 'They are washing their hands themselves.', 'children-washing'],
  ['ourselves', 'We made the cake ourselves.', 'children-cake'],
  ['yourself', 'You can do it yourself.', 'thumbs-up'],
  ['himself', 'He is reading by himself.', 'reading'],
  ['herself', 'She is eating by herself.', 'girl-eating'],
  ['themselves', 'They are cleaning up themselves.', 'children-cleaning']
]
const selfCards = cards(selfRows.map(([word, text, art]) => card(text, [art], [word])))
const selfGame = {
  player: 'bubbles',
  lines: { ...play, intro: line('Look and listen. Pop the right word.') },
  steps: selfRows.map(([word, text, art]) => ({
    text: text.replace(word, '…'),
    art: [art],
    choices: [
      word,
      ...['himself', 'herself', 'themselves', 'myself']
        .filter((other) => other !== word)
        .slice(0, 2)
    ],
    answer: word,
    sentence: line(text)
  }))
}

const dontRows = [
  ['hit', 'hitting', false],
  ['kick', 'kicking', false],
  ['bite', 'biting', false],
  ['push', 'pushing', false],
  ['pull hair', 'pulling-hair', false],
  ['scratch', 'scratching', false],
  ['spit', 'spitting', false],
  ['scream', 'screaming', false],
  ['throw rubbish', 'throwing-rubbish', false],
  ['break toys', 'breaking-toy', false],
  ['share', 'sharing', true],
  ['help', 'helping', true],
  ['hug', 'hugging', true],
  ['wave hello', 'waving', true],
  ['say sorry', 'saying-sorry', true]
]
const dontCards = cards(
  dontRows
    .filter((row) => !row[2])
    .map(([action, art]) => card(`Don’t ${action}.`, [art], ['don’t'], { colours: ['red'] }))
)
const dontGame = {
  player: 'yesno',
  rounds: 15,
  lines: { ...play, intro: line('Look and listen. Is it okay? Say yes or no.') },
  steps: dontRows.map(([action, art, okay]) => ({
    text: `Is it okay to ${action}?`,
    art: [art],
    answer: okay,
    sentence: line(okay ? `Yes. It is good to ${action}.` : `No. Don’t ${action}.`)
  }))
}

const andRows = [
  ['apples', 'oranges', 'apple', 'orange'],
  ['pen', 'pencil'],
  ['cat', 'dog'],
  ['milk', 'juice'],
  ['shirt', 'pants'],
  ['door', 'window'],
  ['sun', 'moon'],
  ['bread', 'butter'],
  ['table', 'chair'],
  ['boy', 'girl'],
  ['cup', 'plate']
]
const butRows = [
  ['The apple is red, … the banana is yellow.', ['apple', 'banana']],
  ['The elephant is big, … the rabbit is small.', ['elephant', 'rabbit']],
  ['The pencil is long, … the eraser is short.', ['long-pencil', 'eraser']],
  ['The car is fast, … the cycle is slow.', ['car', 'bike']],
  ['The rock is heavy, … the feather is light.', ['rock', 'feather']],
  ['The mango is sweet, … the lemon is sour.', ['mango', 'lemon']],
  ['The chair is hard, … the pillow is soft.', ['chair', 'pillow']],
  ['The ice cream is cold, … the soup is hot.', ['ice-cream', 'soup']],
  ['The milk is white, … the coffee is brown.', ['milk', 'coffee']],
  ['The knife is sharp, … the spoon is not.', ['knife', 'spoon']],
  ['The day is bright, … the night is dark.', ['sun', 'night-sky']],
  ['The paper is thin, … the book is thick.', ['paper', 'book']]
]
const andButCards = cards([
  ...andRows.map(([one, two, oneArt, twoArt]) =>
    card(`${cap(one)} and ${two}.`, [oneArt ?? one, twoArt ?? two], ['and'], { colours: ['green'] })
  ),
  ...butRows.map(([text, art]) => card(fill(text, 'but'), art, ['but'], { colours: ['orange'] }))
])
const andBut = {
  player: 'train',
  rounds: 15,
  lines: { ...play, intro: line('Load and or but on the train.') },
  steps: [
    ...andRows.slice(0, 6).map(([one, two, oneArt]) => ({
      text: `${cap(one)} … ${two}.`,
      art: [oneArt ?? one],
      choices: ['and', 'but'],
      answer: 'and',
      sentence: line(`${cap(one)} and ${two}.`)
    })),
    ...butRows.map(([text, art]) => ({
      text,
      art: [art[0]],
      choices: ['and', 'but'],
      answer: 'but',
      sentence: line(fill(text, 'but'))
    }))
  ]
}

const tenseRows = [
  [
    'cat',
    'The cat will drink the milk.',
    'The cat is drinking the milk.',
    'The cat has drunk the milk.'
  ],
  [
    'monkey',
    'The monkey will eat a banana.',
    'The monkey is eating a banana.',
    'The monkey has eaten a banana.'
  ],
  [
    'girl-draw',
    'The girl will draw a picture.',
    'The girl is drawing a picture.',
    'The girl has drawn a picture.'
  ],
  [
    'bird',
    'The bird will build a nest.',
    'The bird is building a nest.',
    'The bird has built a nest.'
  ],
  [
    'girl-water',
    'The girl will water the plants.',
    'The girl is watering the plants.',
    'The girl has watered the plants.'
  ],
  [
    'boy-cycle',
    'The boy will ride the cycle.',
    'The boy is riding the cycle.',
    'The boy has ridden the cycle.'
  ],
  [
    'duck',
    'The duck will swim in the pond.',
    'The duck is swimming in the pond.',
    'The duck has swum in the pond.'
  ]
]
const TENSES = ['will', 'now', 'done']
const tenseArt = (base, tense) => `${base}-${tense}`
const tenseCards = cards(
  tenseRows.flatMap(([base, ...sentences]) =>
    sentences.map((text, index) =>
      card(text, [tenseArt(base, TENSES[index])], [['will', 'is', 'has'][index]], {
        colours: [['blue', 'green', 'orange'][index]]
      })
    )
  )
)
const tenseGame = {
  player: 'choose',
  labels: false,
  rounds: 15,
  lines: { ...play, intro: line('Listen. Tap the picture that matches.') },
  steps: tenseRows.flatMap(([base, ...sentences], row) =>
    sentences.map((text, index) => {
      const art = TENSES.map((tense) => tenseArt(base, tense))
      const turn = (row + index) % 3
      const order = [...art.slice(turn), ...art.slice(0, turn)]
      return {
        text,
        choices: order,
        art: order,
        answer: tenseArt(base, TENSES[index]),
        sentence: line(text)
      }
    })
  )
}

const dailyRows = [
  [
    'door',
    'The man will open the door.',
    'The man is opening the door.',
    'The man opened the door.'
  ],
  ['kite', 'The boy will fly a kite.', 'The boy is flying a kite.', 'The boy flew a kite.'],
  [
    'brush',
    'The boy will brush his teeth.',
    'The boy is brushing his teeth.',
    'The boy brushed his teeth.'
  ],
  [
    'toys',
    'The boy will play with toys.',
    'The boy is playing with toys.',
    'The boy played with toys.'
  ],
  [
    'catch',
    'The boy will catch the ball.',
    'The boy is catching the ball.',
    'The boy caught the ball.'
  ],
  [
    'wash',
    'The children will wash their hands.',
    'The children are washing their hands.',
    'The children washed their hands.'
  ],
  ['cook', 'Amma will cook food.', 'Amma is cooking food.', 'Amma cooked food.']
]
const dailyCards = cards(
  dailyRows.flatMap(([base, ...sentences]) =>
    sentences.map((text, index) =>
      card(
        text,
        [tenseArt(base, TENSES[index])],
        [
          text.split(' ').find((word) => /^(will|is|are)$/.test(word)) ??
            text.split(' ')[text.startsWith('Amma') ? 1 : 2]
        ],
        {
          colours: [['blue', 'green', 'orange'][index]]
        }
      )
    )
  )
)
const dailyGame = {
  ...tenseGame,
  steps: dailyRows.flatMap(([base, ...sentences], row) =>
    sentences.map((text, index) => {
      const art = TENSES.map((tense) => tenseArt(base, tense))
      const turn = (row + index + 1) % 3
      const order = [...art.slice(turn), ...art.slice(0, turn)]
      return {
        text,
        choices: order,
        art: order,
        answer: tenseArt(base, TENSES[index]),
        sentence: line(text)
      }
    })
  )
}

const twoStep = [
  ['orange juice', 'The boy squeezed the orange.', 'He drank the juice.'],
  ['hungry cat', 'The cat saw a bowl of milk.', 'The cat drank the milk.'],
  ['thirsty bird', 'The bird felt thirsty.', 'The bird drank water.'],
  ['apple', 'The apple was on the tree.', 'The apple fell down.'],
  ['ball', 'The boy threw the ball.', 'The dog brought the ball back.'],
  ['carrot', 'The rabbit saw a carrot.', 'The rabbit ate the carrot.'],
  ['toy', 'The girl’s toy broke.', 'She started crying.']
]
const threeStep = [
  [
    'dog',
    'The boy sees a dog on the road.',
    'The boy gives food to the dog.',
    'The dog wags its tail.'
  ],
  ['school', 'The boy wakes up.', 'The boy wears his uniform.', 'The boy goes to school.'],
  [
    'dentist',
    'The boy has a toothache.',
    'Amma takes him to the dentist.',
    'The dentist checks his teeth.'
  ],
  [
    'butterfly',
    'A caterpillar comes out of an egg.',
    'The caterpillar makes a cocoon.',
    'A butterfly comes out.'
  ],
  ['rain', 'The girl plays outside.', 'It starts to rain.', 'The girl opens her umbrella.']
]
const storyArt = (story, step) => `story-${story.replace(/\s+/g, '-')}-${step}`
const firstThenCards = cards(
  twoStep.map(([story, first, then]) =>
    card(
      `First, ${first[0].toLowerCase()}${first.slice(1)} Then, ${then[0].toLowerCase()}${then.slice(1)}`,
      [storyArt(story, 1), storyArt(story, 2)],
      ['first', 'then'],
      { colours: ['blue', 'orange'] }
    )
  )
)
const lower = (text) => `${text[0].toLowerCase()}${text.slice(1)}`
const firstThen = {
  player: 'choose',
  labels: false,
  lines: { ...play, intro: line('Listen. What happened first? What happened next?') },
  steps: twoStep.flatMap(([story, first, then], index) => {
    const art = [storyArt(story, 1), storyArt(story, 2)]
    const order = index % 2 ? [art[1], art[0]] : art
    return [
      {
        text: `What happened first?`,
        choices: order,
        art: order,
        answer: art[0],
        sentence: line(`First, ${lower(first)}`)
      },
      {
        text: `What happened next?`,
        choices: [...order].reverse(),
        art: [...order].reverse(),
        answer: art[1],
        sentence: line(`Then, ${lower(then)}`)
      }
    ]
  })
}
const firstNextLastCards = cards(
  threeStep.map(([story, ...steps]) =>
    card(
      `First, ${lower(steps[0])} Next, ${lower(steps[1])} Last, ${lower(steps[2])}`,
      [1, 2, 3].map((step) => storyArt(story, step)),
      ['first', 'next', 'last'],
      { colours: ['blue', 'green', 'orange'] }
    )
  )
)
const firstNextLast = {
  player: 'choose',
  labels: false,
  lines: { ...play, intro: line('Listen. Tap what happened first, next and last.') },
  steps: threeStep.flatMap(([story, ...steps], index) => {
    const art = [1, 2, 3].map((step) => storyArt(story, step))
    return ['first', 'next', 'last'].map((word, at) => {
      const turn = (index + at + 1) % 3
      const order = [...art.slice(turn), ...art.slice(0, turn)]
      return {
        text: `What happened ${word}?`,
        choices: order,
        art: order,
        answer: art[at],
        sentence: line(`${cap(word)}, ${lower(steps[at])}`)
      }
    })
  })
}

const questionWords = choose('Listen to the question. Tap the right picture.', [
  ['Who is this?', [['teacher'], ['doctor'], ['farmer']], 'This is a teacher.'],
  ['Which animal can fly?', [['bird'], ['dog'], ['cow']], 'A bird can fly.'],
  ['What is she eating?', [['dosa'], ['cake'], ['apple']], 'She is eating dosa.'],
  [
    'Who is the boy who is playing football?',
    [['kicking', 'football-boy'], ['reading'], ['sleeping']],
    'He is the boy who is playing football.'
  ],
  [
    'Who is the boy whose bag is red?',
    [['red bag', 'boy-red-bag'], ['boy'], ['running']],
    'He is the boy whose bag is red.'
  ],
  [
    'What is the toy that makes a sound?',
    [['rattle'], ['teddy'], ['toy car', 'toy-car']],
    'The rattle makes a sound.'
  ],
  ['What is the animal that barks?', [['dog'], ['cat'], ['fish']], 'The dog barks.'],
  [
    'Whose bag is this?',
    [['girl’s bag', 'girl-bag'], ['boy'], ['teacher']],
    'It is the girl’s bag.'
  ],
  ['Which one do we drink?', [['milk'], ['book'], ['shoe']], 'We drink milk.'],
  ['What is the animal that says moo?', [['cow'], ['duck'], ['cat']], 'The cow says moo.'],
  [
    'Who is the girl who is dancing?',
    [['dancing', 'girl-dancing'], ['girl-reading'], ['girl-sleeping']],
    'She is the girl who is dancing.'
  ],
  ['Which one can swim?', [['fish'], ['cow'], ['cat']], 'A fish can swim.'],
  [
    'What is the fruit that is yellow?',
    [['banana'], ['apple'], ['grapes']],
    'The banana is yellow.'
  ],
  [
    'Who helps us when we are sick?',
    [['doctor'], ['teacher'], ['farmer']],
    'A doctor helps us when we are sick.'
  ],
  ['Whose hat is this?', [['boy’s hat', 'boy-hat'], ['girl'], ['baby']], 'It is the boy’s hat.']
])

const SOUND_GIRLS = new Set([
  'Archana',
  'Dona',
  'Nida',
  'Fanny',
  'Sofia',
  'Maggi',
  'Meg',
  'Helen',
  'Ahaana',
  'Liya',
  'Amy',
  'Anna',
  'Nora',
  'Kitty',
  'Val',
  'Nova'
])
const SOUND_ART = {
  bat: 'cricket-bat',
  ball: 'football',
  hug: 'hugging',
  swim: 'swimming',
  jump: 'jumping',
  run: 'running',
  read: 'reading',
  reading: 'reading',
  ride: 'riding',
  kid: 'toddler',
  child: 'toddler',
  hot: 'hot',
  happy: 'happy',
  sad: 'sad',
  thirsty: 'thirsty',
  loud: 'loud',
  down: 'down',
  dad: 'father',
  mom: 'mother',
  lady: 'woman',
  'fire engine': 'fire-engine',
  'thank you': 'thank-you',
  fishhook: 'fish-hook',
  'fish hook': 'fish-hook',
  jeans: 'jeans',
  eggs: 'eggs',
  lifejacket: 'life-jacket',
  vegetable: 'vegetables',
  volleyball: 'volleyball'
}
const soundArt = (word) => {
  const key = word.toLowerCase()
  return SOUND_ART[key] ?? key.replace(/[’']/g, '').replace(/\s+/g, '-')
}
const SOUNDS = [
  [
    'b',
    'B',
    [
      [
        ['Bat', 'Bed', 'Bee', 'Bus', 'Boy', 'Ball', 'Bear', 'Bin', 'Bun', 'Bag', 'Boat', 'Book'],
        ['Ben in the bin', 'Ben in the boat', 'Ben in the bed', 'Ben in the bag', 'Ben in the bus']
      ],
      [
        ['Bubble', 'Rabbit', 'Table', 'Robot', 'Baby', 'Ribbon', 'Elbow', 'Zebra', 'Cabbage'],
        [
          'Tobi has a bubble',
          'Tobi has a rabbit',
          'Tobi has a table',
          'Tobi has a robot',
          'Tobi has a ribbon',
          'Tobi has a cabbage'
        ]
      ],
      [
        ['Tub', 'Tube', 'Robe', 'Web', 'Cube', 'Cab', 'Cub'],
        ['Bob in the tub', 'Bob in the robe', 'Bob in the web', 'Bob in the cab']
      ]
    ]
  ],
  [
    'ch',
    'Ch',
    [
      [
        [
          'Chair',
          'Chicken',
          'Cherry',
          'Cheese',
          'Cheetah',
          'Child',
          'Chalk',
          'Chocolate',
          'Chips',
          'Chilli',
          'Chopsticks'
        ],
        [
          'Chuck likes to eat chicken',
          'Chuck likes to eat cherry',
          'Chuck likes to eat cheese',
          'Chuck likes to eat chocolate',
          'Chuck likes to eat chips',
          'Chuck eats with chopsticks'
        ]
      ],
      [
        ['Teacher', 'Lunchtime', 'Kitchen', 'Lunch box', 'Ketchup', 'Peaches', 'Achar'],
        [
          'Archana eats from her lunch box',
          'Archana eats at lunchtime',
          'Archana eats a lot of achar',
          'Archana eats a lot of peaches',
          'Archana eats a lot of ketchup',
          'Archana eats in the kitchen'
        ]
      ],
      [
        [
          'Catch',
          'Witch',
          'Stretch',
          'Bench',
          'Switch',
          'Cockroach',
          'March',
          'Lunch',
          'Beach',
          'Watch'
        ],
        [
          'Mitch loves to catch',
          'Mitch loves to stretch',
          'Mitch loves to march',
          'Mitch loves to go to the beach',
          'Mitch loves to sit on the bench',
          'Mitch loves to have lunch'
        ]
      ]
    ]
  ],
  [
    'd',
    'D',
    [
      [
        ['Dad', 'Dog', 'Doll', 'Duck', 'Door', 'Down', 'Dinner', 'Donut'],
        [
          'Dona with dad',
          'Dona with the dog',
          'Dona with the doll',
          'Dona with the duck',
          'Dona with a donut'
        ]
      ],
      [
        [
          'Ladder',
          'Radio',
          'Lady',
          'Spider',
          'Shadow',
          'Reading',
          'Window',
          'Garden',
          'Teddy',
          'Shoulder'
        ],
        [
          'Nida’s ladder',
          'Nida’s radio',
          'Nida’s shadow',
          'Nida’s window',
          'Nida’s garden',
          'Nida’s teddy',
          'Nida’s spider'
        ]
      ],
      [
        ['Food', 'Hand', 'Bed', 'Sand', 'Hide', 'Kid', 'Loud', 'Wood', 'Sad', 'Red', 'Salad'],
        [
          'Todd and the food',
          'Todd and the bed',
          'Todd and the sand',
          'Todd and the kid',
          'Todd and the wood',
          'Todd and the salad'
        ]
      ]
    ]
  ],
  [
    'f',
    'F',
    [
      [
        [
          'Face',
          'Feet',
          'Fire',
          'Food',
          'Five',
          'Fan',
          'Fish',
          'Farmer',
          'Father',
          'Finger',
          'Four',
          'Fireman',
          'Football',
          'Forehead',
          'Family'
        ],
        [
          'Fanny touches her face',
          'Fanny touches her feet',
          'Fanny touches her food',
          'Fanny touches her finger',
          'Fanny touches a fan',
          'Fanny touches a fish',
          'Fanny touches a football',
          'Fanny touches her forehead'
        ]
      ],
      [
        [
          'Waffle',
          'Office',
          'Coffee',
          'Breakfast',
          'Muffin',
          'Sofa',
          'Traffic',
          'Goldfish',
          'Buffalo',
          'Catfish'
        ],
        [
          'Sofia holds a waffle',
          'Sofia holds coffee',
          'Sofia holds her breakfast',
          'Sofia holds a muffin',
          'Sofia holds a goldfish',
          'Sofia holds a catfish'
        ]
      ],
      [
        ['Calf', 'Loaf', 'Leaf', 'Roof', 'Thief', 'Wolf', 'Chef', 'Knife', 'Giraffe', 'Shelf'],
        [
          'Daff sits on the calf',
          'Daff sits on the leaf',
          'Daff sits on the roof',
          'Daff sits on the wolf',
          'Daff sits on the giraffe',
          'Daff sits on the shelf'
        ]
      ]
    ]
  ],
  [
    'g',
    'G',
    [
      [
        ['Gift', 'Guitar', 'Goat', 'Game', 'Gum', 'Girl', 'Garden'],
        [
          'Gary plays with a gift',
          'Gary plays with a goat',
          'Gary plays with a girl',
          'Gary plays the guitar',
          'Gary plays a game',
          'Gary plays in the garden'
        ]
      ],
      [
        ['Luggage', 'Tiger', 'Eagle', 'Sugar', 'Foggy', 'Burger', 'Jungle', 'Yoga', 'Alligator'],
        [
          'Maggi and the luggage',
          'Maggi and the tiger',
          'Maggi and the eagle',
          'Maggi and the alligator'
        ]
      ],
      [
        ['Dog', 'Bug', 'Leg', 'Bag', 'Pig', 'Frog', 'Fog', 'Eggs', 'Flag'],
        [
          'Meg saw the dog',
          'Meg saw the bug',
          'Meg saw the bag',
          'Meg saw the pig',
          'Meg saw the frog',
          'Meg saw the flag'
        ]
      ]
    ]
  ],
  [
    'h',
    'H',
    [
      [
        [
          'Hair',
          'Hand',
          'Hat',
          'Head',
          'Hot',
          'Home',
          'Hippo',
          'Hen',
          'Hill',
          'Hop',
          'Hug',
          'Happy',
          'Hut',
          'Hammer',
          'Helmet',
          'Hospital'
        ],
        [
          'Helen has hair',
          'Helen has a hat',
          'Helen has a hand',
          'Helen has a home',
          'Helen has a hippo',
          'Helen has a hen',
          'Helen has a hammer',
          'Helen has a helmet'
        ]
      ],
      [
        [
          'Handshake',
          'Forehead',
          'Birdhouse',
          'Pothole',
          'Behind',
          'Vehicle',
          'Grasshopper',
          'Playhouse',
          'Fish hook',
          'Lighthouse',
          'Seahorse',
          'Doghouse'
        ],
        [
          'Ahaana lives in the birdhouse',
          'Ahaana lives in the doghouse',
          'Ahaana lives in the playhouse',
          'Ahaana lives in the lighthouse',
          'Ahaana lives with the grasshopper',
          'Ahaana lives with the seahorse'
        ]
      ]
    ]
  ],
  [
    'j',
    'J',
    [
      [
        [
          'Jam',
          'Jar',
          'Jaw',
          'Jeans',
          'Jet',
          'Jog',
          'Juice',
          'Jump',
          'Jelly',
          'Jungle',
          'Jacket',
          'Jaguar',
          'Jewel',
          'Jeep',
          'Jackfruit'
        ],
        [
          'Jack is holding jam',
          'Jack is holding a jar',
          'Jack is holding jeans',
          'Jack is holding juice',
          'Jack is holding jelly',
          'Jack is holding a jacket',
          'Jack is holding a jewel',
          'Jack is holding a jackfruit'
        ]
      ],
      [
        [
          'High jump',
          'Injection',
          'Pyjama',
          'Life jacket',
          'Injury',
          'Taj Mahal',
          'Soldier',
          'Angel',
          'Fire engine',
          'Magician',
          'Pages',
          'Vegetables'
        ],
        [
          'Biju gets an injection',
          'Biju gets a pyjama',
          'Biju gets a lifejacket',
          'Biju gets an injury',
          'Biju gets a vegetable'
        ]
      ],
      [
        [
          'Package',
          'Marriage',
          'Luggage',
          'Bandage',
          'Cabbage',
          'Orange',
          'Sausage',
          'Garage',
          'Bird cage',
          'Sponge',
          'Stage',
          'Page',
          'Bridge'
        ],
        [
          'Raj stands on the package',
          'Raj stands on the luggage',
          'Raj stands on the stage',
          'Raj stands on the bridge'
        ]
      ]
    ]
  ],
  [
    'l',
    'L',
    [
      [
        [
          'Leaf',
          'Lamp',
          'Lock',
          'Lion',
          'Lemon',
          'Lamb',
          'Lip',
          'Light',
          'Lunch',
          'Leg',
          'Land',
          'Ladder',
          'Lady'
        ],
        [
          'Liya lost her lamp',
          'Liya lost her lock',
          'Liya lost her lamb',
          'Liya lost her lunch',
          'Liya lost her light',
          'Liya lost her ladder'
        ]
      ],
      [
        [
          'Balloon',
          'Alarm',
          'Police',
          'Salad',
          'Pillow',
          'Calendar',
          'Family',
          'Elephant',
          'Shoelace',
          'Pilot',
          'Olive',
          'Elbow'
        ],
        [
          'Milan went with the police',
          'Milan went with his family',
          'Milan went with the pilot',
          'Milan went with the elephant',
          'Milan with a balloon',
          'Milan with a salad',
          'Milan with an olive'
        ]
      ],
      [
        [
          'Ball',
          'Nail',
          'Pool',
          'Shell',
          'Tail',
          'Tall',
          'Heel',
          'Bell',
          'Owl',
          'Hill',
          'Pencil',
          'Towel',
          'Wheel',
          'Wall',
          'Hole'
        ],
        [
          'Bill throws a ball',
          'Bill throws a shell',
          'Bill throws a bell',
          'Bill throws a pencil',
          'Bill throws a towel',
          'Bill throws a wheel'
        ]
      ]
    ]
  ],
  [
    'm',
    'M',
    [
      [
        ['Man', 'Map', 'Mice', 'Milk', 'Mom', 'Moon', 'Mud', 'Meat', 'Mop'],
        ['Mark with a man', 'Mark with a map', 'Mark with mice', 'Mark with milk', 'Mark with meat']
      ],
      [
        ['Lemon', 'Woman', 'Family', 'Summer', 'Camera', 'Tomato', 'Numbers', 'Animals'],
        [
          'Amy likes lemon',
          'Amy likes the camera',
          'Amy likes tomato',
          'Amy likes numbers',
          'Amy likes summer'
        ]
      ],
      [
        ['Gym', 'Room', 'Slime', 'Swim', 'Arm', 'Gum', 'Game', 'Home'],
        [
          'Tom in the gym',
          'Tom in the room',
          'Tom in the slime',
          'Tom in the game',
          'Tom in the home'
        ]
      ]
    ]
  ],
  [
    'n',
    'N',
    [
      [
        ['Nine', 'Nap', 'Night', 'Nose', 'Net', 'Nuts', 'Numbers'],
        ['Nick with nine', 'Nick with a net', 'Nick with nuts', 'Nick with numbers']
      ],
      [
        ['Sunny', 'Hand', 'Window', 'Honey', 'Bunny', 'Dinner', 'Sand', 'Animals'],
        ['Anna likes the window', 'Anna likes honey', 'Anna likes the bunny', 'Anna likes sand']
      ],
      [
        [
          'Sun',
          'Fan',
          'Man',
          'Pen',
          'Lemon',
          'Pan',
          'Phone',
          'Can',
          'Melon',
          'Moon',
          'Bun',
          'Spoon',
          'Train',
          'Balloon',
          'Rain',
          'Green'
        ],
        [
          'Alen with a fan',
          'Alen with a pen',
          'Alen with a lemon',
          'Alen with a phone',
          'Alen with a balloon'
        ]
      ]
    ]
  ],
  [
    'r',
    'R',
    [
      [
        [
          'Roof',
          'Radio',
          'Rabbit',
          'Rose',
          'Red',
          'Rain',
          'Run',
          'Rope',
          'Rice',
          'Read',
          'Robot',
          'Ride',
          'Rat',
          'Ribbon',
          'Rainbow'
        ],
        [
          'Rio stands in the rain',
          'Rio stands under the rainbow',
          'Rio stands with a radio',
          'Rio stands with a rabbit',
          'Rio stands with a rose',
          'Rio stands with a robot',
          'Rio stands with a rat'
        ]
      ],
      [
        [
          'Carrot',
          'Earring',
          'Lizard',
          'Fairy',
          'Camera',
          'Turtle',
          'Zero',
          'Arrow',
          'Cherry',
          'Forest',
          'Parrot'
        ],
        [
          'Nora walks with a lizard',
          'Nora walks with a fairy',
          'Nora walks with a camera',
          'Nora walks with a turtle',
          'Nora walks with an arrow',
          'Nora walks with a cherry',
          'Nora walks with a parrot'
        ]
      ],
      [
        ['Guitar', 'Bear', 'Deer', 'Pear', 'Jar', 'Doctor', 'Hammer', 'Ladder', 'Tyre', 'Father'],
        [
          'Thor plays the guitar',
          'Thor plays with the bear',
          'Thor plays with the deer',
          'Thor plays with the doctor',
          'Thor plays with the hammer',
          'Thor plays with the ladder',
          'Thor plays with the tyre',
          'Thor plays with his father'
        ]
      ]
    ]
  ],
  [
    't',
    'T',
    [
      [
        ['Tongue', 'Ten', 'Toys', 'Tiger', 'Tape', 'TV', 'Tomato', 'Tyre', 'Table', 'Two'],
        [
          'Ted with ten',
          'Ted with toys',
          'Ted with a tiger',
          'Ted with the TV',
          'Ted with a tomato',
          'Ted with a tyre',
          'Ted with two'
        ]
      ],
      [
        [
          'Turtle',
          'Guitar',
          'Kitten',
          'Hotel',
          'Water',
          'Sweater',
          'Button',
          'Bottle',
          'Potato',
          'Butter'
        ],
        [
          'Kitty has a turtle',
          'Kitty has a guitar',
          'Kitty has water',
          'Kitty has a sweater',
          'Kitty has a button',
          'Kitty has a bottle',
          'Kitty has butter'
        ]
      ],
      [
        ['Toast', 'Boat', 'Bucket', 'Rat', 'Carrot', 'Coat', 'Fruits', 'Kite', 'Parrot', 'Meat'],
        [
          'Pat with a boat',
          'Pat with a bucket',
          'Pat with a carrot',
          'Pat with fruits',
          'Pat with a kite',
          'Pat with a parrot',
          'Pat with a rat'
        ]
      ]
    ]
  ],
  [
    'th',
    'Th',
    [
      [
        [
          'Thin',
          'Think',
          'Thunder',
          'Thousand',
          'Thirsty',
          'Thief',
          'Thermometer',
          'Three',
          'Thick',
          'Thumb',
          'Thank you',
          'Thirty',
          'Thirteen'
        ],
        [
          'Theo counts three',
          'Theo counts thirteen',
          'Theo counts thirty',
          'Theo counts a thousand'
        ]
      ],
      [
        [
          'Bathtub',
          'Marathon',
          'Toothbrush',
          'Bathrobe',
          'Athlete',
          'Toothpaste',
          'Birthday',
          'Toothpick'
        ],
        [
          'Matthew’s bathroom has a bathtub',
          'Matthew’s bathroom has a toothbrush',
          'Matthew’s bathroom has a bathrobe',
          'Matthew’s bathroom has toothpaste'
        ]
      ],
      [
        ['Tooth', 'Path', 'Bath', 'Earth', 'Mouth', 'North', 'South'],
        ['Loth walks on the path', 'Loth walks on the earth', 'Loth walks to the bath']
      ]
    ]
  ],
  [
    'v',
    'V',
    [
      [
        [
          'Vest',
          'Van',
          'Vine',
          'Vase',
          'Vacuum',
          'Valley',
          'Village',
          'Violet',
          'Volcano',
          'Vegetables',
          'Volleyball',
          'Violin'
        ],
        [
          'Val holds a vest',
          'Val holds a vase',
          'Val holds a violet',
          'Val holds a vegetable',
          'Val holds a volleyball',
          'Val holds a violin'
        ]
      ],
      [
        [
          'Driveway',
          'Shaving',
          'Seven',
          'Carnival',
          'Envelope',
          'Seventy',
          'Driver',
          'Shiver',
          'River',
          'Gravy',
          'November',
          'Screwdriver',
          'Avocado'
        ],
        [
          'Nova counts seven',
          'Nova counts seventy',
          'Nova holds an envelope',
          'Nova holds an avocado'
        ]
      ],
      [
        [
          'Glove',
          'Sleeve',
          'Olive',
          'Dove',
          'Cave',
          'Five',
          'Beehive',
          'Stove',
          'Wave',
          'Microwave'
        ],
        [
          'Dev stands near the olive',
          'Dev stands near the cave',
          'Dev stands near the beehive',
          'Dev stands near the stove',
          'Dev stands near the wave',
          'Dev stands near the microwave'
        ]
      ]
    ]
  ]
]
const whoOf = (phrase) => phrase.split(' ')[0].replace(/’s$/, '')
const personOf = (who) => (SOUND_GIRLS.has(who) ? 'girl' : 'boy')
const soundPhrase = (phrase) => {
  const who = whoOf(phrase)
  const object = phrase.split(' ').pop()
  const keys = [object.toLowerCase()]
  const art = [personOf(who), soundArt(object)]
  return /^\S+ in the /.test(phrase)
    ? card(`${phrase}.`, art, keys, { layout: 'in' })
    : card(`${phrase}.`, art, keys)
}
const soundCards = ([, , groups]) => ({
  ...cards(
    groups.flatMap(([words, phrases]) => [
      ...words.map((word) => card(`${word}.`, [soundArt(word)], word.toLowerCase().split(' '))),
      card(
        `This is ${whoOf(phrases[0])}.`,
        [personOf(whoOf(phrases[0]))],
        [whoOf(phrases[0]).toLowerCase()]
      ),
      ...phrases.map(soundPhrase)
    ])
  ),
  ordered: true,
  rounds: 15
})
const soundGame = ([, , groups]) => ({
  player: 'say',
  rounds: 15,
  tag: 'Say it',
  lines: { ...play, intro: line('Look at the picture. Say the word.') },
  steps: [...new Set(groups.flatMap(([words]) => words))].map((word) => ({
    text: `${word}.`,
    word: word.toLowerCase(),
    art: [soundArt(word)],
    praise: line('Yes! Well said!'),
    teach: line('Good trying!')
  }))
})
const soundLessons = SOUNDS.flatMap((sound) =>
  parts(
    `sound-${sound[0]}`,
    `${sound[1]} sound`,
    soundCards(sound),
    soundGame(sound),
    'Say it',
    'published'
  )
)

const boyVerbs = [
  ['jumping', 'jumping'],
  ['sitting', 'boy-sitting'],
  ['eating', 'eating'],
  ['standing', 'boy-standing'],
  ['running', 'boy-running'],
  ['walking', 'boy-walking'],
  ['sleeping', 'boy-sleeping'],
  ['reading', 'reading'],
  ['writing', 'boy-writing'],
  ['drinking', 'boy-drinking'],
  ['swimming', 'boy-swimming'],
  ['cycling', 'boy-cycling'],
  ['singing', 'boy-singing'],
  ['dancing', 'boy-dancing'],
  ['clapping', 'boy-clapping'],
  ['waving', 'waving']
]
const boyFoods = [
  ['cupcake', 'boy-eating-cupcake'],
  ['dosa', 'boy-eating-dosa'],
  ['ice cream', 'boy-eating-ice-cream'],
  ['idli', 'boy-eating-idli'],
  ['banana', 'boy-eating-banana'],
  ['apple', 'boy-eating-apple'],
  ['biscuit', 'boy-eating-biscuit'],
  ['sandwich', 'boy-eating-sandwich'],
  ['samosa', 'boy-eating-samosa'],
  ['mango', 'boy-eating-mango'],
  ['laddoo', 'boy-eating-laddoo'],
  ['chapati', 'boy-eating-chapati'],
  ['orange', 'boy-eating-orange'],
  ['carrot', 'boy-eating-carrot'],
  ['egg', 'boy-eating-egg'],
  ['vada', 'boy-eating-vada']
]
const sentenceCards = (intro, rows) => ({ ...cards(rows), lines: { ...play, intro: line(intro) } })
const verbCards = sentenceCards(
  'Look at the boy. Listen to the action word.',
  boyVerbs.map(([word, art]) => card(`${cap(word)}.`, [art], [word]))
)
const boyIsCards = sentenceCards(
  'Listen to what the boy is doing.',
  boyVerbs.map(([word, art]) => card(`Boy is ${word}.`, [art], [word]))
)
const theBoyIsCards = sentenceCards(
  'Listen to the whole sentence.',
  boyVerbs.map(([word, art]) =>
    card(`The boy is ${word}.`, [art], ['the', word], { colours: ['green', 'blue'] })
  )
)
const eatingCards = sentenceCards(
  'The boy is eating. Listen to what he is eating.',
  boyFoods.map(([food, art]) =>
    card(
      `The boy is eating ${article(food)} ${food}.`,
      [art],
      [article(food), ...food.split(' ')],
      {
        colours: [articleColour[article(food)], ...food.split(' ').map(() => 'pink')]
      }
    )
  )
)
const buildingSentences = [
  ['building-sentences-cards', 'Building sentences, level 1: action words', verbCards, 'published'],
  [
    'building-sentences-boy-is',
    'Building sentences, level 2: boy is',
    { ...boyIsCards, after: 'building-sentences-cards' },
    'published'
  ],
  [
    'building-sentences-the',
    'Building sentences, level 3: the boy is',
    { ...theBoyIsCards, after: 'building-sentences-boy-is' },
    'published'
  ],
  [
    'building-sentences',
    'Building sentences, level 4: what is he eating?',
    { ...eatingCards, after: 'building-sentences-the' },
    'published'
  ]
]

const LEVELS = {
  'building-sentences': 'indigo',
  'building-sentences-boy-is': 'indigo',
  'building-sentences-the': 'indigo',
  'action-words': 'indigo',
  feelings: 'indigo',
  'objects-by-use': 'indigo',
  'where-questions': 'indigo',
  'who-does-it': 'blue',
  'ask-me': 'indigo',
  'ask-me-no': 'indigo',
  'ask-me-yes': 'indigo',
  colours: 'indigo',
  'can-and-cant': 'indigo',
  'morning-routine': 'indigo',
  'describing-words': 'blue',
  'where-is-it': 'blue',
  'short-words': 'blue',
  'he-she': 'blue',
  they: 'blue',
  'bigger-smaller': 'green',
  opposites: 'green',
  'a-or-an': 'green',
  'a-or-the': 'green',
  'this-these': 'green',
  why: 'green',
  'body-parts': 'violet',
  clothes: 'violet',
  food: 'violet',
  'kitchen-things': 'violet',
  'school-things': 'violet',
  vehicles: 'violet',
  'indoor-outdoor-games': 'violet',
  'which-questions': 'indigo',
  'which-is-not': 'indigo',
  'when-questions': 'indigo',
  'if-questions': 'indigo',
  dont: 'indigo',
  'here-there': 'blue',
  'near-far': 'blue',
  'object-pronouns': 'blue',
  'his-hers': 'blue',
  myself: 'blue',
  'more-opposites': 'green',
  'and-but': 'green',
  'will-is-has': 'green',
  'will-is-did': 'green',
  'first-then': 'green',
  'first-next-last': 'green',
  'question-words': 'orange'
}
const levelled = ([slug, title, content, status]) => [
  slug,
  title,
  {
    ...content,
    level: LEVELS[slug.replace(/-cards$/, '')] ?? (slug.startsWith('sound-') ? 'violet' : undefined)
  },
  status
]

const LESSON_LIST = [
  ...parts('can-and-cant', 'Can and can’t', canAndCantCards, canAndCant, 'Who can’t?'),
  ...parts('action-words', 'Action words', actionWordsCards, actionWords, 'Feed the shark'),
  ...parts('feelings', 'Feelings', feelingsCards, feelings, 'Balloon pop'),
  ...parts(
    'describing-words',
    'Describing words',
    describingCards,
    describingWords,
    'Word bubbles'
  ),
  ...parts('opposites', 'Opposites', oppositesCards, opposites, 'Memory cards'),
  ...parts('short-words', 'Short words', shortCards, shortWords, 'Word squish'),
  ...parts('bigger-smaller', 'Bigger and smaller', biggerCards, biggerSmaller, 'Weigh it up'),
  ...parts('where-is-it', 'Where is it?', placeCards, whereIsIt, 'Put it there'),
  ...parts('a-or-an', 'A or an', articleCards(aOrAn), aOrAn, 'Word train'),
  ...parts(
    'a-or-the',
    'A or the',
    articleCards(aOrThe),
    aOrThe,
    'Word train',
    'published',
    'a-or-an'
  ),
  [
    'ask-me-cards',
    'Ask me, part 1: flashcards',
    { ...askCards, rounds: 15, voice: 'lively' },
    'published'
  ],
  [
    'ask-me-no',
    'Ask me, part 2: Say no',
    { ...sayNo, after: 'ask-me-cards', voice: 'lively' },
    'published'
  ],
  [
    'ask-me-yes',
    'Ask me, part 3: Say yes',
    { ...sayYes, after: 'ask-me-no', voice: 'lively' },
    'published'
  ],
  [
    'ask-me',
    'Ask me, part 4: Yes or no',
    { ...askMe, after: 'ask-me-yes', voice: 'lively' },
    'published'
  ],
  ...parts('why', 'Why?', whyCards, why, 'Find the reason'),
  ...parts('objects-by-use', 'Objects by use', usesCards, objectsByUse, 'Which one?'),
  ...parts(
    'where-questions',
    'Where questions',
    { ...chooseCards(whereQuestions), rounds: 15 },
    { ...whereQuestions, tag: 'Find the place' },
    'Find the place'
  ),
  ...parts(
    'who-does-it',
    'Who does it?',
    chooseCards(whoDoes),
    { ...whoDoes, tag: 'Find who' },
    'Find who'
  ),
  ...parts('this-these', 'This and these', thisTheseCards, thisOrThese, 'Word bubbles'),
  ...parts('he-she', 'He and she', pronounCards(heOrShe), heOrShe, 'Word bubbles'),
  ...parts('they', 'He, she and they', pronounCards(they), they, 'Word bubbles'),
  ...parts('colours', 'Colours', coloursCards, findColour, 'Find the colour'),
  ...parts('body-parts', 'Body parts', bodyCards, bodyGame, 'Balloon pop', 'published'),
  ...parts('clothes', 'Clothes', clothesCards, clothesGame, 'Word bubbles', 'published'),
  ...parts(
    'food',
    'Food',
    foodCards,
    { ...foodGame, tag: 'Find the food' },
    'Find the food',
    'published'
  ),
  ...parts(
    'kitchen-things',
    'Kitchen things',
    kitchenCards,
    kitchenGame,
    'Balloon pop',
    'published'
  ),
  ...parts('school-things', 'School things', schoolCards, schoolGame, 'Word bubbles', 'published'),
  ...parts(
    'vehicles',
    'Vehicles',
    vehicleCards,
    { ...vehicleGame, tag: 'Where does it go?' },
    'Where does it go?',
    'published'
  ),
  ...parts(
    'indoor-outdoor-games',
    'Indoor and outdoor games',
    sportsCards,
    { ...sportsGame, tag: 'Inside or outside?' },
    'Inside or outside?',
    'published'
  ),
  ...parts(
    'which-questions',
    'Which questions',
    chooseCards(whichQuestions),
    { ...whichQuestions, tag: 'Which one?' },
    'Which one?',
    'published'
  ),
  ...parts(
    'which-is-not',
    'Which is not?',
    whichIsNotCards,
    { ...whichIsNot, tag: 'Find the odd one' },
    'Find the odd one',
    'published'
  ),
  ...parts(
    'when-questions',
    'When questions',
    chooseCards(whenQuestions),
    { ...whenQuestions, tag: 'When?' },
    'When?',
    'published'
  ),
  ...parts(
    'if-questions',
    'If questions',
    ifCards,
    { ...ifQuestions, labels: false, tag: 'How will you feel?' },
    'How will you feel?',
    'published'
  ),
  ...parts(
    'dont',
    'Don’t',
    dontCards,
    { ...dontGame, tag: 'Is it okay?' },
    'Is it okay?',
    'published'
  ),
  ...parts('here-there', 'Here and there', hereCards, hereGame, 'Put it there', 'published'),
  ...parts('near-far', 'Near and far', nearFarCards, nearFarGame, 'Put it there', 'published'),
  ...parts(
    'object-pronouns',
    'Me, you, him and her',
    objectPronounCards,
    { ...objectPronouns, tag: 'Who is it?' },
    'Who is it?',
    'published'
  ),
  ...parts(
    'his-hers',
    'Mine, his, hers and theirs',
    ownershipCards,
    ownershipGame,
    'Word bubbles',
    'published'
  ),
  ...parts(
    'myself',
    'Myself, himself and herself',
    selfCards,
    selfGame,
    'Word bubbles',
    'published'
  ),
  ...parts(
    'more-opposites',
    'More opposites',
    moreOppositesCards,
    moreOpposites,
    'Word bubbles',
    'published'
  ),
  ...parts('and-but', 'And and but', andButCards, andBut, 'Word train', 'published'),
  ...parts(
    'will-is-has',
    'Will, is and has',
    tenseCards,
    { ...tenseGame, tag: 'When is it?' },
    'When is it?',
    'published'
  ),
  ...parts(
    'will-is-did',
    'Will do, doing and did',
    dailyCards,
    { ...dailyGame, tag: 'When is it?' },
    'When is it?',
    'published'
  ),
  ...parts(
    'first-then',
    'First and then',
    firstThenCards,
    { ...firstThen, tag: 'What happened first?' },
    'What happened first?',
    'published'
  ),
  ...parts(
    'first-next-last',
    'First, next and last',
    firstNextLastCards,
    { ...firstNextLast, tag: 'What happened first?' },
    'What happened first?',
    'published'
  ),
  ...parts(
    'question-words',
    'Question words',
    chooseCards(questionWords),
    { ...questionWords, tag: 'Answer me' },
    'Answer me',
    'published'
  ),
  ...soundLessons,
  ...buildingSentences,
  [
    'morning-routine',
    'My morning routine',
    story(['First, I wake up.', 'sunrise'], ['Then, I brush my teeth.', 'toothbrush']),
    'draft'
  ]
]

export const LESSONS = LESSON_LIST.map(levelled)
