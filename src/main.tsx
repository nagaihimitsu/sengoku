import { render } from 'preact';
import '@fontsource/dotgothic16/index.css';
import './ui/style.css';
import { App } from './ui/app';

render(<App />, document.getElementById('app')!);
