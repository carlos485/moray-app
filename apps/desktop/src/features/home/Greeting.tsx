import { nameFromEmail } from '../../core/format/person-name';
import { es } from '../../i18n/es';
import { useAuth, useOptionalAuthStore } from '../../state/auth-context';

function GreetingText({ name }: { name: string | null }) {
  return <>{name ? es.home.greeting(name) : es.home.greetingAnonymous}</>;
}

function SignedInGreeting() {
  const email = useAuth((state) => state.session?.email);
  return <GreetingText name={nameFromEmail(email)} />;
}

/** «Hola, Carlos» when there is an account, and a plain «Hola» when the shell runs without one. */
export function Greeting() {
  return useOptionalAuthStore() ? <SignedInGreeting /> : <GreetingText name={null} />;
}
