import { Race } from "./race";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-16 font-sans sm:px-8">
      <header className="flex flex-col gap-3">
        <p className="font-mono text-sm text-zinc-500">Next.js 16.5 · experimental.goRoutes</p>
        <h1 className="text-3xl font-semibold tracking-tight">route.ts vs route.go</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          The same CRUD API on Postgres, written twice in one Next.js app: TypeScript with Drizzle (plus a raw-SQL
          control) and Go with pgx. Each run fires the requests from your browser, 6 at a time.
        </p>
      </header>
      <Race />
      <p className="text-sm text-zinc-500">
        Browser numbers are a demo. The real benchmark is <code className="font-mono">node bench/run.mjs</code>.
      </p>
    </main>
  );
}
