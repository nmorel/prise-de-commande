import { render } from 'preact';
import { App } from './app';
import { registerServiceWorker } from './sw-register';
import './styles.css';

registerServiceWorker();

const root = document.getElementById('app');
if (root) {
  render(<App />, root);
}
