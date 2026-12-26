import { useEffect, useState } from 'react';
import { ExternalLink, Star, ShoppingBag, Store } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './PleziahSections.css';

type Product = {
  id: string;
  title: string;
  description: string;
  price: number | null;
  currency: string;
  image_url: string | null;
  video_url: string | null;
  affiliate_url: string;
  merchant: string;
  rating: number | null;
  review_count: number | null;
};

const partners = [
  {
    name: 'Check.Toys',
    domain: 'check.toys',
    description: 'Discover adult wellness products, accessories and intimate lifestyle essentials.',
    initials: 'CT',
  },
  {
    name: 'LoveSexShop.de',
    domain: 'lovesexshop.de',
    description: 'Explore a curated range of pleasure, wellness and couples’ products.',
    initials: 'LS',
  },
];

const CHECK_TOYS_URL = 'https://check.toys/erotik/?tt=23432_1764053_512363_&r=';

export default function ToysPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [country, setCountry] = useState('ZA');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('pleziah_affiliate_products')
      .select('*')
      .eq('is_active', true)
      .contains('countries', [country])
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setMessage('Product catalogue is being prepared.');
        else setItems((data || []) as Product[]);
      });
  }, [country]);

  return (
    <main className="pz-section-page pz-toys-page">
      <header className="pz-section-hero">
        <span className="pz-kicker">PLEZIAH SHOP · ADULT WELLNESS</span>
        <h1>Explore the collection.</h1>
        <p>Discover trusted partner stores and explore products selected for your lifestyle.</p>
        <label className="pz-country-select">
          Market
          <select value={country} onChange={e => setCountry(e.target.value)}>
            <option value="ZA">South Africa</option>
            <option value="GH">Ghana</option>
            <option value="KE">Kenya</option>
            <option value="INT">International</option>
          </select>
        </label>
      </header>

      <section className="pz-partners-section">
        <div className="pz-section-heading">
          <span className="pz-kicker">OUR PARTNER STORES</span>
          <h2>Shop with our partners</h2>
          <p>Browse the Check.Toys collection through our tracked partner link, with individual product videos and picks appearing as their merchant feed becomes available.</p>
        </div>
        <div className="pz-product-grid pz-toys-grid">
          {partners.map(partner => (
            <article className="pz-product-card pz-partner-feature" key={partner.domain}>
              <div className="pz-product-placeholder pz-partner-mark">
                <Store size={28} />
                <span>{partner.initials}</span>
              </div>
              <div className="pz-product-copy">
                <span className="pz-kicker">TRADETRACKER PARTNER</span>
                <h3>{partner.name}</h3>
                <small>{partner.domain}</small>
                <p>{partner.description}</p>
                {partner.domain === 'check.toys' ? <a className="pz-action-primary" href={CHECK_TOYS_URL} target="_blank" rel="sponsored nofollow noopener">Explore Check.Toys <ExternalLink size={15}/></a> : <span className="pz-partner-status">Partner link coming soon</span>}
              </div>
            </article>
          ))}
        </div>
      </section>

      {message && <p className="pz-inline-error">{message}</p>}

      <section className="pz-catalogue-section">
        <div className="pz-section-heading">
          <span className="pz-kicker">VIDEO & PRODUCT PICKS</span>
          <h2>Featured discoveries</h2>
        </div>
        <div className="pz-product-grid pz-toys-grid">
          {items.map(p => (
            <article className="pz-product-card pz-toy-card" key={p.id}>
              {p.video_url ? (
                <video src={p.video_url} controls playsInline preload="metadata" />
              ) : p.image_url ? (
                <img src={p.image_url} alt={p.title} />
              ) : (
                <div className="pz-product-placeholder"><ShoppingBag size={30} /></div>
              )}
              <div className="pz-product-copy">
                <small>{p.merchant}</small>
                <h3>{p.title}</h3>
                <p>{p.description}</p>
                {p.rating != null && (
                  <span className="pz-rating">
                    <Star size={14} fill="currentColor" /> {p.rating.toFixed(1)} · {p.review_count || 0} reviews
                  </span>
                )}
                {p.price != null && <b>{p.currency} {p.price.toFixed(2)}</b>}
                <a className="pz-action-primary" href={p.affiliate_url} target="_blank" rel="sponsored nofollow noopener">
                  Buy from merchant <ExternalLink size={15} />
                </a>
              </div>
            </article>
          ))}
        </div>
        {!items.length && !message && (
          <p className="pz-inline-error">Our product videos and individual product picks are being prepared.</p>
        )}
      </section>
      <img className="pz-affiliate-tracker" src="https://ti.tradetracker.net/?c=23432&m=1764053&a=512363&r=&t=html" alt="" width="1" height="1"/>
      <p className="pz-affiliate-disclosure">Pleziah may earn a commission from qualifying purchases made through approved partner links.</p>
    </main>
  );
}
