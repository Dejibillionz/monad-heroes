import React, { useState, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Atmosphere } from './Atmosphere';
import { Terrain } from './Terrain';
import { Vegetation } from './Vegetation';
import { Water } from './Water';
import { Player } from './Player';
import { Valley } from './Valley';
import { Statues } from './Statues';

function checkWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      (canvas.getContext as any)('experimental-webgl');
    if (!ctx) return false;
    (ctx as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const webGLAvailable = checkWebGL();

function NoWebGL() {
  return (
    <div className="w-full h-screen bg-gray-950 flex items-center justify-center text-white">
      <div className="text-center max-w-lg px-8 py-10 bg-gray-900 rounded-2xl border border-gray-800 shadow-2xl">
        <div className="text-7xl mb-5">🌍</div>
        <h1 className="text-3xl font-bold mb-3">3D Open World</h1>
        <p className="text-gray-400 mb-2 text-sm uppercase tracking-widest">WebGL unavailable in this preview</p>
        <p className="text-gray-500 text-sm mb-6">
          The embedded preview pane can't access your GPU. Open the app directly
          in your browser to explore the full 3D world.
        </p>
        <a
          href={window.location.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 transition-colors text-white font-semibold px-6 py-3 rounded-lg text-sm"
        >
          Open in New Tab ↗
        </a>
        <div className="mt-6 grid grid-cols-3 gap-4 text-xs text-gray-600">
          <div className="bg-gray-800 rounded-lg p-3">
            <div className="text-gray-400 font-semibold mb-1">Move</div>
            WASD
          </div>
          <div className="bg-gray-800 rounded-lg p-3">
            <div className="text-gray-400 font-semibold mb-1">Look</div>
            Mouse
          </div>
          <div className="bg-gray-800 rounded-lg p-3">
            <div className="text-gray-400 font-semibold mb-1">Sprint</div>
            Shift
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [isLocked, setIsLocked] = useState(false);

  if (!webGLAvailable) {
    return <NoWebGL />;
  }

  return (
    <>
      <Canvas
        shadows
        camera={{ fov: 75, near: 0.1, far: 2000 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: false,
          localClippingEnabled: true,
        }}
      >
        <Suspense fallback={null}>
          <Atmosphere />
          <Terrain />
          <Valley />
          <Statues />
          <Vegetation />
          <Water />
          <Player setIsLocked={setIsLocked} />
        </Suspense>
      </Canvas>

      <div
        className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6 text-white"
        style={{ textShadow: '0px 1px 4px rgba(0,0,0,0.8)' }}
      >
        <div className="flex-1 flex items-center justify-center">
          {!isLocked && (
            <div className="bg-black/50 backdrop-blur-sm px-6 py-4 rounded-lg animate-pulse shadow-xl border border-white/10">
              <p className="text-xl font-light tracking-widest text-center">CLICK ANYWHERE TO EXPLORE</p>
            </div>
          )}
        </div>

        <div
          className="bg-black/30 backdrop-blur-md self-start rounded-md p-4 border border-white/5 transition-opacity duration-1000"
          style={{ opacity: isLocked ? 0.7 : 1 }}
        >
          <h2 className="text-sm font-bold tracking-wider text-white/90 mb-2 uppercase">Controls</h2>
          <ul className="text-xs space-y-1 text-white/70">
            <li><strong className="text-white">WASD</strong> Move</li>
            <li><strong className="text-white">Mouse</strong> Look</li>
            <li><strong className="text-white">Shift</strong> Sprint</li>
          </ul>
        </div>
      </div>
    </>
  );
}

export default App;
