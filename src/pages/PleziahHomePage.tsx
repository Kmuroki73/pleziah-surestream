import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Bookmark, Clapperboard, Heart, MessageCircle, Play,
  Radio, ShieldCheck, ShoppingBag, Sparkles, Users, Video
} from 'lucide-react';
import './PleziahHomePage.css';

export default function PleziahHomePage() {
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    try { setAgeConfirmed(localStorage.getItem('pleziah-18-confirmed-v2') === 'yes'); }
    catch { setAgeConfirmed(false); }
  }, []);
  const enter = () => {
    try { localStorage.setItem('pleziah-18-confirmed-v2', 'yes'); } catch { /* The in-memory confirmation still applies this visit. */ }
    setAgeConfirmed(true);
  };

  return <main className="ph-home">
    <header className="ph-header">
      <Link className="ph-brand" to="/"><span>P</span><b>PLEZIAH</b><small>AFTER DARK</small></Link>
      <nav>
        <Link to="/adult">Live</Link>
        <Link to="/adult/shorts">Shorts</Link>
        <Link to="/chat">Chat</Link>
        <Link to="/toys">Toys</Link>
      </nav>
      <Link className="ph-signin" to="/dash">Creator space <ArrowRight size={14}/></Link>
    </header>

    <section className="ph-hero">
      <div className="ph-hero-copy">
        <span className="ph-eyebrow"><Sparkles size={13}/> A NEW AFTER-DARK EXPERIENCE</span>
        <h1>More than a feed.<br/><em>It's your world.</em></h1>
        <p>Discover adult creator videos, live rooms, private creator spaces, community chat and curated wellness finds — all in one place.</p>
        <div className="ph-hero-actions">
          <Link to="/adult/shorts" className="ph-primary"><Play size={16} fill="currentColor"/> Explore Shorts</Link>
          <Link to="/adult" className="ph-secondary"><Radio size={16}/> Enter Live</Link>
        </div>
        <div className="ph-trust"><span><ShieldCheck size={14}/> Adults only</span><span><Users size={14}/> Creator-led</span><span><Heart size={14}/> Consent first</span></div>
      </div>
      <div className="ph-hero-art" aria-label="Pleziah Shorts and live creator preview">
        <div className="ph-orbit ph-orbit-a"/>
        <div className="ph-orbit ph-orbit-b"/>
        <div className="ph-phone">
          <div className="ph-phone-top"><span>PLEZIAH</span><span>● LIVE</span></div>
          <div className="ph-phone-screen"><div className="ph-play"><Play size={25} fill="currentColor"/></div><span>YOUR NEXT DISCOVERY</span><b>Stay curious.</b><small>Creator stories · Live · Shorts</small></div>
          <div className="ph-phone-tabs"><i/><i/><i/><i/></div>
        </div>
        <div className="ph-float ph-float-live"><i/> Live rooms</div>
        <div className="ph-float ph-float-short"><Clapperboard size={15}/> Endless discovery</div>
      </div>
    </section>

    <section className="ph-section">
      <div className="ph-section-title"><div><span className="ph-eyebrow">YOUR PLEZIAH</span><h2>Pick your next move.</h2></div><span>One home. More ways to explore.</span></div>
      <div className="ph-feature-grid">
        <Link to="/adult/shorts" className="ph-feature ph-feature-shorts"><span className="ph-feature-icon"><Clapperboard size={21}/></span><small>01 · DISCOVER</small><h3>Shorts that keep moving.</h3><p>A multi-card discovery feed, fresh creator clips and community favourites.</p><b>Open Shorts <ArrowRight size={15}/></b><span className="ph-feature-ghost">S</span></Link>
        <Link to="/adult" className="ph-feature ph-feature-live"><span className="ph-feature-icon"><Radio size={21}/></span><small>02 · CONNECT</small><h3>Live creator rooms.</h3><p>Find approved creators, see who is live and discover upcoming sessions.</p><b>Explore Live <ArrowRight size={15}/></b><span className="ph-feature-ghost">LIVE</span></Link>
        <Link to="/chat" className="ph-feature ph-feature-chat"><span className="ph-feature-icon"><MessageCircle size={21}/></span><small>03 · TALK</small><h3>After Dark Chat.</h3><p>Join the community lounge and share thoughts without exposing private details.</p><b>Join the lounge <ArrowRight size={15}/></b><span className="ph-feature-ghost">CHAT</span></Link>
        <Link to="/toys" className="ph-feature ph-feature-shop"><span className="ph-feature-icon"><ShoppingBag size={21}/></span><small>04 · EXPLORE</small><h3>Adult toys & wellness.</h3><p>Video-led product discovery with clearly labelled partner links.</p><b>Explore the shop <ArrowRight size={15}/></b><span className="ph-feature-ghost">SHOP</span></Link>
      </div>
    </section>

    <section className="ph-creator-banner">
      <div><span className="ph-eyebrow"><Video size={13}/> CREATOR FIRST</span><h2>Your content. Your space. Your audience.</h2><p>Build a public profile, submit rights-cleared previews and manage your creator presence through Pleziah.</p></div>
      <Link to="/creator/shorts" className="ph-secondary">Open Creator Studio <ArrowRight size={15}/></Link>
    </section>

    <footer className="ph-footer"><Link className="ph-brand" to="/"><span>P</span><b>PLEZIAH</b></Link><p>Respect boundaries. Share responsibly. Only consenting adults belong here.</p><div><Link to="/library">Library</Link><Link to="/challenges">Challenges</Link><Link to="/dash">Creator dashboard</Link></div><small>© {new Date().getFullYear()} Pleziah</small></footer>

    {!ageConfirmed && <div className="ph-age-overlay" role="dialog" aria-modal="true" aria-label="Adults only">
      <section className="ph-age-card">
        <div className="ph-age-mark">P</div><span className="ph-eyebrow">PLEZIAH · ADULTS ONLY</span>
        {denied ? <><h2>Access restricted.</h2><p>This platform is intended for adults. Please leave this website if you are under 18.</p><button className="ph-secondary" onClick={() => setDenied(false)}>Return</button></> : <>
          <h2>A space for adults.</h2><p>Continue only if you are at least 18 and adult content is legal for you to view. This self-declaration is not identity-based age verification and does not replace local legal requirements.</p><button className="ph-primary" onClick={enter}>I am 18 or older <ArrowRight size={15}/></button><button className="ph-leave" onClick={() => setDenied(true)}>I am under 18</button>
        </>}
      </section>
    </div>}
  </main>;
}
