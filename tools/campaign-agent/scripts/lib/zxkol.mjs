const gateway = 'https://zxkol.com/api/v1/zxkol';
const platforms = new Set(['xiaohongshu', 'douyin', 'kuaishou']);

// One server credential, separate platform endpoints. No redirects or implicit pagination.
export function createZxkol(env, request = fetch) {
  const key = env.SOCIAL_ANALYSIS_API_KEY?.trim();
  if (!key || /\s/.test(key)) throw Error('请在 .env 填写智选达人原始密钥，不加 Bearer 前缀。');
  if (env.SOCIAL_ANALYSIS_BASE_URL?.trim().replace(/\/$/, '') !== gateway)
    throw Error('请核对智选达人官方网关地址。');
  return async (platform, action, value, signal = AbortSignal.timeout(15000)) => {
    if (!platforms.has(platform) || !['search','get','comments/list','trends/list'].includes(action))
      throw Error('Unsupported platform or action.');
    signal.throwIfAborted();
    const category = platform === 'xiaohongshu' ? 'notes' : 'videos';
    const path = action === 'trends/list' ? action : category + '/' + action;
    const url = new URL(gateway + '/' + platform + '/' + path);
    if (action !== 'trends/list') {
      if (typeof value !== 'string' || !value.trim() || value.length > 100) throw Error('Invalid query or ID.');
      url.searchParams.set(action === 'search' ? 'query' : 'id', value.trim());
    }
    const response = await request(url, {signal,redirect:'error',headers:{
      Authorization:'Bearer ' + key, 'Idempotency-Key':crypto.randomUUID()
    }}).catch(() => {throw Error('请求失败或超时，重试前请核实额度账单。');});
    if (!response.ok) throw Error('智选达人 HTTP ' + response.status);
    const result = await response.json().catch(() => null);
    if (result?.ok !== true || result.data == null || (result.data.platform && result.data.platform !== platform))
      throw Error('未返回预期的成功数据，请检查工作台调用记录。');
    return result;
  };
}
export function createZxkolSearch(env, request = fetch) {
  const call = createZxkol(env, request);
  return (query, signal) => call('xiaohongshu','search',query,signal);
}
