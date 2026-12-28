export const SCENES = {
  cards: {
    accent: '#2f7ad8',
    tag: 'Flashcards',
    background: 'linear-gradient(#eef6ff, #ffeccc)',
    decor: [['books', 78, 80, 100]],
    how: [
      ['ear', 'Listen'],
      ['picture', 'Look at the card'],
      ['arrow-right', 'Next card']
    ]
  },
  story: {
    accent: '#e8833a',
    tag: 'Story',
    background: 'linear-gradient(#fff0f0, #ffe2bd)',
    decor: [['books', 3, 82, 110]],
    how: [
      ['ear', 'Listen'],
      ['book', 'Look at the page'],
      ['arrow-right', 'Next page']
    ]
  },
  pick: {
    accent: '#4f9a3a',
    tag: 'Who can’t?',
    background: 'linear-gradient(#e3f6d6, #b5dd94)',
    decor: [],
    how: [
      ['ear', 'Listen'],
      ['lion', 'Look at both'],
      ['hand', 'Tap who can’t']
    ]
  },
  shark: {
    accent: '#2f7ad8',
    tag: 'Feed the shark',
    background: 'linear-gradient(#a9dcf6, #3a9fd6 55%, #1d6fa8)',
    decor: [
      ['seaweed', 3, 84, 100],
      ['coral', 16, 86, 90],
      ['coral', 90, 86, 90]
    ],
    how: [
      ['ear', 'Listen'],
      ['fish', 'Find the fish'],
      ['shark', 'Feed the shark']
    ]
  },
  balloons: {
    accent: '#d9548a',
    tag: 'Balloon pop',
    background: 'linear-gradient(#ffd9e6, #fff4f8)',
    decor: [['cloud', 4, 18, 130]],
    how: [
      ['ear', 'Listen'],
      ['happy', 'Find the face'],
      ['pop', 'Pop the balloon']
    ]
  },
  bubbles: {
    accent: '#1f9e8f',
    tag: 'Word bubbles',
    background: 'linear-gradient(#d0f4ef, #8fd9d0)',
    decor: [['shell', 86, 84, 64]],
    how: [
      ['ear', 'Listen'],
      ['lemon', 'Look at the picture'],
      ['bubbles', 'Pop the word']
    ]
  },
  match: {
    accent: '#4f5fa8',
    tag: 'Memory cards',
    background: 'linear-gradient(#24365f, #4f5fa8)',
    decor: [['moon', 4, 18, 100]],
    how: [
      ['hand', 'Turn two cards'],
      ['eye', 'Remember them'],
      ['check-mark', 'Match the opposites']
    ]
  },
  squish: {
    accent: '#d99a12',
    tag: 'Word squish',
    background: 'linear-gradient(#fff3d6, #ffd98f)',
    decor: [],
    how: [
      ['ear', 'Listen'],
      ['clamp', 'Squish two words'],
      ['hand', 'Tap the short word']
    ]
  },
  choose: {
    accent: '#2f7fc1',
    tag: 'Which one?',
    background: 'linear-gradient(#e3f1fc, #b5d8f5)',
    decor: [['magnifier', 78, 80, 110]],
    how: [
      ['ear', 'Listen'],
      ['eye', 'Look at the pictures'],
      ['hand', 'Tap the right one']
    ]
  },
  compare: {
    accent: '#3f9a5b',
    tag: 'Weigh it up',
    background: 'linear-gradient(#e2f6e7, #a7dcb4)',
    decor: [],
    how: [
      ['ear', 'Listen'],
      ['scale', 'Look at both'],
      ['hand', 'Tap the right one']
    ]
  },
  place: {
    accent: '#5f9e3f',
    tag: 'Put it there',
    background: 'linear-gradient(#eef8dd, #bfe39a)',
    decor: [
      ['sun', 86, 12, 110],
      ['flower', 6, 84, 64]
    ],
    how: [
      ['ear', 'Listen'],
      ['box', 'Find the spot'],
      ['cat', 'Put it there']
    ]
  },
  train: {
    accent: '#c8483d',
    tag: 'Word train',
    background: 'linear-gradient(#fdeedd, #f3c79a)',
    decor: [],
    how: [
      ['ear', 'Listen'],
      ['wagon', 'Pick a wagon'],
      ['engine', 'Fill the gap']
    ]
  },
  yesno: {
    accent: '#8a6ad1',
    tag: 'Yes or no',
    background: 'linear-gradient(#f0e6ff, #cdb9fb)',
    decor: [['teddy', 86, 76, 100]],
    how: [
      ['ear', 'Listen'],
      ['thumbs-up', 'Yes'],
      ['thumbs-down', 'No']
    ]
  },
  say: {
    accent: '#2f8f6b',
    tag: 'Say it',
    background: 'linear-gradient(#e8f7ef, #bfe6d1)',
    decor: [],
    how: [
      ['ear', 'Listen'],
      ['mouth', 'Say the word'],
      ['check-mark', 'Grown-up taps']
    ]
  },
  why: {
    accent: '#a0703c',
    tag: 'Detective',
    background: 'linear-gradient(#fbf4e6, #e6d3ad)',
    decor: [['books', 3, 80, 110]],
    how: [
      ['ear', 'Listen'],
      ['detective', 'Look closely'],
      ['magnifier', 'Find the reason']
    ]
  }
}

export const sceneFor = (player) => SCENES[player === 'card' ? 'cards' : player] ?? SCENES.story
