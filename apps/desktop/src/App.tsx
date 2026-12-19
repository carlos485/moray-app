import { es } from './i18n/es';

export default function App() {
  return (
    <main className="flex h-screen flex-col items-center justify-center gap-2 bg-bg text-fg">
      <h1 className="text-2xl font-semibold">{es.app.name}</h1>
      <p className="text-fg-muted">{es.app.tagline}</p>
    </main>
  );
}
