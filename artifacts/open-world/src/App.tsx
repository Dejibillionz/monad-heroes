import React, { useState, Suspense, Component, ErrorInfo, ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Atmosphere } from './Atmosphere';
import { Terrain } from './Terrain';
import { Vegetation } from './Vegetation';
import { Water } from './Water';
import { Player } from './Player';
import { Valley } from './Valley';
import { Statues } from './Statues';

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode; onError: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function App() {
  const [isLocked, setIsLocked] = useState(false);
  const [webGLFailed, setWebGLFailed] = useState(false);

  if (webGLFailed) {
    return (
      <div className="w-full h-screen bg-gray-900 flex items-center justify-center text-white">
        <div className="text-center max-w-md p-8">
          <div className="text-6xl mb-4">🌍</div>
          <h1 className="text-2xl font-bold mb-2">3D Open World</h1>
          <p className="text-gray-400 mb-4">
            WebGL is not available in this preview. Open the app in a full browser tab for the 3D experience.
          </p>
          <a
            href={window.location.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors"
          >
            Open in New Tab ↗
          </a>
        </div>
      </div>
    );
  }

  return (
    <>
      <WebGLErrorBoundary onError={() => setWebGLFailed(true)}>
        <Canvas
          shadows
          camera={{ fov: 75, near: 0.1, far: 2000 }}
          dpr={1}
          gl={{
            antialias: false,
            powerPreference: 'default',
            failIfMajorPerformanceCaveat: false,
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
      </WebGLErrorBoundary>

      <div
        className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6 text-white"
        style={{ textShadow: '0px 1px 4px rgba(0,0,0,0.8)' }}
      >
        <div className="flex-1 flex items-center justify-center">
          {!isLocked && !webGLFailed && (
            <div className="bg-black/50 backdrop-blur-sm px-6 py-4 rounded-lg animate-pulse shadow-xl border border-white/10">
              <p className="text-xl font-light tracking-widest text-center">CLICK ANYWHERE TO EXPLORE</p>
            </div>
          )}
        </div>

        {!webGLFailed && (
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
        )}
      </div>
    </>
  );
}

export default App;
