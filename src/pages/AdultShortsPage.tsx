import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight, Bookmark, Check, Clapperboard, Compass, ExternalLink, Flame,
  Heart, LockKeyhole, MessageCircle, Play, Radio, RefreshCw, Repeat2, Search,
  Send, Share2, ShieldCheck, Sparkles, UserRound, Volume2, X
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import './AdultShortsPage.css';

type ApiTag = string | { name?: string; slug?: string };
type ApiVideo = {
  id?: number | string;
  title?: string;
  description?: string;
  thumbnail?: string;
  thumbnail_url?: string;
  tags?: ApiTag[];
  categories?: ApiTag[];
  performers?: ApiTag[];
  embed?: { url?: string; responsive_iframe?: string };
  embed_url?: string;
  player_url?: string;
  duration?: string | number;
  duration_seconds?: number;
  view_count?: number;
  published_at?: string;
  created_at?: string;
};
type ShortRow = {
  id: string;
  video_url: string;
  caption: string;
  display_name: string;
  hashtags?: string[];
  created_at: string;
  media_type?: string;
};
type FeedItem = {
  id: string;
  commentKey: string;
  kind: 'github' | 'adultembed' | 'community';
  title: string;
  description: string;
  thumbnail?: string;
  videoUrl?: string;
  playerUrl?: string;
  tags: string[];
  date: number;
  creator: string;
  views?: number;
};
type CommentRow = { id: string; display_name: string; body: string; created_at: string };

const OWNER_EMAIL = 'owenroki73@gmail.com';
const OWNER_PREVIEW_PARAM = 'owner';
const LOCAL_MEDIA = [
  'VID_20261212_052458_583.mp4',
  'VID_20261212_052402_901.mp4',
  'VID_20261212_052326_322.mp4',
  'VID_20261212_052244_831.mp4',
  'VID_20261212_043431_348.mp4',
  'VID_20261212_043358_578.mp4',
  'VID_20261212_043309_112.mp4',
  'VID_20261212_043258_728.mp4',
  'VID_20261106_143954_462.mp4',
  'VID_20261106_143929_978.mp4',
  'VID_20261106_143749_459.mp4',
  'VID_20261106_143742_015.mp4',
  'VID_20261106_143714_854.mp4',
  'VID_20261106_143650_605.mp4',
  'VID_20261106_143609_284.mp4',
  'VID_20261106_143522_353.mp4',
  'VID_20261106_143517_467.mp4',
  'VID_20261106_143446_274.mp4',
  'VID_20261106_143429_641.mp4',
  'VID_20261106_142524_557.mp4',
  'VID_20261106_142442_592.mp4',
  'VID_20261106_142308_107.mp4',
  'VID_20261106_142124_148.mp4',
  'VID_20261106_142106_010.mp4',
  'VID_20261106_142023_220.mp4',
  'VID_20261106_141921_828.mp4',
  'VID_20261106_141912_021.mp4',
  'VID_20261106_141903_901.mp4',
  'VID_20261106_141858_657.mp4',
  'VID_20261106_141839_064.mp4',
  'VID_20261106_141827_286.mp4',
  'VID_20261106_141824_039.mp4',
  'VID_20261106_141802_447.mp4',
  'VID_20261106_141049_924.mp4',
  'VID_20261106_141027_986.mp4',
  'VID_20261106_140544_663.mp4',
  'VID_20261106_140234_532.mp4',
  'VID_20261106_140205_941.mp4',
  'video_2026-09-23_16-24-07.mp4',
  'video_2026-09-23_15-40-19.mp4',
  'video_2026-09-22_08-43-35.mp4',
  '14.mp4',
  '13.mp4',
  '10.mp4',
  '9.mp4',
  '8.mp4',
  '_1c8a9 (1).mp4'
].map((name) => 'assets/model-media/' + name);

const values = (items?: ApiTag[]) => (items || [])
  .map((tag) => typeof tag === 'string' ? tag : (tag.slug || tag.name || ''))
  .filter(Boolean);
