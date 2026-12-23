import { StrictMode, Component, type PropsWithChildren } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

class AppErrorBoundary extends Component<PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error('Mercpoint failed to render:', error); }
  render() {
    if (this.state.failed) return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24,background:'#111d2b',color:'#fff',fontFamily:'system-ui,sans-serif',textAlign:'center'}}><section><h1>Mercpoint needs a refresh.</h1><p>We hit a display error. Refresh the page or contact the showroom team.</p><button onClick={() => window.location.reload()} style={{padding:'12px 18px',border:0,borderRadius:9,background:'#e34a3f',color:'#fff',fontWeight:800}}>Refresh app</button></section></main>;
    return this.props.children;
  }
}
const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Mercpoint could not find its root element.');
createRoot(rootElement).render(<StrictMode><AppErrorBoundary><App/></AppErrorBoundary></StrictMode>);\nif ('serviceWorker' in navigator && import.meta.env.PROD) { window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Mercpoint offline support could not start:', error)); }); }\n