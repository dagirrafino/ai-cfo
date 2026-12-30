import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'Where your data is stored, what leaves your device and how to remove it.',
};

const SECTIONS: [string, string[]][] = [
  [
    'Where your data is',
    [
      'Your transactions, balances, scenarios and questions are stored in your own browser, on your own device. The app has no database and no accounts, and there is no server that receives your files.',
      'Anyone who can use your browser profile can open the app and see your numbers. On a shared computer, delete your data when you are done.',
    ],
  ],
  [
    'What leaves your device',
    [
      'By default, nothing you enter. The website is hosted by Vercel, which sees ordinary web traffic such as your IP address when it sends you the pages.',
      'If you add your own Anthropic API key in Settings, your questions, your company name and the transactions or totals needed to answer go from your browser straight to Anthropic. This is off until you add a key, and stops when you remove it.',
      'The site tells your browser to block connections to any other address.',
    ],
  ],
  ['What is not here', ['No analytics, no advertising, no tracking cookies.']],
  [
    'Keeping and deleting it',
    [
      'Your data is lost if you clear your browsing data. Safari may also clear it when you have not opened the site for a week. Download a backup in Settings now and then. The backup is a readable file, so keep it somewhere private.',
      'Delete all data in Settings removes everything at once. There is no copy to ask for.',
    ],
  ],
  [
    'Advice',
    [
      'AI CFO does calculations on the data you give it. It is not a bookkeeper, tax adviser or auditor, and a forecast is not a promise.',
    ],
  ],
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 pb-16 pt-10 sm:px-8">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Privacy</h1>
      {SECTIONS.map(([title, paragraphs]) => (
        <section key={title} className="mt-10">
          <h2 className="text-xl font-semibold">{title}</h2>
          {paragraphs.map((p) => (
            <p key={p} className="text-muted-foreground mt-3 text-[17px] leading-relaxed">
              {p}
            </p>
          ))}
        </section>
      ))}
      <p className="text-muted-foreground mt-10 text-[17px]">
        Questions:{' '}
        <a
          href="mailto:contact.serafino@proton.me"
          className="text-primary font-medium underline underline-offset-4"
        >
          contact.serafino@proton.me
        </a>
      </p>
    </main>
  );
}
