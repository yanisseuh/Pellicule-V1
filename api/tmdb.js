'use strict';
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const fail = (status, error) => res.status(status).json({error});
  if (req.method !== 'GET') { res.setHeader('Allow','GET'); return fail(405,'Méthode non autorisée.'); }
  const key = (process.env.TMDB_API_KEY || '').trim();
  const token = (process.env.TMDB_READ_TOKEN || '').trim();
  const {action = 'search', type = 'movie', page = '1', q = ''} = req.query || {};
  if (action === 'status') return res.status(200).json({configured: !!(key || token)});
  if (!['search','discover'].includes(action)) return fail(400,'Action inconnue.');
  if (!key && !token) return fail(503,'TMDB non configuré.');
  if (typeof page !== 'string' || !/^\d{1,3}$/.test(page) || +page < 1 || +page > 500) return fail(422,'Page invalide.');
  const params = new URLSearchParams({language:'fr-FR',include_adult:'false',page});
  let path;
  if (action === 'discover') {
    if (!['movie','tv'].includes(type)) return fail(422,'Type invalide.');
    path = 'discover/' + type; params.set('sort_by','popularity.desc');
  } else {
    if (typeof q !== 'string' || !q.trim() || [...q.trim()].length > 80) return fail(422,'Recherche invalide.');
    path = 'search/multi'; params.set('query',q.trim());
  }
  const headers = {Accept:'application/json'};
  if (token) headers.Authorization = 'Bearer ' + token; else params.set('api_key',key);
  try {
    const upstream = await fetch('https://api.themoviedb.org/3/'+path+'?'+params,{headers,redirect:'error',signal:AbortSignal.timeout(9000)});
    if (upstream.status === 429) {res.setHeader('Retry-After','60'); return fail(429,'Trop de requêtes. Réessaie dans une minute.');}
    if ([401,403].includes(upstream.status)) return fail(401,'TMDB a refusé la clé du serveur.');
    if (!upstream.ok) return fail(502,'TMDB indisponible.');
    const data = await upstream.json();
    if (!Array.isArray(data.results)) return fail(502,'Réponse TMDB invalide.');
    const results = new Map();
    for (const row of data.results) {
      if (!row || row.adult) continue;
      const media = row.media_type || (action === 'discover' ? type : '');
      if (!['movie','tv'].includes(media) || !Number.isSafeInteger(row.id) || row.id < 1) continue;
      const name = media === 'movie' ? 'title' : 'name';
      const date = media === 'movie' ? 'release_date' : 'first_air_date';
      if (typeof row[name] !== 'string' || !row[name].trim()) continue;
      results.set(media+'-'+row.id,{id:row.id,media_type:media,[name]:row[name].trim(),[date]:typeof row[date]==='string'?row[date]:'',poster_path:typeof row.poster_path==='string' && /^\/[\w.-]+$/.test(row.poster_path)?row.poster_path:null,genre_ids:Array.isArray(row.genre_ids)?row.genre_ids:[],origin_country:Array.isArray(row.origin_country)?row.origin_country:[],original_language:row.original_language || '',overview:typeof row.overview==='string'?row.overview:'',vote_average:Number.isFinite(row.vote_average)?row.vote_average:null});
    }
    res.setHeader('Cache-Control','public, s-maxage=60, stale-while-revalidate=120');
    return res.status(200).json({page:+page,total_pages:Math.min(500,Math.max(1,Number(data.total_pages)||1)),results:[...results.values()]});
  } catch { return fail(502,'TMDB indisponible.'); }
};
