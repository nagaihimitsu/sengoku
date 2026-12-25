import { render } from 'preact';
import '@fontsource/shippori-mincho-b1/700.css';
import './ui/style.css';
import { App } from './ui/app';

render(<App />, document.getElementById('app')!);
