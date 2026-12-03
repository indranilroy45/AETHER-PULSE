import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Sun, Moon, Bookmark, RefreshCw, Search, Globe, TrendingUp, TrendingDown,
  Wind, Tv, BookOpen, Calendar, Rocket, History, ExternalLink, X, Check, Copy,
  Share2, Clock, MapPin, ArrowUpRight, Flame, MessageSquare, ChevronRight,
  ChevronLeft, DollarSign, ArrowLeftRight, Film, Palette, Radio, Play, Pause,
  Volume2, VolumeX, Activity, Compass, Cpu, Trash2, Sparkles, HelpCircle,
  BookMarked, Headphones, Award, Layers
} from 'lucide-react';

/* ============================================================================
   1. CONSTANTS, CONFIGURATION & ZERO-AUTH REGISTRY
   ============================================================================ */

const CACHE_PREFIX = 'aether_pulse_zeroauth_v1_';
const CACHE_TTL_MS = 12 * 60 * 1000; // 12 minutes
const BOOKMARKS_KEY = 'aether_pulse_bookmarks_v1';
const THEME_KEY = 'aether_pulse_theme_v1';

const DEFAULT_LOCATION = {
  city: 'Kolkata',
  region: 'West Bengal',
  country: 'India',
  countryCode: 'IN',
  lat: 22.5726,
  lon: 88.3639,
  currency: 'INR',
  timezone: 'Asia/Kolkata',
};

const CATEGORIES = [
  { id: 'top', label: 'Top Pulse' },
  { id: 'india', label: 'India & Local' },
  { id: 'world', label: 'World & Tech' },
  { id: 'markets', label: 'Markets & Crypto' },
  { id: 'aqi', label: 'AQI & Earth Alerts' },
  { id: 'cinema', label: 'Cinema & Radio' },
  { id: 'books', label: 'Books & eBooks' },
  { id: 'holidays', label: 'Holidays & History' },
  { id: 'culture', label: 'Culture & Art' },
];

const INDIA_METROS = [
  { name: 'Kolkata', state: 'West Bengal', lat: 22.5726, lon: 88.3639 },
  { name: 'New Delhi', state: 'Delhi NCR', lat: 28.6139, lon: 77.2090 },
  { name: 'Mumbai', state: 'Maharashtra', lat: 19.0760, lon: 72.8777 },
  { name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lon: 77.5946 },
  { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lon: 80.2707 },
  { name: 'Hyderabad', state: 'Telangana', lat: 17.3850, lon: 78.4867 },
];

const BOOK_FILTERS = [
  { id: 'trending', label: 'Trending Daily', query: '' },
  { id: 'india', label: 'India', query: 'india history society' },
  { id: 'psychology', label: 'Psychology', query: 'psychology cognitive science' },
  { id: 'technology', label: 'Technology', query: 'artificial intelligence computing' },
  { id: 'history', label: 'History', query: 'world history civilization' },
  { id: 'fiction', label: 'Fiction', query: 'modern literary fiction' },
];

const WORD_OF_DAY_POOL = [
  'zeitgeist', 'ephemeral', 'perspicacious', 'serendipity', 'equanimity',
  'ubiquitous', 'sanguine', 'luminous', 'resilience', 'eloquence',
  'catalyst', 'meridian', 'synthesis', 'verisimilitude'
];

const GEOPOLITICS_CODES = [
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'JP', label: 'Japan' },
  { code: 'SG', label: 'Singapore' },
  { code: 'DE', label: 'Germany' },
  { code: 'AU', label: 'Australia' },
  { code: 'AE', label: 'UAE' },
];

const CATEGORY_PALETTES = {
  India: ['#431407', '#0F172A', '#FB923C'],
  Local: ['#083344', '#0F172A', '#22D3EE'],
  World: ['#172554', '#090D16', '#60A5FA'],
  Tech: ['#1E1B4B', '#090D16', '#818CF8'],
  Space: ['#0C4A6E', '#070B14', '#38BDF8'],
  Markets: ['#064E3B', '#070B14', '#34D399'],
  Culture: ['#4C1D95', '#090D16', '#C084FC'],
  Default: ['#111827', '#070B14', '#06B6D4'],
};

/* ============================================================================
   2. UTILITIES, CACHING, PARSERS & ZERO-BROKEN-IMAGE FALLBACK
   ============================================================================ */

function getCached(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > CACHE_TTL_MS) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function setCached(key, data) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchJson(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

async function cachedFetch(key, fetcher, force = false) {
  if (!force) {
    const hit = getCached(key);
    if (hit !== null) return hit;
  }
  const data = await fetcher();
  if (data !== null && data !== undefined) setCached(key, data);
  return data;
}

function decodeHtml(str = '') {
  if (!str) return '';
  return String(str)
    .replace(/<[^>]*>?/gm, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;/g, '’')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .trim();
}

/**
 * Parses GDELT seendate format (e.g. "20261204T063000Z") into ISO string
 */
function parseGdeltDate(seendate) {
  if (!seendate || seendate.length < 15) return new Date().toISOString();
  const y = seendate.slice(0, 4);
  const m = seendate.slice(4, 6);
  const d = seendate.slice(6, 8);
  const hh = seendate.slice(9, 11);
  const mm = seendate.slice(11, 13);
  const ss = seendate.slice(13, 15);
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}Z`;
}

function timeAgo(input) {
  if (!input) return 'Live';
  const date = typeof input === 'number'
    ? new Date(input > 1e12 ? input : input * 1000)
    : new Date(input);
  if (isNaN(date.getTime())) return 'Recent';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function extractDomain(url = '') {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'pulse.wire';
  }
}

function countryFlag(code = '') {
  if (!code || code.length !== 2) return '🌐';
  return code.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

function getAqiSeverity(aqi) {
  if (aqi == null || isNaN(aqi)) {
    return { label: 'N/A', bar: 'w-1/12 bg-slate-500', badge: 'bg-slate-500/20 text-slate-300 border-slate-500/30', dot: 'bg-slate-400' };
  }
  if (aqi <= 50) return { label: 'Good', bar: 'w-1/5 bg-emerald-400', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', dot: 'bg-emerald-400' };
  if (aqi <= 100) return { label: 'Moderate', bar: 'w-2/5 bg-amber-400', badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30', dot: 'bg-amber-400' };
  if (aqi <= 150) return { label: 'Poor', bar: 'w-3/5 bg-orange-500', badge: 'bg-orange-500/15 text-orange-400 border-orange-500/30', dot: 'bg-orange-500' };
  if (aqi <= 200) return { label: 'Unhealthy', bar: 'w-4/5 bg-red-500', badge: 'bg-red-500/15 text-red-400 border-red-500/30', dot: 'bg-red-500' };
  return { label: 'Hazardous', bar: 'w-full bg-purple-500', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40', dot: 'bg-purple-500' };
}

/**
 * Generates a sleek futuristic SVG editorial fallback (Zero Broken Images Rule)
 */
function generateFuturisticFallbackSvg(category = 'World', source = 'Aether Pulse', title = '') {
  const pal = CATEGORY_PALETTES[category] || CATEGORY_PALETTES.Default;
  const catText = String(category).toUpperCase().replace(/[<>&"]/g, '').slice(0, 18);
  const srcText = String(source).replace(/[<>&"]/g, '').slice(0, 32);
  const monogram = (title || catText).trim().charAt(0).toUpperCase() || 'A';

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${pal[0]}"/>
          <stop offset="100%" stop-color="${pal[1]}"/>
        </linearGradient>
        <pattern id="p" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M 36 0 L 0 0 0 36" fill="none" stroke="${pal[2]}" stroke-opacity="0.1" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="800" height="450" fill="url(#g)"/>
      <rect width="800" height="450" fill="url(#p)"/>
      <circle cx="650" cy="110" r="150" fill="${pal[2]}" fill-opacity="0.08"/>
      <rect x="40" y="40" width="720" height="370" rx="8" fill="none" stroke="${pal[2]}" stroke-opacity="0.22" stroke-width="1"/>
      <text x="72" y="96" font-family="monospace" font-size="16" letter-spacing="4" fill="${pal[2]}">AETHER // ${catText}</text>
      <text x="645" y="330" font-family="Georgia, serif" font-size="210" font-weight="700" fill="${pal[2]}" fill-opacity="0.12" text-anchor="middle">${monogram}</text>
      <line x1="72" y1="334" x2="196" y2="334" stroke="#06B6D4" stroke-width="3"/>
      <text x="72" y="370" font-family="Georgia, serif" font-size="24" fill="#F8FAFC" fill-opacity="0.9">${srcText}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/* ============================================================================
   3. ZERO-AUTH PUBLIC API SERVICES
   ============================================================================ */

async function detectVisitorLocation() {
  try {
    const d = await fetchJson('https://ipwho.is/', 5000);
    if (d && d.success !== false && d.city && d.latitude && d.longitude) {
      return {
        city: d.city,
        region: d.region || d.country,
        country: d.country || 'India',
        countryCode: d.country_code || 'IN',
        lat: Number(d.latitude),
        lon: Number(d.longitude),
        currency: d.currency?.code || 'INR',
        timezone: d.timezone?.id || 'Asia/Kolkata',
      };
    }
  } catch {
    // Try secondary zero-auth endpoint
  }
  try {
    const d2 = await fetchJson('https://ip-info.com/json', 4000);
    if (d2 && d2.city) {
      return {
        city: d2.city,
        region: d2.region || d2.country,
        country: d2.country || 'India',
        countryCode: d2.countryCode || 'IN',
        lat: Number(d2.lat || DEFAULT_LOCATION.lat),
        lon: Number(d2.lon || DEFAULT_LOCATION.lon),
        currency: d2.currency || 'INR',
        timezone: d2.timezone || 'Asia/Kolkata',
      };
    }
  } catch {
    // Default cleanly to Kolkata, India
  }
  return DEFAULT_LOCATION;
}

async function fetchGdeltNews(query, categoryLabel) {
  try {
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&maxrecords=16&format=json`;
    const data = await fetchJson(url, 8500);
    return (data?.articles || [])
      .filter((a) => a.title && a.url)
      .map((a, idx) => ({
        id: `gdelt_${categoryLabel}_${idx}_${a.seendate || idx}`,
        title: decodeHtml(a.title),
        summary: `Live global intelligence dispatch from ${a.domain || 'GDELT Wire'} (${a.sourcecountry || 'International'}). Click to read full report at source.`,
        imageUrl: a.socialimage || '',
        source: a.domain || 'GDELT Global',
        category: categoryLabel,
        publishedAt: parseGdeltDate(a.seendate),
        url: a.url,
        country: a.sourcecountry || 'Global',
      }));
  } catch {
    return [];
  }
}

