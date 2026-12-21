import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,Wallet,CalendarClock,Clock3,RefreshCw} from 'lucide-react';
import {supabase} from '../lib/supabase';
import './PleziahWalletPage.css';
type WalletRow={chat_credits:number;rewards_pending_usd:number;rewards_available_usd:number;rewards_reserved_usd:number;currency_code:string;country_code:string};
type Reward={id:string;amount_usd:number;status:string;created_at:string};
type Withdrawal={id:string;gross_amount_usd:number;platform_fee_usd:number;net_amount_usd:number;scheduled_for:string;status:string;payout_method:string};
const usd=(v:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(v||0));
export default function PleziahWalletPage(){
 const [wallet,setWallet]=useState<WalletRow|null>(null),[rewards,setRewards]=useState<Reward[]>([]),[withdrawals,setWithdrawals]=useState<Withdrawal[]>([]);
 const [session,setSession]=useState<any>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[market,setMarket]=useState<any>({currencyCode:'USD',rate:1}),[featureEnabled,setFeatureEnabled]=useState(false);
 const [amount,setAmount]=useState('100'),[method,setMethod]=useState('PayPal'),[destination,setDestination]=useState(''),[notice,setNotice]=useState('');
 const load=async()=>{if(!supabase)return;setBusy(true);const {data:{session:s}}=await supabase.auth.getSession();setSession(s);if(!s){setBusy(false);return}
 const [w,r,p]=await Promise.all([
  supabase.from('pleziah_chat_wallets').select('chat_credits,rewards_pending_usd,rewards_available_usd,rewards_reserved_usd,currency_code,country_code').eq('user_id',s.user.id).maybeSingle(),
  supabase.from('pleziah_reward_ledger').select('id,amount_usd,status,created_at').eq('user_id',s.user.id).order('created_at',{ascending:false}).limit(40),
  supabase.from('pleziah_withdrawal_requests').select('id,gross_amount_usd,platform_fee_usd,net_amount_usd,scheduled_for,status,payout_method').eq('user_id',s.user.id).order('created_at',{ascending:false}).limit(20)
 ]);
 if(w.error||r.error||p.error)setError([w.error,r.error,p.error].filter(Boolean).map(x=>x!.message).join(' · '));
 setWallet(w.data as WalletRow|null);setRewards((r.data||[]) as Reward[]);setWithdrawals((p.data||[]) as Withdrawal[]);setBusy(false)};
 useEffect(()=>{fetch('/api/chat/market').then(r=>r.json()).then(d=>setMarket(d)).catch(()=>{});fetch('/api/ai-chat').then(r=>r.json()).then(d=>{setFeatureEnabled(d.enabled===true);if(d.enabled===true)void load();else setBusy(false)}).catch(()=>setBusy(false))},[]);
 const money=(v:number)=>market?.rate&&market.currencyCode&&market.currencyCode!=='USD'?new Intl.NumberFormat(undefined,{style:'currency',currency:market.currencyCode,maximumFractionDigits:2}).format(v*Number(market.rate))+' ('+usd(v)+')':usd(v);
 const request=async()=>{if(!supabase||!session)return;setError('');setNotice('');const {data,error:e}=await supabase.rpc('pleziah_request_withdrawal',{p_amount_usd:Number(amount),p_payout_method:method,p_payout_destination:destination,p_country_code:wallet?.country_code||'ZZ'});if(e){setError(e.message);return}setNotice('Withdrawal scheduled for '+new Date(data.scheduled_for+'T00:00:00').toLocaleDateString());setDestination('');await load()};
 return <main className="plz-wallet"><header><Link to="/adult/shorts"><ArrowLeft size={17}/> Back to Shorts</Link><span>PLEZIAH WALLET</span></header>
  <section className="plz-wallet-hero"><div><small>AVAILABLE REWARDS</small><h1>{money(wallet?.rewards_available_usd||0)}</h1><p>Only funded and verified rewards can be withdrawn.</p></div><Wallet size={35}/></section>
  {!featureEnabled?<section className="plz-wallet-card"><h2>Wallet is being prepared</h2><p>Your wallet will open when chat, reward funding and payout setup are enabled. Your Shorts access is unchanged.</p></section>:!session?<section className="plz-wallet-card"><h2>Sign in to view your wallet</h2><p>Your rewards and payout history are linked to your Pleziah account.</p><Link to="/adult/shorts">Sign in from chat</Link></section>:<>
   <section className="plz-wallet-stats"><article><small>CHAT CREDITS</small><b>{wallet?.chat_credits??0}</b></article><article><small>PENDING REWARDS</small><b>{money(wallet?.rewards_pending_usd||0)}</b></article><article><small>RESERVED FOR PAYOUT</small><b>{money(wallet?.rewards_reserved_usd||0)}</b></article></section>
   <section className="plz-wallet-card"><div className="plz-wallet-title"><div><small>WITHDRAW REWARDS</small><h2>Next payout: 1st or 15th</h2></div><CalendarClock/></div><p>Minimum $100. Proposed platform fee: 5%. Statutory tax, if applicable, is calculated separately.</p>
    <div className="plz-wallet-form"><label>Gross amount (USD)<input type="number" min="100" step=".25" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Payment method<select value={method} onChange={e=>setMethod(e.target.value)}><option>PayPal</option><option>M-Pesa</option><option>Bank transfer</option></select></label><label>Recipient details<input value={destination} onChange={e=>setDestination(e.target.value)} placeholder="PayPal email, mobile or bank details"/></label><button onClick={()=>void request()} disabled={busy||Number(amount)<100||!destination.trim()}>Request next payout</button></div>
    {notice&&<p className="plz-success">{notice}</p>}{error&&<p className="plz-error">{error}</p>}
   </section>
   <section className="plz-wallet-card"><div className="plz-wallet-title"><h2>Recent rewards</h2><button onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button></div>{rewards.length?rewards.map(r=><div className="plz-wallet-row" key={r.id}><span>{new Date(r.created_at).toLocaleDateString()} · {r.status.replace('_',' ')}</span><b>{money(r.amount_usd)}</b></div>):<p>No reward entries yet.</p>}</section>
   <section className="plz-wallet-card"><h2>Withdrawal history</h2>{withdrawals.length?withdrawals.map(w=><div className="plz-wallet-row" key={w.id}><span>{w.scheduled_for} · {w.status} · {w.payout_method}</span><b>{money(w.net_amount_usd)}</b></div>):<p>No withdrawals yet.</p>}</section>
  </>}
  <footer><Clock3 size={14}/> Payout batches are scheduled for the 1st and 15th. Pleziah targets processing within 48 hours after dispatch; provider delays may affect delivery.</footer>
 </main>
}
