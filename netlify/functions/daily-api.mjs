const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwIK_kaWtCNQxvSai6qkCyu8ObPyrXN-rlC1KRQuiTBaUjUc0nsIndnqpH7M-vVzC30/exec';

export const handler = async (event) => {
  try {
    const method = String(event.httpMethod || 'GET').toUpperCase();

    if (method === 'GET') {
      const upstream = new URL(GAS_WEB_APP_URL);
      const queryString = event.rawQuery || new URLSearchParams(event.queryStringParameters || {}).toString();
      const params = new URLSearchParams(queryString);
      for (const [key, value] of params.entries()) upstream.searchParams.set(key, value);

      const response = await fetch(upstream.toString(), { method: 'GET', redirect: 'follow' });
      const body = await response.text();
      return {
        statusCode: response.status,
        headers: {
          'content-type': response.headers.get('content-type') || 'application/json; charset=utf-8',
          'cache-control': 'no-store'
        },
        body
      };
    }

    if (method === 'POST') {
      const response = await fetch(GAS_WEB_APP_URL, {
        method: 'POST',
        headers: { 'content-type': 'text/plain;charset=utf-8' },
        body: event.body || '',
        redirect: 'follow'
      });
      const body = await response.text();
      return {
        statusCode: response.status,
        headers: {
          'content-type': response.headers.get('content-type') || 'application/json; charset=utf-8',
          'cache-control': 'no-store'
        },
        body
      };
    }

    return { statusCode: 405, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Method not allowed.' }) };
  } catch (error) {
    return {
      statusCode: 502,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ok: false, error: error?.message || 'The inspection service could not be reached.' })
    };
  }
};
