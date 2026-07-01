import React, { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Atmosphere } from './Atmosphere';
import { Terrain } from './Terrain';
import { Vegetation } from './Vegetation';
import { Water } from './Water';
import { Player } from './Player';
import { Valley } from './Valley';
import { Statues } from './Statues';
import { Stats } from '@react-three/drei';

function App() {
  const [isLocked, setIsLocked] = useState(false);

  return (
    <>
      <Canvas 
        shadows 
        camera={{ fov: 75, near: 0.1, far: 2000 }}
        dpr={[1, 2]} // Support retina screens but cap at 2x
      >
        <Atmosphere />
        <Terrain />
        <Valley />
        <Statues />
        <Vegetation />
        <Water />
        <Player setIsLocked={setIsLocked} />
        
        {/* Uncomment for performance debugging */}
        {/* <Stats /> */}
      </Canvas>

      {/* Minimal HUD overlay */}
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
        
        <div className="bg-black/30 backdrop-blur-md self-start rounded-md p-4 border border-white/5 transition-opacity duration-1000" style={{ opacity: isLocked ? 0.7 : 1 }}>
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
