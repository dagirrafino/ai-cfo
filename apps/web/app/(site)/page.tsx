import Link from 'next/link';
import { AskDemo, HireDemo, Preview } from '@/components/marketing/demos';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20">
        <h1 className="max-w-3xl text-[2.75rem] font-semibold leading-[1.05] tracking-tight sm:text-7xl">
          Know how long your money lasts
        </h1>
        <p className="text-muted-foreground mt-6 max-w-xl text-lg">
          Drop in a bank statement. AI CFO works out your runway, burn and profit, and answers
          questions about them. Free, without an account, on your own device.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/start">Start with your numbers</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/start?example">Try an example company</Link>
          </Button>
        </div>
        <div className="mt-14">
          <Preview />
        </div>
      </section>

      <section className="bg-card border-y">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ask it something</h2>
            <p className="text-muted-foreground mt-4 max-w-md text-lg">
              Answers are calculated from the transactions, not guessed. Each one links to the
              payments behind it, so you can check it yourself.
            </p>
          </div>
          <AskDemo />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-20">
        <HireDemo />
        <div className="lg:order-first">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Try a plan before you commit
          </h2>
          <p className="text-muted-foreground mt-4 max-w-md text-lg">
            A hire, a price change, losing your biggest client. See what each does to your runway.
            Then write down what you expect from a decision, and compare it with your real numbers
            later.
          </p>
        </div>
      </section>

      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Your bank statement stays with you
          </h2>
          <p className="text-ink-muted mt-4 max-w-2xl text-lg">
            Files are read and stored in your browser. There is no server that receives them.
            Nothing leaves your device unless you connect a language model yourself, and that is off
            by default.
          </p>
          <dl className="mt-12 grid gap-x-12 gap-y-8 sm:grid-cols-3">
            {[
              [
                'Reads exports from most banks',
                'CSV files with English, Dutch, German or Indonesian column names, or any table with a date, a description and an amount.',
              ],
              [
                'Leaves out what isn’t income',
                'Investments, loans and transfers between your own accounts change your balance, but never your revenue or burn.',
              ],
              [
                'Keeps up with your statements',
                'Import overlapping periods without counting anything twice, and see if the balance still adds up.',
              ],
            ].map(([title, text]) => (
              <div key={title}>
                <dt className="font-semibold">{title}</dt>
                <dd className="text-ink-muted mt-2 text-[15px]">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </main>
  );
}
