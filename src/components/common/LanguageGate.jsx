import { useState } from 'react';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import { applyLanguage, chosenLang } from '@/lib/i18n';

// Asked once per app session; a reload in the same tab keeps the choice.
const LanguageGate = ({ children }) => {
  const [ready, setReady] = useState(() => chosenLang() !== null);
  const [busy, setBusy] = useState(false);

  if (ready) return children;

  const pick = (lang) => {
    setBusy(true);
    // If the Hindi file fails to load, the app still opens in English.
    applyLanguage(lang).catch(() => undefined).finally(() => setReady(true));
  };

  return (
    <main className="grid min-h-svh place-items-center bg-background p-4" translate="no">
      <Card className="w-full max-w-sm" title="Choose your language · अपनी भाषा चुनें">
        <div className="grid gap-3">
          <Button size="lg" fullWidth disabled={busy} onClick={() => pick('en')}>English</Button>
          <Button size="lg" variant="outline" fullWidth disabled={busy} onClick={() => pick('hi')}>हिंदी</Button>
        </div>
      </Card>
    </main>
  );
};

export default LanguageGate;