async function fetchInshorts(category = 'national') {
  try {
    const data = await fetchJson(`https://inshortsapi.vercel.app/news?category=${category}`, 4500);
    if (!Array.isArray(data?.data)) return [];
    return data.data.slice(0, 8).map((item, idx) => ({
      id: `inshorts_${category}_${item.id || idx}`,
      title: decodeHtml(item.title),
      summary: decodeHtml(item.content),
      imageUrl: item.imageUrl || '',
      source: 'Inshorts India',
      category: category === 'technology' ? 'Tech' : category === 'business' ? 'Markets' : 'India',
      publishedAt: item.date ? new Date(`${item.date} ${item.time || ''}`).toISOString() : new Date().toISOString(),
      url: item.readMoreUrl || item.url || 'https://inshorts.com',
      country: 'India',
    }));
  } catch {
    return [];
  }
}

async function fetchSpaceflightNews() {
  try {
    const data = await fetchJson('https://api.spaceflightnewsapi.net/v4/articles/?limit=12', 8500);
    return (data?.results || []).map((a) => ({
      id: `space_${a.id}`,
      title: a.title,
      summary: decodeHtml(a.summary),
      imageUrl: a.image_url || '',
      source: a.news_site || 'Spaceflight News',
      category: 'Space',
      publishedAt: a.published_at,
      url: a.url,
      country: 'Global',
    }));
  } catch {
    return [];
  }
}

async function fetchHackerNews(mode = 'top') {
  const map = { top: 'topstories', latest: 'newstories', best: 'beststories' };
  const ids = await fetchJson(`https://hacker-news.firebaseio.com/v0/${map[mode] || 'topstories'}.json`);
  const slice = (ids || []).slice(0, 12);
  const settled = await Promise.allSettled(
    slice.map((id) => fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, 5500))
  );
  return settled
    .filter((r) => r.status === 'fulfilled' && r.value?.title)
    .map((r) => {
      const it = r.value;
      const url = it.url || `https://news.ycombinator.com/item?id=${it.id}`;
      return {
        id: `hn_${it.id}`,
        title: it.title,
        summary: `Trending Hacker News technology thread with ${it.score || 0} upvotes and ${it.descendants || 0} comments by ${it.by || 'contributor'}.`,
        imageUrl: '',
        source: 'Hacker News',
        category: 'Tech',
        publishedAt: (it.time || Math.floor(Date.now() / 1000)) * 1000,
        url,
        score: it.score || 0,
        comments: it.descendants || 0,
        domain: extractDomain(url),
      };
    });
}

async function fetchForexAndCrypto() {
  const [forexRes, cryptoRes] = await Promise.allSettled([
    fetchJson('https://api.frankfurter.app/latest?from=USD', 8000),
    (async () => {
      try {
        const cp = await fetchJson('https://api.coinpaprika.com/v1/tickers?limit=10', 7000);
        if (Array.isArray(cp) && cp.length > 0) {
          return cp.slice(0, 10).map((c) => ({
            id: c.id,
            rank: c.rank,
            name: c.name,
            symbol: c.symbol,
            priceUsd: c.quotes?.USD?.price || 0,
            change24h: c.quotes?.USD?.percent_change_24h || 0,
            marketCap: c.quotes?.USD?.market_cap || 0,
          }));
        }
      } catch {
        // Fallback to CoinLore
      }
      const cl = await fetchJson('https://api.coinlore.net/api/tickers/?limit=10', 7000);
      return (cl?.data || []).slice(0, 10).map((c) => ({
        id: c.id,
        rank: Number(c.rank),
        name: c.name,
        symbol: c.symbol,
        priceUsd: Number(c.price_usd || 0),
        change24h: Number(c.percent_change_24h || 0),
        marketCap: Number(c.market_cap_usd || 0),
      }));
    })(),
  ]);

  const fk = forexRes.status === 'fulfilled' ? forexRes.value : null;
  const forex = fk
    ? {
        date: fk.date,
        rates: { USD: 1, ...fk.rates },
      }
    : {
        date: 'Live',
        rates: { USD: 1, INR: 84.5, EUR: 0.92, GBP: 0.79, JPY: 152, AUD: 1.54, CAD: 1.39 },
      };

  return {
    forex,
    crypto: cryptoRes.status === 'fulfilled' ? cryptoRes.value : [],
  };
}

async function fetchCityAqiWeather(cityObj) {
  const [aqi, weather] = await Promise.all([
    fetchJson(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${cityObj.lat}&longitude=${cityObj.lon}&current=us_aqi,pm2_5,pm10`,
      8000
    ),
    fetchJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${cityObj.lat}&longitude=${cityObj.lon}&current_weather=true`,
      8000
    ),
  ]);
  return {
    ...cityObj,
    aqi: Math.round(aqi?.current?.us_aqi ?? 0),
    pm25: Number(aqi?.current?.pm2_5 ?? 0).toFixed(1),
    pm10: Number(aqi?.current?.pm10 ?? 0).toFixed(1),
    temp: Math.round(weather?.current_weather?.temperature ?? 0),
    wind: Math.round(weather?.current_weather?.windspeed ?? 0),
  };
}

/* ============================================================================
   4. REUSABLE FUTURISTIC UI COMPONENTS
   ============================================================================ */

function SafeImage({ src, alt, category, source, className = '', aspect = 'aspect-video' }) {
  const fallback = useMemo(
    () => generateFuturisticFallbackSvg(category, source, alt),
    [category, source, alt]
  );
  const [currentSrc, setCurrentSrc] = useState(src || fallback);
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    if (src) {
      setCurrentSrc(src);
      setFailed(false);
    } else {
      setCurrentSrc(fallback);
      setFailed(true);
    }
  }, [src, fallback]);

  return (
    <div className={`relative overflow-hidden bg-slate-900/40 dark:bg-slate-900 ${aspect} ${className}`}>
      <img
        src={currentSrc}
        alt={alt || 'News dispatch'}
        loading="lazy"
        onError={() => {
          if (!failed) {
            setFailed(true);
            setCurrentSrc(fallback);
          }
        }}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
      />
    </div>
  );
}

function ShimmerCard() {
  return (
    <div className="glass-card rounded-lg overflow-hidden">
      <div className="aspect-video shimmer-bg" />
      <div className="p-4 space-y-3">
        <div className="h-3 w-24 rounded shimmer-bg" />
        <div className="h-5 w-full rounded shimmer-bg" />
        <div className="h-5 w-3/4 rounded shimmer-bg" />
      </div>
    </div>
  );
}

function SectionHeading({ eyebrow, title, rightNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
      <div>
        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-cyan-600 dark:text-cyan-400 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
          {eyebrow}
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-0.5 text-slate-900 dark:text-white">
          {title}
        </h2>
      </div>
      {rightNode}
    </div>
  );
}

