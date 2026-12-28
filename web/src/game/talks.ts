import type { Mood } from "../world/actor";
import type { PoseName } from "../world/poses";
import type { SpotName } from "../world/house";
import type { Habit } from "./sim";
import type { Need } from "./ages";

export interface Choice {
  t: string;
  /** What happens then. In quotes when the child says it. */
  r: string;
  mood: Mood;
  trust: number;
  h?: Partial<Record<Habit, number>>;
  n?: Partial<Record<Need, number>>;
  pose?: PoseName;
}
export interface Talk {
  id: string; from: number; to: number; title: string;
  spot: SpotName; pose: PoseName; mood: Mood;
  say: string;
  opts: [Choice, Choice, Choice];
  /** What is worth knowing, read aloud afterwards. */
  tip: string;
  /** Kept for the letter at the end when it went well. */
  keep?: string;
}

/** {n} is the name. A line in quotes is the child speaking. */
export const TALKS: Talk[] = [
  // 1 to 3
  { id: "cup", from: 1.3, to: 2.7, title: "The wrong cup", spot: "stand", pose: "toddle", mood: "cry", say: "The blue cup is in the wash. Only the blue cup will do, and the crying is getting louder.", opts: [
    { t: "Sit close and name the feeling", r: "You stay near. “You wanted the blue cup. That's hard.” The storm passes, and small arms reach for you.", mood: "calm", trust: 5, h: { kind: 3, brave: 1 }, n: { love: 22 }, pose: "stand" },
    { t: "Give a biscuit to stop it", r: "It goes quiet at once. Next time the crying may start sooner, because it worked.", mood: "eat", trust: 0, h: { food: -4 }, n: { food: 6 } },
    { t: "Shout to make it stop", r: "Now the crying is frightened too. It takes much longer to settle.", mood: "cry", trust: -6, h: { brave: -3 }, n: { love: -14 } }],
    tip: "Tantrums are normal from one to three. Keep your child safe, stay close and calm, and name the feeling. Talk about it when the storm is over." },
  { id: "peas", from: 1.3, to: 4, title: "Not the peas", spot: "high", pose: "chair", mood: "yuck", say: "The peas are on the floor. The whole face says no.", opts: [
    { t: "Eat some yourself, and try again another day", r: "One pea is touched. Then licked. That counts.", mood: "wonder", trust: 3, h: { food: 6 } },
    { t: "Say there is no leaving the table", r: "Everyone sits and sits. The peas win.", mood: "angry", trust: -3, h: { food: -4 } },
    { t: "Swap to chips every time", r: "Happy now. Chips are the only plan from here on.", mood: "smile", trust: 1, h: { food: -6 } }],
    tip: "A new food may need ten tries or more. You choose what is on the plate. Your child chooses how much to eat." },
  { id: "hit", from: 1.6, to: 3.4, title: "Pushing", spot: "rug", pose: "sit", mood: "angry", say: "A friend took the red block, and {n} pushed them over.", opts: [
    { t: "Hold the hands gently: “I won't let you push”", r: "“My block!” “You can say: my turn next.” It takes three tries, and then the block goes round.", mood: "calm", trust: 4, h: { kind: 6 } },
    { t: "Push back, to show how it feels", r: "That only teaches that big people push too.", mood: "cry", trust: -8, h: { kind: -6 } },
    { t: "Look away. They will sort it out", r: "They don't, not at this age. Both are in tears.", mood: "cry", trust: -1, h: { kind: -3 } }],
    tip: "Little children push because they have few words. Stop the hands kindly, say the words for them, and show what to do instead." },
  { id: "tablet", from: 1.7, to: 3.4, title: "More cartoon", spot: "rug", pose: "sit", mood: "fuss", say: "“More! More!” The video has ended and the tablet is being hugged.", opts: [
    { t: "Say goodbye to the tablet, and open a book together", r: "Some grumbling. Then a finger points: “Dog!”", mood: "wonder", trust: 3, h: { screens: 6, learn: 4 }, n: { play: 14 }, pose: "floor" },
    { t: "One more. And one more", r: "Quiet, but the eyes look glassy and bedtime will be late.", mood: "bored", trust: 0, h: { screens: -7, sleep: -4 } },
    { t: "Take it away without a word", r: "A big cry, because nobody saw it coming.", mood: "cry", trust: -3, h: { screens: 2 } }],
    tip: "No screens are advised before two, and an hour a day at most from two to five. Say when it will end before it starts." },
  { id: "wetpants", from: 2, to: 3.6, title: "A puddle", spot: "stand", pose: "shy", mood: "sad", say: "“Oh no. Wet.” The potty was just a bit too far away.", opts: [
    { t: "“That happens. Let's get dry trousers”", r: "“Next time I run!” Dry clothes on, and on with the day.", mood: "smile", trust: 5, h: { brave: 4 }, n: { extra: 60, clean: 10 }, pose: "stand" },
    { t: "Tell them off", r: "Now the potty feels scary, and there will be more puddles.", mood: "cry", trust: -6, h: { brave: -4 }, n: { extra: 50 } },
    { t: "Go back to nappies for good", r: "That's easier today. The learning waits.", mood: "calm", trust: 0, n: { extra: 60 } }],
    tip: "Accidents are part of learning. Stay cheerful, clean up together, and praise the trying." },
  { id: "dark", from: 2.9, to: 6, title: "Something in the dark", spot: "bed", pose: "back", mood: "wonder", say: "“There's something behind the curtain.”", opts: [
    { t: "Look together, then leave a small light on", r: "“It's only the curtain,” whispers {n}, holding your hand.", mood: "smile", trust: 6, h: { brave: 6, sleep: 3 } },
    { t: "“Don't be silly”", r: "No more is said. The covers are pulled up very high.", mood: "sad", trust: -4, h: { brave: -4 } },
    { t: "Let {n} stay up until midnight", r: "The fear is gone, and so is tomorrow's good mood.", mood: "sleepy", trust: 1, h: { sleep: -7 } }],
    tip: "Fear of the dark is common from three to six. Take it seriously, look together, and keep the bedtime routine." },
  // 4 to 11
  { id: "school1", from: 4.4, to: 5.6, title: "The first school day", spot: "stand", pose: "shy", mood: "fuss", say: "“What if nobody plays with me?”", opts: [
    { t: "“I felt that too. What could you say to someone?”", r: "“I could say: do you want to play tag?” The backpack goes on by itself.", mood: "proud", trust: 6, h: { brave: 7, kind: 2 }, pose: "stand" },
    { t: "“You'll be fine, off you go”", r: "“Okay…” It comes out very small.", mood: "sad", trust: -1, h: { brave: -1 } },
    { t: "Stay home today", r: "A cosy day. Tomorrow the gate looks even bigger.", mood: "calm", trust: 1, h: { brave: -5, learn: -3 } }],
    tip: "Before the first day, visit the school, practise the way there and talk about who can help. A short, cheerful goodbye works best.", keep: "the morning you walked me to school and I put my own bag on" },
  { id: "vase", from: 4, to: 8, title: "The broken bowl", spot: "stand", pose: "shy", mood: "sad", say: "“It fell. By itself.” There is a ball next to it.", opts: [
    { t: "“Thank you if you tell me what happened”", r: "“I kicked the ball inside. I'm sorry.” You sweep it up together.", mood: "calm", trust: 6, h: { kind: 5, brave: 4 } },
    { t: "“You're a liar”", r: "“I'm NOT!” Next time the truth will be hidden better.", mood: "angry", trust: -6, h: { kind: -2 }, pose: "crossArms" },
    { t: "Say nothing about it", r: "{n} looks at the pieces, then at you, all evening.", mood: "sad", trust: -1 }],
    tip: "Children tell the truth more when it is safe to. Talk about what happened, not about what kind of child they are." },
  { id: "tooth", from: 5.5, to: 7.6, title: "A wobbly tooth", spot: "stand", pose: "stand", mood: "laugh", say: "“It came out! Look, look! There's a hole!”", opts: [
    { t: "Admire the gap and take a photo", r: "“I can put my tongue in it!” This will be told to everyone.", mood: "laugh", trust: 5, h: { brave: 3 }, n: { love: 20 }, pose: "cheer" },
    { t: "“Good. Have you brushed the rest?”", r: "“…Yes.” The gap is brushed as well.", mood: "calm", trust: 1, h: { tidy: 5 } },
    { t: "“Not now, I'm busy”", r: "The tooth goes into a pocket.", mood: "sad", trust: -4, n: { love: -12 } }],
    tip: "Milk teeth start to fall out at about six. New teeth need care from the first day: brush twice a day, and help until at least eight.", keep: "how you cheered when my first tooth came out" },
  { id: "lost", from: 5, to: 9, title: "Losing a game", spot: "rug", pose: "floor", mood: "angry", say: "“You cheated! I'm never playing again!”", opts: [
    { t: "“Losing stings. Want a minute, or a rematch?”", r: "A long breath. “…Rematch.”", mood: "smile", trust: 4, h: { kind: 5, brave: 3 }, n: { play: 14 } },
    { t: "Always let {n} win from now on", r: "Cheers! But friends at school won't do that.", mood: "laugh", trust: 1, h: { kind: -4 } },
    { t: "“Don't be a bad loser”", r: "The board is upside down now.", mood: "angry", trust: -4 }],
    tip: "Learning to lose takes years. Name the feeling, give a little time, and show how you lose yourself." },
  { id: "chores", from: 6, to: 11, title: "Whose job is it?", spot: "stand", pose: "crossArms", mood: "bored", say: "“Why do I have to set the table? That's not fair.”", opts: [
    { t: "“Everyone here does something. Which job would you pick?”", r: "“…Feeding the plants. And I want a list on the fridge.”", mood: "smile", trust: 4, h: { tidy: 8, kind: 3 }, pose: "stand" },
    { t: "Pay for every little thing", r: "“How much for picking up one sock?”", mood: "smile", trust: 0, h: { tidy: 1, kind: -3 } },
    { t: "Do it yourself, it's quicker", r: "It is quicker. And it will be your job for ten years.", mood: "calm", trust: 0, h: { tidy: -7 } }],
    tip: "Small regular jobs teach children that they matter at home. Let them choose, show them once, and don't do it over again." },
  { id: "limit", from: 6, to: 11.6, title: "Five more minutes", spot: "rug", pose: "floor", mood: "bored", say: "“Five more minutes! I'm in the middle of a level!”", opts: [
    { t: "“Finish the level, then we go outside”", r: "“Deal.” The level ends, and the screen goes dark without a fight.", mood: "smile", trust: 4, h: { screens: 7, active: 4 } },
    { t: "Pull out the plug", r: "“MUM! DAD! I hadn't SAVED!” The door bangs.", mood: "angry", trust: -5, h: { screens: 3 }, pose: "stand" },
    { t: "Forget about it until ten at night", r: "The level was easy. Getting up tomorrow won't be.", mood: "sleepy", trust: 1, h: { screens: -8, sleep: -6, active: -3 } }],
    tip: "Up to two hours a day of screens for fun is advised from five to seventeen. Agree on the end before it starts, and keep bedrooms screen free at night." },
  { id: "tease", from: 6, to: 11.6, title: "Something at school", spot: "chairside", pose: "chair", mood: "sad", say: "“They laugh when I read out loud. Every day.”", opts: [
    { t: "Listen to all of it, then plan together", r: "“Can you come and talk to the teacher with me?” The shoulders come down a little.", mood: "calm", trust: 8, h: { brave: 6, kind: 2 }, n: { love: 26 } },
    { t: "“Just ignore them”", r: "“I tried that.” Nothing more is said.", mood: "sad", trust: -4, h: { brave: -3 } },
    { t: "“Then laugh at them too”", r: "The next day two children are crying instead of one.", mood: "angry", trust: -1, h: { kind: -6 } }],
    tip: "If your child is bullied, listen first, say that it is not their fault, write down what happened, and go to the school together.", keep: "that you came to school with me when the reading got hard" },
  { id: "homework", from: 7, to: 11.6, title: "The maths sheet", spot: "desk", pose: "desk", mood: "angry", say: "“I can't do it. I'm just stupid at maths.”", opts: [
    { t: "“You can't do it yet. Show me where it gets hard”", r: "“This one. Oh. Oh wait.” The pencil starts to move.", mood: "proud", trust: 5, h: { learn: 8, brave: 3 }, n: { extra: 22 } },
    { t: "Do the sheet yourself", r: "Ten out of ten. On Friday there is a test.", mood: "smile", trust: 0, h: { learn: -7 }, n: { extra: 20 } },
    { t: "“You're just lazy”", r: "The sheet is a paper ball now.", mood: "sad", trust: -6, h: { learn: -5 } }],
    tip: "Praise the effort and the way it was done, not how clever your child is. The small word yet makes a big difference." },
  { id: "leftout", from: 7, to: 11.6, title: "Not invited", spot: "stand", pose: "stand", mood: "sad", say: "“Everyone's going to the party. Not me.”", opts: [
    { t: "“That really hurts.” Then sit down together", r: "After a while: “Can Sam come here on Saturday?”", mood: "calm", trust: 6, h: { kind: 3, brave: 3 }, n: { love: 24 } },
    { t: "Ring the other parents and complain", r: "“You did WHAT?”", mood: "angry", trust: -5 },
    { t: "Buy something nice instead", r: "A new toy. The sad face comes back at bedtime.", mood: "sad", trust: 0, h: { kind: -1 } }],
    tip: "You don't have to fix every hurt. Being heard helps most. After that, plan one good thing with one good friend." },
  { id: "stranger", from: 8, to: 12, title: "A message in the game", spot: "chairside", pose: "phone", mood: "wonder", say: "“Someone in my game wants to know which school I go to.”", opts: [
    { t: "“Great that you told me. Let's block them together”", r: "“So I never say my school, my street or my real name.” Exactly.", mood: "proud", trust: 8, h: { brave: 5, screens: 5 } },
    { t: "Take the game away for good", r: "“Then I won't tell you next time.”", mood: "angry", trust: -7, h: { screens: 1 } },
    { t: "“It's probably fine”", r: "It might not be. {n} looks at you, not sure.", mood: "fuss", trust: -4, h: { screens: -4 } }],
    tip: "Teach three rules: never share your name, school or address online, never meet someone from the internet alone, and always tell a grown-up. Never punish the telling." },
  { id: "money", from: 7, to: 11.6, title: "Pocket money", spot: "stand", pose: "stand", mood: "smile", say: "“I've saved for five weeks. Can I buy all the slime in the shop?”", opts: [
    { t: "“It's your money. Want to sleep on it one night?”", r: "In the morning: “I'll buy ONE slime and keep the rest.”", mood: "proud", trust: 5, h: { learn: 4, tidy: 3 } },
    { t: "“No. That's a waste”", r: "“Then why is it my money?”", mood: "angry", trust: -3 },
    { t: "Pay for the slime yourself", r: "Slime for everyone! The piggy bank learned nothing.", mood: "laugh", trust: 1, h: { learn: -3 } }],
    tip: "Pocket money works best when it is small, regular and really theirs. Little mistakes now are cheap lessons." },
  { id: "alone", from: 9, to: 11.6, title: "To the shop alone", spot: "stand", pose: "stand", mood: "wonder", say: "“Can I go to the corner shop by myself?”", opts: [
    { t: "Walk it together once, then let {n} show you", r: "Look right, look left, look right again. The next day: bread, and the right change.", mood: "proud", trust: 7, h: { brave: 8 }, n: { play: 14 } },
    { t: "“Not until you're sixteen”", r: "“Everyone else is allowed.”", mood: "bored", trust: -4, h: { brave: -5 } },
    { t: "“Sure, bye!”", r: "{n} is back soon, a bit pale. The big road was very busy.", mood: "fuss", trust: -1, h: { brave: -1 } }],
    tip: "Freedom grows in small steps: do it together, watch from behind, then let go. Practise roads side by side until about ten.", keep: "the first time I bought the bread all by myself" },
  { id: "helped", from: 5, to: 11, title: "Something kind", spot: "stand", pose: "stand", mood: "proud", say: "“A new girl was alone at lunch. I sat with her.”", opts: [
    { t: "“How do you think she felt then?”", r: "“Better. She has a rabbit!” You can see it settle in.", mood: "smile", trust: 5, h: { kind: 9 } },
    { t: "Give a sticker", r: "“Do I get one every time?”", mood: "smile", trust: 2, h: { kind: 2 } },
    { t: "“Hm? Nice”, and look at your phone", r: "{n} waits a moment, then goes.", mood: "sad", trust: -4, h: { kind: -2 } }],
    tip: "Children grow kind when somebody notices. Say what you saw, and ask how it felt for the other person." },
  // 12 to 18
  { id: "high", from: 11.9, to: 13, title: "New school, new everything", spot: "chairside", pose: "chair", mood: "bored", say: "“It was fine.”", opts: [
    { t: "Make toast and don't ask anything", r: "Four minutes later: “So there's this one teacher…” It all comes out.", mood: "talk", trust: 6, n: { love: 26, food: 14 } },
    { t: "Ask twelve questions", r: "“Can I go now?”", mood: "bored", trust: -2 },
    { t: "Ring the school to check", r: "“Please never do that again.”", mood: "angry", trust: -5 }],
    tip: "Teenagers talk best sideways: in the car, over food, while you do something else. Be around, and be easy to talk to." },
  { id: "door", from: 12, to: 15.5, title: "The door", spot: "stand", pose: "crossArms", mood: "angry", say: "“You never understand ANYTHING!” And the door.", opts: [
    { t: "Wait an hour, knock, and listen", r: "“Sorry. It wasn't really about you.” There is room on the bed to sit.", mood: "sad", trust: 7, h: { kind: 3 }, n: { love: 28 } },
    { t: "Shout back through the door", r: "Now you both have sore throats, and no one has said what is wrong.", mood: "angry", trust: -6 },
    { t: "Take the door off", r: "It goes very quiet in the house, for days.", mood: "sad", trust: -10 }],
    tip: "Wait until everyone is calm. Listen before you talk, speak about what happened and not about the person, and put it right afterwards." },
  { id: "night", from: 12, to: 16.6, title: "A light at midnight", spot: "chairside", pose: "phone", mood: "sleepy", say: "It's late, and there is a blue glow under the door.", opts: [
    { t: "Agree that all phones, yours too, sleep in the kitchen", r: "“Yours too? Really?” “Really.” “…Okay.”", mood: "smile", trust: 5, h: { screens: 9, sleep: 9 } },
    { t: "Take the phone for a month", r: "“That's my whole LIFE!”", mood: "angry", trust: -6, h: { screens: 3, sleep: 3 } },
    { t: "Close the door quietly", r: "Tomorrow at seven there will be nobody in there who can speak.", mood: "sleepy", trust: 0, h: { screens: -8, sleep: -9 } }],
    tip: "Teenagers need eight to ten hours of sleep. Charging every phone outside the bedroom helps more than any rule about hours." },
  { id: "strange", from: 11.9, to: 14, title: "Everything is changing", spot: "chairside", pose: "chair", mood: "sad", say: "“I don't look like me any more. Everyone else looks normal.”", opts: [
    { t: "“Everyone feels that way. Mine started with my huge feet”", r: "A snort. “How huge?” Then come the real questions, and you answer them.", mood: "laugh", trust: 7, h: { brave: 4 }, n: { love: 24 } },
    { t: "Leave a book on the desk", r: "It's gone the next day. Nobody says a word, and that's all right too.", mood: "calm", trust: 2, h: { learn: 3 } },
    { t: "Make a joke at dinner", r: "{n} puts the fork down and leaves.", mood: "sad", trust: -8 }],
    tip: "Growing up comes at a different time for everyone. Tell your child what to expect early, answer plainly, and never tease." },
  { id: "privacy", from: 12.4, to: 16, title: "Knock first", spot: "stand", pose: "crossArms", mood: "angry", say: "“Did you read my notebook?”", opts: [
    { t: "“No. And I'll always knock”", r: "“Okay. Good.” After a while: “You can come in, though.”", mood: "calm", trust: 7 },
    { t: "“It's my house”", r: "The notebook is never seen again. Nor is much else.", mood: "angry", trust: -8 },
    { t: "Say that you were worried, and ask", r: "“You could have just asked.” “I'm asking now.”", mood: "talk", trust: 4 }],
    tip: "Privacy is part of growing up. Step in only when you fear for their safety, and then say so openly." },
  { id: "group", from: 12, to: 16, title: "The group chat", spot: "chairside", pose: "phone", mood: "sad", say: "“They made a chat about a boy in our class. It's really mean. I'm in it.”", opts: [
    { t: "“What would you want somebody to do, if it were you?”", r: "{n} thinks. Then writes to the boy, leaves the chat, and tells the teacher.", mood: "proud", trust: 7, h: { kind: 9, brave: 5 } },
    { t: "“Stay out of it”", r: "The phone keeps buzzing. {n} keeps looking at it.", mood: "sad", trust: -2, h: { kind: -4 } },
    { t: "Call the other parents at once", r: "It stops. But {n} wishes you had planned it together.", mood: "fuss", trust: -1, h: { kind: 2 } }],
    tip: "If something online is cruel: don't join in, keep a copy, tell an adult you trust, and stand by the person it hurts.", keep: "that you helped me stand up for the boy in my class" },
  { id: "photo", from: 12, to: 16.6, title: "That baby photo", spot: "stand", pose: "crossArms", mood: "angry", say: "“You posted my BABY photo? People at school have seen it!”", opts: [
    { t: "Take it down, say sorry, and always ask from now on", r: "“Thanks. That one with the duck is okay, though.”", mood: "smile", trust: 8, h: { kind: 3 } },
    { t: "“But you were so cute!”", r: "“That's not the POINT.”", mood: "angry", trust: -5 },
    { t: "“It's my page”", r: "Remember this one when you want to talk about {n}'s own posts.", mood: "sad", trust: -7, h: { screens: -4 } }],
    tip: "Ask before you share a picture of your child. It is their face, and it teaches them to ask others too." },
  { id: "spots", from: 12.4, to: 16, title: "In the mirror", spot: "stand", pose: "shy", mood: "sad", say: "“I'm not going to school with this face.”", opts: [
    { t: "Get a gentle cleanser, and offer the doctor if it stays", r: "“Did you have them too?” “On my nose. On picture day.” A small smile.", mood: "smile", trust: 6, h: { tidy: 5 }, n: { clean: 24 } },
    { t: "“Nobody will notice”", r: "“You noticed.”", mood: "sad", trust: -3 },
    { t: "“That's from all the chocolate”", r: "It isn't, mostly. And it didn't help.", mood: "angry", trust: -4 }],
    tip: "Nearly every teenager gets spots. Wash gently twice a day, don't squeeze, and see a doctor if they hurt or stay." },
  { id: "marks", from: 13, to: 16.8, title: "A bad mark", spot: "desk", pose: "desk", mood: "sad", say: "“I failed the science test. Go on. Say it.”", opts: [
    { t: "“That's one test. What got in the way?”", r: "“I didn't get it, and I didn't dare to ask.” You make a plan for Tuesdays.", mood: "calm", trust: 7, h: { learn: 8, brave: 3 }, n: { extra: 18 } },
    { t: "Ground {n} for two weeks", r: "Two weeks of staring at the wall. The science is still not clear.", mood: "angry", trust: -6, h: { learn: -2 } },
    { t: "“Science doesn't matter anyway”", r: "“…I actually wanted to be a vet.”", mood: "sad", trust: -2, h: { learn: -5 } }],
    tip: "Ask what got in the way before you talk about what comes next. Help with the plan, and leave the work to them." },
  { id: "vape", from: 13.4, to: 17, title: "Behind the gym", spot: "chairside", pose: "chair", mood: "fuss", say: "“Some people were vaping behind the gym. They offered me one.”", opts: [
    { t: "“Thanks for telling me. What did you say?”", r: "“That I've got training. It worked!” You think of two more good excuses together.", mood: "smile", trust: 9, h: { brave: 7, active: 3 } },
    { t: "“You're never seeing those people again!”", r: "“This is why I don't tell you things.”", mood: "angry", trust: -8 },
    { t: "Search the backpack", r: "There is nothing in it. {n} is standing in the doorway.", mood: "sad", trust: -10 }],
    tip: "Keep calm when a teenager tells you something risky, or it will be the last time. Practise ways to say no, and promise to fetch them from anywhere." },
  { id: "party", from: 14.4, to: 17.4, title: "Home by when?", spot: "stand", pose: "stand", mood: "talk", say: "“Everybody can stay until one. Can I?”", opts: [
    { t: "“Eleven. And if anything feels wrong, I'll fetch you, no questions”", r: "“Half past?” “Eleven.” At five to eleven a key turns in the door.", mood: "smile", trust: 7, h: { brave: 3, sleep: 2 } },
    { t: "“You're not going, and that's final”", r: "Later the window is open, and the bed is empty for an hour.", mood: "angry", trust: -8 },
    { t: "“Whatever, have fun”", r: "It gets very late. {n} would have liked a reason to leave.", mood: "sleepy", trust: -3, h: { sleep: -6 } }],
    tip: "Give a clear time and a clear reason, and be open to a small deal. Stay firm on safety: who, where, and how they get home." },
  { id: "low", from: 13.4, to: 18, title: "Not feeling right", spot: "bed", pose: "back", mood: "sad", say: "“I don't know what's wrong. I'm just tired of everything lately.”", opts: [
    { t: "Sit down, listen, and suggest talking to a doctor together", r: "“Would you come with me?” “Of course.” Something in the room gets lighter.", mood: "calm", trust: 10, h: { brave: 6, sleep: 3 }, n: { love: 34 } },
    { t: "“Everybody has bad days. Cheer up”", r: "“Yeah. Sure.” The face turns to the wall.", mood: "sad", trust: -7 },
    { t: "Say nothing, but bring soup", r: "The soup is eaten. That was a start. Ask tomorrow.", mood: "calm", trust: 3, n: { food: 18, love: 14 } }],
    tip: "If a low mood lasts two weeks, or worries you at all, don't wait. Talk to a doctor, the school, or a helpline for young people. Asking is brave.", keep: "the evening you just sat with me" },
  { id: "job", from: 15, to: 17.6, title: "The first job", spot: "stand", pose: "stand", mood: "proud", say: "“The bakery wants me on Saturdays! They'll pay me!”", opts: [
    { t: "Celebrate, then look at the week together", r: "Saturdays yes, exam weeks no. The bakery agrees.", mood: "laugh", trust: 6, h: { tidy: 6, brave: 5 } },
    { t: "“School comes first. No”", r: "“You always say I should be responsible!”", mood: "angry", trust: -5 },
    { t: "“Take more hours!”", r: "By spring there are dark rings, and the homework is thin.", mood: "sleepy", trust: 1, h: { learn: -6, sleep: -5 } }],
    tip: "A small job teaches a lot: time, money and people. Keep an eye on sleep and school, and write down the hours." },
  { id: "drive", from: 16, to: 18, title: "Behind the wheel", spot: "stand", pose: "stand", mood: "wonder", say: "“Can we practise driving on Sunday? Please?”", opts: [
    { t: "“Yes. Phone in the back, and we start in the empty car park”", r: "It stalls four times. The fifth time it glides.", mood: "laugh", trust: 7, h: { brave: 7 } },
    { t: "Grip the seat and shout at every turn", r: "“You're making me nervous!” You are.", mood: "angry", trust: -4, h: { brave: -4 } },
    { t: "“Let your friends teach you”", r: "That's not a good idea, and {n} knows it too.", mood: "fuss", trust: -4 }],
    tip: "Many calm hours of practice make young drivers safer. Always belts, never a phone, never tired, and call for a lift any time." },
  { id: "next", from: 16.8, to: 18, title: "What comes next", spot: "chairside", pose: "chair", mood: "fuss", say: "“Everyone knows what they want to be. I don't.”", opts: [
    { t: "“What makes you forget the time?”", r: "{n} starts to talk. It gets dark outside, and neither of you puts the lamp on.", mood: "talk", trust: 8, h: { brave: 4, learn: 4 }, n: { love: 30 } },
    { t: "“You should be a doctor”", r: "“That's what YOU want.”", mood: "angry", trust: -4 },
    { t: "“You'd better decide soon”", r: "“I KNOW.”", mood: "sad", trust: -5 }],
    tip: "Nobody has to know at seventeen. Ask what they enjoy, let them try things, and trust them to find the next step." },
];
export const talkOf = (id: string | null) => TALKS.find((t) => t.id === id);

