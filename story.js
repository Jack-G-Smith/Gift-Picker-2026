/*
  This is the only file you need to edit.

  Every choice has a `next`, which is the id of another question OR the id of a gift.
  Paths can be any length, and several paths can lead to the same gift.

  Scenes: snowman, signpost, cabin, camp, tree, village, pond, summit
*/
const STORY = {
  settings: {
    to: 'Peggy',
    from: 'Jack',

    // true = the first gift she opens is final: no "Start over", and reloading shows the same gift.
    // To clear it while testing, add ?reset to the end of the link.
    lockFirstGift: true,
  },

  intro: {
    title: 'Merry Christmas, Peggy',
    text: 'There is a present out here with your name on it. Which one it is depends entirely on you.',
    button: 'Go find it',
  },

  start: 'friday',

  questions: {
    friday: {
      scene: 'signpost',
      title: 'It is 5:30 on a Friday.',
      text: 'Laptop closed. Slack muted. Santa is holding the train doors and needs an answer.',
      choices: [
        { label: 'Take me home to my couch', next: 'haul' },
        { label: 'We are staying out', next: 'plan' },
      ],
    },

    /* ---------- Staying in: things ---------- */

    haul: {
      scene: 'cabin',
      title: 'Santa just posted a haul.',
      text: 'It is eleven minutes long and he says "obsessed" nine times. Which part do you not skip?',
      choices: [
        { label: 'The outfit and the bag', next: 'era' },
        { label: 'The beauty stuff', next: 'glam' },
        { label: 'The cozy stuff', next: 'watch' },
      ],
    },

    era: {
      scene: 'tree',
      title: 'The tree is in its Eras era.',
      text: 'It has changed outfits four times since you got here. Which look do you steal?',
      choices: [
        { label: 'Lover: pastels, no apologies', next: 'bag' },
        { label: 'Reputation: black, obviously', next: 'bag' },
        { label: 'Folklore: cardigan neutrals', next: 'bag' },
      ],
    },

    glam: {
      scene: 'summit',
      title: 'The elves are doing your makeup.',
      text: 'They have tiny hands and strong opinions. What do you tell them?',
      choices: [
        { label: 'Like I slept nine hours', next: 'beauty' },
        { label: 'Blush. More. Keep going.', next: 'beauty' },
        { label: 'Forget my face, fix my hair', next: 'beauty' },
      ],
    },

    watch: {
      scene: 'camp',
      title: 'This dog has the remote.',
      text: 'He has seen every reunion and he will be talking through it. What are you two watching?',
      choices: [
        { label: 'Rich women at a bad dinner', next: 'cozy' },
        { label: 'Hot strangers in a villa', next: 'cozy' },
        { label: 'Liars in a castle', next: 'cozy' },
      ],
    },

    /* ---------- Going out: experiences ---------- */

    plan: {
      scene: 'village',
      title: 'The group chat made a plan.',
      text: 'An actual plan, with a time and everything. It is a Christmas miracle. What are you doing?',
      choices: [
        { label: 'Singing every single word', next: 'calendar' },
        { label: 'Making something cute', next: 'clay' },
        { label: 'Robes. Silence. Goodbye.', next: 'robe' },
      ],
    },

    calendar: {
      scene: 'signpost',
      title: 'Santa sent a calendar invite.',
      text: 'He marked it "high importance" and there is no agenda. When can you make it?',
      choices: [
        { label: 'A weeknight, right after work', next: 'broadway' },
        { label: 'Saturday, all dressed up', next: 'broadway' },
        { label: 'Sunday, home by dinner', next: 'broadway' },
      ],
    },

    clay: {
      scene: 'snowman',
      title: 'The snowman took up pottery.',
      text: 'It is going badly. He needs backup, and also hands. When are you free?',
      choices: [
        { label: 'A weeknight, after work', next: 'pottery' },
        { label: 'Saturday, all afternoon', next: 'pottery' },
        { label: 'Sunday, very wholesome', next: 'pottery' },
      ],
    },

    robe: {
      scene: 'pond',
      title: 'The penguins run a spa now.',
      text: 'It is very exclusive and the towels are tiny. What are you booking?',
      choices: [
        { label: 'Hot tub until I am soup', next: 'spa' },
        { label: 'Sauna, then the cold plunge', next: 'spa' },
        { label: 'A nap, but fancy', next: 'spa' },
      ],
    },
  },

  /*
    kind: 'thing' shows a gift tag, 'experience' shows an admission ticket.
    image is optional: put a file in the images folder and write 'images/whatever.jpg'.
  */
  gifts: {
    bag: { kind: 'thing', title: 'The It Bag', text: 'A weekender bag in your exact era, for every night the last train home is simply not happening.', image: '' },
    beauty: { kind: 'thing', title: 'The Viral Haul', text: 'A box of the beauty stuff your For You page will not stop talking about, picked for you.', image: '' },
    cozy: { kind: 'thing', title: 'The Reunion Special', text: 'A full reality TV night in a box: big blanket, comfy set, good snacks. Drama not included.', image: '' },
    broadway: { kind: 'experience', title: 'Broadway, Baby', text: 'You are going to see & Juliet, a whole musical of pop songs you already know by heart.', image: '' },
    pottery: { kind: 'experience', title: 'Main Character Pottery', text: 'A class at the pottery wheel. You will make something wonky, love it, and never stop talking about it.', image: '' },
    spa: { kind: 'experience', title: 'A Day of Nothing', text: 'Saunas, hot pools and zero notifications. The group chat will survive without you.', image: '' },
  },

  // One line per tap on the wrapped present. The last tap opens it.
  unwrap: {
    title: 'There it is.',
    taps: ['Tap it. Gently.', 'Something definitely rattled.', 'Okay. One more.'],
  },

  /*
    Her answers are emailed to you through formspree.io the moment the present opens.
    formId is the last part of your form's address: https://formspree.io/f/THIS-PART
    If it is empty, or sending fails, she sees the button instead.
  */
  share: {
    formId: 'xqpbwqzz',
    sent: 'Jack has been notified. He is already bragging.',
    button: 'Send Jack my answers',
    copied: 'Copied! Now text it to Jack',
    message: 'I opened my present!',
  },
};
