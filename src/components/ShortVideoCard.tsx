import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Heart, MessageCircle, Repeat2, Send } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './ShortVideoCard.css';

type VideoComment = {
  id: string;
  display_name: string;
  body: string;
  created_at: string;
};

type Props = {
  videoKey: string;
  title: string;
  description: string;
  url?: string;
  embed?: string;
  thumbnail?: string;
  tags?: string[];
  sourceLabel: string;
  preload?: 'none' | 'metadata' | 'auto';
  onSignIn?: () => void;
};

function getVisitorId() {
  try {
    let id = localStorage.getItem('pleziah-bundled-video-visitor');
    if (!id) {
      id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('pleziah-bundled-video-visitor', id);
    }
    return id;
  } catch {
    return `visitor-${Date.now()}`;
  }
}

function compactCount(value: number) {
  return value > 999 ? `${(value / 1000).toFixed(1)}k` : String(value);
}

export default function ShortVideoCard({
  videoKey,
  title,
  description,
  url,
  embed,
  thumbnail,
  tags = [],
  sourceLabel,
  preload = 'metadata',
  onSignIn
}: Props) {
  const articleRef = useRef<HTMLElement>(null);
  const chatRef = useRef<HTMLElement>(null);
  const loadedRef = useRef(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('Guest');
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [commentCount, setCommentCount] = useState(0);
  const [likeCount, setLikeCount] = useState(0);
  const [repostCount, setRepostCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [busy, setBusy] = useState<'comment' | 'like' | 'repost' | null>(null);
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');

  const loadSocial = useCallback(async () => {
    if (!supabase || loadedRef.current) return;
    loadedRef.current = true;
    const [userResult, commentResult, reactionResult, commentCountResult] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from('pleziah_bundled_video_comments')
        .select('id,display_name,body,created_at')
        .eq('video_key', videoKey)
        .order('created_at', { ascending: false })
        .limit(3),
      supabase.from('pleziah_bundled_video_reactions')
        .select('user_id,reaction')
        .eq('video_key', videoKey)
        .limit(1000),
      supabase.from('pleziah_bundled_video_comments')
        .select('id', { count: 'exact', head: true })
        .eq('video_key', videoKey)
    ]);

    const currentUser = userResult.data.user;
    if (currentUser) {
      setUserId(currentUser.id);
      const metadata = currentUser.user_metadata || {};
      setDisplayName(String(metadata.full_name || metadata.name || metadata.display_name || 'Pleziah Member').slice(0, 40));
    }

    if (commentResult.error) {
      setLoadError('The video chat could not be loaded.');
    } else {
      setComments([...(commentResult.data || [])].reverse() as VideoComment[]);
    }
    if (!commentCountResult.error) setCommentCount(commentCountResult.count || 0);

    if (reactionResult.error) {
      setLoadError(current => current || 'Likes and repost counts are temporarily unavailable.');
    } else {
      const rows = reactionResult.data || [];
      setLikeCount(rows.filter(row => row.reaction === 'like').length);
      setRepostCount(rows.filter(row => row.reaction === 'repost').length);
      setLiked(!!currentUser && rows.some(row => row.reaction === 'like' && row.user_id === currentUser.id));
      setReposted(!!currentUser && rows.some(row => row.reaction === 'repost' && row.user_id === currentUser.id));
    }
  }, [videoKey]);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id || null);
      const metadata = session?.user?.user_metadata || {};
      if (session?.user) setDisplayName(String(metadata.full_name || metadata.name || 'Pleziah Member').slice(0, 40));
      else setDisplayName('Guest');
      loadedRef.current = false;
      setLiked(false);
      setReposted(false);
      void loadSocial();
    });
    return () => subscription.unsubscribe();
  }, [loadSocial]);

  useEffect(() => {
    const node = articleRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      void loadSocial();
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        void loadSocial();
        observer.disconnect();
      }
    }, { rootMargin: '280px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadSocial]);

  const requireMember = async () => {
    if (!supabase) {
      setNotice('Sign-in is temporarily unavailable.');
      return null;
    }
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      setNotice('Sign in to like and repost videos.');
      onSignIn?.();
      return null;
    }
    setUserId(data.user.id);
    return data.user.id;
  };

  const toggleLike = async () => {
    if (!supabase || busy) return;
    const memberId = await requireMember();
    if (!memberId) return;
    setBusy('like');
    setNotice('');
    if (liked) {
      const { error } = await supabase.from('pleziah_bundled_video_reactions')
        .delete()
        .eq('video_key', videoKey)
        .eq('user_id', memberId)
        .eq('reaction', 'like');
      if (error) setNotice('Could not remove your like. Please try again.');
      else {
        setLiked(false);
        setLikeCount(count => Math.max(0, count - 1));
      }
    } else {
      const { error } = await supabase.from('pleziah_bundled_video_reactions')
        .insert({ video_key: videoKey, user_id: memberId, reaction: 'like' });
      if (error && error.code !== '23505') setNotice('Could not save your like. Please try again.');
      else {
        setLiked(true);
        setLikeCount(count => count + (error ? 0 : 1));
      }
    }
    setBusy(null);
  };

  const repost = async () => {
    if (!supabase || busy || reposted) return;
    const memberId = await requireMember();
    if (!memberId) return;
    setBusy('repost');
    setNotice('');
    const shareUrl = `${window.location.origin}${window.location.pathname}#video-${encodeURIComponent(videoKey)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: 'Watch this on Pleziah', url: shareUrl });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setNotice('Video link copied. Share it with your people.');
      } else {
        setNotice('Sharing is not available in this browser.');
        setBusy(null);
        return;
      }
      const { error } = await supabase.from('pleziah_bundled_video_reactions')
        .insert({ video_key: videoKey, user_id: memberId, reaction: 'repost' });
      if (error && error.code !== '23505') setNotice('Your link was shared, but the repost could not be recorded.');
      else {
        setReposted(true);
        if (!error) setRepostCount(count => count + 1);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setNotice('Could not share this video. Please try again.');
      }
    } finally {
      setBusy(null);
    }
  };

  const sendComment = async (event: FormEvent) => {
    event.preventDefault();
    const body = commentText.trim();
    if (!body || busy || !supabase) return;
    setBusy('comment');
    setNotice('');
    const { data, error } = await supabase.from('pleziah_bundled_video_comments')
      .insert({
        video_key: videoKey,
        visitor_id: getVisitorId(),
        display_name: displayName || 'Guest',
        body
      })
      .select('id,display_name,body,created_at')
      .single();
    if (error) {
      setNotice(error.message.includes('wait') ? 'Please wait a moment before chatting again.' : 'Your message could not be sent. Please try again.');
    } else if (data) {
      setComments(current => [...current, data as VideoComment].slice(-3));
      setCommentCount(count => count + 1);
      setCommentText('');
      setLoadError('');
    }
    setBusy(null);
  };

  const focusChat = () => {
    chatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const input = chatRef.current?.querySelector('input');
    window.setTimeout(() => input?.focus(), 250);
  };

  return (
    <article className="pz-short-card" ref={articleRef} id={`video-${encodeURIComponent(videoKey)}`}>
      <div className="pz-short-stage">
        {url ? (
          <video src={url} controls playsInline preload={preload} poster={thumbnail} />
        ) : embed ? (
          <iframe src={embed} title={title} loading="lazy" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : thumbnail ? (
          <img src={thumbnail} alt={title} />
        ) : (
          <div className="pz-short-empty">Video preview unavailable</div>
        )}
        <div className="pz-short-vignette" />
        <div className="pz-short-caption">
          <small>{sourceLabel}</small>
          <h3>{title}</h3>
          <p>{description}</p>
          {!!tags.length && <div className="pz-short-tags">{tags.slice(0, 5).map(tag => <span key={tag}>#{tag.replace(/-/g, ' ')}</span>)}</div>}
        </div>
        <aside className="pz-short-actions" aria-label="Video actions">
          <button type="button" className={liked ? 'active' : ''} onClick={() => void toggleLike()} aria-label={liked ? 'Unlike video' : 'Like video'} disabled={busy !== null}>
            <Heart size={20} fill={liked ? 'currentColor' : 'none'} /><small>{compactCount(likeCount)}</small>
          </button>
          <button type="button" onClick={focusChat} aria-label="Open video chat">
            <MessageCircle size={20} /><small>{compactCount(commentCount)}</small>
          </button>
          <button type="button" className={reposted ? 'active' : ''} onClick={() => void repost()} aria-label="Repost video" disabled={busy !== null || reposted}>
            <Repeat2 size={20} /><small>{reposted ? 'Reposted' : compactCount(repostCount)}</small>
          </button>
        </aside>
      </div>

      <section className="pz-short-chat" ref={chatRef} aria-label={`Chat for ${title}`}>
        <div className="pz-short-chat-head">
          <div><span>VIDEO CHAT</span><h4>Talk about this Short</h4></div>
          <small>{compactCount(commentCount)} comments</small>
        </div>
        <div className="pz-short-comments" aria-live="polite">
          {comments.length ? comments.map(comment => (
            <div className="pz-short-comment" key={comment.id}>
              <b>{comment.display_name}</b><p>{comment.body}</p>
            </div>
          )) : <p className="pz-short-no-comments">{loadError || 'Be the first to start the conversation.'}</p>}
        </div>
        <form className="pz-short-chat-form" onSubmit={sendComment}>
          <input
            value={commentText}
            onChange={event => setCommentText(event.target.value)}
            maxLength={500}
            placeholder="Write a message…"
            aria-label="Write a message about this video"
          />
          <button type="submit" disabled={!commentText.trim() || busy === 'comment'} aria-label="Send message">
            <Send size={16} />
          </button>
        </form>
        {notice && <p className="pz-short-notice" role="status">{notice}</p>}
      </section>
    </article>
  );
}
