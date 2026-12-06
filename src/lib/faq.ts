// Common questions the on-device chat answers straight from the recorded profile, so a tiny model never has to
// guess a fact. Only fields that are recorded get an entry; nothing here is invented.
import type { Person } from './data.tsx';
import { usd } from './format.ts';

export type Faq = { questions: string[]; answer: string };

export function profileFaq(p: Pick<Person, 'age' | 'residence' | 'citizenship' | 'main_source' | 'net_worth_usd' | 'as_of' | 'rank'>): Faq[] {
  const faq: Faq[] = [];
  if (p.age) faq.push({ questions: ['How old are you?', 'What is your age?', 'When were you born?'], answer: `I'm ${p.age}.` });
  if (p.residence) faq.push({ questions: ['Where do you live?', 'Where is your home?', 'Where are you based?'], answer: `I live in ${p.residence}.` });
  if (p.citizenship)
    faq.push({ questions: ['What is your nationality?', 'Which country are you a citizen of?', 'What passport do you have?'], answer: `I'm a citizen of ${p.citizenship}.` });
  if (p.main_source)
    faq.push({
      questions: ['How did you make your money?', 'What is the source of your wealth?', 'How did you get rich?', 'Where does your fortune come from?'],
      answer: `Mostly through ${p.main_source}.`,
    });
  if (p.net_worth_usd != null && p.as_of) {
    const date = new Date(p.as_of).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    faq.push({
      questions: ['How much are you worth?', 'What is your net worth?', 'How rich are you?', 'How much money do you have?'],
      answer: `Wealthline's recorded estimate for me is ${usd(p.net_worth_usd)} as of ${date}. It's an estimate, not a live figure.`,
    });
  }
  if (p.rank)
    faq.push({ questions: ['What is your rank?', 'Where do you rank on the list?', 'Are you the richest person?'], answer: `I'm number ${p.rank} in Wealthline's rankings.` });
  return faq;
}

/** The answer whose question is closest to what was asked, only when the match is clearly the same question.
 * 0.7 from a MiniLM test (Dec 6): paraphrases like "how old r u" scored 0.71 to 0.85, other questions 0.65 at most. */
export function bestAnswer(asked: number[], faq: Faq[], vectors: number[][][], min = 0.7) {
  let best: string | null = null;
  let top = min;
  faq.forEach((f, i) =>
    vectors[i].forEach((v) => {
      const s = cosine(asked, v);
      if (s >= top) [top, best] = [s, f.answer];
    }),
  );
  return best;
}

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na * nb) || 1);
}
