// Filled signs for the play screen, drawn for this game. They stay readable at 14 pixels over a bright street. The line icons for windows are in parts.jsx.
import React from 'react';
import { G } from '../map/signs.js';
export const Glyph = ({ name, size }) => <svg className="glyph" width={size || 24} height={size || 24} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={G[name]} /></svg>;
