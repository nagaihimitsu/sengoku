import { render } from 'preact';
import '@fontsource/shippori-mincho-b1/700.css';
import './ui/styles/tokens.css';
import './ui/styles/kit.css';
import './ui/styles/map.css';
import './ui/styles/cards.css';
import './ui/styles/battle.css';
import './ui/styles/screens.css';
import './ui/styles/deep.css';
import './ui/styles/scroll.css';
import './ui/styles/motion.css';
import { App, Safe } from './ui/app';

render(<Safe><App /></Safe>, document.getElementById('app')!);
