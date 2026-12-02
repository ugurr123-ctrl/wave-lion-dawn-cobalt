import { getLanguage } from '../src/flora/i18n';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../src/flora/App';
import './styles.css';

document.documentElement.lang = getLanguage();
const loadingText = document.querySelector('#floria-loading span');
if (loadingText && getLanguage() === 'en') loadingText.textContent = 'Loading…';

function MobileApp() {
  React.useEffect(() => {
    document.getElementById('floria-loading')?.remove();
  }, []);
  return <App />;
}

createRoot(document.getElementById('root')!).render(<MobileApp />);
