import { describe, expect, it } from 'vitest';
import { BLOCK_AT, QUARANTINE_AT, WEIGHTS, isMeaningless, isMostlyRandom, scoreSubmission } from '@/lib/spam/detect';

const human = { elapsedMs: 45_000 };

describe('legitimate visitors are never held or rejected', () => {
  const names = [
    'Nguyễn Thị Ánh Tuyết', 'Grzegorz Brzęczyszczykiewicz', 'Krzysztof Szczęsny', 'Đorđe Srbljanović', 'Hrvoje Krk',
    'Søren Kjærgård', 'Þórður Guðjónsson', 'Ágnes Szentgyörgyi', 'Siobhán O’Shaughnessy', 'Wolfgang Schwarzschild',
    'Karl-Theodor von und zu Hirschsprung', 'Shqipe Gjergji', 'Qëndrim Xhaka', 'Xhevahire Dushku', 'Ng', 'Wu Qiuxia',
    'Zhang Xiuying', 'Mphephu Ramabulana', 'Nkosazana Dlamini-Zuma', 'İbrahim Yıldız', 'Jean-François Lefèvre',
    'José María Aznárez', '李小龙', '김민수', 'さくら 田中', 'محمد عبد الله', 'Владимир Кузнецов', 'Ελένη Παπαδοπούλου',
    'अनिल कुमार', 'שרה כהן', 'Artan Ajredini', 'DeShawn McDonald', 'Bartholomew Featherstonehaugh', 'Txomin Etxeberria',
    'Vlk Čtvrtníček', 'Schmidts Schwartzkopf',
  ];
  it.each(names)('name: %s', (name) => {
    expect(scoreSubmission({ ...human, name, message: 'Please call me.' })).toEqual({ score: 0, reasons: [] });
  });

  const messages = [
    'Hi', 'Call me back please', 'Preis?', '价格是多少？', 'お見積もりをお願いします。', 'مرحبا، أريد معرفة المزيد عن خدماتكم.',
    'Guten Tag, wir suchen Unterstützung bei der Rechtsschutzversicherung und Geschäftsführungsprozessen (Angstschweiß inklusive).',
    'Përshëndetje, dëshirojmë të diskutojmë për një projekt të ri në Prishtinë.',
    'Dzień dobry, szukamy partnera do wdrożenia chmury w przedsiębiorstwie produkcyjnym.',
    'Здравствуйте! Нам нужна миграция в Azure.',
    'We get error 0x80070005 on a3f9c2e8b7d14056 when deploying AKS via GitHubActionsRunnerController, can you help?',
    'Role: CTO', 'Role: VP Eng\n\nWe run PostgreSQL, GraphQL, k8s, MSSQL2019 and S4HANA.',
    'Our site is https://example.ch and the old one https://example.com — we need a redesign.',
    'My work: https://github.com/a https://www.linkedin.com/in/b https://gitlab.com/c https://dribbble.com/d https://me.dev',
    'Can you help us improve our SEO audit and website traffic dashboards?',
  ];
  it.each(messages)('message: %s', (message) => {
    expect(scoreSubmission({ ...human, name: 'Jane Smith', message }).score).toBeLessThan(QUARANTINE_AT);
  });

  it.each(['MyCompanyNameGmbH', 'Zürcher Kantonalbank', 'ÖBB Personenverkehr AG', 'PwC', 'xAI', 'KfW', 'Rhythm & Lynx Ltd', 'SRF', 'BKW Energie AG'])('company: %s', (company) => {
    expect(scoreSubmission({ ...human, name: 'Jane Smith', other: [company], message: '' }).score).toBe(0);
  });

  it('a quick autofill, an old cached page or one resend is not enough to be held', () => {
    expect(scoreSubmission({ name: 'Jane Smith', elapsedMs: 900 }).score).toBeLessThan(QUARANTINE_AT);
    expect(scoreSubmission({ name: 'Jane Smith' }).score).toBeLessThan(QUARANTINE_AT);
    expect(scoreSubmission({ ...human, name: 'Jane Smith', timesSeen: 2 }).score).toBeLessThan(QUARANTINE_AT);
  });
});

describe('no single signal rejects anyone', () => {
  it('every weight stays below the block threshold', () => {
    for (const weight of Object.values(WEIGHTS)) expect(weight).toBeLessThan(BLOCK_AT);
  });
  it('a filled trap field alone is held for review, not rejected', () => {
    const { score } = scoreSubmission({ ...human, name: 'Jane Smith', message: 'We need help with Azure.', honeypot: 'x' });
    expect(score).toBeGreaterThanOrEqual(QUARANTINE_AT);
    expect(score).toBeLessThan(BLOCK_AT);
  });
});

describe('spam', () => {
  it.each(['OlHrcuPRYXJuTsaQkJK', 'zYkQhXlTmOaPwVb', 'hGfkQwErTzxCv', 'xqzvkjwpfh', 'asdfghjkl', 'k3J9x2Lq8Zp1', 'WpQxRvBnTkLmZ'])(
    'random sequence: %s', (text) => expect(isMostlyRandom(text)).toBe(true));

  it.each(['12345678', '.......', 'aaaaaaaaa', 'test test test test test test', '!!! ???'])(
    'meaningless: %s', (text) => expect(isMeaningless(text)).toBe(true));

  it('random name and message together are held; a fast one with a random company too is blocked', () => {
    const base = { name: 'OlHrcuPRYXJuTsaQkJK', message: 'zYkQhXlTmOaPwVb' };
    const held = scoreSubmission({ ...human, ...base });
    expect(held.score).toBeGreaterThanOrEqual(QUARANTINE_AT);
    expect(held.score).toBeLessThan(BLOCK_AT);
    expect(scoreSubmission({ ...base, other: ['WpQxRvBnTkLmZ'], elapsedMs: 400 }).score).toBeGreaterThanOrEqual(BLOCK_AT);
  });

  it('promotional links are held', () => {
    const message = 'Buy backlinks! http://a.ru http://b.ru http://c.ru';
    expect(scoreSubmission({ ...human, name: 'SEO Team', message }).score).toBeGreaterThanOrEqual(QUARANTINE_AT);
  });

  it('markup spam with many links, sent instantly, is blocked', () => {
    const message = `<a href="http://x.ru">casino</a> ${'http://spam.ru '.repeat(8)}`;
    expect(scoreSubmission({ name: 'Bob', message, elapsedMs: 100 }).score).toBeGreaterThanOrEqual(BLOCK_AT);
  });

  it('handles hostile input quickly', () => {
    const start = Date.now();
    for (const text of ['a'.repeat(20_000), 'http://'.repeat(3000), '@a'.repeat(10_000), 'szcz'.repeat(5000), '<a '.repeat(6000)]) {
      scoreSubmission({ name: text, message: text, other: [text] });
    }
    expect(Date.now() - start).toBeLessThan(1500);
  });
});
