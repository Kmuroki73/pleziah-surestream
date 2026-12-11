import { StrictMode, Component, type PropsWithChildren } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
class AppErrorBoundary extends Component<PropsWithChildren, { failed: boolean }> {
 state={failed:false}; static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(error:Error){console.error('Pleziah failed to render:',error)}
 render(){if(this.state.failed)return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24,background:'#fbf8f7',color:'#281820',fontFamily:'system-ui,sans-serif'}}><section style={{maxWidth:520,textAlign:'center'}}><h1 style={{color:'#7b243e'}}>Pleziah needs a refresh</h1><p>The app hit a display error. Refresh this page or contact support.</p><button style={{padding:'12px 18px',border:0,borderRadius:10,background:'#7b243e',color:'#fff',fontWeight:700,cursor:'pointer'}} onClick={()=>window.location.reload()}>Refresh app</button></section></main>;return this.props.children}
}
const rootElement=document.getElementById('root');if(!rootElement)throw new Error('Pleziah could not find its root element.');
createRoot(rootElement).render(<StrictMode><AppErrorBoundary><App/></AppErrorBoundary></StrictMode>);
if('serviceWorker' in navigator && import.meta.env.PROD){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(error=>console.warn('Pleziah service worker registration failed',error)))}
