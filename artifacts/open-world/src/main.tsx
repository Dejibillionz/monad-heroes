import { createRoot } from 'react-dom/client';
import { useGLTF } from '@react-three/drei';

import App from './App';
import './index.css';

// Point the Draco decoder at our local public/draco/ folder.
// This enables loading Draco-compressed .glb files without a CDN dependency.
useGLTF.setDecoderPath('/draco/');

createRoot(document.getElementById('root')!).render(<App />);
