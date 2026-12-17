import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/frank-ruhl-libre/400.css';
import '@fontsource/frank-ruhl-libre/500.css';
import '@fontsource/frank-ruhl-libre/700.css';
import '@fontsource/heebo/300.css';
import '@fontsource/heebo/400.css';
import '@fontsource/heebo/500.css';
import '@fontsource/heebo/600.css';
import '@fontsource/heebo/700.css';
import '@fontsource/plus-jakarta-sans/300.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './i18n.ts';
import './index.css';

// ============================================================================
// PUNTO DE MONTAJE DE LA APLICACIÓN REACT
// ============================================================================

// Selecciona el elemento raíz HTML ('root') y monta el componente principal <App />
createRoot(document.getElementById('root')!).render(<App />);