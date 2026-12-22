import React from 'react';
import storefront from '../../assets/mart-twilight.webp';

// Keep the painting still. The sky and the type have separate motion layers.
export default function Storefront({ verifying }) {
  return (
    <aside className="mart-art" aria-hidden="true">
      <img src={storefront} className="mart-scene" alt="" fetchPriority="high" />
      <div className="mart-sky">
        <span key={verifying ? 'verify' : 'login'} className="mart-meteor" />
      </div>
      <div className="mart-caption">
        <p>Retail operations</p>
        <h2>Every store.<br />One dashboard.</h2>
      </div>
    </aside>
  );
}
