import AuthGate from './AuthGate';
import Quiz from './Quiz';
export default function PracticePage() {
  return <AuthGate>{() => <Quiz />}</AuthGate>;
}
