const username = 'futeboldosamigoseresenha';

export default async function instagramReels(request) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });

  const token = Netlify.env.get('FDA_INSTAGRAM_ACCESS_TOKEN');
  const version = Netlify.env.get('FDA_INSTAGRAM_API_VERSION');
  if (!token || !/^v\d+\.\d+$/.test(version || '')) {
    return Response.json({ status: 'not_connected', reels: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }

  async function read(path, fields, limit) {
    const url = new URL('https://graph.instagram.com/' + version + '/' + path);
    url.searchParams.set('fields', fields);
    if (limit) url.searchParams.set('limit', String(limit));
    const response = await fetch(url, {
      headers: { Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(5000),
      redirect: 'error'
    });
    if (!response.ok) throw Error('Instagram API unavailable');
    return response.json();
  }

  try {
    const account = await read('me', 'user_id,username');
    if (String(account.username).toLowerCase() !== username || !/^\d+$/.test(account.user_id || '')) {
      return Response.json({ status: 'account_mismatch', reels: [] }, { status: 503 });
    }
    const result = await read(account.user_id + '/media', 'id,caption,media_product_type,permalink,timestamp', 25);
    const reels = (result.data || [])
      .filter(item => item.media_product_type === 'REELS' && /^https:\/\/www\.instagram\.com\/reel\/[\w-]+\/?(?:\?.*)?$/.test(item.permalink))
      .sort((left, right) => String(right.timestamp).localeCompare(String(left.timestamp)))
      .slice(0, 8)
      .map(item => ({
        id: 'ig-' + item.id,
        titulo: String(item.caption || '').trim().split('\n')[0].slice(0, 100) || 'Reel do Futebol dos Amigos',
        descricao: '',
        categoria: 'lance',
        tipo: 'video',
        url: item.permalink.split('?')[0],
        criado_em: item.timestamp
      }));
    return Response.json({ status: 'connected', reels }, {
      headers: { 'Cache-Control': 'public, max-age=60, durable, s-maxage=300, stale-while-revalidate=600' }
    });
  } catch {
    return Response.json({ status: 'unavailable', reels: [] }, { status: 503 });
  }
}