const tagsOf = (video: ApiVideo) => Array.from(new Set([
  ...values(video.tags),
  ...values(video.categories),
  ...values(video.performers)
]));
const playerOf = (video: ApiVideo) => video.embed?.url || video.embed_url || video.player_url || '';
const titleOf = (video: ApiVideo) => video.title || 'Featured adult video';

function dateFromFilename(filename: string) {
  const camera = filename.match(/VID_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/);
  if (camera) return Date.parse(camera[1] + '-' + camera[2] + '-' + camera[3] + 'T' + camera[4] + ':' + camera[5] + ':' + camera[6] + 'Z');
  const dated = filename.match(/video_(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})/);
  if (dated) return Date.parse(dated[1] + 'T' + dated[2] + ':' + dated[3] + ':' + dated[4] + 'Z');
  return 0;
}

function safeAdultEmbedUrl(raw?: string) {
  if (!raw) return '';
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:') return '';
    if (host === 'adultembed.com' || host.endsWith('.adultembed.com')) return url.toString();
    return '';
  } catch {
    return '';
  }
}

function visitorIdentity() {
  try {
    const current = localStorage.getItem('pleziah-feed-visitor-v1');
    if (current) return current;
    const created = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : 'visitor-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('pleziah-feed-visitor-v1', created);
    return created;
  } catch {
    return 'visitor-' + Math.random().toString(36).slice(2);
  }
}