/** Small talk, when nothing is waiting: what they say depends on how much they trust you. */
export function chat(age: number, trust: number, r: () => number): string {
  const pick = (a: string[]) => a[Math.floor(r() * a.length)]!;
  if (age < 5) return pick(["“Why is the moon out in the day?”", "“I dreamed about a digger.”", "“You're my best one.”", "“When I'm big, you can be little.”", "“Do worms have mums?”"]);
  if (age < 12) return trust > 45
    ? pick(["“Did you know octopuses have three hearts?”", "“Can I tell you a secret? I like maths now.”", "“When I grow up I'll live next door.”", "“Today was a good day. A nine.”", "“We're building a hut at school. I'm the boss of sticks.”"])
    : pick(["“School was okay.”", "“Nothing happened.”", "“Can I go and play?”"]);
  return trust > 62
    ? pick(["“You're actually okay, you know that?”", "“I had this idea for a song. Want to hear it?”", "“Can we do that walk again on Sunday?”", "“I was scared of the talk today. But I did it.”", "“Don't laugh. I want to learn to cook.”"])
    : trust > 38
      ? pick(["“It was fine. Bit boring.”", "“Maybe later, okay?”", "“Can I have a lift on Friday?”"])
      : pick(["“Fine.”", "“Whatever.”", "“Can you close the door?”"]);
}
