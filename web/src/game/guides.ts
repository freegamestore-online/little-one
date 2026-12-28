import type { Chapter } from "./ages";

export type Topic = "food" | "sleep" | "daily" | "wash" | "feelings" | "play" | "health";
export const TOPICS: { id: Topic; label: string }[] = [
  { id: "food", label: "Food" }, { id: "sleep", label: "Sleep" }, { id: "daily", label: "Every day" }, { id: "wash", label: "Washing" },
  { id: "feelings", label: "Feelings" }, { id: "play", label: "Play" }, { id: "health", label: "Health" },
];

/** What to expect at each age and how to deal with it. Every line has its source in CARE-FACTS.md. Short, plain, and without a name, so it can be read aloud. */
export const GUIDES: Record<Chapter, Record<Topic, string[]>> = {
  newborn: {
    food: ["A newborn drinks about every 2 to 3 hours, 8 to 12 times a day. Nights count too.", "Hungry babies turn the head, open the mouth and suck their hands. Crying comes last.", "Milk should be just warm. Shake a few drops on your wrist. Never use a microwave.", "Hold the baby half upright, and stop when the baby stops."],
    sleep: ["Newborns sleep 14 to 17 hours a day, in short bits.", "Always on the back, in a clear cot, with the face uncovered.", "No pillows, toys, bumpers or loose blankets. A sleeping bag that fits is enough.", "The safest place is the baby's own cot, next to your bed."],
    daily: ["Check the nappy at every feed, and when there is crying.", "Wipe gently from front to back, and let the skin dry.", "Keep one hand on the baby on a changing table. Always."],
    wash: ["Two or three baths a week are plenty.", "The water should be 37 to 38 degrees. Test it with your wrist or elbow.", "Put the feet in first and hold the head and shoulders. Wash the face before the rest.", "Never leave a baby alone in the water, not even for a second."],
    feelings: ["Crying is talking. Hungry? Tired? Wet? Too warm? Or just needing you?", "Hold close, rock, hum, and turn the light down.", "Never shake a baby. If it gets too much, put the baby safely in the cot, step away and breathe. Then ask for help.", "You can't spoil a newborn with cuddles."],
    play: ["Your face is the best toy. Come close, talk, and wait for an answer.", "A little time on the tummy each day, awake and with you there, makes the neck strong.", "Looking away means: that's enough for now."],
    health: ["38 degrees or more is a fever. Under three months that means the doctor, at once.", "Call an ambulance if a baby struggles to breathe or can't be woken.", "Check-ups and vaccines come at two, four and six months.", "Tired parents need care too. Take the help."],
  },
  baby: {
    food: ["First foods start at around six months, and not before four.", "Food with iron comes first: soft meat, lentils, beans, iron porridge.", "No honey and no cow's milk to drink before the first birthday.", "A mess is part of learning. Sit down together."],
    sleep: ["Babies need 12 to 16 hours a day, naps included.", "The same few steps every evening tell the body that night is coming.", "Stop wrapping as soon as a baby starts to roll.", "Still on the back, still in a clear cot."],
    daily: ["Change the nappy before the skin gets sore.", "Give a toy to hold, and talk about what you're doing.", "Babies who roll can fall. Keep a hand there."],
    wash: ["Water at 37 to 38 degrees, and only a little of it.", "Brush the first teeth as soon as they show, with a soft brush and water.", "Stay within arm's reach. No phone, no door bell."],
    feelings: ["From about six or seven months many babies cry when you go. It shows how much you matter.", "Say goodbye, go, and come back. Don't sneak out.", "Comfort first. Finding out why comes second."],
    play: ["Peekaboo teaches that things come back.", "Lots of floor time: rolling, sitting, crawling.", "No screens before two. Faces and books are better."],
    health: ["Teething hurts a little: a cool teething ring helps.", "With a fever: light clothes, lots to drink and rest. No cold baths.", "See a doctor if there is no drinking, if it gets worse, or if it isn't better in two days.", "Vaccines at six months and at twelve months."],
  },
  toddler: {
    food: ["You choose what is on the plate. Your child chooses how much.", "A new food may need ten tries or more.", "No whole nuts, and cut round things like grapes the long way.", "Water and milk are all they need to drink."],
    sleep: ["Toddlers need 11 to 14 hours, with a nap.", "Bath, book, song, bed. The same every night.", "One more story, one more drink: be kind, and keep to the plan."],
    daily: ["Most children are ready for the potty from about two. Some take longer.", "Signs: staying dry longer, telling you, wanting to try.", "Accidents are normal. No scolding, just dry clothes."],
    wash: ["Brush the teeth twice a day. From 18 months use a tiny bit of children's toothpaste.", "See a dentist before the second birthday.", "Stay with them in the bath, always."],
    feelings: ["Tantrums are normal from one to three. The feelings are bigger than the words.", "Keep everyone safe, stay close and stay calm. Name the feeling.", "Talk when the storm is over. Giving in makes the next one more likely.", "Then a cuddle."],
    play: ["Toddlers need about three hours of moving a day, spread out.", "Naming things all day long builds words.", "From two, an hour of screen a day at most, and best together."],
    health: ["Colds come often, and most pass by themselves.", "Small sips, rest and being close help most.", "Lock away medicines and cleaning things.", "Vaccines at 12 and at 18 months."],
  },
  child: {
    food: ["Breakfast helps with thinking.", "Let them help to cook. We eat what we made.", "Never call food good or bad, and don't comment on bodies."],
    sleep: ["10 to 13 hours before school age, then 9 to 11.", "Screens off an hour before bed, and out of the bedroom.", "A worry before sleep is worth five minutes of listening."],
    daily: ["Homework goes best at the same time and in the same place.", "Help them to think, but don't do it for them.", "Praise the trying, not the being clever."],
    wash: ["Wash hands before eating and after the toilet.", "Teeth twice a day. Help until they are at least eight.", "Mud washes off. A day outside is worth it."],
    feelings: ["Listen first. Ask: do you want help, or shall I just listen?", "Children can be cross and still be loved. Say both.", "If someone is being bullied: believe them, thank them for telling you, and talk to the school."],
    play: ["At least an hour a day that gets the heart going.", "No more than two hours of screens for fun.", "Being bored is where ideas come from."],
    health: ["Hot, headache, tummy ache: rest, drinks, and a day at home.", "A sore ear or a rash that spreads should be seen by a doctor.", "Vaccines at four, then eyes and teeth regularly."],
  },
  teen: {
    food: ["Growing takes a lot of food. Keep good things easy to grab.", "Eat together when you can. That's when they talk.", "Never tease about weight or looks."],
    sleep: ["Teenagers need 8 to 10 hours. Their body clock really does run later.", "Phones sleep outside the bedroom. Yours too.", "A tired teenager sounds like an angry one."],
    daily: ["Ask what the plan is, and not whether it's done.", "Chores are practice for a life of their own.", "Let small mistakes happen. That's how it's learned."],
    wash: ["Sweat and spots are normal. Say it kindly, and in private.", "Put what they need in the bathroom without a speech.", "Knock before you go in."],
    feelings: ["Moods come and go. Stay calm, and be the one who comes back first.", "Talk about what happened, and not about what they are like.", "Let some things go. Hold on to the ones about safety.", "If sadness stays for two weeks, or worries you sooner, see a doctor or the school counsellor together."],
    play: ["An hour of moving a day lifts the mood.", "Agree on screen times together, and keep to them yourself.", "Friends matter most now. Make your home a place they like to come to."],
    health: ["Let them see the doctor on their own for part of the time.", "Headaches often mean: water, food, sleep, fewer screens.", "Trust is built by keeping your word, and by listening without a lecture."],
  },
};

export const RULES: [string, string][] = [
  ["What you do", "Look after one child from the first week to the eighteenth birthday. A day takes about six minutes, and every morning they are a little older."],
  ["What they need", "Watch the face and the hands, and listen. Then choose what helps. The bars show how things are."],
  ["Do it yourself", "Drag the bottle, the sponge or the brush to the child and keep it there. Tap, rock or wipe where it says so. “Do it for me” helps with any step."],
  ["It all counts", "Sleep, food, play and being listened to shape who your child becomes."],
  ["Ill days", "A child can fall ill. Take the temperature and decide: rest at home, or the doctor."],
  ["Too much?", "Your family steps in when nobody comes for a long time. You can also ask Grandma yourself."],
  ["While you're away", "Grandma is there. Nothing bad happens while the game is closed."],
];
export const SOURCES = "Facts checked with Australian health services: Raising Children Network, Pregnancy Birth and Baby, the Royal Children's Hospital Melbourne, NSW and Queensland Health, and health.gov.au. A game can't replace a doctor or nurse.";
export const guideLines = () => Object.values(GUIDES).flatMap((c) => Object.values(c).flat());
export const ruleLines = () => RULES.flatMap(([h, t]) => [`${h}. ${t}`]);
