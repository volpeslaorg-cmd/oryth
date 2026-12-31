import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/vazirmatn/800.css';
import './styles.css';
import './performance.css';
import App from './App';
import { installAuthDeepLinkListener } from './lib/auth-deep-link';

installAuthDeepLinkListener();

const markFontsReady = () => window.dispatchEvent(new Event('oryth:fonts-ready'));
if ('fonts' in document) {
  void Promise.all([
    document.fonts.load('400 16px Vazirmatn'),
    document.fonts.load('600 16px Vazirmatn'),
    document.fonts.load('700 16px Vazirmatn'),
    document.fonts.load('800 16px Vazirmatn'),
  ]).then(markFontsReady, markFontsReady);
} else {
  markFontsReady();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