function readList(key: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function LoopingVideoPreview({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (typeof IntersectionObserver === 'undefined') {
      video.preload = 'metadata';
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      if (entry.isIntersecting) {
        video.preload = 'auto';
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    }, { rootMargin: '140px 0px', threshold: 0.25 });
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [src]);
  return <video ref={videoRef} src={src} muted loop playsInline preload="none"/>;
}

const quickSearches = [
  { label: 'Porn', query: 'porn', orientation: '' },
  { label: 'Gay', query: '', orientation: 'gay' },
  { label: 'Lesbian', query: 'lesbian', orientation: '' },
  { label: 'Pussy', query: 'pussy', orientation: '' },
  { label: 'Couples', query: 'couples', orientation: '' }
];

export default function AdultShortsPage() {
  const [searchParams] = useSearchParams();
  const [videos, setVideos] = useState<ApiVideo[]>([]);
  const [shorts, setShorts] = useState<ShortRow[]>([]);
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [activeTag, setActiveTag] = useState('');
  const [orientation, setOrientation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [marketReady, setMarketReady] = useState(false);
  const [ageOK, setAgeOK] = useState(false);
  const [ownerPreview, setOwnerPreview] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState(OWNER_EMAIL);
  const [ownerPassword, setOwnerPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [saved, setSaved] = useState<string[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [reposted, setReposted] = useState<string[]>([]);
  const [activePlayer, setActivePlayer] = useState<FeedItem | null>(null);
  const [commentTarget, setCommentTarget] = useState<FeedItem | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [displayName, setDisplayName] = useState('Guest');
  const [page, setPage] = useState(1);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const visitorId = useMemo(() => visitorIdentity(), []);

  const checkOwner = useCallback(async () => {
    if (!supabase) return false;
    const { data: userResult } = await supabase.auth.getUser();
    const user = userResult.user;
    if (!user || String(user.email || '').toLowerCase() !== OWNER_EMAIL) return false;
    const { data, error: adminError } = await supabase.rpc('is_pleziah_admin');
    if (adminError || data !== true) return false;
    setOwnerPreview(true);
    return true;
  }, []);

  useEffect(() => {
    let alive = true;
    try {
      setSaved(readList('pleziah-saved-v25'));
      setLiked(readList('pleziah-liked-v25'));
      setReposted(readList('pleziah-reposted-v25'));
      setAgeOK(localStorage.getItem('pleziah-18-confirmed-v2') === 'yes');
      setDisplayName(localStorage.getItem('pleziah-feed-display-name') || 'Guest');
    } catch {
      setAgeOK(false);
    }
    void (async () => {
      try {
        const response = await fetch('/api/pleziah-market', { cache: 'no-store' });
        const market = await response.json();
        if (alive) setMarketReady(response.ok && market.enabled === true);
      } catch {
        if (alive) setMarketReady(false);
      }
      if (alive) await checkOwner();
    })();
    return () => { alive = false; };
  }, [checkOwner]);

  const loadAdultEmbed = useCallback(async (append = false, nextPage = 1, term = query, tag = activeTag, direction = orientation) => {
    if (!ageOK || (!marketReady && !ownerPreview)) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(nextPage));
      params.set('sort', 'newest');
      params.set('per_page', '24');
      params.set('quality', 'complete');
      if (term.trim()) params.set('query', term.trim());
      if (tag) params.set('tags', tag);
      if (direction) params.set('orientation', direction);
      if (!marketReady && ownerPreview) params.set('preview', OWNER_PREVIEW_PARAM);

      const headers: Record<string,string> = { accept: 'application/json' };
      if (!marketReady && ownerPreview) {
        const { data: sessionData } = await supabase!.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) throw new Error('Your owner session has expired. Sign in again to run the private test.');
        headers.Authorization = 'Bearer ' + token;
      }
      const response = await fetch('/api/adult-videos?' + params.toString(), {
        headers,
        cache: 'no-store'
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || ('AdultEmbed returned HTTP ' + response.status));
      const rows = Array.isArray(payload.results) ? payload.results : Array.isArray(payload.videos) ? payload.videos : [];
      setVideos((current) => append ? [...current, ...rows] : rows);
      setPage(nextPage);
      if (!rows.length && !append) setError('AdultEmbed connected, but this search returned no playable matches. Try another search or clear the filters.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not connect to AdultEmbed.');
    } finally {
      setLoading(false);
    }
  }, [ageOK, marketReady, ownerPreview, query, activeTag, orientation]);

  const loadCommunityShorts = useCallback(async () => {
    if (!supabase || !ageOK || (!marketReady && !ownerPreview)) return;
    const { data, error: shortsError } = await supabase
      .from('pleziah_shorts')
      .select('id,video_url,caption,display_name,hashtags,created_at,media_type')
      .eq('world', 'adult')
      .eq('publication_status', 'published')
      .order('created_at', { ascending: false })
      .limit(60);
    if (!shortsError) setShorts((data || []) as ShortRow[]);
  }, [ageOK, marketReady, ownerPreview]);

  useEffect(() => {
    if (ageOK && (marketReady || ownerPreview)) {
      void loadAdultEmbed(false, 1);
      void loadCommunityShorts();
    }
  }, [ageOK, marketReady, ownerPreview, refreshNonce, loadAdultEmbed, loadCommunityShorts]);

  const localItems = useMemo<FeedItem[]>(() => LOCAL_MEDIA.map((path): FeedItem => {
    const name = path.split('/').pop() || 'Creator clip';
    return {
      id: 'github:' + name,
      commentKey: 'github:' + name,
      kind: 'github',
      title: 'Pleziah creator short',
      description: 'A video from the Pleziah creator library.',
      videoUrl: '/' + path,
      tags: [],
      date: dateFromFilename(name),
      creator: 'Pleziah library'
    };
  }).sort((a, b) => b.date - a.date), []);

  const remoteItems = useMemo<FeedItem[]>(() => videos.map((video, index) => {
    const videoId = String(video.id ?? ('result-' + index));
    return {
      id: 'adultembed:' + videoId,
      commentKey: 'adultembed:' + videoId,
      kind: 'adultembed',
      title: titleOf(video),
      description: video.description || 'Watch this title through the AdultEmbed player.',
      thumbnail: video.thumbnail_url || video.thumbnail,
      playerUrl: safeAdultEmbedUrl(playerOf(video)),
      tags: tagsOf(video),
      date: Date.parse(video.published_at || video.created_at || '') || 0,
      creator: values(video.performers).join(', ') || 'AdultEmbed catalogue',
      views: Number(video.view_count || 0)
    };
  }), [videos]);

  const communityItems = useMemo<FeedItem[]>(() => shorts.map((short) => ({
    id: 'community:' + short.id,
    commentKey: 'community:' + short.id,
    kind: 'community',
    title: short.caption || 'Community Short',
    description: short.caption || 'A creator-submitted Pleziah Short.',
    videoUrl: short.video_url,
    tags: short.hashtags || [],
    date: Date.parse(short.created_at) || 0,
    creator: short.display_name || 'Pleziah creator'
  })), [shorts]);

  const allItems = useMemo(() => [...localItems, ...remoteItems, ...communityItems]
    .sort((a, b) => b.date - a.date), [localItems, remoteItems, communityItems]);

  const visibleItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    return allItems.filter((item) => {
      const tagMatch = !activeTag || item.tags.some((tag) => tag.toLowerCase() === activeTag.toLowerCase());
      const textMatch = !term || (item.title + ' ' + item.description + ' ' + item.creator + ' ' + item.tags.join(' ')).toLowerCase().includes(term);
      return tagMatch && textMatch;
    });
  }, [allItems, activeTag, query]);

  const sharedVideoId = searchParams.get('video') || '';
  useEffect(() => {
    if (!sharedVideoId || !ageOK || (!marketReady && !ownerPreview) || !allItems.length) return;
    const match = allItems.find(item => item.id === sharedVideoId);
    if (match) setActivePlayer(match);
  }, [allItems, sharedVideoId, ageOK, marketReady, ownerPreview]);

  const allTags = useMemo(() => Array.from(new Set(
    allItems.flatMap((item) => item.tags)
      .map((tag) => tag.trim().replace(/^#/, ''))
      .filter(Boolean)
  )).slice(0, 32), [allItems]);

  const toggleList = (id: string, current: string[], setter: (next: string[]) => void, storageKey: string) => {
    const next = current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id];
    setter(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Saved locally when storage is available. */ }
  };

  const toggleLike = (item: FeedItem) => {
    const alreadyLiked = liked.includes(item.id);
    toggleList(item.id, liked, setLiked, 'pleziah-liked-v25');
    if (!alreadyLiked && item.kind === 'community' && supabase) {
      const shortId = item.id.slice('community:'.length);
      void supabase.from('pleziah_short_reactions').insert({ short_id: shortId, visitor_id: visitorId, reaction: 'like' });
    }
  };

  const shareItem = async (item: FeedItem) => {
    const shareUrl = window.location.origin + '/adult/shorts?video=' + encodeURIComponent(item.id);
    try {
      if (navigator.share) await navigator.share({ title: item.title, text: 'Discover this on Pleziah', url: shareUrl });
      else {
        await navigator.clipboard.writeText(shareUrl);
        setAuthMessage('Pleziah link copied to clipboard.');
      }
    } catch { /* The visitor cancelled the native share sheet. */ }
  };

  const repostItem = async (item: FeedItem) => {
    toggleList(item.id, reposted, setReposted, 'pleziah-reposted-v25');
    await shareItem(item);
  };

  const openComments = async (item: FeedItem) => {
    setCommentTarget(item);
    setCommentText('');
    if (!supabase) { setComments([]); return; }
    const { data } = await supabase
      .from('pleziah_bundled_video_comments')
      .select('id,display_name,body,created_at')
      .eq('video_key', item.commentKey)
      .order('created_at', { ascending: false })
      .limit(40);
    setComments(((data || []) as CommentRow[]).reverse());
  };

  const postComment = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !commentTarget || !commentText.trim()) return;
    setCommentBusy(true);
    const name = (displayName || 'Guest').trim().slice(0, 40) || 'Guest';
    try { localStorage.setItem('pleziah-feed-display-name', name); } catch { /* Optional preference. */ }
    const { error: insertError } = await supabase.from('pleziah_bundled_video_comments').insert({
      video_key: commentTarget.commentKey,
      visitor_id: visitorId,
      display_name: name,
      body: commentText.trim().slice(0, 500)
    });
    if (insertError) setAuthMessage(insertError.message);
    else {
      setCommentText('');
      await openComments(commentTarget);
    }
    setCommentBusy(false);
  };

  const signInOwner = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) { setAuthMessage('Supabase is not configured. Check the Cloudflare Pages variables.'); return; }
    setAuthBusy(true);
    setAuthMessage('');
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: ownerEmail.trim(), password: ownerPassword });
    if (signInError || !data.user) {
      setAuthMessage(signInError?.message || 'Sign in failed.');
      setAuthBusy(false);
      return;
    }
    const isOwner = String(data.user.email || '').toLowerCase() === OWNER_EMAIL;
    const { data: admin, error: adminError } = await supabase.rpc('is_pleziah_admin');
    if (!isOwner || adminError || admin !== true) {
      await supabase.auth.signOut();
      setAuthMessage('This account is not authorised for the private Pleziah test.');
      setAuthBusy(false);
      return;
    }
    setOwnerPreview(true);
    setOwnerPassword('');
    setAuthMessage('Private owner test unlocked. The public market gate is unchanged.');
    setAuthBusy(false);
  };

  const setAgeConfirmed = () => {
    try { localStorage.setItem('pleziah-18-confirmed-v2', 'yes'); } catch { /* Session-only fallback. */ }
    setAgeOK(true);
  };

  const searchFor = (term: string, direction = '') => {
    setQuery(term);
    setOrientation(direction);
    setActiveTag('');
    setPage(1);
    void loadAdultEmbed(false, 1, term, '', direction);
  };

  const onCardKeyDown = (event: KeyboardEvent<HTMLDivElement>, item: FeedItem) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setActivePlayer(item);
    }
  };

  const formatCount = (count?: number) => {
    if (!count) return '';
    return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(count);
  };

  const accessReady = ageOK && (marketReady || ownerPreview);
  const activeModeLabel = ownerPreview && !marketReady ? 'Private owner preview' : 'For you';
  const resultCount = visibleItems.length;

  return <main className="ae-page">
    <header className="ae-site-header">
      <Link to="/" className="ae-site-brand"><b>P</b><span>PLEZIAH</span><small>AFTER DARK</small></Link>
      <nav aria-label="Pleziah main links">
        <Link to="/adult">Live</Link>
        <Link to="/chat">Chat</Link>
        <Link to="/toys">Toys</Link>
        <Link to="/creator/shorts">Create</Link>
      </nav>
      <Link className="ae-header-profile" to="/dash"><UserRound size={16}/><span>Account</span></Link>
    </header>

    <div className="ae-mobile-categories" aria-label="Pleziah categories">
      <Link to="/adult">Live</Link>
      <Link className="active" to="/adult/shorts">Shorts</Link>
      <Link to="/chat">Chat</Link>
      <Link to="/toys">Toys</Link>
      <Link to="/creator/shorts">Create</Link>
    </div>

    <section className="ae-page-intro">
      <div>
        <span className="ae-kicker"><Sparkles size={13}/> THE PLEZIAH FEED</span>
        <h1>Scroll into something <em>different.</em></h1>
        <p>18+ creator videos, community Shorts and verified catalogue embeds — in one fast discovery feed.</p>
      </div>
      <form className="ae-search" onSubmit={(event) => { event.preventDefault(); setPage(1); void loadAdultEmbed(false, 1); }}>
        <Search size={17}/>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search videos, tags or creators" aria-label="Search videos"/>
        <button type="submit" disabled={loading} aria-label="Search"><ArrowUpRight size={18}/></button>
      </form>
    </section>

    <div className="ae-layout">
      <aside className="ae-left-nav">
        <small>DISCOVER</small>
        <Link to="/adult/shorts" className="active"><Clapperboard size={17}/> For You</Link>
        <button onClick={() => { setQuery(''); setActiveTag(''); setOrientation(''); setPage(1); void loadAdultEmbed(false, 1, '', '', ''); }}><Flame size={17}/> New & trending</button>
        <Link to="/adult"><Radio size={17}/> Live creators</Link>
        <Link to="/chat"><MessageCircle size={17}/> Community chat</Link>
        <Link to="/toys"><Heart size={17}/> Toys & wellness</Link>
        <Link to="/library"><Compass size={17}/> E-library</Link>
        <Link to="/creator/shorts"><Clapperboard size={17}/> Creator studio</Link>
        <div className="ae-nav-note"><ShieldCheck size={16}/><span>18+ space. Respect consent, rights and privacy.</span></div>
      </aside>

      <section className="ae-main-column">
        <div className="ae-feed-toolbar">
          <div><span className="ae-kicker">YOUR DISCOVERY FEED</span><h2>{activeTag ? '#' + activeTag : activeModeLabel}</h2></div>
          <div className="ae-toolbar-actions">
            <span>{resultCount} clips</span>
            <button onClick={() => { setRefreshNonce((value) => value + 1); }} disabled={loading} aria-label="Refresh feed"><RefreshCw size={15}/></button>
          </div>
        </div>

        <div className="ae-quick-searches">
          {quickSearches.map((item) => <button key={item.label} onClick={() => searchFor(item.query, item.orientation)}>{item.label}</button>)}
          <Link to="/toys">Adult toys <ArrowUpRight size={12}/></Link>
        </div>

        {allTags.length > 0 && <div className="ae-tags" aria-label="Trending video tags">
          <button className={!activeTag ? 'selected' : ''} onClick={() => { setActiveTag(''); void loadAdultEmbed(false, 1, query, '', orientation); }}>All</button>
          {allTags.slice(0, 20).map((tag) => <button key={tag} className={activeTag === tag ? 'selected' : ''} onClick={() => { setActiveTag(tag); void loadAdultEmbed(false, 1, query, tag, orientation); }}>#{tag.replace(/-/g, ' ')}</button>)}
        </div>}

        {!ageOK ? <section className="ae-gate">
          <div className="ae-gate-icon"><ShieldCheck size={26}/></div>
          <span className="ae-kicker">PLEZIAH · 18+ AREA</span>
          <h2>Adults only.</h2>
          <p>Continue only if you are at least 18 and adult content is legal for you to view. This self-declaration is an additional prompt, not identity-based age verification.</p>
          <button onClick={setAgeConfirmed}>I am 18 or older <ArrowUpRight size={15}/></button>
        </section> : !marketReady && !ownerPreview ? <section className="ae-owner-test">
          <div className="ae-owner-test-top"><span className="ae-kicker"><LockKeyhole size={13}/> PRIVATE TEST ACCESS</span><span className="ae-private-pill">OWNER ONLY</span></div>
          <h2>Test the feed before public launch.</h2>
          <p>The public market gate remains active. Sign in with the registered Pleziah owner account to privately test AdultEmbed and the GitHub video library.</p>
          <form onSubmit={signInOwner}>
            <label>Owner email<input type="email" required value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} autoComplete="username"/></label>
            <label>Password<input type="password" required value={ownerPassword} onChange={(event) => setOwnerPassword(event.target.value)} autoComplete="current-password"/></label>
            <button disabled={authBusy}>{authBusy ? 'Checking account…' : 'Unlock private test'} <ArrowUpRight size={15}/></button>
          </form>
          {authMessage && <small role="status">{authMessage}</small>}
          {!supabase && <small>Supabase is not configured in this deployment. Check the Cloudflare Pages project variables.</small>}
        </section> : error && allItems.length === 0 ? <section className="ae-feed-error">
          <ShieldCheck size={23}/><h3>Feed connection needs attention</h3><p>{error}</p>
          <button onClick={() => { setError(''); setRefreshNonce((value) => value + 1); }}><RefreshCw size={14}/> Try again</button>
        </section> : loading && allItems.length === 0 ? <div className="ae-loading"><RefreshCw size={18}/> Connecting to Pleziah…</div> : <><div className="ae-feed-grid">
          {visibleItems.map((item) => <article className="ae-video-card" key={item.id}>
            <div
              className="ae-card-media"
              role="button"
              tabIndex={0}
              onClick={() => setActivePlayer(item)}
              onKeyDown={(event) => onCardKeyDown(event, item)}
              aria-label={'Play ' + item.title}
            >
              {item.videoUrl
                ? <LoopingVideoPreview src={item.videoUrl}/>
                : item.thumbnail
                  ? <img src={item.thumbnail} alt="" loading="lazy"/>
                  : <div className="ae-card-placeholder"><span>PLEZIAH</span><small>18+</small></div>}
              <div className="ae-card-vignette"/>
              <span className="ae-card-play"><Play size={22} fill="currentColor"/></span>
              <span className="ae-card-source">{item.kind === 'adultembed' ? 'ADULT EMBED' : item.kind === 'github' ? 'PLEZIAH ORIGINAL' : 'COMMUNITY SHORT'}</span>
              <div className="ae-card-copy">
                <small>{item.creator}</small>
                <strong>{item.title}</strong>
                <span>{item.views ? formatCount(item.views) + ' views' : '18+ creator video'}</span>
              </div>
            </div>
            <div className="ae-card-side-actions" aria-label="Video actions">
              <button className={liked.includes(item.id) ? 'is-active' : ''} onClick={() => toggleLike(item)} aria-label="Like video" aria-pressed={liked.includes(item.id)}>
                <Heart size={18} fill={liked.includes(item.id) ? 'currentColor' : 'none'}/><small>{liked.includes(item.id) ? 'Liked' : 'Like'}</small>
              </button>
              <button className={saved.includes(item.id) ? 'is-active' : ''} onClick={() => toggleList(item.id, saved, setSaved, 'pleziah-saved-v25')} aria-label="Save video" aria-pressed={saved.includes(item.id)}>
                <Bookmark size={18} fill={saved.includes(item.id) ? 'currentColor' : 'none'}/><small>{saved.includes(item.id) ? 'Saved' : 'Save'}</small>
              </button>
              <button className={reposted.includes(item.id) ? 'is-active' : ''} onClick={() => void repostItem(item)} aria-label="Repost video" aria-pressed={reposted.includes(item.id)}>
                <Repeat2 size={18}/><small>{reposted.includes(item.id) ? 'Shared' : 'Repost'}</small>
              </button>
              <button onClick={() => void openComments(item)} aria-label="Open comments">
                <MessageCircle size={18}/><small>Chat</small>
              </button>
              <button onClick={() => void shareItem(item)} aria-label="Share video">
                <Share2 size={18}/><small>Share</small>
              </button>
            </div>
            {item.tags.length > 0 && <div className="ae-card-tags">{item.tags.slice(0, 3).map((tag) => <button key={tag} onClick={() => { setActiveTag(tag); void loadAdultEmbed(false, 1, query, tag, orientation); }}>#{tag.replace(/-/g, ' ')}</button>)}</div>}
          </article>)}
          {visibleItems.length === 0 && <div className="ae-feed-empty"><Clapperboard size={28}/><h3>Your feed is ready for its next clip.</h3><p>Clear the search or try one of the discovery topics above.</p><button onClick={() => { setQuery(''); setActiveTag(''); setOrientation(''); setPage(1); void loadAdultEmbed(false, 1, '', '', ''); }}>Clear filters</button></div>}
        </div>{error&&<p className="ae-feed-footnote" role="status">AdultEmbed note: {error}</p>}</>}

        {accessReady && videos.length > 0 && <button className="ae-load-more" disabled={loading} onClick={() => void loadAdultEmbed(true, page + 1)}>
          {loading ? 'Loading more…' : 'Load more videos'} <ArrowUpRight size={15}/>
        </button>}
        {accessReady && <div className="ae-feed-footnote"><ShieldCheck size={14}/> AdultEmbed catalogue embeds and creator uploads are displayed according to Pleziah access controls. Creator uploads must be rights-cleared and consent-based.</div>}
      </section>

      <aside className="ae-right-rail">
        <section className="ae-rail-profile">
          <span className="ae-kicker">PLEZIAH V25</span><h3>Your after-dark home.</h3>
          <p>Discover videos, live creators, community chat and adult wellness products.</p>
          <Link to="/adult">Explore live rooms <ArrowUpRight size={14}/></Link>
        </section>
        <section>
          <span className="ae-kicker">QUICK ACCESS</span>
          <Link to="/chat"><MessageCircle size={16}/> After Dark Chat</Link>
          <Link to="/toys"><Heart size={16}/> Toys & wellness</Link>
          <Link to="/creator/shorts"><Clapperboard size={16}/> Create a Short</Link>
          <Link to="/library"><Compass size={16}/> E-library</Link>
        </section>
        <section className="ae-ad-slot">
          <span className="ae-kicker">PARTNER SPACE</span>
          <b>Approved brand placements</b>
          <p>Reserved for adult-friendly advertising partners after publisher approval and market review.</p>
          <small>Sponsored placements will be clearly labelled.</small>
        </section>
        <section className="ae-privacy-card"><ShieldCheck size={17}/><p>Use aliases in public spaces. Never share private or identifying information in comments.</p></section>
      </aside>
    </div>

    {authMessage && !commentTarget && <div className="ae-toast" role="status"><Check size={15}/>{authMessage}<button onClick={() => setAuthMessage('')} aria-label="Dismiss"><X size={14}/></button></div>}

    {activePlayer && <div className="ae-modal-backdrop" role="dialog" aria-modal="true" aria-label={activePlayer.title} onClick={() => setActivePlayer(null)}>
      <section className="ae-player-modal" onClick={(event) => event.stopPropagation()}>
        <div className="ae-modal-head"><div><span className="ae-kicker">NOW PLAYING</span><h2>{activePlayer.title}</h2></div><button onClick={() => setActivePlayer(null)} aria-label="Close player"><X size={20}/></button></div>
        <div className="ae-modal-media">
          {activePlayer.kind === 'adultembed'
            ? activePlayer.playerUrl
              ? <iframe src={activePlayer.playerUrl} title={activePlayer.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>
              : <div className="ae-player-unavailable"><ShieldCheck size={26}/><p>The provider did not return a trusted AdultEmbed player URL for this clip.</p></div>
            : <video src={activePlayer.videoUrl} controls autoPlay playsInline loop/>}
        </div>
        <div className="ae-modal-actions">
          <button onClick={() => toggleLike(activePlayer)}><Heart size={16}/> {liked.includes(activePlayer.id) ? 'Liked' : 'Like'}</button>
          <button onClick={() => toggleList(activePlayer.id, saved, setSaved, 'pleziah-saved-v25')}><Bookmark size={16}/> {saved.includes(activePlayer.id) ? 'Saved' : 'Save'}</button>
          <button onClick={() => void openComments(activePlayer)}><MessageCircle size={16}/> Comments</button>
          <button onClick={() => void shareItem(activePlayer)}><Share2 size={16}/> Share</button>
        </div>
      </section>
    </div>}

    {commentTarget && <div className="ae-modal-backdrop ae-comments-backdrop" role="dialog" aria-modal="true" aria-label="Video comments" onClick={() => setCommentTarget(null)}>
      <section className="ae-comments-modal" onClick={(event) => event.stopPropagation()}>
        <div className="ae-modal-head"><div><span className="ae-kicker">COMMUNITY</span><h2>Conversation</h2><p>{commentTarget.title}</p></div><button onClick={() => setCommentTarget(null)} aria-label="Close comments"><X size={20}/></button></div>
        <div className="ae-comment-list">
          {comments.map((comment) => <article key={comment.id}><span className="ae-comment-avatar">{comment.display_name.slice(0, 1).toUpperCase()}</span><div><b>{comment.display_name}</b><p>{comment.body}</p><small>{new Date(comment.created_at).toLocaleString()}</small></div></article>)}
          {!comments.length && <div className="ae-comment-empty"><MessageCircle size={23}/><p>No comments yet. Start a respectful conversation.</p></div>}
        </div>
        <form className="ae-comment-form" onSubmit={postComment}>
          <input aria-label="Display name" maxLength={40} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Display name"/>
          <div><input aria-label="Write a comment" maxLength={500} value={commentText} onChange={(event) => setCommentText(event.target.value)} placeholder="Add a comment…"/><button disabled={commentBusy || !commentText.trim()} aria-label="Send comment"><Send size={17}/></button></div>
          <small>Public comment · Be respectful · No personal information</small>
        </form>
      </section>
    </div>}
  </main>;
}
