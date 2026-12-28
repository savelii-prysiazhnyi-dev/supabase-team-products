import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import './styles.css';
import { ApiStatus } from './ApiStatus';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApiStatus projectUrl={import.meta.env.VITE_SUPABASE_URL} />
  </StrictMode>,
);