function NewsCard({ article, onOpen, isBookmarked, onToggleBookmark, compact = false }) {
  return (
    <article
      onClick={() => onOpen(article)}
      className="group cursor-pointer glass-card rounded-lg overflow-hidden flex flex-col justify-between transition-all duration-200 hover:border-cyan-500/50 dark:hover:border-cyan-400/40 hover:-translate-y-0.5"
    >
      <div>
        <div className="relative">
          <SafeImage
            src={article.imageUrl}
            alt={article.title}
            category={article.category}
            source={article.source}
          />
          <span className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-widest bg-slate-950/80 text-cyan-300 border border-cyan-500/30 backdrop-blur-md rounded">
            {article.category}
          </span>
          <button
            type="button"
            aria-label="Bookmark"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark(article);
            }}
            className={`absolute top-3 right-3 p-1.5 rounded backdrop-blur-md transition-colors ${
              isBookmarked
                ? 'bg-red-500 text-white'
                : 'bg-slate-950/65 text-white hover:bg-slate-900'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className={compact ? 'p-3.5' : 'p-4 sm:p-5'}>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-red-500 dark:text-red-400 font-semibold uppercase truncate max-w-[140px]">
              {article.source}
            </span>
            <span>•</span>
            <span>{timeAgo(article.publishedAt)}</span>
          </div>

          <h3 className={`font-serif font-bold text-slate-900 dark:text-slate-100 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors leading-snug ${compact ? 'text-base line-clamp-2' : 'text-lg sm:text-xl line-clamp-3'}`}>
            {article.title}
          </h3>

          {!compact && article.summary && (
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
              {article.summary}
            </p>
          )}
        </div>
      </div>

      <div className="px-4 sm:px-5 py-3 border-t border-slate-200/70 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
        <span className="truncate max-w-[70%]">{article.country || 'Global Wire'}</span>
        <span className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 font-semibold">
          Inspect <ArrowUpRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </article>
  );
}

/**
 * Continuous Live News & Market Ticker
 */
function LiveTicker({ headlines, forex, crypto, aqiList, visitorLoc, onOpenArticle }) {
  const items = useMemo(() => {
    const out = [];
    if (forex?.rates) {
      out.push({ type: 'fx', label: 'USD/INR', val: `₹${forex.rates.INR?.toFixed(2)}` });
      const localCur = visitorLoc?.currency;
      if (localCur && localCur !== 'INR' && localCur !== 'USD' && forex.rates[localCur]) {
        out.push({ type: 'fx', label: `USD/${localCur}`, val: forex.rates[localCur].toFixed(2) });
      }
    }
    crypto.slice(0, 2).forEach((c) => {
      out.push({
        type: 'crypto',
        label: c.symbol,
        val: `$${c.priceUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
        chg: c.change24h,
      });
    });
    aqiList.slice(0, 3).forEach((c) => {
      out.push({ type: 'aqi', label: `${c.name} AQI`, val: c.aqi, sev: getAqiSeverity(c.aqi) });
    });
    headlines.slice(0, 6).forEach((art) => out.push({ type: 'news', art }));
    return out;
  }, [headlines, forex, crypto, aqiList, visitorLoc]);

  if (items.length === 0) return null;

  return (
    <div className="bg-slate-950 text-slate-100 border-b border-white/10 overflow-hidden select-none">
      <div className="max-w-[1440px] mx-auto flex items-center">
        <div className="shrink-0 z-10 flex items-center gap-1.5 bg-red-600 px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-widest">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          PULSE LIVE
        </div>
        <div className="relative flex-1 overflow-hidden py-1.5">
          <div className="ticker-track flex items-center gap-8 whitespace-nowrap font-mono text-xs">
            {[...items, ...items].map((it, i) => {
              if (it.type === 'fx') {
                return (
                  <span key={i} className="inline-flex items-center gap-1.5">
                    <span className="text-slate-400">{it.label}</span>
                    <span className="text-cyan-400 font-semibold">{it.val}</span>
                  </span>
                );
              }
              if (it.type === 'crypto') {
                const pos = it.chg >= 0;
                return (
                  <span key={i} className="inline-flex items-center gap-1.5">
                    <span className="text-slate-400">{it.label}</span>
                    <span className="font-semibold text-white">{it.val}</span>
                    <span className={pos ? 'text-emerald-400' : 'text-red-400'}>
                      {pos ? '+' : ''}{it.chg.toFixed(1)}%
                    </span>
                  </span>
                );
              }
              if (it.type === 'aqi') {
                return (
                  <span key={i} className="inline-flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${it.sev.dot}`} />
                    <span className="text-slate-400">{it.label}</span>
                    <span className="font-semibold text-white">{it.val}</span>
                  </span>
                );
              }
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onOpenArticle(it.art)}
                  className="inline-flex items-center gap-2 hover:text-cyan-300 transition-colors font-sans text-xs"
                >
                  <span className="text-red-400 font-mono text-[10px] uppercase font-bold">
                    [{it.art.source}]
                  </span>
                  <span>{it.art.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Hero Newsroom Grid: 1 Full-Bleed Lead + 2 Secondary + Real-Time Live Wire
 */
function HeroGrid({ articles, loading, onOpen, bookmarks, onToggleBookmark }) {
  if (loading && articles.length === 0) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 h-[440px] rounded-lg shimmer-bg" />
        <div className="lg:col-span-3 space-y-6">
          <ShimmerCard />
          <ShimmerCard />
        </div>
        <div className="lg:col-span-3 space-y-3">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 rounded-lg shimmer-bg" />)}
        </div>
      </div>
    );
  }

  const lead = articles[0];
  const secondary = articles.slice(1, 3);
  const wire = articles.slice(3, 8);
  if (!lead) return null;

  const isSaved = bookmarks.some((b) => b.id === lead.id);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Lead Full-Bleed Hero */}
      <div
        onClick={() => onOpen(lead)}
        className="lg:col-span-6 group cursor-pointer relative rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 min-h-[380px] sm:min-h-[480px] flex flex-col justify-end bg-slate-950"
      >
        <div className="absolute inset-0">
          <SafeImage
            src={lead.imageUrl}
            alt={lead.title}
            category={lead.category}
            source={lead.source}
            aspect="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/70 to-transparent" />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleBookmark(lead);
          }}
          className={`absolute top-4 right-4 z-10 p-2 rounded backdrop-blur-md transition-colors ${
            isSaved ? 'bg-red-500 text-white' : 'bg-black/50 text-white hover:bg-black/80'
          }`}
        >
          <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
        </button>

        <div className="relative z-10 p-6 sm:p-8 text-white">
          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-red-600 text-white text-[10px] font-mono font-bold uppercase tracking-widest rounded">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              BREAKING LEAD
            </span>
            <span className="text-xs font-mono text-cyan-300 uppercase">
              {lead.category} • {lead.source}
            </span>
            <span className="text-xs font-mono text-slate-400">{timeAgo(lead.publishedAt)}</span>
          </div>
          <h1 className="font-serif font-bold text-2xl sm:text-4xl leading-tight group-hover:text-cyan-300 transition-colors">
            {lead.title}
          </h1>
          <p className="mt-3 text-sm text-slate-300 line-clamp-3 max-w-2xl leading-relaxed">
            {lead.summary}
          </p>
        </div>
      </div>

      {/* 2 Secondary Feature Cards */}
      <div className="lg:col-span-3 flex flex-col gap-6">
        {secondary.map((art) => (
          <NewsCard
            key={art.id}
            article={art}
            onOpen={onOpen}
            isBookmarked={bookmarks.some((b) => b.id === art.id)}
            onToggleBookmark={onToggleBookmark}
            compact
          />
        ))}
      </div>

      {/* Real-Time Live Wire Column */}
      <div className="lg:col-span-3 glass-card rounded-lg p-5 flex flex-col">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-white/10">
          <h2 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 text-slate-900 dark:text-white">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            Live Wire
          </h2>
          <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 uppercase">GDELT • SPACE</span>
        </div>

        <div className="flex-1 divide-y divide-slate-200/70 dark:divide-white/10">
          {wire.map((item, idx) => (
            <div
              key={item.id}
              onClick={() => onOpen(item)}
              className="group cursor-pointer py-3 first:pt-0 last:pb-0"
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 mb-1">
                <span className="text-cyan-600 dark:text-cyan-400 font-semibold uppercase">
                  0{idx + 1} // {item.category}
                </span>
                <span>{timeAgo(item.publishedAt)}</span>
              </div>
              <h3 className="font-serif font-bold text-sm leading-snug text-slate-900 dark:text-slate-100 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 line-clamp-2 transition-colors">
                {item.title}
              </h3>
              <div className="mt-1 text-[10px] font-mono text-slate-500 truncate">{item.source}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   5. SPECIALIZED ZERO-AUTH INTELLIGENCE MODULES
   ============================================================================ */

/**
 * Markets, Forex & Crypto Desk (Frankfurter + CoinPaprika/CoinLore)
 */
function MarketsCryptoDesk({ forex, crypto, visitorLoc, loading }) {
  const [amount, setAmount] = useState('1000');
  const [fromCur, setFromCur] = useState('USD');
  const [toCur, setToCur] = useState(visitorLoc?.currency && forex?.rates?.[visitorLoc.currency] ? visitorLoc.currency : 'INR');

  const featuredCurrencies = useMemo(() => {
    const base = ['INR', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'];
    if (visitorLoc?.currency && !base.includes(visitorLoc.currency) && forex?.rates?.[visitorLoc.currency]) {
      return [visitorLoc.currency, ...base.slice(0, 5)];
    }
    return base;
  }, [visitorLoc, forex]);

  const inrPerUsd = forex?.rates?.INR || 84.5;

  const converted = useMemo(() => {
    const n = parseFloat(amount);
    if (isNaN(n) || !forex?.rates) return '—';
    const rFrom = forex.rates[fromCur] || 1;
    const rTo = forex.rates[toCur] || 1;
    return ((n / rFrom) * rTo).toLocaleString(undefined, { maximumFractionDigits: 2 });
  }, [amount, fromCur, toCur, forex]);

  return (
    <section className="space-y-6">
      <SectionHeading
        eyebrow="Zero-Auth Financial Telemetry"
        title="Markets, Forex & Digital Assets"
        rightNode={<span className="text-xs font-mono text-slate-500">Frankfurter ECB • CoinPaprika</span>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Forex & Converter */}
        <div className="lg:col-span-5 glass-card rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-cyan-500" />
                Live Forex (1 USD Base)
              </h3>
              <span className="text-[11px] font-mono text-slate-500">{forex?.date || 'Live'}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {featuredCurrencies.map((cur) => {
                const rate = forex?.rates?.[cur];
                return (
                  <div
                    key={cur}
                    className={`p-3 rounded-md border ${
                      cur === 'INR' || cur === visitorLoc?.currency
                        ? 'bg-cyan-500/10 border-cyan-500/30'
                        : 'bg-slate-100/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                      USD/{cur}
                    </div>
                    <div className="font-mono text-lg font-bold mt-0.5 text-slate-900 dark:text-white">
                      {rate ? rate.toFixed(cur === 'JPY' ? 1 : 2) : '—'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-white/10">
            <div className="text-xs font-mono font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Interactive Currency Converter
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-slate-100 dark:bg-slate-900/80 border border-slate-300 dark:border-white/10 rounded focus:outline-none focus:border-cyan-400"
              />
              <select
                value={fromCur}
                onChange={(e) => setFromCur(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-slate-100 dark:bg-slate-900/80 border border-slate-300 dark:border-white/10 rounded"
              >
                {['USD', ...featuredCurrencies].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={toCur}
                onChange={(e) => setToCur(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-slate-100 dark:bg-slate-900/80 border border-slate-300 dark:border-white/10 rounded"
              >
                {['USD', ...featuredCurrencies].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="mt-3 p-3 rounded bg-slate-950 text-white flex items-center justify-between font-mono border border-cyan-500/30">
              <span className="text-xs text-slate-400">{amount || 0} {fromCur} =</span>
              <span className="text-base font-bold text-cyan-400">{converted} {toCur}</span>
            </div>
          </div>
        </div>

        {/* Top 10 Crypto */}
        <div className="lg:col-span-7 glass-card rounded-lg p-5 overflow-x-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-500" />
              Top 10 Cryptocurrencies (USD & INR)
            </h3>
            <span className="text-[11px] font-mono text-slate-500">Live 24h Delta</span>
          </div>

          {loading && crypto.length === 0 ? (
            <div className="space-y-2">{[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-10 rounded shimmer-bg" />)}</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-[10px] font-mono uppercase text-slate-500">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-3">Asset</th>
                  <th className="py-2 pr-3 text-right">USD</th>
                  <th className="py-2 pr-3 text-right hidden sm:table-cell">INR</th>
                  <th className="py-2 pr-3 text-right">24h</th>
                  <th className="py-2 text-right hidden md:table-cell">Mkt Cap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/5 font-mono text-xs">
                {crypto.map((c) => {
                  const pos = c.change24h >= 0;
                  const priceInr = c.priceUsd * inrPerUsd;
                  return (
                    <tr key={c.id} className="hover:bg-slate-100/60 dark:hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-2 text-slate-500">{c.rank}</td>
                      <td className="py-2.5 pr-3">
                        <span className="font-sans font-semibold text-slate-900 dark:text-white mr-1.5">{c.name}</span>
                        <span className="text-[10px] text-slate-500">{c.symbol}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold">
                        ${c.priceUsd < 1 ? c.priceUsd.toFixed(4) : c.priceUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-500 dark:text-slate-400 hidden sm:table-cell">
                        ₹{priceInr < 100 ? priceInr.toFixed(2) : Math.round(priceInr).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          pos ? 'bg-emerald-500/15 text-emerald-500' : 'bg-red-500/15 text-red-400'
                        }`}>
                          {pos ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {pos ? '+' : ''}{c.change24h.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-2.5 text-right text-slate-500 hidden md:table-cell">
                        ${(c.marketCap / 1e9).toFixed(1)}B
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * AQI, Weather, USGS Seismic Alerts & SpaceX Telemetry
 */
function AqiEarthSpaceDesk({ aqiList, loading }) {
  const [quakes, setQuakes] = useState([]);
  const [spacex, setSpacex] = useState(null);

  useEffect(() => {
    Promise.allSettled([
      cachedFetch('usgs_quakes', () =>
        fetchJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson', 8000)
      ),
      cachedFetch('spacex_latest', () =>
        fetchJson('https://api.spacexdata.com/v4/launches/latest', 8000)
      ),
    ]).then(([qRes, sxRes]) => {
      if (qRes.status === 'fulfilled') setQuakes((qRes.value?.features || []).slice(0, 6));
      if (sxRes.status === 'fulfilled') setSpacex(sxRes.value || null);
    });
  }, []);

  return (
    <section className="space-y-8">
      <SectionHeading
        eyebrow="Atmospheric, Seismic & Orbital Telemetry"
        title="Hyper-Local AQI & Live Earth Alerts"
        rightNode={<span className="text-xs font-mono text-slate-500">Open-Meteo • USGS • SpaceX v4</span>}
      />

      {/* AQI Grid (Visitor City First + Indian Metros) */}
      {loading && aqiList.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-36 rounded-lg shimmer-bg" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {aqiList.map((city) => {
            const sev = getAqiSeverity(city.aqi);
            return (
              <div
                key={`${city.name}_${city.isVisitor ? 'v' : 'in'}`}
                className={`glass-card rounded-lg p-4 flex flex-col justify-between ${
                  city.isVisitor ? 'ring-1 ring-cyan-500/60' : ''
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-cyan-500" />
                      <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white">
                        {city.name}
                      </h3>
                      {city.isVisitor && (
                        <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-cyan-500/20 text-cyan-400 rounded">
                          Your City
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{city.state}</p>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{city.temp}°C</div>
                    <div className="text-[10px] text-slate-500">{city.wind} km/h wind</div>
                  </div>
                </div>

                {/* Health Severity Bar */}
                <div className="mt-4 space-y-2">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div className={`h-full rounded-full ${sev.bar}`} />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${sev.badge}`}>
                      AQI {city.aqi} · {sev.label}
                    </span>
                    <div className="text-[11px] text-slate-500 flex gap-2">
                      <span>PM2.5: <strong className="text-slate-900 dark:text-slate-200">{city.pm25}</strong></span>
                      <span>PM10: <strong className="text-slate-900 dark:text-slate-200">{city.pm10}</strong></span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* USGS Earthquakes + SpaceX Launch Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card rounded-lg p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-white/10">
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Activity className="w-4 h-4 text-red-500" />
              USGS Live Seismic Alerts (M4.5+ Past 24h)
            </h3>
            <span className="text-[10px] font-mono text-slate-500">{quakes.length} events</span>
          </div>
          <div className="space-y-2.5">
            {quakes.map((q) => {
              const mag = Number(q.properties?.mag || 0);
              const depth = Number(q.geometry?.coordinates?.[2] || 0).toFixed(1);
              return (
                <a
                  key={q.id}
                  href={q.properties?.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 p-2.5 rounded bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 hover:border-red-500/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`shrink-0 px-2 py-1 font-mono text-xs font-bold rounded ${
                      mag >= 6 ? 'bg-red-600 text-white' : mag >= 5 ? 'bg-orange-500/20 text-orange-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      M {mag.toFixed(1)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate text-slate-900 dark:text-slate-100">
                        {q.properties?.place}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        Depth {depth} km • {timeAgo(q.properties?.time)}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </a>
              );
            })}
          </div>
        </div>

        {/* SpaceX Live Telemetry Card */}
        <div className="lg:col-span-5 glass-card rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-white/10">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                <Rocket className="w-4 h-4 text-cyan-500" />
                SpaceX Orbital Mission Log
              </h3>
              <span className="text-[10px] font-mono text-emerald-500 font-bold">LIVE TELEMETRY</span>
            </div>

            {spacex ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  {spacex.links?.patch?.small && (
                    <img
                      src={spacex.links.patch.small}
                      alt={spacex.name}
                      className="w-16 h-16 object-contain shrink-0"
                    />
                  )}
                  <div>
                    <div className="text-[10px] font-mono uppercase text-cyan-500">
                      Flight #{spacex.flight_number}
                    </div>
                    <h4 className="font-serif font-bold text-xl">{spacex.name}</h4>
                    <div className="text-xs font-mono text-slate-500 mt-0.5">
                      {new Date(spacex.date_utc).toLocaleDateString('en-US', { dateStyle: 'medium' })} •{' '}
                      <span className={spacex.success ? 'text-emerald-400' : 'text-amber-400'}>
                        {spacex.success ? 'Mission Success' : 'Completed'}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-4">
                  {spacex.details || 'Orbital payload deployment recorded via SpaceX v4 public telemetry.'}
                </p>
              </div>
            ) : (
              <div className="h-32 shimmer-bg rounded" />
            )}
          </div>

          {spacex?.links?.webcast && (
            <a
              href={spacex.links.webcast}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-mono font-bold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-500/25 transition-colors"
            >
              Watch Launch Webcast <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Hacker News Tech & Startup Wire
 */
function HackerNewsSection({ onOpen }) {
  const [tab, setTab] = useState('top');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    cachedFetch(`hn_${tab}`, () => fetchHackerNews(tab))
      .then((d) => active && setItems(d || []))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [tab]);

  return (
    <section className="glass-card rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyan-500" />
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest">
            Hacker News Tech & Startup Wire
          </h3>
        </div>
        <div className="inline-flex rounded border border-slate-200 dark:border-white/10 p-0.5">
          {['top', 'latest', 'best'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setTab(m)}
              className={`px-2.5 py-1 text-[10px] font-mono uppercase rounded transition-colors ${
                tab === m
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-16 rounded shimmer-bg" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((st, i) => (
            <div
              key={st.id}
              onClick={() => onOpen(st)}
              className="group cursor-pointer p-3 rounded bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 hover:border-cyan-500/40 flex gap-3 transition-colors"
            >
              <span className="font-mono text-xs font-bold text-slate-400 w-5 shrink-0">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="font-serif font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-cyan-500 line-clamp-2">
                  {st.title}
                </h4>
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[10px] font-mono text-slate-500">
                  <span className="px-1.5 py-0.5 bg-slate-200 dark:bg-white/10 rounded">{st.domain}</span>
                  <span className="inline-flex items-center gap-0.5 text-orange-500">
                    <Flame className="w-3 h-3" /> {st.score}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <MessageSquare className="w-3 h-3" /> {st.comments}
                  </span>
                  <span>{timeAgo(st.publishedAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Cinema (iTunes), TVMaze, Jikan Anime, Radio Browser & Open Trivia DB
 */
function CinemaRadioDesk({ visitorLoc, radioStations, currentStation, isPlaying, onPlayStation }) {
  const [movieQuery, setMovieQuery] = useState('India');
  const [mediaType, setMediaType] = useState('movie');
  const [itunesItems, setItunesItems] = useState([]);
  const [tvShows, setTvShows] = useState([]);
  const [anime, setAnime] = useState([]);
  const [trivia, setTrivia] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState(null);

  const searchItunes = useCallback(async (q, media) => {
    try {
      const data = await cachedFetch(`itunes_${media}_${q}`, () =>
        fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=${media}&country=in&limit=8`, 8000)
      );
      setItunesItems(data?.results || []);
    } catch {
      setItunesItems([]);
    }
  }, []);

  useEffect(() => {
    searchItunes(movieQuery, mediaType);
  }, [mediaType]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    Promise.allSettled([
      cachedFetch('tvmaze_top', async () => {
        const d = await fetchJson('https://api.tvmaze.com/shows?page=0', 8000);
        return (d || []).filter((s) => s.rating?.average >= 8.2 && s.image?.medium).slice(0, 6);
      }),
      cachedFetch('jikan_anime', async () => {
        const d = await fetchJson('https://api.jikan.moe/v4/top/anime?limit=6', 8000);
        return d?.data || [];
      }),
      cachedFetch('opentdb_daily', async () => {
        const d = await fetchJson('https://opentdb.com/api.php?amount=5&type=multiple', 8000);
        return (d?.results || []).map((q) => {
          const opts = [...q.incorrect_answers, q.correct_answer].sort(() => Math.random() - 0.5);
          return { ...q, options: opts };
        });
      }),
    ]).then(([tvR, anR, trR]) => {
      if (tvR.status === 'fulfilled') setTvShows(tvR.value || []);
      if (anR.status === 'fulfilled') setAnime(anR.value || []);
      if (trR.status === 'fulfilled') setTrivia(trR.value || []);
    });
  }, []);

  const activeQ = trivia[qIdx];

  return (
    <section className="space-y-8">
      <SectionHeading
        eyebrow="Cinema, Broadcast & Interactive"
        title="Cinema, TV, Live Radio & Daily Quiz"
        rightNode={<span className="text-xs font-mono text-slate-500">iTunes • TVMaze • Jikan • Radio Browser</span>}
      />

      {/* iTunes Movie & Podcast Explorer */}
      <div className="glass-card rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            <Film className="w-4 h-4 text-cyan-500" />
            iTunes Cinema & Podcast Explorer (IN)
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (movieQuery.trim()) searchItunes(movieQuery.trim(), mediaType);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="inline-flex rounded border border-slate-200 dark:border-white/10 p-0.5 text-[10px] font-mono">
              {['movie', 'podcast'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMediaType(m)}
                  className={`px-2 py-1 uppercase rounded ${
                    mediaType === m ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-500'
                  }`}
                >
                  {m}s
                </button>
              ))}
            </div>
            <input
              type="text"
              value={movieQuery}
              onChange={(e) => setMovieQuery(e.target.value)}
              placeholder="Search films or podcasts..."
              className="px-3 py-1 text-xs bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="px-3 py-1 text-xs font-mono font-bold bg-cyan-500 text-slate-950 rounded"
            >
              Search
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {itunesItems.map((it) => (
            <a
              key={it.trackId || it.collectionId}
              href={it.trackViewUrl || it.collectionViewUrl}
              target="_blank"
              rel="noreferrer"
              className="group block rounded overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100/50 dark:bg-white/[0.02]"
            >
              <SafeImage
                src={it.artworkUrl100?.replace('100x100', '400x400')}
                alt={it.trackName || it.collectionName}
                category="Culture"
                source="iTunes"
                aspect="aspect-square"
              />
              <div className="p-2">
                <div className="font-serif font-bold text-xs line-clamp-1 group-hover:text-cyan-400">
                  {it.trackName || it.collectionName}
                </div>
                <div className="text-[10px] font-mono text-slate-500 truncate">
                  {it.primaryGenreName}
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* Live Radio Stations + Open Trivia DB */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Radio Browser */}
        <div className="lg:col-span-7 glass-card rounded-lg p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-white/10">
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Radio className="w-4 h-4 text-red-500" />
              Live News & Music Radio ({visitorLoc?.country} & India)
            </h3>
            <span className="text-[10px] font-mono text-cyan-500">Click to Stream</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {radioStations.slice(0, 8).map((st) => {
              const active = currentStation?.stationuuid === st.stationuuid;
              return (
                <button
                  key={st.stationuuid}
                  type="button"
                  onClick={() => onPlayStation(st)}
                  className={`text-left p-3 rounded border transition-all flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-cyan-500/15 border-cyan-500/60'
                      : 'bg-slate-100/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 hover:border-cyan-500/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-xs truncate text-slate-900 dark:text-white">
                      {st.name}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">
                      {st.countrycode} • {st.bitrate || 128}kbps • {st.tags?.split(',')[0] || 'Live'}
                    </div>
                  </div>
                  <div className={`p-2 rounded-full shrink-0 ${active && isPlaying ? 'bg-red-500 text-white' : 'bg-cyan-500/20 text-cyan-400'}`}>
                    {active && isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Open Trivia DB 5-Question Quiz */}
        <div className="lg:col-span-5 glass-card rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-white/10">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-cyan-500" />
                Daily Newsroom Quiz
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-400 rounded">
                Score: {score}/{trivia.length || 5}
              </span>
            </div>

            {activeQ ? (
              <div className="space-y-3">
                <div className="text-[10px] font-mono uppercase text-slate-500">
                  Q{qIdx + 1} of {trivia.length} • {decodeHtml(activeQ.category)}
                </div>
                <p className="font-serif font-bold text-base leading-snug">
                  {decodeHtml(activeQ.question)}
                </p>
                <div className="space-y-2 pt-1">
                  {activeQ.options.map((opt) => {
                    const isCorrect = opt === activeQ.correct_answer;
                    const isPicked = picked === opt;
                    let cls = 'border-slate-200 dark:border-white/10 hover:border-cyan-500/50';
                    if (picked) {
                      if (isCorrect) cls = 'bg-emerald-500/20 border-emerald-500 text-emerald-300';
                      else if (isPicked) cls = 'bg-red-500/20 border-red-500 text-red-300';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={!!picked}
                        onClick={() => {
                          setPicked(opt);
                          if (isCorrect) setScore((s) => s + 1);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs rounded border transition-colors ${cls}`}
                      >
                        {decodeHtml(opt)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">
                Quiz complete! Final Score: <strong>{score}/{trivia.length}</strong>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 flex justify-between items-center">
            <span className="text-[10px] font-mono text-slate-500">Open Trivia DB</span>
            {activeQ ? (
              <button
                type="button"
                disabled={!picked}
                onClick={() => {
                  setPicked(null);
                  setQIdx((i) => i + 1);
                }}
                className="px-3 py-1 text-xs font-mono font-bold bg-cyan-500 text-slate-950 rounded disabled:opacity-40"
              >
                {qIdx + 1 < trivia.length ? 'Next Question →' : 'Finish'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQIdx(0);
                  setScore(0);
                  setPicked(null);
                }}
                className="px-3 py-1 text-xs font-mono font-bold bg-cyan-500 text-slate-950 rounded"
              >
                Play Again
              </button>
            )}
          </div>
        </div>
      </div>

      {/* TVMaze & Jikan Anime Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-lg p-5">
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 mb-4">
            <Tv className="w-4 h-4 text-cyan-500" />
            Acclaimed Television (TVMaze)
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {tvShows.slice(0, 3).map((s) => (
              <a key={s.id} href={s.url} target="_blank" rel="noreferrer" className="group block rounded overflow-hidden border border-slate-200 dark:border-white/10">
                <SafeImage src={s.image?.medium} alt={s.name} category="Culture" source="TVMaze" aspect="aspect-[2/3]" />
                <div className="p-2">
                  <div className="font-serif font-bold text-xs line-clamp-1 group-hover:text-cyan-400">{s.name}</div>
                  <div className="text-[10px] font-mono text-slate-500">★ {s.rating?.average}</div>
                </div>
              </a>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-lg p-5">
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-cyan-500" />
            Top Anime & Pop Culture (Jikan)
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {anime.slice(0, 3).map((a) => (
              <a key={a.mal_id} href={a.url} target="_blank" rel="noreferrer" className="group block rounded overflow-hidden border border-slate-200 dark:border-white/10">
                <SafeImage src={a.images?.jpg?.image_url} alt={a.title} category="Culture" source="Jikan" aspect="aspect-[2/3]" />
                <div className="p-2">
                  <div className="font-serif font-bold text-xs line-clamp-1 group-hover:text-cyan-400">{a.title}</div>
                  <div className="text-[10px] font-mono text-slate-500">★ {a.score || '—'}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Books (Open Library), Free eBooks (Gutendex) & Word of the Day (Free Dictionary)
 */
function BooksLiteratureDesk() {
  const [filter, setFilter] = useState('trending');
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState([]);
  const [ebooks, setEbooks] = useState([]);
  const [wordData, setWordData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadBooks = useCallback(async (fId, customQ = '') => {
    setLoading(true);
    try {
      const data = await cachedFetch(`ol_${fId}_${customQ}`, async () => {
        if (customQ.trim()) {
          const r = await fetchJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(customQ)}&limit=10`);
          return (r?.docs || []).map((b) => ({ key: b.key, title: b.title, author: b.author_name?.[0] || 'Author', year: b.first_publish_year, cover: b.cover_i }));
        }
        if (fId === 'trending') {
          const r = await fetchJson('https://openlibrary.org/trending/daily.json?limit=10');
          return (r?.works || []).slice(0, 10).map((b) => ({ key: b.key, title: b.title, author: b.author_name?.[0] || 'Author', year: b.first_publish_year, cover: b.cover_i }));
        }
        const preset = BOOK_FILTERS.find((x) => x.id === fId);
        const r = await fetchJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(preset?.query || fId)}&limit=10`);
        return (r?.docs || []).map((b) => ({ key: b.key, title: b.title, author: b.author_name?.[0] || 'Author', year: b.first_publish_year, cover: b.cover_i }));
      });
      setBooks(data || []);
    } catch {
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBooks(filter);
  }, [filter, loadBooks]);

  useEffect(() => {
    const dayIdx = new Date().getDate() % WORD_OF_DAY_POOL.length;
    const w = WORD_OF_DAY_POOL[dayIdx];
    Promise.allSettled([
      cachedFetch('gutendex_top', () => fetchJson('https://gutendex.com/books/', 9000)),
      cachedFetch(`dict_${w}`, () => fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${w}`, 7000)),
    ]).then(([gRes, dRes]) => {
      if (gRes.status === 'fulfilled') setEbooks((gRes.value?.results || []).slice(0, 6));
      if (dRes.status === 'fulfilled' && Array.isArray(dRes.value)) setWordData(dRes.value[0]);
    });
  }, []);

  const playPronunciation = () => {
    const audioUrl = wordData?.phonetics?.find((p) => p.audio)?.audio;
    if (audioUrl) {
      new Audio(audioUrl).play().catch(() => {});
    }
  };

  return (
    <section className="space-y-8">
      <SectionHeading
        eyebrow="Literature, Public-Domain eBooks & Lexicon"
        title="Books & Free eBooks Library"
        rightNode={
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) loadBooks('search', query);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Open Library..."
              className="px-3 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded"
            />
            <button type="submit" className="px-3 py-1 text-xs font-mono font-bold bg-cyan-500 text-slate-950 rounded">
              Find
            </button>
          </form>
        }
      />

      {/* Open Library Filter Pills + Shelf */}
      <div className="space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {BOOK_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setQuery('');
                setFilter(f.id);
              }}
              className={`shrink-0 px-3 py-1 text-xs font-mono rounded border transition-colors ${
                filter === f.id
                  ? 'bg-cyan-500 text-slate-950 border-cyan-500 font-bold'
                  : 'border-slate-300 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-cyan-500/50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-56 rounded-lg shimmer-bg" />)}
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {books.map((b) => (
              <a
                key={b.key}
                href={`https://openlibrary.org${b.key}`}
                target="_blank"
                rel="noreferrer"
                className="group snap-start shrink-0 w-40 glass-card rounded-lg overflow-hidden flex flex-col hover:border-cyan-500/50 transition-colors"
              >
                <SafeImage
                  src={b.cover ? `https://covers.openlibrary.org/b/id/${b.cover}-M.jpg` : ''}
                  alt={b.title}
                  category="Culture"
                  source="Open Library"
                  aspect="aspect-[2/3]"
                />
                <div className="p-2.5 flex-1 flex flex-col justify-between">
                  <div className="font-serif font-bold text-xs line-clamp-2 group-hover:text-cyan-400">{b.title}</div>
                  <div className="mt-1 text-[10px] font-mono text-slate-500 truncate">{b.author}</div>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Gutendex Free eBooks + Word of the Day */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 glass-card rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-cyan-500" />
              Free Public-Domain eBooks (Gutendex / Project Gutenberg)
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {ebooks.map((eb) => {
              const readUrl = eb.formats?.['text/html'] || eb.formats?.['application/epub+zip'] || `https://www.gutenberg.org/ebooks/${eb.id}`;
              return (
                <a
                  key={eb.id}
                  href={readUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="group p-3 rounded bg-slate-100/60 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-cyan-500/50 flex gap-3 transition-colors"
                >
                  <div className="w-12 shrink-0">
                    <SafeImage
                      src={eb.formats?.['image/jpeg']}
                      alt={eb.title}
                      category="Culture"
                      source="Gutendex"
                      aspect="aspect-[2/3]"
                      className="rounded-sm"
                    />
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div className="font-serif font-bold text-xs line-clamp-2 group-hover:text-cyan-400">{eb.title}</div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">{eb.authors?.[0]?.name}</div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>

        {/* Word of the Day */}
        <div className="lg:col-span-4 glass-card rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-white/10">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-cyan-500">
                Word of the Day
              </span>
              {wordData?.phonetics?.some((p) => p.audio) && (
                <button
                  type="button"
                  onClick={playPronunciation}
                  className="p-1.5 rounded bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25"
                  aria-label="Listen pronunciation"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )}
            </div>
            {wordData ? (
              <div className="space-y-2.5">
                <h4 className="font-serif font-bold text-3xl capitalize text-slate-900 dark:text-white">
                  {wordData.word}
                </h4>
                <div className="text-xs font-mono text-cyan-500">
                  {wordData.phonetic || wordData.phonetics?.[0]?.text || ''} •{' '}
                  <span className="italic text-slate-500">{wordData.meanings?.[0]?.partOfSpeech}</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {wordData.meanings?.[0]?.definitions?.[0]?.definition}
                </p>
              </div>
            ) : (
              <div className="h-28 shimmer-bg rounded" />
            )}
          </div>
          <div className="mt-4 text-[10px] font-mono text-slate-500">Powered by Free Dictionary API</div>
        </div>
      </div>
    </section>
  );
}

/**
 * Holidays (Nager.Date), On This Day (Wikimedia), Chronicling America & Art Institute of Chicago
 */
function HolidaysHistoryCultureDesk({ visitorLoc, mode = 'all' }) {
  const [worldHolidays, setWorldHolidays] = useState([]);
  const [localHolidays, setLocalHolidays] = useState([]);
  const [historyEvents, setHistoryEvents] = useState([]);
  const [artworks, setArtworks] = useState([]);
  const [artIdx, setArtIdx] = useState(0);
  const [archives, setArchives] = useState([]);

  useEffect(() => {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const yr = now.getFullYear();
    const cc = visitorLoc?.countryCode || 'US';

    Promise.allSettled([
      cachedFetch('nager_world', () => fetchJson('https://date.nager.at/api/v3/NextPublicHolidaysWorldwide', 8000)),
      cachedFetch(`nager_${yr}_${cc}`, () => fetchJson(`https://date.nager.at/api/v3/PublicHolidays/${yr}/${cc}`, 7000)),
      cachedFetch(`wiki_otd_${mm}_${dd}`, () => fetchJson(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${mm}/${dd}`, 8000)),
      cachedFetch('artic_gallery', async () => {
        const d = await fetchJson('https://api.artic.edu/api/v1/artworks?limit=8&fields=id,title,artist_display,date_display,image_id', 8000);
        return (d?.data || []).filter((a) => a.image_id);
      }),
      cachedFetch('loc_archives', () => fetchJson('https://chroniclingamerica.loc.gov/search/pages/results/?andtext=India&format=json&rows=6', 7000)),
    ]).then(([wR, lR, hR, aR, locR]) => {
      if (wR.status === 'fulfilled') setWorldHolidays((wR.value || []).slice(0, 6));
      if (lR.status === 'fulfilled') setLocalHolidays((lR.value || []).slice(0, 6));
      if (hR.status === 'fulfilled') setHistoryEvents((hR.value?.events || []).slice(0, 6));
      if (aR.status === 'fulfilled') setArtworks(aR.value || []);
      if (locR.status === 'fulfilled') setArchives((locR.value?.items || []).slice(0, 4));
    });
  }, [visitorLoc]);

  const currentArt = artworks[artIdx];

  return (
    <section className="space-y-8">
      {(mode === 'all' || mode === 'holidays') && (
        <div className="space-y-6">
          <SectionHeading
            eyebrow="Global Calendar & Heritage"
            title="Public Holidays & On This Day in History"
            rightNode={<span className="text-xs font-mono text-slate-500">Nager.Date • Wikimedia • Library of Congress</span>}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Holidays */}
            <div className="lg:col-span-6 glass-card rounded-lg p-5 space-y-4">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                <Calendar className="w-4 h-4 text-cyan-500" />
                Upcoming Global Holidays
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {worldHolidays.slice(0, 4).map((h, i) => (
                  <div key={i} className="p-3 rounded bg-slate-100/60 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
                    <div className="text-[10px] font-mono text-cyan-500">
                      {countryFlag(h.countryCode)} {h.countryCode} • {h.date}
                    </div>
                    <div className="font-serif font-bold text-sm mt-1 truncate">{h.name}</div>
                  </div>
                ))}
              </div>
              {localHolidays.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-white/10">
                  <div className="text-[10px] font-mono uppercase text-slate-500 mb-2">
                    {visitorLoc?.country} Public Holidays
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {localHolidays.slice(0, 4).map((lh, i) => (
                      <span key={i} className="px-2 py-0.5 text-[11px] font-mono bg-cyan-500/10 text-cyan-400 rounded">
                        {lh.date} · {lh.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Wikimedia On This Day + Chronicling America */}
            <div className="lg:col-span-6 glass-card rounded-lg p-5 space-y-4">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                <History className="w-4 h-4 text-cyan-500" />
                On This Day in History ({new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})
              </h3>
              <div className="space-y-2.5">
                {historyEvents.slice(0, 4).map((ev, i) => (
                  <div key={i} className="flex gap-3 text-xs">
                    <span className="font-mono font-bold text-cyan-500 w-11 shrink-0">{ev.year}</span>
                    <p className="text-slate-700 dark:text-slate-300 line-clamp-2">{ev.text}</p>
                  </div>
                ))}
              </div>
              {archives.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-white/10">
                  <div className="text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                    From the Archives (Chronicling America)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {archives.slice(0, 3).map((a, idx) => (
                      <a
                        key={idx}
                        href={`https://chroniclingamerica.loc.gov${a.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-serif hover:text-cyan-400 underline underline-offset-2"
                      >
                        {a.title} ({a.date?.slice(0, 4)})
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {(mode === 'all' || mode === 'culture') && currentArt && (
        <div className="space-y-5">
          <SectionHeading
            eyebrow="Museum Collection"
            title="Masterpiece of the Day — Art Institute of Chicago"
            rightNode={
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setArtIdx((p) => (p - 1 + artworks.length) % artworks.length)}
                  className="p-1.5 rounded border border-slate-300 dark:border-white/10 hover:border-cyan-500"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono px-2">{artIdx + 1}/{artworks.length}</span>
                <button
                  type="button"
                  onClick={() => setArtIdx((p) => (p + 1) % artworks.length)}
                  className="p-1.5 rounded border border-slate-300 dark:border-white/10 hover:border-cyan-500"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            }
          />

          <div className="glass-card rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-6">
              <SafeImage
                src={`https://www.artic.edu/iiif/2/${currentArt.image_id}/full/843,/0/default.jpg`}
                alt={currentArt.title}
                category="Culture"
                source="Art Institute of Chicago"
                aspect="aspect-[4/3] h-full"
              />
            </div>
            <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-500">
                  Fine Art Archive
                </span>
                <h3 className="font-serif font-bold text-2xl sm:text-3xl mt-2">
                  {currentArt.title}
                </h3>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                  {currentArt.artist_display}
                </p>
                <p className="mt-1 text-xs font-mono text-slate-500">
                  {currentArt.date_display}
                </p>
              </div>
              <a
                href={`https://www.artic.edu/artworks/${currentArt.id}`}
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-flex items-center gap-2 text-xs font-mono font-bold text-cyan-500 hover:underline"
              >
                Inspect Museum Provenance <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ============================================================================
   6. DRAWERS & MODALS (READER, BOOKMARKS, COUNTRY INTELLIGENCE)
   ============================================================================ */

function QuickReadModal({ article, onClose, isBookmarked, onToggleBookmark }) {
  const [copied, setCopied] = useState(false);
  if (!article) return null;

  const copyLink = () => {
    try {
      navigator.clipboard.writeText(article.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#0B1120] h-full overflow-y-auto border-l border-slate-200 dark:border-white/10 flex flex-col shadow-2xl"
      >
        <div className="sticky top-0 z-10 px-5 py-4 bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-500 rounded font-bold uppercase">
              {article.category}
            </span>
            <span className="text-slate-500">{article.source}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5 flex-1">
          <SafeImage
            src={article.imageUrl}
            alt={article.title}
            category={article.category}
            source={article.source}
            className="rounded-lg"
          />
          <div className="text-xs font-mono text-slate-500 flex items-center gap-2">
            <span>{article.source}</span>
            <span>•</span>
            <span>{timeAgo(article.publishedAt)}</span>
          </div>
          <h2 className="font-serif font-bold text-2xl sm:text-3xl leading-tight">
            {article.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {article.summary}
          </p>

          <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex flex-wrap gap-3">
            <a
              href={article.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-cyan-500 text-slate-950 text-xs font-mono font-bold uppercase rounded hover:bg-cyan-400 transition-colors"
            >
              Open Full Dispatch <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => onToggleBookmark(article)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-mono font-semibold border rounded ${
                isBookmarked ? 'bg-red-500 text-white border-red-500' : 'border-slate-300 dark:border-white/15'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
              {isBookmarked ? 'Saved' : 'Bookmark'}
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-mono border border-slate-300 dark:border-white/15 rounded"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CountryIntelligenceDrawer({ code, onClose }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!code) return;
    setLoading(true);
    cachedFetch(`restcountry_alpha_${code}`, () =>
      fetchJson(`https://restcountries.com/v3.1/alpha/${encodeURIComponent(code)}`, 8000)
    )
      .then((r) => setInfo(Array.isArray(r) ? r[0] : r))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, [code]);

  if (!code) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#0B1120] h-full p-6 overflow-y-auto border-l border-slate-200 dark:border-white/10"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-white/10">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-cyan-500">
            Country Intelligence (REST Countries)
          </span>
          <button type="button" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>

        {loading ? (
          <div className="mt-6 h-36 shimmer-bg rounded-lg" />
        ) : info ? (
          <div className="mt-6 space-y-5">
            <div className="flex items-center gap-4">
              {info.flags?.svg && (
                <img src={info.flags.svg} alt={info.name?.common} className="w-20 h-14 object-cover rounded border border-white/10" />
              )}
              <div>
                <h3 className="font-serif font-bold text-2xl">{info.name?.common}</h3>
                <p className="text-xs text-slate-500">{info.name?.official}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono text-xs">
              <div className="p-3 rounded bg-slate-100 dark:bg-white/[0.04]">
                <div className="text-[10px] text-slate-500 uppercase">Capital</div>
                <div className="font-bold mt-1">{info.capital?.[0] || '—'}</div>
              </div>
              <div className="p-3 rounded bg-slate-100 dark:bg-white/[0.04]">
                <div className="text-[10px] text-slate-500 uppercase">Population</div>
                <div className="font-bold mt-1">{info.population?.toLocaleString() || '—'}</div>
              </div>
              <div className="p-3 rounded bg-slate-100 dark:bg-white/[0.04]">
                <div className="text-[10px] text-slate-500 uppercase">Languages</div>
                <div className="font-bold mt-1 truncate">
                  {info.languages ? Object.values(info.languages).slice(0, 2).join(', ') : '—'}
                </div>
              </div>
              <div className="p-3 rounded bg-slate-100 dark:bg-white/[0.04]">
                <div className="text-[10px] text-slate-500 uppercase">Currency</div>
                <div className="font-bold mt-1 truncate">
                  {info.currencies ? Object.values(info.currencies).map((c) => `${c.name} (${c.symbol || ''})`).join(', ') : '—'}
                </div>
              </div>
            </div>

            {info.borders?.length > 0 && (
              <div>
                <div className="text-[10px] font-mono uppercase text-slate-500 mb-2">Borders</div>
                <div className="flex flex-wrap gap-1.5">
                  {info.borders.map((b) => (
                    <span key={b} className="px-2 py-0.5 text-xs font-mono bg-cyan-500/10 text-cyan-400 rounded">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-6 text-sm text-slate-500">Intelligence dossier unavailable.</p>
        )}
      </div>
    </div>
  );
}

function BookmarksDrawer({ open, onClose, bookmarks, onOpenArticle, onRemove }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#0B1120] h-full p-6 overflow-y-auto border-l border-slate-200 dark:border-white/10"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-white/10">
          <h2 className="font-serif font-bold text-xl flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-red-500" />
            Saved Dossier ({bookmarks.length})
          </h2>
          <button type="button" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        {bookmarks.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No bookmarked stories yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 dark:divide-white/10">
            {bookmarks.map((art) => (
              <div key={art.id} className="py-3.5 flex items-start justify-between gap-3">
                <div
                  onClick={() => {
                    onOpenArticle(art);
                    onClose();
                  }}
                  className="cursor-pointer group flex-1"
                >
                  <div className="text-[10px] font-mono text-cyan-500 uppercase">{art.category} · {art.source}</div>
                  <h4 className="font-serif font-bold text-sm mt-1 group-hover:text-cyan-400">{art.title}</h4>
                </div>
                <button type="button" onClick={() => onRemove(art)} className="p-1 text-slate-400 hover:text-red-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   7. MAIN APPLICATION (AETHER PULSE — 100% ZERO-AUTH)
   ============================================================================ */

export default function App() {
  // Default to futuristic Dark Mode (#070B14)
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const [now, setNow] = useState(new Date());
  const [visitorLoc, setVisitorLoc] = useState(DEFAULT_LOCATION);
  const [regionMode, setRegionMode] = useState('local'); // 'local' | 'india' | 'global'
  const [activeCat, setActiveCat] = useState('top');
  const [searchQuery, setSearchQuery] = useState('');

  // Bookmarks
  const [bookmarks, setBookmarks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Modals & Drawers
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [countryDrawerCode, setCountryDrawerCode] = useState(null);

  // Feeds State
  const [newsFeeds, setNewsFeeds] = useState({ indiaLocal: [], world: [], space: [] });
  const [marketsData, setMarketsData] = useState({ forex: null, crypto: [] });
  const [aqiList, setAqiList] = useState([]);
  const [radioStations, setRadioStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState(null);

  // Live Radio Audio Player State
  const audioRef = useRef(null);
  const [currentStation, setCurrentStation] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showRadioBar, setShowRadioBar] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {}
  }, [darkMode]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Auto-Detect Visitor Location on Mount
  useEffect(() => {
    cachedFetch('visitor_geo', detectVisitorLocation)
      .then((loc) => {
        if (loc) setVisitorLoc(loc);
      })
      .catch(() => {});
  }, []);

  const toggleBookmark = useCallback((article) => {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.id === article.id);
      const next = exists ? prev.filter((b) => b.id !== article.id) : [article, ...prev];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // Radio Controls
  const handlePlayStation = useCallback((station) => {
    if (!station?.url_resolved) return;
    setShowRadioBar(true);
    if (currentStation?.stationuuid === station.stationuuid && isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }
    setCurrentStation(station);
    if (audioRef.current) {
      audioRef.current.src = station.url_resolved;
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  }, [currentStation, isPlaying]);

  const togglePlayPause = () => {
    if (!currentStation && radioStations[0]) {
      handlePlayStation(radioStations[0]);
      return;
    }
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  };

  // Master Zero-Auth Loader
  const loadPortalData = useCallback(async (force = false) => {
    setLoading(true);
    const locCity = visitorLoc?.city || 'Kolkata';
    const locCountry = visitorLoc?.country || 'India';
    const locCode = visitorLoc?.countryCode || 'IN';

    const localQuery =
      regionMode === 'local' && locCode !== 'IN'
        ? `("${locCity}" OR "${locCountry}") sourcelang:eng`
        : `(India OR "New Delhi" OR Kolkata OR Mumbai) sourcelang:eng`;

    const citiesToFetch = [
      ...(locCode !== 'IN' || !INDIA_METROS.some((m) => m.name.toLowerCase() === locCity.toLowerCase())
        ? [{ name: locCity, state: locCountry, lat: visitorLoc.lat, lon: visitorLoc.lon, isVisitor: true }]
        : []),
      ...INDIA_METROS.map((m) => ({
        ...m,
        isVisitor: m.name.toLowerCase() === locCity.toLowerCase(),
      })),
    ];

    const [indiaGdelt, inshortsNat, worldGdelt, spaceRes, marketsRes, aqiRes, radioIn, radioLocal] =
      await Promise.allSettled([
        cachedFetch(`gdelt_local_${regionMode}_${locCity}`, () => fetchGdeltNews(localQuery, regionMode === 'local' && locCode !== 'IN' ? 'Local' : 'India'), force),
        cachedFetch('inshorts_nat', () => fetchInshorts('national'), force),
        cachedFetch('gdelt_world', () => fetchGdeltNews('(economy OR geopolitics OR AI OR climate) sourcelang:eng', 'World'), force),
        cachedFetch('spaceflight_v4', fetchSpaceflightNews, force),
        cachedFetch('markets_zeroauth', fetchForexAndCrypto, force),
        cachedFetch(`aqi_metros_${locCity}`, async () => {
          const settled = await Promise.allSettled(citiesToFetch.map(fetchCityAqiWeather));
          return settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
        }, force),
        cachedFetch('radio_IN', () =>
          fetchJson('https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/IN?limit=8&order=clickcount&reverse=true', 7000), force
        ),
        locCode !== 'IN'
          ? cachedFetch(`radio_${locCode}`, () =>
              fetchJson(`https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/${locCode}?limit=6&order=clickcount&reverse=true`, 7000), force
            )
          : Promise.resolve([]),
      ]);

    const dedupe = (arr) => {
      const seen = new Set();
      return (arr || []).filter((a) => {
        if (!a?.title) return false;
        const k = a.title.toLowerCase().slice(0, 48);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    };

    const indiaMerged = dedupe([
      ...(indiaGdelt.status === 'fulfilled' ? indiaGdelt.value : []),
      ...(inshortsNat.status === 'fulfilled' ? inshortsNat.value : []),
    ]);

    setNewsFeeds({
      indiaLocal: indiaMerged,
      world: dedupe(worldGdelt.status === 'fulfilled' ? worldGdelt.value : []),
      space: dedupe(spaceRes.status === 'fulfilled' ? spaceRes.value : []),
    });

    if (marketsRes.status === 'fulfilled') setMarketsData(marketsRes.value);
    if (aqiRes.status === 'fulfilled') setAqiList(aqiRes.value || []);

    const stations = [
      ...(radioLocal.status === 'fulfilled' && Array.isArray(radioLocal.value) ? radioLocal.value : []),
      ...(radioIn.status === 'fulfilled' && Array.isArray(radioIn.value) ? radioIn.value : []),
    ].filter((s) => s.url_resolved);
    setRadioStations(stations);

    setLastSynced(new Date());
    setLoading(false);
  }, [visitorLoc, regionMode]);

  useEffect(() => {
    loadPortalData(false);
  }, [loadPortalData]);

  // Combined Top Pulse feed
  const topPulse = useMemo(() => {
    const list =
      regionMode === 'global'
        ? [...newsFeeds.world.slice(0, 6), ...newsFeeds.space.slice(0, 4), ...newsFeeds.indiaLocal.slice(0, 4)]
        : [...newsFeeds.indiaLocal.slice(0, 6), ...newsFeeds.space.slice(0, 4), ...newsFeeds.world.slice(0, 5)];
    return list.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  }, [newsFeeds, regionMode]);

  const allNews = useMemo(
    () => [...newsFeeds.indiaLocal, ...newsFeeds.world, ...newsFeeds.space],
    [newsFeeds]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allNews.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.summary?.toLowerCase().includes(q) ||
        a.source?.toLowerCase().includes(q)
    );
  }, [searchQuery, allNews]);

  const visitorAqiCard = aqiList.find((c) => c.isVisitor) || aqiList[0];

  const istClock = now.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const localClock = useMemo(() => {
    try {
      return now.toLocaleTimeString('en-US', {
        timeZone: visitorLoc.timezone || 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return istClock;
    }
  }, [now, visitorLoc, istClock]);

  const cycleRegion = () => {
    setRegionMode((prev) => (prev === 'local' ? 'india' : prev === 'india' ? 'global' : 'local'));
  };

  const renderSection = () => {
    if (searchQuery.trim()) {
      return (
        <section className="space-y-6">
          <SectionHeading
            eyebrow="Global Index Search"
            title={`Results for "${searchQuery}" (${searchMatches.length})`}
            rightNode={
              <button type="button" onClick={() => setSearchQuery('')} className="text-xs font-mono text-cyan-500 hover:underline">
                Clear Search
              </button>
            }
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {searchMatches.map((art) => (
              <NewsCard
                key={art.id}
                article={art}
                onOpen={setSelectedArticle}
                isBookmarked={bookmarks.some((b) => b.id === art.id)}
                onToggleBookmark={toggleBookmark}
              />
            ))}
          </div>
        </section>
      );
    }

    switch (activeCat) {
      case 'india':
        return (
          <div className="space-y-10">
            <SectionHeading
              eyebrow={`Regional Intelligence • ${visitorLoc.city}, ${visitorLoc.country}`}
              title="India & Local Dispatches"
              rightNode={
                <button
                  type="button"
                  onClick={() => setCountryDrawerCode(visitorLoc.countryCode || 'IN')}
                  className="px-3 py-1 text-xs font-mono bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-500/25"
                >
                  {countryFlag(visitorLoc.countryCode)} Country Fact File
                </button>
              }
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {newsFeeds.indiaLocal.map((art) => (
                <NewsCard
                  key={art.id}
                  article={art}
                  onOpen={setSelectedArticle}
                  isBookmarked={bookmarks.some((b) => b.id === art.id)}
                  onToggleBookmark={toggleBookmark}
                />
              ))}
            </div>
            <AqiEarthSpaceDesk aqiList={aqiList} loading={loading} />
          </div>
        );

      case 'world':
        return (
          <div className="space-y-10">
            <div className="glass-card rounded-lg p-4">
              <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-500 mb-2 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                Geopolitics Country Fact Drawer (REST Countries)
              </div>
              <div className="flex flex-wrap gap-2">
                {GEOPOLITICS_CODES.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setCountryDrawerCode(c.code)}
                    className="px-3 py-1 text-xs font-mono rounded border border-slate-300 dark:border-white/10 hover:border-cyan-500 hover:text-cyan-400 transition-colors"
                  >
                    {countryFlag(c.code)} {c.label}
                  </button>
                ))}
              </div>
            </div>
            <HackerNewsSection onOpen={setSelectedArticle} />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...newsFeeds.world, ...newsFeeds.space].slice(0, 12).map((art) => (
                <NewsCard
                  key={art.id}
                  article={art}
                  onOpen={setSelectedArticle}
                  isBookmarked={bookmarks.some((b) => b.id === art.id)}
                  onToggleBookmark={toggleBookmark}
                />
              ))}
            </div>
          </div>
        );

      case 'markets':
        return <MarketsCryptoDesk forex={marketsData.forex} crypto={marketsData.crypto} visitorLoc={visitorLoc} loading={loading} />;

      case 'aqi':
        return <AqiEarthSpaceDesk aqiList={aqiList} loading={loading} />;

      case 'cinema':
        return (
          <CinemaRadioDesk
            visitorLoc={visitorLoc}
            radioStations={radioStations}
            currentStation={currentStation}
            isPlaying={isPlaying}
            onPlayStation={handlePlayStation}
          />
        );

      case 'books':
        return <BooksLiteratureDesk />;

      case 'holidays':
        return <HolidaysHistoryCultureDesk visitorLoc={visitorLoc} mode="holidays" />;

      case 'culture':
        return <HolidaysHistoryCultureDesk visitorLoc={visitorLoc} mode="culture" />;

      case 'top':
      default:
        return (
          <div className="space-y-14">
            <HeroGrid
              articles={topPulse}
              loading={loading}
              onOpen={setSelectedArticle}
              bookmarks={bookmarks}
              onToggleBookmark={toggleBookmark}
            />

            {/* Bento Intelligence Grid */}
            <section className="space-y-5">
              <SectionHeading
                eyebrow="Multi-Source Zero-Auth Wire"
                title="Latest Global & Aerospace Dispatches"
                rightNode={
                  <button
                    type="button"
                    onClick={() => setActiveCat('world')}
                    className="text-xs font-mono text-cyan-500 hover:underline inline-flex items-center gap-1"
                  >
                    Full World & Tech <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                }
              />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading && topPulse.length === 0
                  ? [1, 2, 3, 4, 5, 6].map((i) => <ShimmerCard key={i} />)
                  : topPulse.slice(8, 14).map((art) => (
                      <NewsCard
                        key={art.id}
                        article={art}
                        onOpen={setSelectedArticle}
                        isBookmarked={bookmarks.some((b) => b.id === art.id)}
                        onToggleBookmark={toggleBookmark}
                      />
                    ))}
              </div>
            </section>

            <MarketsCryptoDesk forex={marketsData.forex} crypto={marketsData.crypto} visitorLoc={visitorLoc} loading={loading} />
            <AqiEarthSpaceDesk aqiList={aqiList} loading={loading} />
            <HackerNewsSection onOpen={setSelectedArticle} />
            <CinemaRadioDesk
              visitorLoc={visitorLoc}
              radioStations={radioStations}
              currentStation={currentStation}
              isPlaying={isPlaying}
              onPlayStation={handlePlayStation}
            />
            <BooksLiteratureDesk />
            <HolidaysHistoryCultureDesk visitorLoc={visitorLoc} mode="all" />
          </div>
        );
    }
  };

  return (
    <div className={darkMode ? 'dark' : ''}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,600;0,6..72,700;0,6..72,800;1,6..72,500&family=Space+Grotesk:wght@400;500;600;700&display=swap');

        .font-serif { font-family: 'Newsreader', Georgia, serif; }
        .font-sans { font-family: 'Space Grotesk', system-ui, -apple-system, sans-serif; }
        .font-mono { font-family: 'JetBrains Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }

        .glass-card {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(15, 23, 42, 0.08);
        }
        .dark .glass-card {
          background: rgba(15, 23, 42, 0.55);
          backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }

        @keyframes tickerMove {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .ticker-track {
          display: flex;
          width: max-content;
          animation: tickerMove 46s linear infinite;
        }
        .ticker-track:hover { animation-play-state: paused; }

        @keyframes shimmerAnim {
          0% { background-position: -400px 0; }
          100% { background-position: 400px 0; }
        }
        .shimmer-bg {
          background: linear-gradient(90deg, rgba(148,163,184,0.12) 25%, rgba(6,182,212,0.18) 50%, rgba(148,163,184,0.12) 75%);
          background-size: 800px 100%;
          animation: shimmerAnim 1.5s infinite linear;
        }
      `}</style>

      {/* Hidden HTML5 Audio Engine for Radio Browser */}
      <audio
        ref={audioRef}
        muted={isMuted}
        onEnded={() => setIsPlaying(false)}
        onError={() => setIsPlaying(false)}
      />

      <div className="min-h-screen font-sans bg-[#F8FAFC] dark:bg-[#070B14] text-slate-900 dark:text-slate-100 transition-colors duration-200 pb-16">
        {/* 1. LIVE TELEMETRY HEADER */}
        <div className="border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#090E1A]/90 backdrop-blur-md">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            {/* Location + Dual Clocks */}
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={cycleRegion}
                title="Click to switch focus: My Location / India / Global"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400 font-semibold hover:bg-cyan-500/20 transition-colors"
              >
                <MapPin className="w-3 h-3" />
                <span>
                  {regionMode === 'local'
                    ? `${visitorLoc.city}, ${visitorLoc.countryCode}`
                    : regionMode === 'india'
                    ? 'Focus: India'
                    : 'Focus: Global'}
                </span>
              </button>

              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Clock className="w-3 h-3 text-cyan-500" />
                IST {istClock}
              </span>

              {visitorLoc.countryCode !== 'IN' && (
                <span className="hidden md:inline text-slate-500">
                  • Local {localClock}
                </span>
              )}
            </div>

            {/* Right Telemetry Controls */}
            <div className="flex items-center gap-2">
              {visitorAqiCard && (
                <button
                  type="button"
                  onClick={() => setActiveCat('aqi')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 font-mono text-[11px]"
                >
                  <Wind className="w-3 h-3 text-cyan-500" />
                  <span>{visitorAqiCard.name}</span>
                  <strong>{visitorAqiCard.temp}°C</strong>
                  <span className="text-cyan-500">AQI {visitorAqiCard.aqi}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowRadioBar((s) => !s);
                  if (!isPlaying && !currentStation && radioStations[0]) {
                    handlePlayStation(radioStations[0]);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-mono text-[11px] border transition-colors ${
                  isPlaying
                    ? 'bg-red-500/20 border-red-500/50 text-red-400'
                    : 'border-slate-200 dark:border-white/10 hover:border-cyan-500/50'
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${isPlaying ? 'animate-pulse' : ''}`} />
                <span className="hidden md:inline">{isPlaying ? 'On Air' : 'Radio'}</span>
              </button>

              <button
                type="button"
                onClick={() => loadPortalData(true)}
                disabled={loading}
                className="p-1.5 rounded border border-slate-200 dark:border-white/10 hover:border-cyan-500/50"
                aria-label="Refresh telemetry"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-500' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setBookmarksOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-white/10 hover:border-cyan-500/50 font-mono text-[11px]"
                aria-label="Bookmarks"
              >
                <Bookmark className="w-3.5 h-3.5" />
                {bookmarks.length > 0 && <span className="text-red-500 font-bold">{bookmarks.length}</span>}
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="p-1.5 rounded border border-slate-200 dark:border-white/10 hover:border-cyan-500/50"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* 2. CONTINUOUS LIVE TICKER */}
        <LiveTicker
          headlines={topPulse}
          forex={marketsData.forex}
          crypto={marketsData.crypto}
          aqiList={aqiList}
          visitorLoc={visitorLoc}
          onOpenArticle={setSelectedArticle}
        />

        {/* 3. FUTURISTIC MASTHEAD & SEARCH */}
        <header className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-6 pb-5 border-b border-slate-200 dark:border-white/10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div
              onClick={() => {
                setActiveCat('top');
                setSearchQuery('');
              }}
              className="cursor-pointer"
            >
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.25em] text-cyan-600 dark:text-cyan-400 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>100% Zero-Auth Public Intelligence Portal</span>
              </div>
              <h1 className="font-serif font-extrabold text-3xl sm:text-5xl tracking-tight mt-1 text-slate-950 dark:text-white">
                AETHER <span className="text-cyan-500">PULSE</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Real-Time Newsroom, Global Telemetry, Markets, Seismic Alerts, Cinema & Literature
              </p>
            </div>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search live dispatches..."
                className="w-full pl-9 pr-8 py-2 text-xs bg-white dark:bg-slate-900/80 border border-slate-300 dark:border-white/10 rounded-md focus:outline-none focus:border-cyan-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* 4. STICKY CATEGORY NAVIGATION */}
        <nav className="sticky top-0 z-30 bg-[#F8FAFC]/90 dark:bg-[#070B14]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto">
            {CATEGORIES.map((cat) => {
              const active = activeCat === cat.id && !searchQuery;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCat(cat.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`shrink-0 px-3.5 py-3 text-xs font-semibold tracking-wide border-b-2 transition-colors ${
                    active
                      ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* 5. MAIN PORTAL BODY */}
        <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
          {renderSection()}
        </main>

        {/* 6. FUTURISTIC NEWSROOM FOOTER */}
        <footer className="mt-16 border-t border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#090E1A]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2 space-y-3">
              <div className="font-serif font-extrabold text-2xl">
                AETHER <span className="text-cyan-500">PULSE</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
                Next-generation digital command center and global newsroom engineered strictly with 100% Zero-Auth public APIs. No logins, no API keys, and zero tracking.
              </p>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-500">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                All Systems Operational — 100% Zero-Auth
              </div>
            </div>

            <div>
              <h4 className="font-mono text-xs font-bold uppercase tracking-widest mb-3">Channels</h4>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {CATEGORIES.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCat(c.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hover:text-cyan-500 transition-colors"
                    >
                      {c.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-mono text-xs font-bold uppercase tracking-widest mb-3">Open API Directory</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
                All 22 live data feeds are sourced exclusively from Auth: No endpoints cataloged at:
              </p>
              <a
                href="https://github.com/public-apis/public-apis"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-cyan-500 hover:underline"
              >
                github.com/public-apis/public-apis <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {lastSynced && (
                <div className="mt-4 text-[10px] font-mono text-slate-500">
                  Cache TTL: 12m • Synced {lastSynced.toLocaleTimeString()}
                </div>
              )}
            </div>
          </div>
        </footer>

        {/* PERSISTENT LIVE RADIO MINI-PLAYER BAR */}
        {showRadioBar && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-xl bg-slate-950/95 text-white border border-cyan-500/40 backdrop-blur-xl rounded-full px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={togglePlayPause}
                className="p-2 rounded-full bg-cyan-500 text-slate-950 hover:bg-cyan-400 shrink-0"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${isPlaying ? 'bg-red-500 animate-pulse' : 'bg-slate-500'}`} />
                  {currentStation?.name || 'Select a station in Cinema & Radio'}
                </div>
                <div className="text-[10px] font-mono text-slate-400 truncate">
                  {currentStation ? `${currentStation.countrycode} • Live Stream` : 'Radio Browser Zero-Auth'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioRef.current?.pause();
                  setIsPlaying(false);
                  setShowRadioBar(false);
                }}
                className="p-1.5 text-slate-400 hover:text-red-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* MODALS & DRAWERS */}
        <QuickReadModal
          article={selectedArticle}
          onClose={() => setSelectedArticle(null)}
          isBookmarked={selectedArticle ? bookmarks.some((b) => b.id === selectedArticle.id) : false}
          onToggleBookmark={toggleBookmark}
        />

        <BookmarksDrawer
          open={bookmarksOpen}
          onClose={() => setBookmarksOpen(false)}
          bookmarks={bookmarks}
          onOpenArticle={setSelectedArticle}
          onRemove={toggleBookmark}
        />

        <CountryIntelligenceDrawer
          code={countryDrawerCode}
          onClose={() => setCountryDrawerCode(null)}
        />
      </div>
    </div>
  );
}